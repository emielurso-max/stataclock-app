/* Digitale wijzerplaat, nagetekend naar de echte Stata Clock:
   vierkante berkenhouten plaat met afgeronde hoeken, 12 lijniconen met label eronder,
   gat in het midden en 6 klikwijzers (vork + dunne steel + druppelpunt).
   Sectorindex 0 = 1 uur (friends) ... 11 = 12 uur (home), zoals core/face.py. */
(function (root) {
  "use strict";
  const SECTORS = ["friends", "out", "transit", "abroad", "airport", "lost",
                   "hospital", "school", "work", "gym", "family", "home"];
  const LABELS = { friends: "Vrienden", out: "Buiten", transit: "Onderweg", abroad: "Buitenland",
    airport: "Luchthaven", lost: "Vermist", hospital: "Ziekenhuis", school: "School",
    work: "Werk", gym: "Sport", family: "Familie", home: "Thuis" };
  // Zoals gegraveerd op de plaat zelf.
  const PLATE = { friends: "FRIENDS", out: "OUT", transit: "TRANSIT", abroad: "ABROAD",
    airport: "AIRPORT", lost: "LOST", hospital: "HOSPITAL", school: "SCHOOL",
    work: "WORK", gym: "GYM", family: "FAMILY", home: "HOME" };
  const COLORS = { wit: "#e4e6e8", groen: "#2f7d50", rood: "#b12e40", geel: "#d9b650",
    lichtblauw: "#3f9fe2", zwart: "#232325" };

  // Lijniconen in een vak van 24×24 (lijndikte 1,6), naar de gravure op de plaat.
  const STAR = (() => {
    const p = [];
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 4.3 : 9.6, a = (i * 36 - 90) * Math.PI / 180;
      p.push((12 + r * Math.cos(a)).toFixed(2) + " " + (12.8 + r * Math.sin(a)).toFixed(2));
    }
    return "M" + p.join(" L") + " Z";
  })();
  const SUN_RAYS = (() => {
    let d = "";
    for (let i = 0; i < 8; i++) {
      const a = i * 45 * Math.PI / 180;
      d += "M" + (12 + 6.8 * Math.cos(a)).toFixed(2) + " " + (12 + 6.8 * Math.sin(a)).toFixed(2) +
           " L" + (12 + 9.6 * Math.cos(a)).toFixed(2) + " " + (12 + 9.6 * Math.sin(a)).toFixed(2) + " ";
    }
    return d;
  })();
  const ICONS = {
    home: '<path d="M3 11.5 L12 3.5 L21 11.5 M5.5 9.5 V20.5 H10 V15 H14 V20.5 H18.5 V9.5"/>',
    friends: '<path d="' + STAR + '"/>',
    out: '<circle cx="12" cy="12" r="4.4"/><path d="' + SUN_RAYS + '"/>',
    transit: '<path d="M21 3 L3 10.5 L11.2 12.8 L13.5 21 Z"/>',
    abroad: '<circle cx="12" cy="12" r="9.3"/><path d="M6.2 4.8 C7.6 6.8 5.6 8.6 7.4 10.4 C9 12 7.6 14.2 9.4 15.4 C10.6 16.2 10 18.6 10.8 21.2 M14.6 3.2 C14 5.6 16.6 6.4 18.2 7.8 C19.8 9.2 18.6 11.4 17 12.2 C15.4 13 15.6 15.6 17.6 17.8"/>',
    airport: '<path transform="rotate(45 12 12)" d="M12 2.5 C13 2.5 13.4 3.6 13.4 4.6 V9.6 L21.5 14.2 V16.2 L13.4 13.6 V18.6 L15.8 20.3 V21.8 L12 20.8 L8.2 21.8 V20.3 L10.6 18.6 V13.6 L2.5 16.2 V14.2 L10.6 9.6 V4.6 C10.6 3.6 11 2.5 12 2.5 Z"/>',
    lost: '<circle cx="12" cy="12" r="9.6"/><path d="M9.2 9.4 C9.2 7.6 10.5 6.6 12 6.6 C13.6 6.6 14.9 7.7 14.9 9.2 C14.9 11.4 12 11.6 12 14.2"/><circle cx="12" cy="17.3" r="0.9" fill="currentColor" stroke="none"/>',
    hospital: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8.8 7.2 V16.8 M15.2 7.2 V16.8 M8.8 12 H15.2"/>',
    school: '<path d="M12 6.4 C9.6 4.8 6 4.6 3 5.6 V19 C6 18.1 9.6 18.3 12 19.8 C14.4 18.3 18 18.1 21 19 V5.6 C18 4.6 14.4 4.8 12 6.4 Z M12 6.4 V19.8 M1.5 7.4 V20.6 C5 19.8 9 20 12 21.4 C15 20 19 19.8 22.5 20.6 V7.4"/>',
    work: '<rect x="2.8" y="3.6" width="18.4" height="12.4" rx="1.2"/><path d="M2.8 13.2 H21.2 M10.4 16 L9.8 19.2 M13.6 16 L14.2 19.2 M8 20.2 H16"/>',
    gym: '<path d="M8 12 H16"/><rect x="5.4" y="6.4" width="2.8" height="11.2" rx="0.8"/><rect x="15.8" y="6.4" width="2.8" height="11.2" rx="0.8"/><rect x="2.6" y="8.6" width="2.8" height="6.8" rx="0.8"/><rect x="18.6" y="8.6" width="2.8" height="6.8" rx="0.8"/>',
    family: '<path d="M7.4 15.6 C3.8 15.8 2.8 11 6 9.8 C5.2 6 9 3.4 12 5 C15 3.4 18.8 6 18 9.8 C21.2 11 20.2 15.8 16.6 15.6 C15 15.5 13.8 14.6 12 14.6 C10.2 14.6 9 15.5 7.4 15.6 Z M12 11.6 V21 M12 16.8 L9.4 14.8 M12 16.8 L14.6 14.8 M9.2 21 H14.8"/>',
  };
  function iconSvg(status, cls) {
    return '<svg viewBox="0 0 24 24" class="' + (cls || "ico") + '" fill="none" stroke="currentColor" ' +
      'stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      (ICONS[status] || "") + "</svg>";
  }

  // Afmetingen in eenheden: plaat = 220 breed (≈ 40 cm, dus 0,55 eenheid per mm).
  const HALF = 110, CORNER = 11, ICON_R = 87, ICON = 15, HOLE = 6.8;
  const MM = 0.55;
  // Afstand draaipunt → punt per wijzer (gemeten op de foto: 176 mm … 88 mm lang).
  const TIP = { 1: 164 * MM, 2: 150 * MM, 3: 130 * MM, 4: 112 * MM, 5: 92 * MM, 6: 76 * MM };
  const DEG_PER_TICK = 30 / 42;                                   // sector ≈ 42 ticks
  const NS = "http://www.w3.org/2000/svg";

  function el(name, attrs, parent) {
    const e = document.createElementNS(NS, name);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function polar(deg, r) {
    const a = (deg - 90) * Math.PI / 180;
    return [Math.cos(a) * r, Math.sin(a) * r];
  }
  function sectorAngle(status) {
    const i = SECTORS.indexOf(status);
    return ((i < 0 ? SECTORS.indexOf("lost") : i) + 1) * 30;
  }
  function n(x) { return x.toFixed(2); }

  // Vorm van één wijzer, wijzend naar boven, draaipunt in (0,0).
  function handShapes(T) {
    const r = 15 * MM, c = T - 33 * MM, sw = 2.5 * MM;
    const fw = 13 * MM, fl = 12 * MM, nw = 5 * MM, nd = 12 * MM;
    // Druppel: ronde kop (straal r) met een korte, licht holle punt naar buiten.
    const sx = r * 0.866, sy = -(c + r * 0.5);
    const L = Math.hypot(sx, -T - sy);
    const c1x = sx * 0.22, c1y = -T + (-sy - T) * -0.3;          // vlak bij de punt, iets hol
    const c2x = sx - 0.5 * 0.4 * L, c2y = sy - 0.866 * 0.4 * L;  // raaklijn aan de kop
    const drop = "M0 " + n(-T) +
      " C" + n(-c1x) + " " + n(c1y) + " " + n(-c2x) + " " + n(c2y) + " " + n(-sx) + " " + n(sy) +
      " A" + n(r) + " " + n(r) + " 0 1 0 " + n(sx) + " " + n(sy) +
      " C" + n(c2x) + " " + n(c2y) + " " + n(c1x) + " " + n(c1y) + " 0 " + n(-T) + " Z";
    const shaft = "M" + n(-sw) + " " + n(-fl + 1) + " H" + n(sw) + " V" + n(-c) + " H" + n(-sw) + " Z";
    const fork = "M" + n(-fw) + " " + n(-fl * 0.55) + " Q" + n(-fw) + " " + n(-fl) + " " + n(-fw * 0.5) + " " + n(-fl) +
      " H" + n(fw * 0.5) + " Q" + n(fw) + " " + n(-fl) + " " + n(fw) + " " + n(-fl * 0.55) +
      " V" + n(fl) + " H" + n(nw) + " V" + n(fl - nd) + " H" + n(-nw) + " V" + n(fl) + " H" + n(-fw) + " Z";
    return [fork, shaft, drop];
  }

  class Face {
    constructor(container, onSelect) {
      this.angles = {};
      this.hands = {};
      this.onSelect = onSelect;
      const svg = el("svg", { viewBox: "-114 -114 228 228", class: "face", role: "img",
                              "aria-label": "Digitale Stata Clock" });
      const defs = el("defs", {}, svg);
      const g = el("linearGradient", { id: "wood", x1: 0, y1: 0, x2: 1, y2: 1 }, defs);
      el("stop", { offset: "0", "stop-color": "#dcb98f" }, g);
      el("stop", { offset: ".55", "stop-color": "#e8cca6" }, g);
      el("stop", { offset: "1", "stop-color": "#d6b086" }, g);
      const f = el("filter", { id: "handshadow", x: "-50%", y: "-50%", width: "200%", height: "200%" }, defs);
      el("feDropShadow", { dx: 0.6, dy: 1.1, stdDeviation: 0.7, "flood-color": "#000", "flood-opacity": 0.45 }, f);
      el("rect", { x: -HALF, y: -HALF + 1.6, width: 2 * HALF, height: 2 * HALF, rx: CORNER, fill: "#0000002a" }, svg);
      el("rect", { x: -HALF, y: -HALF, width: 2 * HALF, height: 2 * HALF, rx: CORNER, fill: "url(#wood)",
                   stroke: "#b8956c", "stroke-width": 0.6 }, svg);
      const grain = el("g", { stroke: "#b08a5f", "stroke-opacity": 0.13, fill: "none", "stroke-width": 0.5 }, svg);
      for (let i = -9; i <= 9; i++) {
        const x = i * 11.5;
        el("path", { d: "M" + x + " -108 C" + (x + 6) + " -50 " + (x - 6) + " 40 " + (x + 3) + " 108" }, grain);
      }
      SECTORS.forEach((s, i) => {
        const [x, y] = polar((i + 1) * 30, ICON_R);
        const ig = el("g", { transform: "translate(" + n(x - ICON / 2) + " " + n(y - ICON / 2 - 3) + ") scale(" + ICON / 24 + ")",
                             color: "#1c1a17", fill: "none", stroke: "currentColor", "stroke-width": 1.5,
                             "stroke-linecap": "round", "stroke-linejoin": "round" }, svg);
        ig.innerHTML = ICONS[s];
        const t = el("text", { x: n(x), y: n(y + ICON / 2 + 2.2), class: "plate-lbl" }, svg);
        t.textContent = PLATE[s];
      });
      el("circle", { r: HOLE, fill: "#3b3229" }, svg);
      el("circle", { r: HOLE - 1.2, fill: "#2a231c" }, svg);
      this.handLayer = el("g", { filter: "url(#handshadow)" }, svg);
      el("circle", { r: 8, fill: "#1d1c1b", filter: "url(#handshadow)" }, svg);     // zwarte as-knop
      el("circle", { r: 6.4, fill: "none", stroke: "#3a3835", "stroke-width": 0.6 }, svg);
      container.appendChild(svg);
      this.svg = svg;
    }

    _hand(p) {
      if (this.hands[p.person]) return this.hands[p.person];
      const g = el("g", { class: "hand" }, this.handLayer);
      const fill = COLORS[p.color] || "#888";
      const shapes = handShapes(TIP[p.hand] || 50);
      const edge = el("g", { fill: fill, stroke: "#00000059", "stroke-width": 0.8, "stroke-linejoin": "round" }, g);
      const top = el("g", { fill: fill }, g);
      for (const d of shapes) {
        el("path", { d }, edge);
        el("path", { d }, top);
      }
      g.addEventListener("click", () => this.onSelect && this.onSelect(p.person));
      g.style.cursor = "pointer";
      this.hands[p.person] = g;
      return g;
    }

    update(state, selected) {
      const people = state.people || [];
      const fan = state.settings && state.settings.fan_mode;
      for (const p of people) {
        const g = this._hand(p);
        g.style.display = p.enabled ? "" : "none";
        const target = sectorAngle(p.status || "lost") + (fan ? (p.offset || 0) * DEG_PER_TICK : 0);
        const prev = this.angles[p.person];
        let a = target;
        if (prev !== undefined) {                     // kortste weg draaien
          const delta = ((((target - prev) % 360) + 540) % 360) - 180;
          a = prev + delta;
        }
        this.angles[p.person] = a;
        g.style.transform = "rotate(" + a + "deg)";
        g.style.opacity = selected && selected !== p.person ? 0.3 : 1;
      }
      // Langste wijzer onderaan, kortste bovenaan (zoals op de as); gekozen wijzer helemaal boven.
      const order = people.slice().sort((a, b) => a.hand - b.hand);
      for (const p of order) this.handLayer.appendChild(this.hands[p.person]);
      if (selected && this.hands[selected]) this.handLayer.appendChild(this.hands[selected]);
    }
  }

  root.SCFace = { Face, SECTORS, LABELS, PLATE, COLORS, iconSvg };
})(typeof self !== "undefined" ? self : globalThis);
