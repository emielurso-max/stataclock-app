/* Stata Clock gezinsapp, stijl "Berk" (1.8): Klok, Gezin, Ik. Beheer (instellingen, locaties, iPhones,
   kalibratie, systeem) zit onder Ik. Eén symbooltaal: de gravure van de plaat (face.js). */
(function () {
  "use strict";
  const VERSION = "1.8.0";
  const CFG_KEY = "stataclock.cfg";
  const F = window.SCFace;
  const DURATIONS = [[1, "1 u"], [2, "2 u"], [4, "4 u"], [8, "8 u"], [24, "1 d"], [72, "3 d"]];
  const STALE_S = 11 * 60;                 // de klok publiceert minstens elke 5 min
  // Statusgroep: gewone plek (neutraal), onderweg (blauw), aandacht (rood). Altijd symbool + woord.
  const GROUP = (s) => ["transit", "airport", "abroad"].includes(s) ? "go" : ["hospital", "lost"].includes(s) ? "alert" : "place";
  // Tandwiel zoals het iOS-symbool voor Instellingen (8 tanden).
  function gear() {
    const pt = (deg, r) => { const a = (deg - 90) * Math.PI / 180; return (14 + r * Math.cos(a)).toFixed(2) + " " + (14 + r * Math.sin(a)).toFixed(2); };
    let d = "";
    for (let i = 0; i < 8; i++) {
      const a = i * 45;
      d += (i ? " L" : "M") + pt(a - 15, 8.4) + " L" + pt(a - 8, 11) + " L" + pt(a + 8, 11) + " L" + pt(a + 15, 8.4);
    }
    return d + " Z";
  }
  const TABS = [
    ["klok", "Klok", '<rect x="4" y="4" width="20" height="20" rx="5.5"/><path d="M14 14V8.5M14 14l4.6 2.7"/>'],
    ["gezin", "Gezin", '<circle cx="10.5" cy="9.5" r="3.6"/><path d="M3.5 22c.4-4 3.3-6.3 7-6.3s6.6 2.3 7 6.3"/><circle cx="19.3" cy="10.6" r="2.8"/><path d="M18.6 15.8c3.1-.1 5.5 1.9 5.9 5.4"/>'],
    ["ik", "Ik", '<circle cx="14" cy="14" r="10.5"/><circle cx="14" cy="11.5" r="3.6"/><path d="M7.4 21.8c1.4-2.6 3.9-3.9 6.6-3.9s5.2 1.3 6.6 3.9"/>'],
  ];
  const UI = {
    chev: '<svg class="chev" viewBox="0 0 8 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 1.5 7 7l-5.5 5.5"/></svg>',
    check: '<svg class="check" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 8.6 6 12.4 14 3.6"/></svg>',
    ok: '<svg viewBox="0 0 20 20" fill="currentColor"><circle cx="10" cy="10" r="10"/><path d="M5.6 10.3 8.6 13.2 14.4 7" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    err: '<svg viewBox="0 0 20 20" fill="currentColor"><circle cx="10" cy="10" r="10"/><path d="M10 5.5v5.5" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><circle cx="10" cy="14.4" r="1.3" fill="#fff"/></svg>',
    moon: '<svg viewBox="0 0 20 20" fill="currentColor"><path d="M15.6 12.6A6.6 6.6 0 0 1 7.4 4.4a6.6 6.6 0 1 0 8.2 8.2Z"/></svg>',
    play: '<svg viewBox="0 0 20 20" fill="currentColor"><path d="M6 4.2v11.6L15.6 10Z"/></svg>',
    wrench: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="10" cy="10" r="6.2"/><circle cx="10" cy="10" r="1.3" fill="currentColor" stroke="none"/><path d="M10 1.8v3M10 15.2v3M1.8 10h3M15.2 10h3"/></svg>',
    pin: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M10 18.2s-5.6-5.4-5.6-9.6a5.6 5.6 0 0 1 11.2 0c0 4.2-5.6 9.6-5.6 9.6Z"/><circle cx="10" cy="8.6" r="2"/></svg>',
    flask: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M8 3h4M8.6 3v5L4 16a1.2 1.2 0 0 0 1 1.8h10A1.2 1.2 0 0 0 16 16l-4.6-8V3"/></svg>',
    phone: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="5.5" y="2" width="9" height="16" rx="2.2"/><path d="M8.6 15h2.8" stroke-linecap="round"/></svg>',
    gear: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="' + gear() + '"/><circle cx="14" cy="14" r="3.6"/></svg>',
    info: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="10" cy="10" r="7.6"/><path d="M10 9v5"/><circle cx="10" cy="6.4" r=".6" fill="currentColor"/></svg>',
    lock: '<svg viewBox="0 0 34 34" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><rect x="7" y="15" width="20" height="14" rx="3.5"/><path d="M11.5 15v-4a5.5 5.5 0 0 1 11 0v4"/></svg>',
  };
  const ADMIN_PAGES = ["instellingen", "locaties", "kalibratie", "iphones", "logboek"];
  const PARENT = { instellingen: "ik", systeem: "ik", locaties: "ik", kalibratie: "ik", iphones: "ik", logboek: "ik" };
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
  const local = () => !cfg.dev && location.protocol === "http:";
  const standalone = () => window.navigator.standalone === true || window.matchMedia("(display-mode: standalone)").matches;
  const statusOf = (p) => p.status || "lost";
  function statusText(p) {
    if (!p.enabled) return "Wijzer uit";
    if (!p.active) return "Niet ingesteld";
    return F.LABELS[statusOf(p)];
  }
  // Hoe oud is de laatste locatie? De Pi zegt "old" (oranje) of "very_old" (rood).
  const STALE_COLOR = { old: "#ff9500", very_old: "#ff3b30" };
  function staleText(p) {
    if (!p.active || !p.stale) return "";
    return (p.stale === "very_old" ? "Zeer oud" : "Verouderd") + " · " + ago(p.last_update).replace(" geleden", "") + " stil";
  }
  function staleHtml(p) {
    const t = staleText(p);
    return t ? `<span class="stale" style="color:${STALE_COLOR[p.stale]}">${h(t)}</span>` : "";
  }
  const MODES = { "-1": "Stil (volgt niet)", 0: "Handmatig (volgt niet)", 1: "Zuinig", 2: "Onderweg (fijn)" };
  function modeText(p) {
    return p.mode == null ? "—" : (MODES[p.mode] || "Onbekend");
  }
  function sinceText(p) {
    if (p.override) return "Handmatig tot " + when(p.override_until);
    if (!p.since) return p.last_update ? "" : "Nog geen locatie ontvangen";
    return "Sinds " + when(p.since);
  }
  function tile(status, size) {
    return `<span class="sym g-${GROUP(status)}"${size ? ` style="width:${size}px;height:${size}px"` : ""}>${F.iconSvg(status)}</span>`;
  }
  function avatar(p, small) {
    const c = F.COLORS[p.color] || "#888";
    return `<span class="avatar c-${h(p.color)}${small ? " " + (small === true ? "small" : small) : ""}" style="--pc:${c}" aria-hidden="true">${small === true ? "" : h(first(p).charAt(0))}</span>`;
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
    if (state && state.clock && state.clock.mock) return ["sim", "Simulatie"];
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
      `<button data-tab="${id}" class="${tab === id || PARENT[tab] === id ? "on" : ""}" ${admin && !isAdmin() ? "hidden" : ""}>${tabIcon(d)}<span>${label}</span></button>`).join("");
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
    if (ADMIN_PAGES.includes(tab) && !isAdmin()) tab = "klok";
    ({ klok: renderClock, gezin: renderFamily, ik: renderMe, instellingen: renderSettings, systeem: renderSystem,
       locaties: renderPlacesAdmin, kalibratie: renderCalibration, iphones: renderPhones, logboek: renderLog })[tab]();
    if (tab === "ik" || tab === "locaties") loadPlaces(false);
    if (sheetPerson) renderSheet();
  }

  function notices() {
    const c = state.clock || {}, out = [];
    if (c.demo) out.push(["#007aff", UI.play, "Demo bezig", c.demo]);
    if (c.calibrating) out.push(["#ff9500", UI.wrench, "Kalibratie bezig", "De wijzers bewegen niet automatisch."]);
    const old = (state.people || []).filter((p) => p.enabled && p.active && p.stale === "very_old");
    if (old.length) out.push(["#ff3b30", UI.phone, "Oude locaties",
      old.map(first).join(", ") + ": al " + Math.round(state.settings.stale_red_hours) + " uur of langer niets ontvangen. De wijzer kan dus achterlopen."]);
    if (c.night_now) out.push(["#5856d6", UI.moon, "Nachtstand", "De wijzers bewegen weer vanaf " + state.settings.night_end + "."]);
    if (!out.length) return "";
    return section(null, out.map(([col, ico, t, s]) =>
      `<div class="cell notice icon-inset"><span class="tile${col === "#ff3b30" ? " red" : ""}">${ico}</span><div class="body" style="padding:0"><div class="title" style="font-weight:600">${h(t)}</div><div class="sub">${h(s)}</div></div></div>`));
  }

  function personRow(p, sub) {
    const live = p.enabled && p.active;
    const line = live ? `${tile(statusOf(p))}<span>${h(statusText(p))}${sub ? " · " + h(sub.replace(/^Sinds /, "sinds ")) : ""}</span>`
                      : `<span>${h(sub || statusText(p))}</span>`;
    return `<button class="cell person person-inset${p.enabled ? "" : " off"}" data-open="${h(p.person)}">${avatar(p)}
      <div class="body"><div class="title">${h(first(p))}</div><div class="sub status-line">${line}</div>${p.enabled && staleText(p) ? `<div class="sub">${staleHtml(p)}</div>` : ""}</div>
      ${UI.chev}</button>`;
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
      `<div class="section"><div class="section-h big">Gezin</div><div class="list people-grid">${state.people.filter((p) => p.enabled).map((p) =>
        `<button class="mini" data-open="${h(p.person)}">${avatar(p, "md")}${p.active ? tile(statusOf(p)) : ""}<span class="nm">${h(first(p))}</span><span class="st">${h(statusText(p))}</span></button>`).join("")}</div>
        <div class="section-f">Tik op een wijzer om hem uit te lichten, of op een naam voor meer.</div></div>`;
    document.getElementById("facecard").appendChild(faceNode);
    face.update(state, selected);
    bindOpen($main);
  }

  function renderFamily() {
    $main.innerHTML = header("Gezin") + notices() +
      section(null, state.people.map((p) => personRow(p,
        !p.enabled ? "Wijzer is uitgezet" : !p.active ? "iPhone nog niet ingesteld" :
        sinceText(p))),
        "Alleen statussen worden gedeeld. Er wordt geen locatiegeschiedenis bewaard.");
    bindOpen($main);
  }

  function statusPicker(pick, prefix) {
    return statusGrid(F.SECTORS.slice().reverse(), pick.status, prefix);
  }

  function renderMe() {
    const p = me();
    let html = header("Ik") + notices();
    if (!p) { $main.innerHTML = html + section(null, [valueCell("Onbekende gebruiker", "")]); return; }
    if (!p.active) {
      $main.innerHTML = html + section(null, [`<div class="hero">${avatar(p)}<h2>${h(first(p))}</h2><p>Je iPhone stuurt nog geen locatie.</p></div>`],
        "Vraag Thomas om OwnTracks op je iPhone in te stellen.") + myPlacesSections() + manageSection();
      bindPlaces($main);
      bindManage($main);
      return;
    }
    if (mine.status === null) mine.status = p.override || null;
    html += section(null, [heroCell(p)]) +
      myPlacesSections() +
      phoneUpdateSection(p) +
      `<div class="section"><div class="section-h">Status even zelf kiezen</div>${statusPicker(mine, "mine")}</div>` +
      `<div class="section"><div class="section-h">Hoe lang</div>${segmented("mine", mine.hours)}
        <div class="section-f">Daarna gaat je status vanzelf terug naar automatisch.</div></div>
       <div class="section"><button class="btn" id="setmine" ${mine.status ? "" : "disabled"}>Zet mijn status</button>
       ${p.override ? `<button class="btn plain" id="automine">Terug naar automatisch</button>` : ""}</div>` +
      phoneChecklist() + manageSection();
    $main.innerHTML = html;
    bindManage($main);
    bindPlaces($main);
    bindPhoneUpdate($main);
    for (const b of $main.querySelectorAll("[data-mine]")) b.onclick = () => { mine.status = b.dataset.mine; renderMe(); };
    bindSeg($main, "mine", (v) => { mine.hours = v; renderMe(); });
    document.getElementById("setmine").onclick = () => send("override", { status: mine.status, hours: mine.hours }, "Je status is bewaard");
    const a = document.getElementById("automine");
    if (a) a.onclick = async () => { if (await send("override", { status: "auto" }, "Terug naar automatisch")) mine.status = null; };
  }

  // Eigen iPhone bijwerken (v1.7): nieuwe OwnTracks-instellingen en de hartslag-Opdracht.
  // Gegevens vooraf ophalen: iOS laat kopiëren en app-links alleen toe meteen na een tik.
  let myPhone = null, myPhoneBusy = false;
  async function loadMyPhone() {
    if (myPhone || myPhoneBusy) return;
    myPhoneBusy = true;
    try {
      const ack = await transport.send("my_phone", {});
      myPhone = ack.ok ? ack.data : { error: ack.msg };
      if (tab === "ik") render();
    } catch (e) { /* geen verbinding: later opnieuw */ }
    myPhoneBusy = false;
  }
  function phoneUpdateSection(p) {
    if (!myPhone) { loadMyPhone(); }
    if (myPhone && myPhone.error) return "";
    const done = p.updated;
    const rows = [
      `<div class="cell notice icon-inset"><span class="tile">${done ? UI.check : UI.phone}</span><div class="body" style="padding:0"><div class="title" style="font-weight:600">${done ? "OwnTracks is bijgewerkt" : "OwnTracks bijwerken"}</div><div class="sub">${done ? "Je iPhone volgt fijn onderweg en zuinig als je stilstaat." : "Tik hieronder en kies Open in OwnTracks. Daarna volgt je iPhone fijn onderweg en zuinig als je stilstaat."}</div></div></div>`,
      `<button class="cell action" id="ot_update" ${myPhone ? "" : "disabled"}>${myPhone ? (done ? "OwnTracks opnieuw instellen" : "Werk OwnTracks bij") : "Even laden…"}</button>`,
    ];
    if (myPhone && myPhone.heartbeat && p.updated) {
      rows.push(`<div class="cell notice icon-inset"><span class="tile">${UI.ok}</span><div class="body" style="padding:0"><div class="title" style="font-weight:600">Hartslag</div><div class="sub">${p.heartbeat ? "Laatste hartslag " + ago(p.heartbeat) + "." : "Installeer de Opdracht \"Klok-hartslag\" en plak deze code als ze erom vraagt."}</div></div></div>`);
      if (myPhone.shortcut) rows.push(`<a class="cell action" href="${h(myPhone.shortcut)}">Installeer de Opdracht</a>`);
      rows.push(`<button class="cell action" id="hb_copy">Kopieer hartslagcode</button>`);
    }
    return section("Je iPhone", rows, "Deze code is geheim: niet doorsturen of screenshotten.");
  }
  function bindPhoneUpdate(root) {
    const u = root.querySelector("#ot_update");
    if (u) u.onclick = () => { if (myPhone) location.href = myPhone.owntracks; };
    const c = root.querySelector("#hb_copy");
    if (c) c.onclick = async () => {
      try { await navigator.clipboard.writeText(myPhone.heartbeat); toast("Code gekopieerd"); }
      catch (e) { toast("Kopiëren lukt niet", true); }
    };
  }

  function phoneChecklist() {
    const rows = [
      ["#007aff", "Locatie", "Instellingen ▸ OwnTracks ▸ Locatie: Altijd, en Nauwkeurige locatie aan"],
      ["#34c759", "Ververs op achtergrond", "Instellingen ▸ OwnTracks ▸ Ververs op achtergrond: aan"],
      ["#ff9500", "Niet wegvegen", "Veeg OwnTracks niet weg uit de app-kiezer"],
      ["#5856d6", "Energiebesparing", "Laat de energiebesparingsmodus niet altijd aan staan"],
    ];
    return section("Je iPhone goed instellen", rows.map(([col, t, s], i) =>
      `<div class="cell notice icon-inset"><span class="tile" style="font-weight:700;font-size:15px">${i + 1}</span><div class="body" style="padding:0"><div class="title">${t}</div><div class="sub">${s}</div></div></div>`),
      "Zo blijft je wijzer kloppen zonder dat je er iets van merkt. Je krijgt nooit meldingen.");
  }

  function heroCell(p) {
    const s = statusOf(p);
    const sub = sinceText(p);
    const st = staleHtml(p);
    return `<div class="hero">${avatar(p, "lg")}<h2>${h(p.name)}</h2><p class="hero-status">${tile(s)}<span>${h(F.LABELS[s])}</span></p><p>${h(sub)}</p>${st ? `<p>${st}</p>` : ""}</div>`;
  }

  // Beheer (alleen beheerder) en Systeem staan onder Ik, zoals Zoek mijn zijn instellingen onder Ik zet.
  function navCell(sub, ico, title, detail) {
    return `<button class="cell icon-inset" data-sub="${sub}"><span class="tile">${ico}</span><div class="body"><div class="title">${h(title)}</div></div>${detail ? `<div class="value">${h(detail)}</div>` : ""}${UI.chev}</button>`;
  }
  function manageSection() {
    const c = state.clock || {};
    const rows = isAdmin() ? [
      navCell("instellingen", UI.gear, "Klokinstellingen", state.settings.night_mode ? "Nachtstand aan" : ""),
      navCell("locaties", UI.pin, "Alle locaties", ""),
      navCell("iphones", UI.phone, "iPhones koppelen", ""),
      navCell("kalibratie", UI.wrench, "Kalibratie", c.calibrating ? "Bezig" : ""),
      navCell("systeem", UI.info, "Systeem en logboek", ""),
    ] : [navCell("systeem", UI.info, "Over deze app", "")];
    return section(isAdmin() ? "Beheer" : null, rows);
  }
  function bindManage(root) {
    for (const b of root.querySelectorAll("[data-sub]")) b.onclick = () => {
      tab = b.dataset.sub; window.scrollTo(0, 0);
      if (tab === "locaties") loadPlaces(true);
      if (tab === "kalibratie") calData = null;
      if (tab === "logboek") logData = null;
      render();
    };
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
    $main.innerHTML = subHeader("Klokinstellingen", "Ik") + notices() +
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
      ], "Een iPhone die stilstaat, stuurt soms urenlang niets. Wie thuis, op het werk of in een andere eigen zone stond, blijft daarom langer staan.") +
      section("Oude locaties", [
        stepperCell("stale_hours", "Oranje na", Math.round(s.stale_hours), "uur zonder bericht"),
        stepperCell("stale_red_hours", "Rood na", Math.round(s.stale_red_hours), "uur zonder bericht"),
      ], "Zo zie je in de app hoe oud een status is. De wijzer zelf verandert hierdoor niet.") +
      section("Wijzers", state.people.map((p) =>
        `<div class="cell person-inset">${avatar(p)}<div class="body"><div class="title">${h(first(p))}</div><div class="sub">Wijzer ${p.hand}</div></div>${sw("hand_" + p.person, p.enabled)}</div>`),
        "Een uitgezette wijzer krijgt nooit meer stroom en mag je fysiek afnemen.") +
      section(null, [
        `<button class="cell action" id="reseat">Wijzers opnieuw plaatsen</button>`,
        state.clock.demo ? `<button class="cell action destructive" id="demo_stop">Stop demo</button>`
                         : `<button class="cell action" id="demo_start">Start demo</button>`,
      ]);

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
                     transit_kmh: [3, 40, "km/u", 1], stale_hours: [1, 48, "uur zonder bericht", 1],
                     stale_red_hours: [2, 96, "uur zonder bericht", 1] };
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
    bindBack("ik");
    document.getElementById("reseat").onclick = () => send("reseat", {}, "Wijzers worden opnieuw geplaatst");
    for (const b of $main.querySelectorAll("[data-sub]")) b.onclick = () => {
      tab = b.dataset.sub; window.scrollTo(0, 0);
      if (tab === "locaties") loadPlaces(true);
      if (tab === "kalibratie") calData = null;
      render();
    };
    const ds = document.getElementById("demo_start");
    if (ds) ds.onclick = () => send("demo", { start: true }, "Demo gestart");
    const de = document.getElementById("demo_stop");
    if (de) de.onclick = () => send("demo", { start: false }, "Demo gestopt");
  }

  function renderSystem() {
    const c = state.clock || {}, hl = c.health || {};
    const fresh = state.ts && Date.now() / 1000 - state.ts <= STALE_S;
    $main.innerHTML = subHeader(isAdmin() ? "Systeem" : "Over deze app", "Ik") + notices() +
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
        valueCell("Versie", VERSION + (cfg.dev ? " (simulatie)" : local() ? " (thuis-wifi)" : "")),
      ]) +
      (isAdmin() ? section("Beheer", [
        local() ? valueCell("Je gebruikt", "Thuis-wifi-versie") :
          `<button class="cell action${c.lan ? "" : " disabled"}" id="lan">Open de thuis-wifi-versie</button>`,
        `<button class="cell" id="logbook"><div class="body"><div class="title">Logboek</div></div>${UI.chev}</button>`,
      ], local() ? "Deze versie praat rechtstreeks met de klok, ook zonder internet." :
        "Werkt ook als internet of de broker uitvalt, zolang je thuis op de wifi zit. Je hoeft er niets voor in te stellen.") : "") +
      section(null, [
        standalone() ? "" : `<button class="cell action" id="copy">Kopieer koppelcode</button>`,
        `<button class="cell action destructive" id="unlink">Ontkoppel dit toestel</button>`,
      ], "De koppelcode bevat je persoonlijke sleutel. Deel hem nooit.");
    bindBack("ik");
    const cp = document.getElementById("copy");
    if (cp) cp.onclick = () => copyCode();
    const lan = document.getElementById("lan");
    if (lan) lan.onclick = () => { if (c.lan && cfg.code) window.open(c.lan + "/app/#setup=" + cfg.code, "_blank"); };
    const lb = document.getElementById("logbook");
    if (lb) lb.onclick = () => { tab = "logboek"; logData = null; window.scrollTo(0, 0); render(); };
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
    sheetPlace = null;
    if (placeMap) { placeMap.remove(); placeMap = null; }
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
      p.active && p.stale ? `<div class="cell"><div class="body"><div class="title">Laatste locatie</div></div><div class="value" style="color:${STALE_COLOR[p.stale]}">${h(ago(p.last_update))}</div></div>`
                          : valueCell("Laatste locatie", p.active ? ago(p.last_update) : "—"),
      valueCell("OwnTracks", p.active ? modeText(p) + (p.updated ? "" : " · oude instellingen") : "—"),
      valueCell("Hartslag", p.active && p.heartbeat ? ago(p.heartbeat) : "—"),
      valueCell("Batterij", p.battery != null ? p.battery + "%" : "—"),
      valueCell("Bron", p.override ? "Handmatig" : (p.reason ? p.reason[0].toUpperCase() + p.reason.slice(1) : "—")),
    ]);
    if (canEdit) {
      html += `<div class="section"><div class="section-h">Status aanpassen</div>${statusPicker(sheetPick, "sp")}</div>` +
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

  // ---------------------------------------------------------------- locaties
  // Elk gezinslid beheert zijn eigen locaties; de beheerder ziet en beheert alles.
  // Coördinaten komen alleen versleuteld in het antwoord voor deze persoon, nooit in de klokstand.
  const MEMBER_LABELS = ["home", "work", "school", "gym", "family", "friends"];
  const ADMIN_LABELS = MEMBER_LABELS.concat(["hospital", "airport"]);
  const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
  const GEOCODE_URL = "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&accept-language=nl&q=";
  let places = null, placesAt = 0, placesBusy = false;
  let sheetPlace = null, placeMap = null;

  async function request(action, fields) {
    try {
      const ack = await transport.send(action, fields);
      if (!ack.ok) toast(ack.msg, true);
      return ack.ok ? ack : null;
    } catch (e) {
      toast(e.message, true);
      return null;
    }
  }
  async function loadPlaces(force) {
    if (placesBusy || (!force && places && Date.now() - placesAt < 60000)) return;
    placesBusy = true;
    const ack = await request("zones", {});
    placesBusy = false;
    if (ack && ack.data) { places = ack.data; placesAt = Date.now(); if (tab === "ik" || tab === "locaties") render(); }
  }
  function placeUpsert(z) {
    if (!places || !z) return;
    const i = places.zones.findIndex((x) => x.id === z.id);
    if (i >= 0) places.zones[i] = z; else places.zones.push(z);
    places.zones.sort((a, b) => a.name.localeCompare(b.name, "nl"));
  }
  const nameOf = (key) => key === "*" ? "Iedereen" : (person(key) ? first(person(key)) : key);
  const radiusText = (r) => r >= 1000 ? (r / 1000).toLocaleString("nl-BE", { maximumFractionDigits: 1 }) + " km" : Math.round(r) + " m";
  function mainLabel(z) {
    if (z.personal) return (z.labels || {})[z.personal] || z.mine;
    return (z.labels || {})["*"] || z.mine || Object.values(z.labels || {})[0];
  }
  function adminSub(z) {
    const parts = [];
    const groups = {};
    for (const [k, v] of Object.entries(z.labels || {})) if (k !== "*") (groups[v] = groups[v] || []).push(nameOf(k));
    if (z.labels && z.labels["*"]) parts.push(F.LABELS[z.labels["*"]]);
    for (const [v, names] of Object.entries(groups)) parts.push((z.personal ? "" : names.join(", ") + ": ") + F.LABELS[v]);
    parts.push(radiusText(z.radius));
    if (z.by) parts.push(nameOf(z.by) + " " + when(z.at));
    return parts.join(" · ");
  }
  function byText(z) {
    if (!z.by) return "Ingesteld door de beheerder";
    return (z.created_by && z.created_by !== z.by ? "Gemaakt door " + nameOf(z.created_by) + ", aangepast door " : "Door ") +
      nameOf(z.by) + " · " + when(z.at);
  }
  function placeRow(z, sub, status) {
    const s = status || z.mine || "out";
    return `<button class="cell icon-inset" data-place="${h(z.id)}">${tile(s)}<div class="body"><div class="title">${h(z.name)}</div>${sub ? `<div class="sub">${h(sub)}</div>` : ""}</div>${UI.chev}</button>`;
  }
  function bindPlaces(root) {
    for (const b of root.querySelectorAll("[data-place]")) b.onclick = () => openPlace(b.dataset.place);
    for (const add of root.querySelectorAll("[data-newplace]")) add.onclick = () => openPlace(null, add.dataset.newplace || null);
  }

  // Deel van het scherm "Ik"
  function myPlacesSections() {
    if (!places) {
      return section("Mijn locaties", [`<div class="cell"><div class="body"><div class="title" style="color:var(--label2)">Locaties laden…</div></div></div>`]);
    }
    const own = places.zones.filter((z) => z.personal === cfg.p);
    // Alleen plekken die voor mij tellen (de beheerder krijgt ze allemaal, maar beheert de rest via Alle locaties).
    // Ziekenhuizen en luchthavens werken vanzelf; die tonen we hier niet.
    const shared = places.zones.filter((z) => z.personal !== cfg.p && z.mine &&
      (z.own_label || !["hospital", "airport"].includes(z.mine)));
    const full = own.length >= places.max_own;
    let html = section("Mijn locaties",
      own.map((z) => placeRow(z, F.LABELS[z.mine] + " · " + radiusText(z.radius)))
        .concat([`<button class="cell action${full ? " disabled" : ""}" data-newplace="">Locatie toevoegen</button>`]),
      full ? `Je hebt het maximum van ${places.max_own} locaties bereikt.` :
        "Bijvoorbeeld het zwembad als Sport. Alleen jij en de beheerder zien je locaties; de rest van het gezin ziet enkel je status.");
    if (shared.length || isAdmin()) {
      const rows = shared.map((z) =>
        placeRow(z, z.own_label ? "Voor jou: " + F.LABELS[z.own_label] : F.LABELS[z.mine], z.mine));
      if (isAdmin()) rows.push(`<button class="cell action" data-newplace="*">Gedeelde plek toevoegen</button>`);
      html += section("Gedeelde plekken", rows, isAdmin() ?
        "Een gedeelde plek telt voor het hele gezin of voor wie je kiest. Elke plek kan je openen om de status te zien of aan te passen." :
        "Je kan kiezen wat een gedeelde plek voor jou betekent. De plek zelf past de beheerder aan.");
    }
    return html;
  }

  // Beheerder: alle locaties, per persoon
  function renderPlacesAdmin() {
    let html = subHeader("Locaties");
    if (!places) {
      $main.innerHTML = html + section(null, [`<div class="cell"><div class="body"><div class="title" style="color:var(--label2)">Laden…</div></div></div>`]);
    } else {
      const auto = (z) => ["hospital", "airport"].includes((z.labels || {})["*"]);
      const shared = places.zones.filter((z) => !z.personal && !auto(z));
      const special = places.zones.filter((z) => !z.personal && auto(z));
      html += section(null, [`<button class="cell action" data-newplace="*">Nieuwe gedeelde plek</button>`]);
      html += section("Gedeeld", shared.map((z) => placeRow(z, adminSub(z), mainLabel(z))));
      for (const p of state.people) {
        const own = places.zones.filter((z) => z.personal === p.person);
        html += section(first(p) + " · " + own.length + "/" + places.max_own,
          own.map((z) => placeRow(z, adminSub(z), mainLabel(z)))
            .concat([`<button class="cell action" data-newplace="${h(p.person)}">Locatie voor ${h(first(p))}</button>`]));
      }
      if (special.length) html += section("Ziekenhuizen en luchthavens", special.map((z) => placeRow(z, adminSub(z), mainLabel(z))),
        "Daarnaast kent de klok alle Belgische ziekenhuizen en luchthavens automatisch.");
      $main.innerHTML = html;
    }
    bindBack();
    bindPlaces($main);
    for (const b of $main.querySelectorAll("[data-newplace]")) b.onclick = () => openPlace(null, b.dataset.newplace);
  }

  // ---------------------------------------------------------------- blad: één locatie
  function openPlace(id, forWho) {
    const z = id ? places.zones.find((x) => x.id === id) : null;
    if (id && !z) return;
    if (z && !z.editable) return openSharedLabel(z);
    const home = places && places.zones.find((x) => mainLabel(x) === "home");
    if (!z && !forWho) forWho = cfg.p;
    const labels = z ? Object.assign({}, z.labels || {}) : forWho === "*" ? { "*": "" } : { [forWho]: "" };
    sheetPlace = Object.assign({
      kind: "edit", id: z ? z.id : null, name: z ? z.name : "",
      lat: z ? z.lat : null, lon: z ? z.lon : null, radius: z ? z.radius : 100,
      status: z ? z.mine : null, by: z ? byText(z) : "",
      forWho: z ? (z.personal || "*") : forWho,
      center: z ? [z.lat, z.lon] : home ? [home.lat, home.lon] : [50.85, 4.35],
      zoom: z ? 16 : home ? 12 : 8,
    }, splitLabels(labels));
    showSheet();
  }
  // Labels van de klok ({"*": status, persoon: status}) <-> wat het blad toont:
  // één hoofdstatus, "iedereen" aan/uit en per persoon "" (zoals hoofdstatus of telt niet), "=" (ja) of een eigen status.
  function splitLabels(labels) {
    const L = labels || {};
    const everyone = "*" in L;
    let main = L["*"] || null;
    if (!everyone) {
      const cnt = {};
      for (const v of Object.values(L)) if (v) cnt[v] = (cnt[v] || 0) + 1;
      main = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0] || null;
    }
    const per = {};
    for (const p of state.people) {
      const k = p.person;
      per[k] = !(k in L) ? "" : (!L[k] || L[k] === main) ? (everyone ? "" : "=") : L[k];
    }
    return { main, everyone, per };
  }
  function joinLabels(sp) {
    const out = {};
    if (sp.everyone) out["*"] = sp.main;
    for (const [k, v] of Object.entries(sp.per)) {
      if (v === "=") out[k] = sp.main; else if (v) out[k] = v;
    }
    return out;
  }
  function effective(sp, k) {
    const v = sp.per[k];
    return v === "=" ? sp.main : v ? v : sp.everyone ? sp.main : null;
  }
  function statusGrid(list, current, attr) {
    return `<div class="status-grid">${list.map((s) =>
      `<button data-${attr}="${s}" class="${current === s ? "on" : ""}">${tile(s)}<span>${F.LABELS[s]}</span></button>`).join("")}</div>`;
  }
  function whoRows(sp) {
    const rows = [`<div class="cell"><div class="body"><div class="title">Iedereen</div><div class="sub">${sp.everyone ? "Telt voor het hele gezin" : "Alleen voor wie je hieronder kiest"}</div></div>${sw("peveryone", sp.everyone)}</div>`];
    for (const p of state.people) {
      const k = p.person, v = sp.per[k], eff = effective(sp, k);
      const sub = v && v !== "=" ? "Eigen status" : sp.everyone ? "Zoals iedereen" : v === "=" ? "Telt mee" : "Telt niet";
      const opts = (sp.everyone ? [["", "Zoals iedereen" + (sp.main ? " (" + F.LABELS[sp.main] + ")" : "")]]
        : [["", "Telt niet"], ["=", "Ja" + (sp.main ? ", " + F.LABELS[sp.main] : "")]])
        .concat(ADMIN_LABELS.filter((s) => s !== sp.main).map((s) => [s, "Eigen: " + F.LABELS[s]]));
      rows.push(`<div class="cell person-inset">${avatar(p)}<div class="body"><div class="title">${h(first(p))}</div><div class="sub">${sub}</div></div>
        <label class="pick">${eff ? tile(eff) + "<span>" + F.LABELS[eff] + "</span>" : "<span>—</span>"}${UI.chev}
        <select data-who="${h(k)}" aria-label="Status voor ${h(first(p))}">${opts.map(([val, l]) =>
          `<option value="${val}" ${v === val ? "selected" : ""}>${h(l)}</option>`).join("")}</select></label></div>`);
    }
    return rows;
  }
  function renderWho() {
    const box = document.getElementById("pwho");
    if (!box) return;
    box.innerHTML = whoRows(sheetPlace).join("");
    bindWho();
  }
  function bindWho() {
    const sp = sheetPlace;
    const ev = document.getElementById("peveryone");
    if (ev) ev.onchange = () => {
      sp.everyone = ev.checked;
      for (const k of Object.keys(sp.per)) {
        if (sp.everyone && sp.per[k] === "=") sp.per[k] = "";
        else if (!sp.everyone && sp.per[k] === "") sp.per[k] = "=";
      }
      renderWho();
    };
    for (const sel of $sheet.querySelectorAll("[data-who]")) sel.onchange = () => {
      sp.per[sel.dataset.who] = sel.value;
      renderWho();
    };
  }

  function openSharedLabel(z) {
    sheetPlace = { kind: "label", id: z.id, name: z.name, pick: z.own_label || "auto", base: z };
    showSheet();
  }
  function showSheet() {
    renderPlaceSheet();
    $backdrop.classList.add("on");
    requestAnimationFrame(() => $sheet.classList.add("on"));
  }

  function renderPlaceSheet() {
    const sp = sheetPlace;
    if (sp.kind === "label") return renderLabelSheet();
    if (sp.kind === "iphone") return renderPhoneSheet();
    const admin = isAdmin();
    const title = sp.id ? "Locatie" : !admin ? "Nieuwe locatie" : sp.forWho === "*" ? "Nieuwe gedeelde plek" :
      "Nieuwe locatie voor " + (person(sp.forWho) ? first(person(sp.forWho)) : sp.forWho);
    let html = `<div class="grabber"></div><div class="sheet-bar"><button class="left" id="pcancel">Annuleer</button><b>${h(title)}</b><button id="psave">Bewaar</button></div><div class="sheet-body">`;
    html += section(null, [`<div class="cell"><input class="text" id="pname" maxlength="40" placeholder="Naam, bv. Zwembad" value="${h(sp.name)}" autocomplete="off"></div>`]);
    html += admin
      ? `<div class="section"><div class="section-h">Status op de klok</div>${statusGrid(ADMIN_LABELS, sp.main, "pmain")}
          <div class="section-f">Hier springt de wijzer naartoe als iemand op deze plek is. Per persoon kan je hieronder iets anders kiezen.</div></div>`
      : `<div class="section"><div class="section-h">Wat is deze plek voor jou?</div>${statusGrid(MEMBER_LABELS, sp.status, "pst")}
          <div class="section-f">Hier springt jouw wijzer naartoe als je op deze plek bent.</div></div>`;
    const gps = window.isSecureContext && "geolocation" in navigator;
    html += section("Plek", [
      `<div class="map-wrap"><div id="pmap"></div>${sp.lat == null ? `<div class="map-hint">Tik op de kaart of zoek een adres</div>` : ""}</div>`,
      gps ? `<button class="cell action" id="phere">Gebruik mijn huidige locatie</button>` : "",
      `<div class="cell"><input class="text" id="pq" type="search" enterkeyhint="search" placeholder="Zoek een adres" autocomplete="off"><button class="mini" id="pfind">Zoek</button></div>`,
      `<div id="presults"></div>`,
    ], "Sleep de speld om bij te stellen. Zoeken loopt via OpenStreetMap; je locatie wordt nergens bewaard.");
    html += `<div class="section"><div class="section-h">Straal</div><div class="list"><div class="cell"><input type="range" id="prad" min="30" max="${admin ? 5000 : 1000}" step="10" value="${Math.round(sp.radius)}"><div class="value" id="pradv" style="min-width:56px;justify-content:flex-end">${radiusText(sp.radius)}</div></div></div>
      <div class="section-f">Groot genoeg voor het hele gebouw of terrein. Meestal is 100 m goed.</div></div>`;
    if (admin) {
      html += `<div class="section"><div class="section-h">Voor wie</div><div class="list" id="pwho">${whoRows(sp).join("")}</div>
        <div class="section-f">Rechts zie je per persoon welke status deze plek geeft. Tik erop om voor één persoon iets anders te kiezen.</div></div>`;
    }
    if (sp.by) html += `<div class="section-f" style="margin:-20px 32px 30px">${h(sp.by)}</div>`;
    if (sp.id) html += `<div class="section"><div class="list"><button class="cell action destructive center" id="pdel">Verwijder locatie</button></div></div>`;
    $sheet.innerHTML = html + "</div>";
    bindPlaceSheet();
  }

  function bindPlaceSheet() {
    const sp = sheetPlace;
    document.getElementById("pcancel").onclick = closeSheet;
    document.getElementById("pname").oninput = (e) => { sp.name = e.target.value; };
    for (const b of $sheet.querySelectorAll("[data-pst]")) b.onclick = () => {
      sp.status = b.dataset.pst;
      for (const c of $sheet.querySelectorAll("[data-pst]")) c.classList.toggle("on", c === b);
    };
    for (const b of $sheet.querySelectorAll("[data-pmain]")) b.onclick = () => {
      sp.main = b.dataset.pmain;
      for (const k of Object.keys(sp.per)) if (sp.per[k] === sp.main) sp.per[k] = sp.everyone ? "" : "=";
      for (const c of $sheet.querySelectorAll("[data-pmain]")) c.classList.toggle("on", c === b);
      renderWho();
    };
    bindWho();
    const rad = document.getElementById("prad");
    rad.oninput = () => { sp.radius = Number(rad.value); document.getElementById("pradv").textContent = radiusText(sp.radius); drawPin(false); };
    const here = document.getElementById("phere");
    if (here) here.onclick = () => {
      here.textContent = "Locatie zoeken…";
      navigator.geolocation.getCurrentPosition((pos) => {
        here.textContent = "Gebruik mijn huidige locatie";
        setPin(pos.coords.latitude, pos.coords.longitude, true);
      }, () => { here.textContent = "Gebruik mijn huidige locatie"; toast("Locatie niet beschikbaar", true); },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
    };
    const q = document.getElementById("pq");
    const find = () => geocode(q.value);
    document.getElementById("pfind").onclick = find;
    q.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); q.blur(); find(); } };
    document.getElementById("psave").onclick = savePlace;
    const del = document.getElementById("pdel");
    if (del) del.onclick = async () => {
      if (!confirm("‘" + sp.name + "’ verwijderen?")) return;
      const ack = await request("zone_delete", { zid: sp.id });
      if (!ack) return;
      places.zones = places.zones.filter((z) => z.id !== sp.id);
      toast("Locatie verwijderd");
      closeSheet(); render();
    };
    setTimeout(initMap, 450);             // na de schuifanimatie, anders klopt de kaartgrootte niet
  }

  function initMap() {
    const sp = sheetPlace, el = document.getElementById("pmap");
    if (!sp || !el || !window.L) return;
    placeMap = L.map(el, { zoomControl: false, attributionControl: true }).setView(sp.lat != null ? [sp.lat, sp.lon] : sp.center, sp.zoom);
    L.tileLayer(TILE_URL, { maxZoom: 19, referrerPolicy: "origin",
      attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(placeMap);
    placeMap.attributionControl.setPrefix(false);
    placeMap.on("click", (e) => setPin(e.latlng.lat, e.latlng.lng, false));
    drawPin(sp.lat != null);
  }
  function setPin(lat, lon, fly) {
    sheetPlace.lat = Math.round(lat * 1e6) / 1e6;
    sheetPlace.lon = Math.round(lon * 1e6) / 1e6;
    const hint = $sheet.querySelector(".map-hint");
    if (hint) hint.remove();
    drawPin(fly);
    $sheet.scrollTop = 0;                     // focus/zoeken mag het blad zelf niet verschuiven
  }
  function drawPin(fly) {
    const sp = sheetPlace;
    if (!placeMap || sp.lat == null) return;
    const ll = [sp.lat, sp.lon];
    if (!sp.marker) {
      sp.circle = L.circle(ll, { radius: sp.radius, color: "#007aff", weight: 2, fillOpacity: 0.15 }).addTo(placeMap);
      sp.marker = L.marker(ll, { draggable: true, autoPan: true,
        icon: L.divIcon({ className: "pin", html: "<i></i>", iconSize: [26, 34], iconAnchor: [13, 32] }) }).addTo(placeMap);
      sp.marker.on("drag", (e) => sp.circle.setLatLng(e.target.getLatLng()));
      sp.marker.on("dragend", (e) => { const p = e.target.getLatLng(); setPin(p.lat, p.lng, false); });
    } else {
      sp.marker.setLatLng(ll);
      sp.circle.setLatLng(ll);
    }
    sp.circle.setRadius(sp.radius);
    placeMap.invalidateSize();
    if (fly) placeMap.fitBounds(sp.circle.getBounds(), { padding: [30, 30], maxZoom: 17 });
  }

  async function geocode(text) {
    const box = document.getElementById("presults");
    text = (text || "").trim();
    if (text.length < 3) { toast("Typ een adres of plaats", true); return; }
    box.innerHTML = `<div class="cell"><div class="body"><div class="title" style="color:var(--label2)">Zoeken…</div></div></div>`;
    try {
      const r = await fetch(GEOCODE_URL + encodeURIComponent(text), { referrerPolicy: "origin", headers: { Accept: "application/json" } });
      if (!r.ok) throw new Error(r.status);
      const list = await r.json();
      if (!list.length) { box.innerHTML = `<div class="cell"><div class="body"><div class="title" style="color:var(--label2)">Niets gevonden</div></div></div>`; return; }
      box.innerHTML = list.map((x, i) => {
        const parts = String(x.display_name).split(", ");
        return `<button class="cell" data-res="${i}"><div class="body"><div class="title">${h(parts[0])}</div><div class="sub">${h(parts.slice(1, 4).join(", "))}</div></div></button>`;
      }).join("");
      for (const b of box.querySelectorAll("[data-res]")) b.onclick = () => {
        const x = list[Number(b.dataset.res)];
        if (!sheetPlace.name) { sheetPlace.name = String(x.name || x.display_name.split(",")[0]).slice(0, 40); document.getElementById("pname").value = sheetPlace.name; }
        box.innerHTML = "";
        setPin(Number(x.lat), Number(x.lon), true);
      };
    } catch (e) {
      box.innerHTML = "";
      toast("Zoeken lukt nu niet", true);
    }
  }

  async function savePlace() {
    const sp = sheetPlace;
    sp.name = (sp.name || "").trim();
    if (!sp.name) return toast("Geef de locatie een naam", true);
    if (sp.lat == null) return toast("Kies eerst een plek op de kaart", true);
    const fields = { name: sp.name, lat: sp.lat, lon: sp.lon, radius: sp.radius };
    if (sp.id) fields.zid = sp.id;
    if (isAdmin()) {
      const usesMain = sp.everyone || Object.values(sp.per).includes("=");
      if (usesMain && !sp.main) return toast("Kies eerst de status op de klok", true);
      const labels = joinLabels(sp);
      if (!Object.keys(labels).length) return toast("Kies voor wie deze locatie telt", true);
      fields.labels = labels;
    } else {
      if (!sp.status) return toast("Kies wat deze plek voor je is", true);
      fields.status = sp.status;
    }
    const ack = await request("zone_save", fields);
    if (!ack) return;
    placeUpsert(ack.data && ack.data.zone);
    toast("Locatie bewaard");
    closeSheet(); render();
  }

  function renderLabelSheet() {
    const sp = sheetPlace, z = sp.base;
    const deflt = z.default || (z.own_label ? null : z.mine);
    let html = `<div class="grabber"></div><div class="sheet-bar"><span style="min-width:60px"></span><b>${h(z.name)}</b><button id="ldone">Klaar</button></div><div class="sheet-body">`;
    html += section(null, [`<div class="hero">${z.mine ? tile(z.mine, 64) : `<span class="sym g-place" style="width:64px;height:64px"></span>`}<h2>${h(z.name)}</h2><p>Gedeelde plek · ${radiusText(z.radius)}</p></div>`]);
    html += section("Wat is deze plek voor jou?",
      [`<button class="cell" data-lst="auto"><div class="body"><div class="title">Standaard${deflt ? " (" + F.LABELS[deflt] + ")" : ""}</div></div>${sp.pick === "auto" ? UI.check : ""}</button>`]
        .concat(MEMBER_LABELS.map((s) => `<button class="cell icon-inset" data-lst="${s}">${tile(s)}<div class="body"><div class="title">${F.LABELS[s]}</div></div>${sp.pick === s ? UI.check : ""}</button>`)),
      "Alleen voor jou. Voor de anderen verandert er niets.");
    $sheet.innerHTML = html + "</div>";
    document.getElementById("ldone").onclick = closeSheet;
    for (const b of $sheet.querySelectorAll("[data-lst]")) b.onclick = async () => {
      const pick = b.dataset.lst;
      if (pick === sp.pick) return;
      const ack = await request("zone_label", { zid: z.id, status: pick });
      if (!ack) return;
      placeUpsert(ack.data && ack.data.zone);
      sp.pick = pick; sp.base = places.zones.find((x) => x.id === z.id) || z;
      toast("Bewaard");
      renderLabelSheet(); render();
    };
  }

  // ---------------------------------------------------------------- beheer: subpagina's
  let calData = null, calBusy = false;
  const calPending = {};
  function subHeader(title, back) {
    $navTitle.textContent = title;
    return `<button class="back" id="back">${UI.chev}<span>${h(back || "Ik")}</span></button>` + header(title);
  }
  function bindBack(to) {
    document.getElementById("back").onclick = () => { tab = to || "ik"; window.scrollTo(0, 0); render(); };
  }
  function loading(text) {
    return section(null, [`<div class="cell"><div class="body"><div class="title" style="color:var(--label2)">${h(text || "Laden…")}</div></div></div>`]);
  }

  // Kalibratie: stops doorlopen en per wijzer bijstellen. De klok bewaakt alle grenzen.
  async function calSend(fields, okMsg) {
    if (calBusy) return;
    calBusy = true;
    const ack = await request("calibration", fields);
    calBusy = false;
    if (ack) { calData = ack.data; if (okMsg) toast(okMsg); }
    if (tab === "kalibratie") render();
  }
  const fmtDeg = (x) => Number(x).toLocaleString("nl-BE", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "°";
  function openAutoCal() {
    window.SCAutoCal.open({
      dev: !!cfg.dev,
      send: async (op, fields) => {
        const ack = await transport.send("calibration", Object.assign({ op }, fields || {}));
        if (!ack.ok) throw new Error(ack.msg);
        return ack.data;
      },
      fetchServos: async () => (await fetch("dev/servos", { cache: "no-store" })).json(),
      handName: (hd) => { const p = state.people.find((x) => x.hand === hd); return p ? first(p) : "Wijzer " + hd; },
      onClose: () => { calData = null; if (tab === "kalibratie") render(); },
    });
  }
  function stopName(k) {
    return k === 0 ? "Vermist" : k === calData.stops - 1 ? "Thuis" : String(k);
  }
  function renderCalibration() {
    let html = subHeader("Kalibratie") + notices();
    const on = !!state.clock.calibrating;
    if (!on) {
      const camOk = cfg.dev || window.isSecureContext;
      const last = calData && calData.last_auto;
      const lastCell = last && !last.undone ? [`<div class="cell"><div class="body"><div class="title">Laatste automatische kalibratie</div><div class="sub">${h(when(last.at))}${last.before != null ? " · " + fmtDeg(last.before) + " → " + fmtDeg(last.after) : ""}</div></div></div>`,
        `<button class="cell action" id="calundo" style="color:var(--red)">Terugzetten naar vóór die kalibratie</button>`] : [];
      $main.innerHTML = html + section(null, [`<div class="cell notice icon-inset"><span class="tile">${UI.wrench}</span><div class="body" style="padding:0"><div class="title">Automatisch met de camera</div><div class="sub">Zet je iPhone stil voor de klok (tegen iets aan of op een statief), met de hele klok in beeld. Staat de contour 3 seconden stil, dan start alles vanzelf. Duurt ongeveer 10 minuten; je hoeft niets te doen.</div></div></div>`].concat(lastCell),
        camOk ? "Alleen bewaard als het beter is dan voordien. Valt je iPhone weg, dan zet de klok zelf de oude kalibratie terug."
              : "De camera werkt alleen in de online app (niet in de thuis-wifi-versie).") +
        `<div class="section"><button class="btn" id="calauto" ${camOk ? "" : "disabled"}>Automatisch kalibreren</button></div>` +
        section(null, [`<div class="cell notice icon-inset"><span class="tile">${UI.wrench}</span><div class="body" style="padding:0"><div class="title">Zelf bijstellen</div><div class="sub">In de kalibratiemodus volgen de wijzers hun status niet. Je stapt zelf door 14 stops en zet elke wijzer precies op zijn icoon.</div></div></div>`],
        "Bij het starten maakt de klok eerst een back-up van de kalibratie.") +
        `<div class="section"><button class="btn gray" id="calstart">Kalibratiemodus starten</button></div>`;
      bindBack();
      document.getElementById("calstart").onclick = () => calSend({ op: "start" }, "Kalibratiemodus aan");
      document.getElementById("calauto").onclick = openAutoCal;
      const undo = document.getElementById("calundo");
      if (undo) undo.onclick = () => calSend({ op: "auto_undo" }, "Oude kalibratie teruggezet");
      if (!calData && !calBusy) calSend({ op: "status" });
      return;
    }
    if (!calData || calData.stop == null) {
      $main.innerHTML = html + loading();
      bindBack();
      if (!calBusy) calSend({ op: "status" });
      return;
    }
    const moving = (state.clock.moving || 0) > 0;
    html += `<div class="section"><div class="section-h">Stop</div><div class="stops">${Array.from({ length: calData.stops }, (_, k) =>
      `<button data-stop="${k}" class="${k === calData.stop ? "on" : ""}">${stopName(k)}</button>`).join("")}</div>
      <div class="section-f">${moving ? "Wijzers bewegen nog…" : "Vermist en Thuis zetten alle wijzers samen; 1 tot 12 spreidt ze over de iconen."}</div></div>`;
    const hands = Object.keys(calData.assign).map(Number).sort((a, b) => a - b);
    html += section("Wijzers", hands.map((hd) => {
      const p = state.people.find((x) => x.hand === hd);
      const hour = calData.assign[hd], s = F.SECTORS[hour - 1];
      const pend = calPending[hd] ? calPending[hd].d : 0;
      return `<div class="cell person-inset">${p ? avatar(p) : ""}<div class="body"><div class="title">${h(p ? first(p) : "Wijzer " + hd)}</div>
        <div class="sub" id="cal_${hd}">${hour} u · ${F.LABELS[s]} · ${calData.table[hd][hour - 1]}${pend ? (pend > 0 ? " +" : " ") + pend : ""}</div></div>
        <div class="stepper"><button data-nudge="${hd}" data-d="-1" aria-label="met de klok mee">−</button><button data-nudge="${hd}" data-d="1" aria-label="tegen de klok in">+</button></div></div>`;
    }), "+ draait tegen de klok in, − met de klok mee. Elke stap wordt meteen bewaard. Staat een wijzer goed, ga dan naar de volgende stop.");
    html += section("Volledige correctie", [`<div class="cell"><textarea class="code" id="caljson" rows="2" placeholder='{"4": {"12": 2, "3": -1}}'></textarea></div>`,
      `<button class="cell action" id="calapply">Correctie toepassen</button>`],
      "Voor een correctie uit de meettools: per wijzer, per uur, het aantal ticks (max. ±25).");
    html += `<div class="section"><button class="btn gray" id="calexit" style="color:var(--red)">Kalibratiemodus verlaten</button></div>`;
    $main.innerHTML = html;
    bindBack();
    for (const b of $main.querySelectorAll("[data-stop]")) b.onclick = () => calSend({ op: "goto", stop: Number(b.dataset.stop) });
    for (const b of $main.querySelectorAll("[data-nudge]")) b.onclick = () => {
      const hd = Number(b.dataset.nudge);
      const cur = calPending[hd] || { d: 0 };
      clearTimeout(cur.t);
      cur.d += Number(b.dataset.d);
      calPending[hd] = cur;
      const hour = calData.assign[hd];
      document.getElementById("cal_" + hd).textContent = `${hour} u · ${F.LABELS[F.SECTORS[hour - 1]]} · ${calData.table[hd][hour - 1]} ${cur.d > 0 ? "+" : ""}${cur.d || ""}`;
      cur.t = setTimeout(() => { const d = cur.d; delete calPending[hd]; if (d) calSend({ op: "nudge", hand: hd, delta: d }); }, 700);
    };
    document.getElementById("calapply").onclick = () => {
      const t = document.getElementById("caljson").value.trim();
      if (t) calSend({ op: "json", text: t }, "Correctie toegepast");
    };
    document.getElementById("calexit").onclick = () => calSend({ op: "exit" }, "Kalibratiemodus uit");
  }

  // iPhones koppelen: QR-codes op het scherm van de beheerder, te scannen met de andere iPhone.
  function renderPhones() {
    $main.innerHTML = subHeader("iPhones koppelen") + notices() +
      section(null, state.people.map((p) => `<button class="cell person-inset" data-phone="${h(p.person)}">${avatar(p)}
        <div class="body"><div class="title">${h(first(p))}</div><div class="sub">${p.active ? (p.updated ? "Bijgewerkt · " : "Nog niet bijgewerkt · ") + ago(p.last_update) + (p.heartbeat ? " · hartslag " + ago(p.heartbeat) : "") : "Nog niet gekoppeld"}</div></div>${UI.chev}</button>`),
        "Kies een persoon en laat die met de camera van zijn of haar iPhone de codes scannen.");
    bindBack();
    for (const b of $main.querySelectorAll("[data-phone]")) b.onclick = () => openPhone(b.dataset.phone);
  }
  async function openPhone(key) {
    sheetPlace = { kind: "iphone", person: key, links: null };
    showSheet();
    const ack = await request("iphone", { person: key });
    if (!sheetPlace || sheetPlace.person !== key) return;
    if (!ack) { closeSheet(); return; }
    sheetPlace.links = ack.data;
    renderPlaceSheet();
  }
  function qrSvg(text) {
    const q = window.qrcode(0, "L");
    q.addData(text);
    q.make();
    return q.createSvgTag({ cellSize: 4, margin: 3, scalable: true });
  }
  function renderPhoneSheet() {
    const sp = sheetPlace, p = person(sp.person), L = sp.links;
    let html = `<div class="grabber"></div><div class="sheet-bar"><span style="min-width:60px"></span><b>${h(p ? first(p) : "")}</b><button id="phdone">Klaar</button></div><div class="sheet-body">`;
    if (!L) {
      html += loading("Koppellinks ophalen…");
    } else {
      const step = (n, title, sub, link, share) => section(null, [
        `<div class="cell notice icon-inset"><span class="tile" style="font-weight:700;font-size:15px">${n}</span><div class="body" style="padding:0"><div class="title" style="font-weight:600">${title}</div><div class="sub">${sub}</div></div></div>`,
        `<div class="qr">${qrSvg(link)}</div>`,
        `<button class="cell action" data-share="${share}">Deel via AirDrop</button>`]);
      html += step(1, "OwnTracks", "Installeer OwnTracks uit de App Store en open het één keer. Scan dan deze code met de camera en kies Open in OwnTracks.", L.owntracks, "owntracks");
      if (L.app) html += step(2, "Gezinsapp", "Scan deze code, tik Kopieer koppelcode, en zet de pagina via Deel ▸ Zet op beginscherm. Open de app en tik Plak koppelcode.", L.app, "app");
      html += section(null, [`<div class="cell notice icon-inset"><span class="tile red">${UI.lock}</span><div class="body" style="padding:0"><div class="title" style="font-weight:600">Geheim</div><div class="sub">Deze codes bevatten het wachtwoord en de sleutel van ${h(p ? first(p) : "")}. Geen screenshot maken en niet doorsturen.</div></div></div>`],
        "Daarna in Instellingen ▸ OwnTracks: Locatie op Altijd, Nauwkeurige locatie en Ververs op achtergrond aan. De klok stuurt de locaties vanzelf zodra de iPhone zich meldt.");
    }
    $sheet.innerHTML = html + "</div>";
    document.getElementById("phdone").onclick = closeSheet;
    for (const b of $sheet.querySelectorAll("[data-share]")) b.onclick = async () => {
      const url = L[b.dataset.share];
      try {
        if (navigator.share) await navigator.share({ url: url });
        else { await navigator.clipboard.writeText(url); toast("Link gekopieerd"); }
      } catch (e) { /* geannuleerd */ }
    };
  }

  // Logboek (beheerder)
  let logData = null;
  async function renderLog() {
    $main.innerHTML = subHeader("Logboek", "Systeem") + (logData ? section(null, logData.map(([t, text]) =>
      `<div class="cell"><div class="body"><div class="title" style="white-space:normal">${h(text)}</div><div class="sub">${h(when(t))}</div></div></div>`),
      "De laatste 30 gebeurtenissen. Er staan nooit locaties in.") : loading());
    bindBack("systeem");
    if (!logData) {
      const ack = await request("log", {});
      if (ack) { logData = ack.data.log; if (tab === "logboek") renderLog(); }
    }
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
        <p class="fine">Thomas toont je de koppelcode als QR-code in zijn app.</p>`;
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
      const typing = ae && ((ae.tagName === "INPUT" && ae.type === "time") || ae.tagName === "TEXTAREA");
      if (sheetPlace) return;                 // blad open: niets onder de hand vervangen
      if (!typing && !Object.keys(pendingNum).length && !Object.keys(calPending).length) render();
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
        if (cfg.dev || local() || standalone()) return start();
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
