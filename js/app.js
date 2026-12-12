/* Stata Clock gezinsapp in iOS-stijl: Klok, Gezin, Ik, Instellingen (beheerder), Systeem. */
(function () {
  "use strict";
  const VERSION = "1.4.1";
  const CFG_KEY = "stataclock.cfg";
  const F = window.SCFace;
  const DURATIONS = [[1, "1 u"], [2, "2 u"], [4, "4 u"], [8, "8 u"], [24, "1 d"], [72, "3 d"]];
  const STALE_S = 11 * 60;                 // de klok publiceert minstens elke 5 min
  const TINT = { home: "#34c759", family: "#30b0c7", gym: "#a2845e", work: "#5856d6", school: "#007aff",
    hospital: "#ff3b30", lost: "#8e8e93", airport: "#32ade6", abroad: "#af52de", transit: "#ff9500",
    out: "#ffcc00", friends: "#ff2d55" };
  const TABS = [
    ["klok", "Klok", '<rect x="4" y="4" width="20" height="20" rx="5.5"/><path d="M14 14V8.5M14 14l4.6 2.7"/>'],
    ["gezin", "Gezin", '<circle cx="10.5" cy="9.5" r="3.6"/><path d="M3.5 22c.4-4 3.3-6.3 7-6.3s6.6 2.3 7 6.3"/><circle cx="19.3" cy="10.6" r="2.8"/><path d="M18.6 15.8c3.1-.1 5.5 1.9 5.9 5.4"/>'],
    ["ik", "Ik", '<circle cx="14" cy="14" r="10.5"/><circle cx="14" cy="11.5" r="3.6"/><path d="M7.4 21.8c1.4-2.6 3.9-3.9 6.6-3.9s5.2 1.3 6.6 3.9"/>'],
    ["instellingen", "Instellingen", '<circle cx="14" cy="14" r="3.4"/><path d="M14 3.5v3M14 21.5v3M3.5 14h3M21.5 14h3M6.6 6.6l2.1 2.1M19.3 19.3l2.1 2.1M6.6 21.4l2.1-2.1M19.3 8.7l2.1-2.1"/><circle cx="14" cy="14" r="7.4"/>', true],
    ["systeem", "Systeem", '<circle cx="14" cy="14" r="10.5"/><path d="M14 12.6v6.4"/><circle cx="14" cy="9" r=".9" fill="currentColor"/>'],
  ];
  const UI = {
    chev: '<svg class="chev" viewBox="0 0 8 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 1.5 7 7l-5.5 5.5"/></svg>',
    check: '<svg class="check" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 8.6 6 12.4 14 3.6"/></svg>',
    ok: '<svg viewBox="0 0 20 20" fill="currentColor"><circle cx="10" cy="10" r="10"/><path d="M5.6 10.3 8.6 13.2 14.4 7" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    err: '<svg viewBox="0 0 20 20" fill="currentColor"><circle cx="10" cy="10" r="10"/><path d="M10 5.5v5.5" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><circle cx="10" cy="14.4" r="1.3" fill="#fff"/></svg>',
    moon: '<svg viewBox="0 0 20 20" fill="currentColor"><path d="M15.6 12.6A6.6 6.6 0 0 1 7.4 4.4a6.6 6.6 0 1 0 8.2 8.2Z"/></svg>',
    play: '<svg viewBox="0 0 20 20" fill="currentColor"><path d="M6 4.2v11.6L15.6 10Z"/></svg>',
    wrench: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 16 10.3 9.7M12.6 3.4a3.6 3.6 0 0 0 4 4l-2.2 2.2-4-4Z"/></svg>',
    flask: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M8 3h4M8.6 3v5L4 16a1.2 1.2 0 0 0 1 1.8h10A1.2 1.2 0 0 0 16 16l-4.6-8V3"/></svg>',
    lock: '<svg viewBox="0 0 34 34" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><rect x="7" y="15" width="20" height="14" rx="3.5"/><path d="M11.5 15v-4a5.5 5.5 0 0 1 11 0v4"/></svg>',
  };
  const tabIcon = (d) => '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + d + "</svg>";

  const $main = document.getElementById("main");
  const $tabs = document.getElementById("tabs");
  const $nav = document.getElementById("navbar");
  const $navTitle = document.getElementById("navtitle");
  const $toast = document.getElementById("toast");
  const $sheet = document.getElementById("sheet");
  const $backdrop = document.getElementById("backdrop");

  let cfg = null, transport = null, state = null, tab = "klok";
  let connText = "verbinden…", connKind = "wait";
  let face = null, faceNode = null, selected = null;
  let mine = { status: null, hours: 2 };                 // keuze op "Ik"
  let sheetPerson = null, sheetPick = { status: null, hours: 2 };
  const pendingNum = {};

  // ---------------------------------------------------------------- hulpjes
  function h(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function when(ts) {
    if (!ts) return "—";
    const d = new Date(ts * 1000), now = new Date();
    const hm = d.toLocaleTimeString("nl-BE", { hour: "2-digit", minute: "2-digit" });
    if (d.toDateString() === now.toDateString()) return hm;
    return d.toLocaleDateString("nl-BE", { weekday: "short", day: "numeric", month: "short" }) + " " + hm;
  }
  function ago(ts) {
    if (!ts) return "nog nooit";
    const s = Math.max(0, Date.now() / 1000 - ts);
    if (s < 90) return "zonet";
    if (s < 3600) return Math.round(s / 60) + " min geleden";
    if (s < 86400 * 2) return Math.round(s / 3600) + " u geleden";
    return Math.round(s / 86400) + " dagen geleden";
  }
  function toast(msg, bad) {
    $toast.innerHTML = (bad ? UI.err : UI.ok) + "<span>" + h(msg) + "</span>";
    $toast.className = "hud show" + (bad ? " bad" : "");
    clearTimeout(toast.t);
    toast.t = setTimeout(() => ($toast.className = "hud" + (bad ? " bad" : "")), 2600);
  }
  function b64urlDecode(s) {
    s = s.replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    return new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)));
  }
  function parseCode(code) {
    code = (code || "").trim().replace(/^.*#setup=/, "");
    const c = JSON.parse(b64urlDecode(code));
    if (!c || c.v !== 1 || !c.p) throw new Error("Onbekende koppelcode");
    if (!c.dev && !(c.h && c.u && c.pw && c.k && c.f && c.t)) throw new Error("Koppelcode is onvolledig");
    c.code = code;
    return c;
  }
  const isAdmin = () => !!(state && cfg && (state.admins || []).includes(cfg.p));
  const person = (key) => state && state.people.find((p) => p.person === key);
  const me = () => person(cfg.p);
  const first = (p) => p.name.split(" ")[0];
  const standalone = () => window.navigator.standalone === true || window.matchMedia("(display-mode: standalone)").matches;
  const statusOf = (p) => p.status || "lost";
  function statusText(p) {
    if (!p.enabled) return "Wijzer uit";
    if (!p.active) return "Niet ingesteld";
    return F.LABELS[statusOf(p)];
  }
  function sinceText(p) {
    if (p.override) return "Handmatig tot " + when(p.override_until);
    if (!p.since) return p.last_update ? "" : "Nog geen locatie ontvangen";
    return "Sinds " + when(p.since);
  }
  function tile(status, size) {
    return `<span class="tile" style="background:${TINT[status]}${size ? ";width:" + size + "px;height:" + size + "px" : ""}">${F.iconSvg(status)}</span>`;
  }
  function avatar(p, small) {
    return `<span class="avatar${small ? " small" : ""}" style="background:${F.COLORS[p.color] || "#888"}"></span>`;
  }
  function sw(id, on) {
    return `<label class="switch"><input type="checkbox" id="${id}" ${on ? "checked" : ""}><span></span></label>`;
  }
  function segmented(name, value) {
    return `<div class="segmented" data-seg="${name}">${DURATIONS.map(([v, l]) =>
      `<button data-v="${v}" class="${v === value ? "on" : ""}">${l}</button>`).join("")}</div>`;
  }
  function section(head, cells, foot, cls) {
    return `<div class="section${cls ? " " + cls : ""}">${head ? `<div class="section-h">${h(head)}</div>` : ""}
      <div class="list">${cells.join("")}</div>${foot ? `<div class="section-f">${foot}</div>` : ""}</div>`;
  }
  function valueCell(label, value, cls) {
    return `<div class="cell"><div class="body"><div class="title">${h(label)}</div></div><div class="value ${cls || ""}">${h(value)}</div></div>`;
  }

  async function send(action, fields, okMsg) {
    try {
      const ack = await transport.send(action, fields);
      toast(ack.ok ? (okMsg || ack.msg) : ack.msg, !ack.ok);
      return ack.ok;
    } catch (e) {
      toast(e.message, true);
      return false;
    }
  }

  // ---------------------------------------------------------------- kop en tabbalk
  function setConn(kind, text) {
    connKind = kind; connText = text;
    const el = document.getElementById("conn");
    if (el) { const [k, t] = connNow(); el.className = "subtitle " + k; el.lastElementChild.textContent = t; }
  }
  function connNow() {
    if (connKind === "ok" && state && state.ts && Date.now() / 1000 - state.ts > STALE_S) return ["bad", "Klok antwoordt niet"];
    return [connKind, connText];
  }
  function header(title) {
    $navTitle.textContent = title;
    const [k, t] = connNow();
    return `<h1 class="large-title">${h(title)}</h1><div class="subtitle ${k}" id="conn"><i></i><span>${h(t)}</span></div>`;
  }
  function renderTabs() {
    $tabs.innerHTML = TABS.map(([id, label, d, admin]) =>
      `<button data-tab="${id}" class="${tab === id ? "on" : ""}" ${admin && !isAdmin() ? "hidden" : ""}>${tabIcon(d)}<span>${label}</span></button>`).join("");
    for (const b of $tabs.querySelectorAll("button")) b.onclick = () => {
      if (tab === b.dataset.tab) { window.scrollTo({ top: 0, behavior: "smooth" }); return; }
      tab = b.dataset.tab; window.scrollTo(0, 0); render();
    };
  }
  window.addEventListener("scroll", () => $nav.classList.toggle("solid", window.scrollY > 38), { passive: true });

  // ---------------------------------------------------------------- schermen
  function render() {
    renderTabs();
    if (!state) {
      $main.innerHTML = header("Stata Clock") + section(null, [`<div class="cell"><div class="body"><div class="title">Wachten op de klok…</div><div class="sub">${h(connText)}</div></div></div>`]);
      return;
    }
    if (tab === "instellingen" && !isAdmin()) tab = "klok";
    ({ klok: renderClock, gezin: renderFamily, ik: renderMe, instellingen: renderSettings, systeem: renderSystem })[tab]();
    if (sheetPerson) renderSheet();
  }

  function notices() {
    const c = state.clock || {}, out = [];
    if (c.mock) out.push(["#8e8e93", UI.flask, "Simulatie", "Dit is niet de echte klok."]);
    if (c.demo) out.push(["#007aff", UI.play, "Demo bezig", c.demo]);
    if (c.calibrating) out.push(["#ff9500", UI.wrench, "Kalibratie bezig", "De wijzers bewegen niet automatisch."]);
    if (c.night_now) out.push(["#5856d6", UI.moon, "Nachtstand", "De wijzers bewegen weer vanaf " + state.settings.night_end + "."]);
    if (!out.length) return "";
    return section(null, out.map(([col, ico, t, s]) =>
      `<div class="cell notice icon-inset"><span class="tile" style="background:${col}">${ico}</span><div class="body" style="padding:0"><div class="title" style="font-weight:600">${h(t)}</div><div class="sub">${h(s)}</div></div></div>`));
  }

  function personRow(p, sub) {
    return `<button class="cell person-inset${p.enabled ? "" : " off"}" data-open="${h(p.person)}">${avatar(p)}
      <div class="body"><div class="title">${h(first(p))}</div>${sub ? `<div class="sub">${h(sub)}</div>` : ""}</div>
      <div class="value">${p.enabled && p.active ? `<span style="color:${TINT[statusOf(p)]};display:flex">${F.iconSvg(statusOf(p))}</span>` : ""}${h(statusText(p))}</div>${UI.chev}</button>`;
  }
  function bindOpen(root) {
    for (const b of root.querySelectorAll("[data-open]")) b.onclick = () => openSheet(b.dataset.open);
  }

  function renderClock() {
    if (!faceNode) {
      faceNode = document.createElement("div");
      faceNode.className = "face-wrap";
      face = new F.Face(faceNode, (p) => { selected = selected === p ? null : p; face.update(state, selected); });
    }
    $main.innerHTML = header("Klok") + notices() + `<div class="face-card" id="facecard"></div>` +
      section("Gezin", state.people.filter((p) => p.enabled).map((p) => personRow(p, null)),
              "Tik op een wijzer om hem uit te lichten.");
    document.getElementById("facecard").appendChild(faceNode);
    face.update(state, selected);
    bindOpen($main);
  }

  function renderFamily() {
    $main.innerHTML = header("Gezin") + notices() +
      section(null, state.people.map((p) => personRow(p,
        !p.enabled ? "Wijzer is uitgezet" : !p.active ? "iPhone nog niet ingesteld" :
        sinceText(p))),
        "Locaties worden nergens bewaard of getoond, alleen statussen.");
    bindOpen($main);
  }

  function statusPicker(pick, prefix) {
    return F.SECTORS.slice().reverse().map((s) =>
      `<button class="cell icon-inset" data-${prefix}="${s}">${tile(s)}<div class="body"><div class="title">${F.LABELS[s]}</div></div>${pick.status === s ? UI.check : ""}</button>`);
  }

  function renderMe() {
    const p = me();
    let html = header("Ik") + notices();
    if (!p) { $main.innerHTML = html + section(null, [valueCell("Onbekende gebruiker", "")]); return; }
    if (!p.active) {
      $main.innerHTML = html + section(null, [`<div class="hero">${avatar(p)}<h2>${h(first(p))}</h2><p>Je iPhone stuurt nog geen locatie.</p></div>`],
        "Vraag Thomas om OwnTracks op je iPhone in te stellen.");
      return;
    }
    if (mine.status === null) mine.status = p.override || null;
    html += section(null, [heroCell(p)]) +
      section("Status kiezen", statusPicker(mine, "mine")) +
      `<div class="section"><div class="section-h">Hoe lang</div>${segmented("mine", mine.hours)}
        <div class="section-f">Daarna gaat je status vanzelf terug naar automatisch.</div></div>
       <div class="section"><button class="btn" id="setmine" ${mine.status ? "" : "disabled"}>Zet mijn status</button>
       ${p.override ? `<button class="btn plain" id="automine">Terug naar automatisch</button>` : ""}</div>` +
      phoneChecklist();
    $main.innerHTML = html;
    for (const b of $main.querySelectorAll("[data-mine]")) b.onclick = () => { mine.status = b.dataset.mine; renderMe(); };
    bindSeg($main, "mine", (v) => { mine.hours = v; renderMe(); });
    document.getElementById("setmine").onclick = () => send("override", { status: mine.status, hours: mine.hours }, "Je status is bewaard");
    const a = document.getElementById("automine");
    if (a) a.onclick = async () => { if (await send("override", { status: "auto" }, "Terug naar automatisch")) mine.status = null; };
  }

  function phoneChecklist() {
    const rows = [
      ["#007aff", "Locatie", "Instellingen ▸ OwnTracks ▸ Locatie: Altijd, en Nauwkeurige locatie aan"],
      ["#34c759", "Ververs op achtergrond", "Instellingen ▸ OwnTracks ▸ Ververs op achtergrond: aan"],
      ["#ff9500", "Niet wegvegen", "Veeg OwnTracks niet weg uit de app-kiezer"],
      ["#5856d6", "Energiebesparing", "Laat de energiebesparingsmodus niet altijd aan staan"],
    ];
    return section("Je iPhone goed instellen", rows.map(([col, t, s], i) =>
      `<div class="cell notice icon-inset"><span class="tile" style="background:${col};font-weight:700;font-size:15px">${i + 1}</span><div class="body" style="padding:0"><div class="title">${t}</div><div class="sub">${s}</div></div></div>`),
      "Zo blijft je wijzer kloppen zonder dat je er iets van merkt. Je krijgt nooit meldingen.");
  }

  function heroCell(p) {
    const s = statusOf(p);
    const sub = sinceText(p);
    return `<div class="hero"><span class="big-ico" style="background:${TINT[s]}">${F.iconSvg(s)}</span><h2>${h(F.LABELS[s])}</h2><p>${h(sub)}</p></div>`;
  }

  function bindSeg(root, name, cb) {
    const seg = root.querySelector(`[data-seg="${name}"]`);
    if (!seg) return;
    for (const b of seg.querySelectorAll("button")) b.onclick = () => cb(Number(b.dataset.v));
  }

  function stepperCell(id, label, value, unit) {
    return `<div class="cell"><div class="body"><div class="title">${h(label)}</div><div class="sub" id="${id}_v">${value} ${unit}</div></div>
      <div class="stepper"><button data-step="${id}" data-d="-1" aria-label="minder">−</button><button data-step="${id}" data-d="1" aria-label="meer">+</button></div></div>`;
  }

  function renderSettings() {
    const s = state.settings;
    $main.innerHTML = header("Instellingen") + notices() +
      section("Klok", [
        `<div class="cell"><div class="body"><div class="title">Nachtstand</div></div>${sw("night_mode", s.night_mode)}</div>`,
        `<div class="cell"><div class="body"><div class="title">Begint</div></div><input type="time" id="night_start" value="${h(s.night_start)}"></div>`,
        `<div class="cell"><div class="body"><div class="title">Eindigt</div></div><input type="time" id="night_end" value="${h(s.night_end)}"></div>`,
      ], "’s Nachts bewegen de wijzers niet; daarna worden ze één voor één bijgewerkt.") +
      section(null, [
        `<div class="cell"><div class="body"><div class="title">Waaier</div></div>${sw("fan_mode", s.fan_mode)}</div>`,
        `<div class="cell"><div class="body"><div class="title">Naplaatsen</div></div>${sw("reassert_after_moves", s.reassert_after_moves)}</div>`,
      ], "Waaier zet wijzers op hetzelfde icoon iets uit elkaar. Naplaatsen zet na elke beweging de andere wijzers terug.") +
      section("Statussen", [
        stepperCell("lost_hours", "Vermist na", Math.round(s.lost_hours), "uur zonder bericht"),
        stepperCell("lost_hours_zone", "In een eigen zone", Math.round(s.lost_hours_zone), "uur zonder bericht"),
        stepperCell("transit_kmh", "Onderweg vanaf", Math.round(s.transit_kmh), "km/u"),
      ], "Een iPhone die stilstaat, stuurt urenlang niets. Wie thuis, op het werk of in een andere eigen zone stond, blijft daarom langer staan. Wie 3 uur stil is, krijgt van de klok ongemerkt de vraag om zijn locatie te sturen.") +
      section("Wijzers", state.people.map((p) =>
        `<div class="cell person-inset">${avatar(p)}<div class="body"><div class="title">${h(first(p))}</div><div class="sub">Wijzer ${p.hand}</div></div>${sw("hand_" + p.person, p.enabled)}</div>`),
        "Een uitgezette wijzer krijgt nooit meer stroom en mag je fysiek afnemen.") +
      section(null, [
        `<button class="cell action" id="reseat">Wijzers opnieuw plaatsen</button>`,
        state.clock.demo ? `<button class="cell action destructive" id="demo_stop">Stop demo</button>`
                         : `<button class="cell action" id="demo_start">Start demo</button>`,
      ], "Zones en kalibratie regel je in de webapp op de thuis-wifi.");

    const setting = async (key, value) => {
      if (!(await send("settings", { values: { [key]: value } }, "Bewaard"))) render();
    };
    for (const k of ["night_mode", "fan_mode", "reassert_after_moves"]) {
      document.getElementById(k).onchange = (e) => setting(k, e.target.checked);
    }
    for (const k of ["night_start", "night_end"]) {
      document.getElementById(k).onchange = (e) => setting(k, e.target.value);
    }
    const limits = { lost_hours: [1, 72, "uur zonder bericht", 1], lost_hours_zone: [12, 168, "uur zonder bericht", 6],
                     transit_kmh: [3, 40, "km/u", 1] };
    for (const b of $main.querySelectorAll("[data-step]")) b.onclick = () => {
      const k = b.dataset.step, [lo, hi, unit, step] = limits[k];
      const cur = pendingNum[k] ? pendingNum[k].v : Math.round(state.settings[k]);
      const v = Math.max(lo, Math.min(hi, cur + step * Number(b.dataset.d)));
      document.getElementById(k + "_v").textContent = v + " " + unit;
      clearTimeout(pendingNum[k] && pendingNum[k].t);
      pendingNum[k] = { v, t: setTimeout(() => { delete pendingNum[k]; setting(k, v); }, 700) };
    };
    for (const p of state.people) {
      document.getElementById("hand_" + p.person).onchange = async (e) => {
        const on = e.target.checked;
        if (!on && !confirm("Wijzer van " + first(p) + " uitzetten?\nDeze wijzer krijgt dan geen stroom meer.")) { e.target.checked = true; return; }
        if (!(await send("hand", { person: p.person, enabled: on }, on ? "Wijzer aangezet" : "Wijzer uitgezet"))) render();
      };
    }
    document.getElementById("reseat").onclick = () => send("reseat", {}, "Wijzers worden opnieuw geplaatst");
    const ds = document.getElementById("demo_start");
    if (ds) ds.onclick = () => send("demo", { start: true }, "Demo gestart");
    const de = document.getElementById("demo_stop");
    if (de) de.onclick = () => send("demo", { start: false }, "Demo gestopt");
  }

  function renderSystem() {
    const c = state.clock || {}, hl = c.health || {};
    const fresh = state.ts && Date.now() / 1000 - state.ts <= STALE_S;
    $main.innerHTML = header("Systeem") + notices() +
      section("Klok", [
        valueCell("Verbinding", connNow()[1]),
        valueCell("Laatste bericht", ago(state.ts), fresh ? "" : "bad"),
        valueCell("Bewegingen in wachtrij", String(c.moving || 0)),
        valueCell("Nachtstand nu", c.night_now ? "Aan" : "Uit"),
        valueCell("Temperatuur", hl.temp || "—"),
        valueCell("Stroom", hl.throttled === "0x0" ? "In orde" : (hl.throttled || "—")),
      ]) +
      section("Dit toestel", [
        valueCell("Ingelogd als", person(cfg.p) ? person(cfg.p).name : cfg.p),
        valueCell("Rol", isAdmin() ? "Beheerder" : "Gezinslid"),
        valueCell("Versie", VERSION + (cfg.dev ? " (simulatie)" : "")),
      ]) +
      section(null, [
        standalone() ? "" : `<button class="cell action" id="copy">Kopieer koppelcode</button>`,
        `<button class="cell action destructive" id="unlink">Ontkoppel dit toestel</button>`,
      ], "De koppelcode bevat je persoonlijke sleutel. Deel hem nooit.");
    const cp = document.getElementById("copy");
    if (cp) cp.onclick = () => copyCode();
    document.getElementById("unlink").onclick = () => {
      if (!confirm("Dit toestel ontkoppelen?\nJe hebt daarna opnieuw een koppelcode nodig.")) return;
      localStorage.removeItem(CFG_KEY);
      location.replace(location.pathname);
    };
  }
  async function copyCode() {
    try { await navigator.clipboard.writeText(cfg.code || ""); toast("Koppelcode gekopieerd"); }
    catch (e) { toast("Kopiëren lukte niet", true); }
  }

  // ---------------------------------------------------------------- blad met één persoon
  function openSheet(key) {
    const p = person(key);
    if (!p) return;
    sheetPerson = key;
    sheetPick = { status: p.override || null, hours: 2 };
    renderSheet();
    $backdrop.classList.add("on");
    requestAnimationFrame(() => $sheet.classList.add("on"));
  }
  function closeSheet() {
    sheetPerson = null;
    $sheet.classList.remove("on");
    $backdrop.classList.remove("on");
  }
  $backdrop.onclick = closeSheet;

  function renderSheet() {
    const p = person(sheetPerson);
    if (!p) return closeSheet();
    const body = $sheet.querySelector(".sheet-body");
    const scroll = body ? body.scrollTop : 0;
    const canEdit = p.active && (isAdmin() || p.person === cfg.p);
    let html = `<div class="grabber"></div><div class="sheet-bar"><span style="min-width:60px"></span><b>${h(p.name)}</b><button id="sheetdone">Klaar</button></div><div class="sheet-body">`;
    html += section(null, [p.active ? heroCell(p) :
      `<div class="hero">${avatar(p)}<h2>${h(statusText(p))}</h2><p>${p.enabled ? "Deze iPhone stuurt nog geen locatie." : "Deze wijzer is uitgezet."}</p></div>`]);
    html += section("Info", [
      `<div class="cell"><div class="body"><div class="title">Wijzer</div></div><div class="value">${avatar(p, true)} ${p.hand}</div></div>`,
      valueCell("Laatste locatie", p.active ? ago(p.last_update) : "—"),
      valueCell("Batterij", p.battery != null ? p.battery + "%" : "—"),
      valueCell("Bron", p.override ? "Handmatig" : (p.reason ? p.reason[0].toUpperCase() + p.reason.slice(1) : "—")),
    ]);
    if (canEdit) {
      html += section("Status aanpassen", statusPicker(sheetPick, "sp")) +
        `<div class="section"><div class="section-h">Hoe lang</div>${segmented("sp", sheetPick.hours)}</div>
         <div class="section"><button class="btn" id="spset" ${sheetPick.status ? "" : "disabled"}>Bewaar status</button>
         ${p.override ? `<button class="btn plain" id="spauto">Terug naar automatisch</button>` : ""}</div>`;
    }
    $sheet.innerHTML = html + "</div>";
    $sheet.querySelector(".sheet-body").scrollTop = scroll;
    document.getElementById("sheetdone").onclick = closeSheet;
    if (!canEdit) return;
    for (const b of $sheet.querySelectorAll("[data-sp]")) b.onclick = () => { sheetPick.status = b.dataset.sp; renderSheet(); };
    bindSeg($sheet, "sp", (v) => { sheetPick.hours = v; renderSheet(); });
    const extra = p.person === cfg.p ? {} : { person: p.person };
    document.getElementById("spset").onclick = async () => {
      if (await send("override", Object.assign({ status: sheetPick.status, hours: sheetPick.hours }, extra), "Status bewaard")) closeSheet();
    };
    const a = document.getElementById("spauto");
    if (a) a.onclick = async () => { if (await send("override", Object.assign({ status: "auto" }, extra), "Terug naar automatisch")) closeSheet(); };
  }

  // ---------------------------------------------------------------- koppelen
  function welcome(fromLink) {
    $tabs.hidden = true;
    $navTitle.textContent = "";
    const inBrowser = !standalone();
    const features = [
      [tabIcon(TABS[0][2]), "Live klok", "Zie de wijzers bewegen, net als op de echte klok."],
      [tabIcon(TABS[2][2]), "Je eigen status", "Zet zelf even ‘Familie’ of ‘Buitenland’ als het nodig is."],
      [UI.lock, "Privé", "Locaties worden nergens bewaard of getoond. Alles is versleuteld."],
    ];
    let actions;
    if (fromLink && inBrowser) {
      actions = `<p class="fine" style="margin-bottom:14px">Tik <b>Kopieer koppelcode</b>, dan in Safari op de deelknop ▸ <b>Zet op beginscherm</b>. Open de app en tik <b>Plak koppelcode</b>.</p>
        <button class="btn" id="copy">Kopieer koppelcode</button>
        <button class="btn plain" id="go">Verder in de browser</button>`;
    } else {
      actions = `<button class="btn" id="paste">Plak koppelcode</button>
        <textarea id="code" placeholder="Of plak de code hier"></textarea>
        <button class="btn gray" id="use">Koppel</button>
        <p class="fine">De koppelcode vind je thuis in de webapp ▸ iPhones ▸ jouw naam.</p>`;
    }
    $main.innerHTML = `<div class="welcome"><img class="app-ico" src="icons/icon-192.png" alt="">
      <h1>${fromLink ? "Gekoppeld" : "Welkom bij<br>Stata Clock"}</h1>
      ${features.map(([ico, t, s]) => `<div class="feature">${ico}<div><b>${t}</b><span>${s}</span></div></div>`).join("")}
      <div class="grow"></div>${actions}</div>`;
    const copy = document.getElementById("copy");
    if (copy) copy.onclick = () => copyCode();
    const go = document.getElementById("go");
    if (go) go.onclick = () => start();
    const useCode = (text) => {
      try {
        cfg = parseCode(text);
        localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
        toast("Gekoppeld");
        start();
      } catch (e) { toast("Ongeldige koppelcode", true); }
    };
    const paste = document.getElementById("paste");
    if (paste) paste.onclick = async () => {
      try { useCode(await navigator.clipboard.readText()); }
      catch (e) { toast("Plak de code in het tekstvak", true); }
    };
    const use = document.getElementById("use");
    if (use) use.onclick = () => useCode(document.getElementById("code").value);
  }

  // ---------------------------------------------------------------- start
  function start() {
    $tabs.hidden = false;
    transport = window.SCTransport.create(cfg, (s) => {
      const changed = !state || JSON.stringify([state.settings, state.people, state.clock]) !==
                                JSON.stringify([s.settings, s.people, s.clock]);
      state = s;
      if (!changed) { setConn(connKind, connText); return; }
      // Niet hertekenen terwijl iemand een tijd invult (anders sluit de kiezer).
      const ae = document.activeElement;
      const typing = ae && ae.tagName === "INPUT" && ae.type === "time";
      if (!typing && !Object.keys(pendingNum).length) render();
      else if (sheetPerson) renderSheet();
    }, (kind, text) => { setConn(kind, text); if (!state) render(); });
    transport.start();
    render();
    setInterval(() => setConn(connKind, connText), 30000);
  }

  function boot() {
    if ("serviceWorker" in navigator && location.protocol === "https:") {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    }
    const m = location.hash.match(/setup=([A-Za-z0-9_\-]+)/);
    if (m) {
      history.replaceState(null, "", location.pathname + location.search);   // geheim uit de adresbalk
      try {
        cfg = parseCode(m[1]);
        localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
        if (cfg.dev || standalone()) return start();
        return welcome(cfg);
      } catch (e) {
        toast("Ongeldige koppellink", true);
      }
    }
    try { cfg = JSON.parse(localStorage.getItem(CFG_KEY) || "null"); } catch (e) { cfg = null; }
    if (cfg) start(); else welcome(null);
  }

  boot();
})();
