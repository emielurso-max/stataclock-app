/* Verbinding met de klok.
   - MqttTransport: via EMQX (MQTT over beveiligde WebSocket), werkt thuis en onderweg.
   - LocalTransport: de app op de Pi zelf (thuis-wifi), ook zonder internet.
   - DevTransport: simulatie op de Mac (python3 -m app --mock), zonder broker. */
(function (root) {
  "use strict";
  const ACK_TIMEOUT_MS = 15000;

  function newId() {
    const b = root.nacl.randomBytes(8);
    return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  }
  function makeCmd(action, fields) {
    return Object.assign({ _type: "cmd", id: newId(), ts: Math.round(Date.now() / 1000), action: action }, fields || {});
  }

  class MqttTransport {
    constructor(cfg, onState, onConn) {
      this.cfg = cfg;
      this.onState = onState;
      this.onConn = onConn;
      this.pending = {};
      this.client = null;
    }
    start() {
      const c = this.cfg;
      const url = (c.s || "wss") + "://" + c.h + ":" + (c.wp || 8084) + "/mqtt";
      this.onConn("wait", "verbinden…");
      this.client = root.mqtt.connect(url, {
        username: c.u, password: c.pw,
        clientId: "app-" + c.p + "-" + newId(),
        clean: true, keepalive: 45, reconnectPeriod: 4000, connectTimeout: 12000,
        protocolVersion: 4,
      });
      const cl = this.client;
      cl.on("connect", () => {
        this.onConn("ok", "verbonden");
        cl.subscribe([c.t + "/state", c.t + "/ack/" + c.p], { qos: 1 });
      });
      cl.on("reconnect", () => this.onConn("wait", "opnieuw verbinden…"));
      cl.on("offline", () => this.onConn("bad", "geen verbinding"));
      cl.on("error", (e) => this.onConn("bad", /auth|Not authorized|Bad user/i.test(String(e && e.message)) ?
                                         "inloggen geweigerd" : "fout bij verbinden"));
      cl.on("message", (topic, payload) => this._message(topic, payload));
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible" && !cl.connected) cl.reconnect();
      });
    }
    _message(topic, payload) {
      let msg;
      try { msg = JSON.parse(new TextDecoder().decode(payload)); } catch (e) { return; }
      if (!msg || msg._type !== "encrypted") return;
      const c = this.cfg;
      try {
        if (topic === c.t + "/state") {
          this.onState(root.SCCrypto.open(msg.data, c.f));
        } else if (topic === c.t + "/ack/" + c.p) {
          const ack = root.SCCrypto.open(msg.data, c.k);
          const p = this.pending[ack.id];
          if (p) { clearTimeout(p.timer); delete this.pending[ack.id]; p.resolve(ack); }
        }
      } catch (e) {
        this.onConn("bad", "sleutel klopt niet");
      }
    }
    send(action, fields) {
      const c = this.cfg;
      const cmd = makeCmd(action, fields);
      return new Promise((resolve, reject) => {
        if (!this.client || !this.client.connected) return reject(new Error("Geen verbinding met de klok"));
        const timer = setTimeout(() => {
          delete this.pending[cmd.id];
          reject(new Error("Geen antwoord van de klok"));
        }, ACK_TIMEOUT_MS);
        this.pending[cmd.id] = { resolve, timer };
        this.client.publish(c.t + "/cmd/" + c.p, JSON.stringify(root.SCCrypto.seal(cmd, c.k)), { qos: 1 });
      });
    }
  }

  class DevTransport {
    constructor(cfg, onState, onConn) {
      this.cfg = cfg; this.onState = onState; this.onConn = onConn;
    }
    start() {
      const poll = async () => {
        try {
          const r = await fetch("dev/state", { cache: "no-store", credentials: "same-origin" });
          if (!r.ok) throw new Error(r.status);
          this.onState(await r.json());
          this.onConn("ok", "simulatie");
        } catch (e) {
          this.onConn("bad", "simulatie niet bereikbaar");
        }
      };
      poll();
      this.timer = setInterval(poll, 1500);
    }
    async send(action, fields) {
      const r = await fetch("dev/cmd/" + encodeURIComponent(this.cfg.p), {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(makeCmd(action, fields)),
      });
      if (!r.ok) throw new Error("Simulatie gaf fout " + r.status);
      return r.json();
    }
  }

  /* Thuis-wifi (noodversie): de app staat op de Pi zelf en praat via HTTP met de klok.
     Zelfde versleutelde berichten als via MQTT, dus geen wachtwoord nodig. */
  class LocalTransport {
    constructor(cfg, onState, onConn) {
      this.cfg = cfg; this.onState = onState; this.onConn = onConn;
    }
    start() {
      const poll = async () => {
        try {
          const r = await fetch("api/state", { cache: "no-store" });
          if (!r.ok) throw new Error(r.status);
          const msg = await r.json();
          this.onState(root.SCCrypto.open(msg.data, this.cfg.f));
          this.onConn("ok", "thuis-wifi");
        } catch (e) {
          this.onConn("bad", "klok niet bereikbaar op de wifi");
        }
      };
      poll();
      this.timer = setInterval(poll, 2000);
    }
    async send(action, fields) {
      const c = this.cfg;
      const cmd = makeCmd(action, fields);
      const r = await fetch("api/cmd/" + encodeURIComponent(c.p), {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(root.SCCrypto.seal(cmd, c.k)),
      });
      if (!r.ok) throw new Error(r.status === 400 ? "Geweigerd door de klok" : "Klok gaf fout " + r.status);
      return root.SCCrypto.open((await r.json()).data, c.k);
    }
  }

  root.SCTransport = {
    create(cfg, onState, onConn) {
      if (cfg.dev) return new DevTransport(cfg, onState, onConn);
      if (root.location && root.location.protocol === "http:") return new LocalTransport(cfg, onState, onConn);
      return new MqttTransport(cfg, onState, onConn);
    },
  };
})(typeof self !== "undefined" ? self : globalThis);
