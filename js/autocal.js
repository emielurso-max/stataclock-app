/* Automatische kalibratie met de camera van de iPhone.

   Jij richt de iPhone op de klok; zodra de contour van de klok 3 seconden stil in beeld staat,
   start alles vanzelf. De iPhone kijkt en rekent, de klok beweegt alleen (via de gewone
   kalibratie-opdrachten: 1 wijzer tegelijk, vloeiend, FULL_OFF, kleine stapjes, back-up vooraf).

   Verloop (± 6 tot 10 minuten):
   A. Rondje: alle 14 stops, één foto per stop → lege plaat, draaipunt, iconen, fout per wijzer/uur.
   B. Bijstellen: per stop de wijzers die meer dan 0,6° fout staan bijstellen en opnieuw meten (max. 3×).
   C. Controle: nog een rondje, voor het rapport.
   Beter dan voordien → bewaren (met knop Terugzetten); anders → oude kalibratie terug.
   Valt de iPhone weg (scherm uit, verbinding weg) → de klok zet na 90 s zelf de oude kalibratie terug. */
(function (root) {
  "use strict";
  const V = root.SCVision;

  const STABLE_MS = 3000;        // contour moet zo lang stil staan
  const STABLE_SHIFT = 0.012;    // ... binnen 1,2 % van de plaatgrootte
  const MOVED_SHIFT = 0.025;     // camera verschoven tijdens het meten
  const MAX_ERR = 12;            // groter = waarschijnlijk verkeerd gemeten: niet aanraken, wel melden
  const TOTAL_MAX = 30;          // zelfde grens als de klok (ticks per icoon)
  const ITER = 3;
  const TIME_LIMIT_MS = 14 * 60 * 1000;

  class Cancelled extends Error {}

  class AutoCal {
    /** send(op, velden) → data (gooit fout); camera: {small(), grab()}; ui: callbacks. */
    constructor(send, camera, ui, opts) {
      this.send = send; this.camera = camera; this.ui = ui || {};
      this.o = Object.assign({ S: 480, sleep: (ms) => new Promise((r) => setTimeout(r, ms)), frames: 3, now: () => Date.now() }, opts || {});
      this.cancelled = false;
      this.G = V.geom(this.o.S);
    }
    cancel() { this.cancelled = true; }
    _check() { if (this.cancelled) throw new Cancelled("Gestopt"); }
    _status(t, sub) { if (this.ui.status) this.ui.status(t, sub); }
    _prog(p) { if (this.ui.progress) this.ui.progress(Math.max(0, Math.min(1, p))); }

    // ---------------------------------------------------------------- camera
    async waitStable(timeoutMs) {
      const hist = [];
      const t0 = this.o.now();
      let lastPing = t0;
      for (;;) {
        this._check();
        const { img, scale } = await this.camera.small();
        const b = V.findBoard(img);
        if (this.ui.board) this.ui.board(b ? b.quad.map(([x, y]) => [x * scale, y * scale]) : null);
        const now = this.o.now();
        if (b) {
          hist.push({ t: now, q: b.quad });
          const last = b.quad;
          while (hist.length && V.quadShift(last, hist[0].q) > STABLE_SHIFT) hist.shift();
          if (hist.length >= 3 && now - hist[0].t >= STABLE_MS) {
            return V.meanQuad(hist.map((x) => x.q)).map(([x, y]) => [x * scale, y * scale]);
          }
        } else hist.length = 0;
        if (timeoutMs && now - t0 > timeoutMs) throw new Error("De klok is niet meer goed in beeld");
        if (this.running && now - lastPing > 20000) { lastPing = now; await this.send("auto_status"); }
        await this.o.sleep(200);
      }
    }

    async grab() {
      this._check();
      const { img, scale } = await this.camera.small();
      const b = V.findBoard(img);
      const small = this.quad.map(([x, y]) => [x / scale, y / scale]);
      if (!b || V.quadShift(small, b.quad) > MOVED_SHIFT) {
        this._status("Camera bewogen", "Zet de iPhone terug stil voor de klok. Ik wacht even.");
        if (this.ui.board) this.ui.board(null);
        this.quad = await this.waitStable(60000);
        this.moved = (this.moved || 0) + 1;
        this._status(this.phase, "");
      }
      const frames = [];
      for (let i = 0; i < this.o.frames; i++) {
        frames.push(V.rectify(await this.camera.grab(), this.quad, this.o.S));
        if (i < this.o.frames - 1) await this.o.sleep(120);
      }
      const f = frames.length > 1 ? V.average(frames) : frames[0];
      return this.bg ? V.matchExposure(f, this.bg, this.G) : f;
    }

    async settle(data) {
      await this.o.sleep(Math.max(0, (data.eta || 0) * 1000) + 400);
      const t0 = this.o.now();
      while (data.busy) {
        this._check();
        if (this.o.now() - t0 > 40000) throw new Error("De klok blijft bewegen");
        await this.o.sleep(700);
        data = await this.send("auto_status");
      }
      this.table = data.table || this.table;
      return data;
    }

    async goto(stop, corr) {
      this._check();
      const fields = { stop };
      if (corr && Object.keys(corr).length) fields.corr = corr;
      const data = await this.settle(await this.send("auto_goto", fields));
      return data;
    }

    // ---------------------------------------------------------------- meten
    measureStop(frame, assign) {
      const out = {};
      for (const [h, hour] of Object.entries(assign)) {
        const want = this.refs ? this.refs[hour - 1] : hour * 30;
        out[h] = V.measureHand(frame, this.bg, this.pivot, Number(h), want, this.G);
      }
      return out;
    }
    _expected(assign) {
      const e = {};
      for (const [h, hour] of Object.entries(assign)) e[h] = this.refs ? this.refs[hour - 1] : hour * 30;
      return e;
    }
    _buildBackground() {
      this.bg = V.background(this.framesA, this.assignsA.map((a) => this._expected(a)), this.pivot, this.G);
    }

    // ---------------------------------------------------------------- verloop
    async run() {
      const S = this.o.S;
      this.phase = "Klok zoeken";
      this._status("Richt de iPhone op de klok", "Zorg dat de hele klok in beeld is. Staat de contour 3 seconden stil, dan start ik vanzelf.");
      this.quad = await this.waitStable(0);
      this.t0 = this.o.now();
      if (this.ui.started) this.ui.started();
      const start = await this.send("auto_start");
      this.running = true;
      this.table = start.table;
      try {
        return await this._run(S, start);
      } catch (e) {
        try { await this.send("auto_end", { keep: false }); } catch (e2) { /* klok zet zelf terug */ }
        throw e;
      } finally {
        this.running = false;
      }
    }

    async _run(S, start) {
      // A. rondje
      this.phase = "Rondje 1 van 2: meten";
      this._status(this.phase, "Alle wijzers gaan één voor één langs alle iconen.");
      this.framesA = []; this.assignsA = [];
      for (let stop = 0; stop < start.stops; stop++) {
        const d = await this.goto(stop);
        this.framesA.push(await this.grab());
        this._prog(0.35 * (stop + 1) / start.stops);
        this.assignsA.push(d.assign);
      }
      this.pivot = [S / 2, S / 2];
      this._buildBackground();
      const inner = this.assignsA.slice(1, -1), framesIn = this.framesA.slice(1, -1).map((f) => V.matchExposure(f, this.bg, this.G));
      let meas = framesIn.map((f, i) => this.measureStop(f, inner[i]));
      const fit = V.fitPivot(meas.flatMap((m) => Object.values(m)), this.pivot, 0.06 * S);
      if (Math.hypot(fit.pivot[0] - this.pivot[0], fit.pivot[1] - this.pivot[1]) > 0.5) {
        this.pivot = fit.pivot;
        this._buildBackground();
        meas = framesIn.map((f, i) => this.measureStop(f, inner[i]));
      }
      // Referenties: de iconen zelf; lukt dat niet, dan het gemiddelde van alle wijzers.
      const raw = [];
      meas.forEach((m, i) => { for (const [h, x] of Object.entries(m)) if (x) raw.push(V.wrap(x.angle - inner[i][h] * 30)); });
      if (raw.length < 0.5 * meas.length * Object.keys(inner[0] || {}).length) {
        throw new Error("Ik zie de wijzers niet goed. Is er genoeg licht en staat de hele klok in beeld?");
      }
      raw.sort((a, b) => a - b);
      const global = raw[(raw.length - 1) >> 1];
      if (Math.abs(global) > 15) throw new Error("De klok staat niet rechtop in beeld (12 uur moet bovenaan staan)");
      this.icons = V.iconAngles(this.bg, this.pivot, this.G);
      const ref = V.references(this.icons, global);
      this.refs = ref.refs; this.refInfo = ref;
      this.errs = {};
      meas.forEach((m, i) => {
        for (const [h, x] of Object.entries(m)) {
          const hour = inner[i][h], key = h + "/" + hour;
          const e = x ? V.wrap(x.angle - this.refs[hour - 1]) : null;
          this.errs[key] = { hand: Number(h), hour, before: e, now: e, after: null, ticks: 0 };
        }
      });

      // B. bijstellen
      this.phase = "Bijstellen";
      for (let k = 1; k <= inner.length; k++) {
        const assign = inner[k - 1];
        for (let it = 0; it < ITER; it++) {
          if (this.o.now() - this.t0 > TIME_LIMIT_MS) break;
          const corr = this._corrections(assign);
          if (!Object.keys(corr).length) break;
          this._status(this.phase, `Stop ${k} van ${inner.length}` + (it ? ` · poging ${it + 1}` : ""));
          this._prog(0.35 + 0.35 * (k - 1 + it / ITER) / inner.length);
          await this.goto(k, corr);
          const m = this.measureStop(await this.grab(), assign);
          for (const [h, x] of Object.entries(m)) {
            const e = this.errs[h + "/" + assign[h]];
            e.now = x ? V.wrap(x.angle - this.refs[assign[h] - 1]) : null;
          }
        }
      }

      // C. controle
      this.phase = "Rondje 2 van 2: controle";
      this._status(this.phase, "Nog één keer alles nameten.");
      for (let k = 1; k <= inner.length; k++) {
        this._prog(0.7 + 0.3 * (k - 1) / inner.length);
        const d = await this.goto(k);
        const m = this.measureStop(await this.grab(), d.assign);
        for (const [h, x] of Object.entries(m)) {
          const e = this.errs[h + "/" + d.assign[h]];
          if (e) e.after = x ? V.wrap(x.angle - this.refs[d.assign[h] - 1]) : null;
        }
      }
      return this._finish();
    }

    _corrections(assign) {
      const corr = {};
      const tables = this.table || {};
      for (const [h, hour] of Object.entries(assign)) {
        const e = this.errs[h + "/" + hour];
        if (!e || e.now == null || Math.abs(e.now) > MAX_ERR || !tables[h]) continue;
        const slope = V.slopes(tables[h])[hour - 1];
        let t = V.correction(e.now, slope);
        t = Math.max(-TOTAL_MAX - e.ticks, Math.min(TOTAL_MAX - e.ticks, t));
        if (!t) continue;
        e.ticks += t;
        (corr[h] = corr[h] || {})[hour] = t;
      }
      return corr;
    }

    async _finish() {
      const rows = Object.values(this.errs);
      const both = rows.filter((e) => e.before != null && e.after != null);
      const mean = (k) => both.length ? both.reduce((s, e) => s + Math.abs(e[k]), 0) / both.length : null;
      const before = mean("before"), after = mean("after");
      const changed = rows.some((e) => e.ticks);
      const keep = changed && both.length > 0 && after < before;
      const res = await this.send("auto_end", { keep, before: before == null ? 0 : before, after: after == null ? 0 : after });
      this._prog(1);
      return {
        keep, changed, before, after, rows, msg: res.msg, minutes: (this.o.now() - this.t0) / 60000,
        flagged: rows.filter((e) => e.after == null || Math.abs(e.after) > 2),
        refInfo: this.refInfo, pivot: this.pivot, bg: this.bg, refs: this.refs, S: this.o.S, moved: this.moved || 0,
      };
    }
  }

  // ==================================================================== camera's
  class RealCamera {
    async start(video) {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error("Deze browser geeft geen toegang tot de camera");
      }
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1440 } },
      });
      this.video = video;
      video.srcObject = this.stream;
      video.setAttribute("playsinline", ""); video.muted = true;
      await video.play();
      for (let i = 0; i < 50 && !video.videoWidth; i++) await new Promise((r) => setTimeout(r, 100));
      this.full = document.createElement("canvas");
      this.mini = document.createElement("canvas");
    }
    size() { return [this.video.videoWidth, this.video.videoHeight]; }
    async small() {
      const [w, h] = this.size(), sw = 320, sh = Math.round(h * sw / w);
      const c = this.mini; c.width = sw; c.height = sh;
      const ctx = c.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(this.video, 0, 0, sw, sh);
      const d = ctx.getImageData(0, 0, sw, sh);
      return { img: { w: sw, h: sh, data: d.data }, scale: w / sw };
    }
    async grab() {
      const [w, h] = this.size();
      const c = this.full; c.width = w; c.height = h;
      const ctx = c.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(this.video, 0, 0, w, h);
      const d = ctx.getImageData(0, 0, w, h);
      return { w, h, data: d.data };
    }
    stop() { if (this.stream) this.stream.getTracks().forEach((t) => t.stop()); }
  }

  /** Simulatie: virtuele klok met de echte (gesimuleerde) servoposities van de Mac. */
  class FakeCamera {
    constructor(fetchServos) { this.fetchServos = fetchServos; this.W = 720; this.H = 960; }
    async start(canvas) {
      const s = await this.fetchServos();
      this.truth = new root.SCFakeCam.Truth(s.tables, 11, 3.5);
      this.canvas = canvas; canvas.width = this.W; canvas.height = this.H;
      this.n = 0;
    }
    size() { return [this.W, this.H]; }
    async _frame() {
      const s = await this.fetchServos();
      const angles = {};
      for (const [h, t] of Object.entries(s.positions)) {
        const a = this.truth.angle(h, t);
        if (a != null) angles[h] = a + (Math.random() - 0.5) * 0.3;
      }
      const key = JSON.stringify(Object.entries(angles).map(([h, a]) => [h, a.toFixed(1)]));
      if (key !== this.key) { this.face = root.SCFakeCam.renderFace(angles, 600); this.key = key; }
      const img = root.SCFakeCam.renderCamera(this.face, 600, root.SCFakeCam.DEFAULT_QUAD, this.W, this.H, ++this.n, 0.97 + Math.random() * 0.06);
      const ctx = this.canvas.getContext("2d");
      ctx.putImageData(new ImageData(img.data, this.W, this.H), 0, 0);
      return img;
    }
    async small() {
      const img = await this._frame(), f = 3, w = img.w / f, h = img.h / f;
      const data = new Uint8ClampedArray(w * h * 4);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = ((y * f) * img.w + x * f) * 4, o = (y * w + x) * 4;
        data[o] = img.data[i]; data[o + 1] = img.data[i + 1]; data[o + 2] = img.data[i + 2]; data[o + 3] = 255;
      }
      return { img: { w, h, data }, scale: f };
    }
    grab() { return this._frame(); }
    stop() {}
  }


  // ==================================================================== scherm
  const fmt = (x) => (x == null ? "–" : x.toLocaleString("nl-BE", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "°");
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  /** Volledig scherm openen. o = {send(op, velden) → data, dev, fetchServos, handName(h), onClose()} */
  function open(o) {
    const el = document.createElement("div");
    el.className = "ac";
    el.innerHTML = `<div class="ac-view"><video playsinline muted autoplay></video><canvas class="ac-fake"></canvas><canvas class="ac-over"></canvas></div>
      <div class="ac-panel"><div class="ac-title">Camera starten…</div><div class="ac-sub"></div>
      <div class="ac-bar"><i></i></div><div class="ac-btns"><button class="btn gray ac-stop">Stoppen</button></div></div>`;
    document.body.appendChild(el);
    document.body.classList.add("ac-open");
    const video = el.querySelector("video"), fake = el.querySelector(".ac-fake"), over = el.querySelector(".ac-over");
    const $t = el.querySelector(".ac-title"), $s = el.querySelector(".ac-sub"), $bar = el.querySelector(".ac-bar i");
    const $panel = el.querySelector(".ac-panel");
    let cam = null, run = null, quad = null, locked = false, wake = null, closed = false, raf = 0;
    fake.style.display = o.dev ? "" : "none";
    video.style.display = o.dev ? "none" : "";

    const lockScreen = async () => {
      try { if (navigator.wakeLock && document.visibilityState === "visible") wake = await navigator.wakeLock.request("screen"); } catch (e) { /* niet erg */ }
    };
    const onVis = () => { if (document.visibilityState === "visible") lockScreen(); };
    document.addEventListener("visibilitychange", onVis);

    function srcSize() { return o.dev ? [fake.width, fake.height] : [video.videoWidth || 1, video.videoHeight || 1]; }
    function draw() {
      if (closed) return;
      raf = requestAnimationFrame(draw);
      const box = over.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
      if (over.width !== Math.round(box.width * dpr) || over.height !== Math.round(box.height * dpr)) { over.width = Math.round(box.width * dpr); over.height = Math.round(box.height * dpr); }
      const ctx = over.getContext("2d");
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, over.width, over.height);
      const [vw, vh] = srcSize();
      const sc = Math.min(over.width / vw, over.height / vh), ox = (over.width - vw * sc) / 2, oy = (over.height - vh * sc) / 2;
      if (quad) {
        // Contour van de plaat zelf: vierkant met afgeronde hoeken, in perspectief.
        ctx.beginPath();
        V.plateOutline(quad).forEach(([x, y], i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, ox + x * sc, oy + y * sc));
        ctx.closePath();
        ctx.lineWidth = 4 * dpr; ctx.strokeStyle = locked ? "#34c759" : "#ffd60a";
        ctx.shadowColor = "rgba(0,0,0,.5)"; ctx.shadowBlur = 6 * dpr;
        ctx.stroke();
        ctx.shadowBlur = 0;
      } else if (!locked) {
        // hulplijn: vierkant waar de klok ongeveer moet komen
        const s = Math.min(over.width, over.height) * 0.72, x = (over.width - s) / 2, y = (over.height - s) / 2, r = s * 0.05;
        ctx.setLineDash([12 * dpr, 10 * dpr]); ctx.lineWidth = 3 * dpr; ctx.strokeStyle = "rgba(255,255,255,.8)";
        ctx.beginPath();
        ctx.moveTo(x + r, y); ctx.arcTo(x + s, y, x + s, y + s, r); ctx.arcTo(x + s, y + s, x, y + s, r);
        ctx.arcTo(x, y + s, x, y, r); ctx.arcTo(x, y, x + s, y, r); ctx.closePath(); ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    function close() {
      if (closed) return;
      closed = true;
      if (run) run.cancel();
      cancelAnimationFrame(raf);
      if (cam) cam.stop();
      if (wake) try { wake.release(); } catch (e) { /* */ }
      document.removeEventListener("visibilitychange", onVis);
      document.body.classList.remove("ac-open");
      el.remove();
      if (o.onClose) o.onClose();
    }

    function buttons(list) {
      const b = el.querySelector(".ac-btns");
      b.innerHTML = list.map((x, i) => `<button class="btn ${x.gray ? "gray" : ""}" data-i="${i}">${esc(x.label)}</button>`).join("");
      b.querySelectorAll("button").forEach((btn) => { btn.onclick = () => list[Number(btn.dataset.i)].fn(btn); });
    }

    function report(r) {
      locked = true;
      $t.textContent = r.keep ? "Klaar: nieuwe kalibratie bewaard" : (r.changed ? "Klaar: oude kalibratie behouden" : "Klaar: alles stond al goed");
      $s.textContent = `Gemiddelde afwijking ${fmt(r.before)} → ${fmt(r.after)} · ${Math.round(r.minutes)} min`;
      $bar.style.width = "100%";
      const hands = [...new Set(r.rows.map((e) => e.hand))].sort((a, b) => a - b);
      const avg = (list, k) => { const v = list.filter((e) => e[k] != null); return v.length ? v.reduce((s, e) => s + Math.abs(e[k]), 0) / v.length : null; };
      const max = (list, k) => { const v = list.filter((e) => e[k] != null); return v.length ? Math.max(...v.map((e) => Math.abs(e[k]))) : null; };
      let html = `<table class="ac-tab"><tr><th>Wijzer</th><th>Voor</th><th>Na</th><th>Max. na</th></tr>`;
      for (const h of hands) {
        const rows = r.rows.filter((e) => e.hand === h);
        html += `<tr><td>${esc(o.handName ? o.handName(h) : "Wijzer " + h)}</td><td>${fmt(avg(rows, "before"))}</td><td>${fmt(avg(rows, "after"))}</td><td>${fmt(max(rows, "after"))}</td></tr>`;
      }
      html += "</table>";
      if (r.flagged.length) {
        html += `<p class="ac-note">Even nakijken: ${r.flagged.slice(0, 8).map((e) => esc((o.handName ? o.handName(e.hand) : "wijzer " + e.hand) + " " + e.hour + " u" + (e.after == null ? " (niet gezien)" : " (" + fmt(e.after) + ")"))).join(", ")}${r.flagged.length > 8 ? "…" : ""}</p>`;
      }
      if (!r.refInfo.fromIcons) html += `<p class="ac-note">De iconen waren niet goed te zien; 12 uur is bepaald uit het gemiddelde van alle wijzers.</p>`;
      html += `<canvas class="ac-check"></canvas><p class="ac-note">Controlebeeld: rood = middelpunt, lijnen = waar elk icoon ligt.</p>`;
      const box = document.createElement("div");
      box.className = "ac-report";
      box.innerHTML = html;
      $panel.insertBefore(box, el.querySelector(".ac-btns"));
      el.classList.add("done");
      drawCheck(box.querySelector(".ac-check"), r);
      const list = [{ label: "Klaar", fn: close }];
      if (r.keep) list.push({ label: "Terugzetten", gray: true, fn: async (btn) => {
        btn.disabled = true;
        try { await o.send("auto_undo"); $t.textContent = "Oude kalibratie teruggezet"; btn.remove(); } catch (e) { $s.textContent = e.message; btn.disabled = false; }
      } });
      buttons(list);
    }

    function drawCheck(c, r) {
      const S = r.S;
      c.width = S; c.height = S;
      const ctx = c.getContext("2d"), img = ctx.createImageData(S, S);
      for (let i = 0; i < S * S; i++) { img.data[i * 4] = r.bg[i * 3]; img.data[i * 4 + 1] = r.bg[i * 3 + 1]; img.data[i * 4 + 2] = r.bg[i * 3 + 2]; img.data[i * 4 + 3] = 255; }
      ctx.putImageData(img, 0, 0);
      const [cx, cy] = r.pivot;
      ctx.strokeStyle = "rgba(0,122,255,.8)"; ctx.lineWidth = 1.5;
      for (const a of r.refs) {
        const t = a * Math.PI / 180;
        ctx.beginPath(); ctx.moveTo(cx + Math.sin(t) * S * 0.12, cy - Math.cos(t) * S * 0.12);
        ctx.lineTo(cx + Math.sin(t) * S * 0.47, cy - Math.cos(t) * S * 0.47); ctx.stroke();
      }
      ctx.fillStyle = "#ff3b30"; ctx.beginPath(); ctx.arc(cx, cy, 4, 0, 7); ctx.fill();
    }

    function fail(e) {
      locked = true; quad = null;
      $t.textContent = e instanceof Cancelled ? "Gestopt" : "Lukt niet";
      $s.textContent = e instanceof Cancelled ? "De oude kalibratie blijft staan." : e.message + " De oude kalibratie blijft staan.";
      buttons([{ label: "Opnieuw proberen", fn: () => { close(); open(o); } }, { label: "Sluiten", gray: true, fn: close }]);
    }

    buttons([{ label: "Stoppen", gray: true, fn: () => { if (run && run.running) { $t.textContent = "Stoppen…"; run.cancel(); } else close(); } }]);
    (async () => {
      try {
        cam = o.dev ? new FakeCamera(o.fetchServos) : new RealCamera();
        await cam.start(o.dev ? fake : video);
        if (closed) return;
        lockScreen();
        draw();
        const ui = {
          status: (t, s) => { $t.textContent = t; $s.textContent = s || ""; },
          progress: (p) => { $bar.style.width = Math.round(p * 100) + "%"; },
          board: (q) => { quad = q; },
          started: () => { locked = true; quad = run.quad; },
        };
        run = new AutoCal(o.send, cam, ui);
        const r = await run.run();
        if (!closed) report(r);
      } catch (e) {
        if (closed) return;
        if (e && e.name === "NotAllowedError") e = new Error("Geen toestemming voor de camera. Zet ze aan in Instellingen ▸ Safari ▸ Camera.");
        fail(e);
      }
    })();
    return { close };
  }

  root.SCAutoCal = { AutoCal, RealCamera, FakeCamera, Cancelled, open };
})(typeof self !== "undefined" ? self : globalThis);
