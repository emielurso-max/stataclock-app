/* Beeldverwerking voor de automatische kalibratie (draait op de iPhone, niet op de Pi).
   Puur rekenwerk op pixelbuffers, zonder DOM: ook te testen met node (tools/autocal_check.js).

   Werkwijze (naar analyse/meet.py en meet_cam.py, die eerder met de webcam werkten):
   1. Klok zoeken: de houten plaat op kleur, 4 hoeken = de contour van de klok.
   2. Plaat rechttrekken (homografie) naar een vierkant van S×S pixels, as in het midden.
   3. Lege plaat = per pixel de mediaan van alle beelden waarin daar géén wijzer verwacht wordt.
   4. Wijzer = wat verschilt van de lege plaat, in een smal venster rond de verwachte hoek.
      Hoek = zwaartepunt van die pixels (gewogen met de afstand tot de as).
   5. Referentie per uur = het icoon zelf (grootste donkere vorm op de buitenring).

   Hoeken: graden met de klok mee vanaf 12 uur (omhoog). Uur h ligt op h*30°. */
(function (root) {
  "use strict";

  // Maten van de plaat (zoals face.js): plaat 220 eenheden breed, iconen op straal 87.
  const PLATE = 220, CORNER = 11, ICON_R = 87, ICON = 15, KNOB = 8;
  const MM = 0.55;
  const TIP = { 1: 164 * MM, 2: 150 * MM, 3: 130 * MM, 4: 112 * MM, 5: 92 * MM, 6: 76 * MM };

  const wrap = (a) => ((((a + 180) % 360) + 360) % 360) - 180;
  const norm = (a) => ((a % 360) + 360) % 360;
  const deg = (dx, dy) => norm(Math.atan2(dx, -dy) * 180 / Math.PI);

  // ------------------------------------------------------------------ homografie
  function solve(A, b) {
    const n = b.length;
    for (let i = 0; i < n; i++) {
      let p = i;
      for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
      [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]];
      if (Math.abs(A[i][i]) < 1e-12) return null;
      for (let r = i + 1; r < n; r++) {
        const f = A[r][i] / A[i][i];
        for (let c = i; c < n; c++) A[r][c] -= f * A[i][c];
        b[r] -= f * b[i];
      }
    }
    const x = new Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--) {
      let s = b[i];
      for (let c = i + 1; c < n; c++) s -= A[i][c] * x[c];
      x[i] = s / A[i][i];
    }
    return x;
  }
  /** 3×3 matrix (rij per rij) die de 4 punten src op de 4 punten dst afbeeldt. */
  function homography(src, dst) {
    const A = [], b = [];
    for (let i = 0; i < 4; i++) {
      const [x, y] = src[i], [u, v] = dst[i];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
    }
    const h = solve(A, b);
    return h ? [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1] : null;
  }
  function apply(H, x, y) {
    const w = H[6] * x + H[7] * y + H[8];
    return [(H[0] * x + H[1] * y + H[2]) / w, (H[3] * x + H[4] * y + H[5]) / w];
  }

  /** Doelhoeken in het rechtgetrokken beeld: de (denkbeeldige) scherpe hoeken van de plaat. */
  function plateCorners(S) {
    return [[0, 0], [S, 0], [S, S], [0, S]];
  }

  /** Omtrek van de plaat (afgeronde hoeken zoals de echte klok) in het camerabeeld, als punten. */
  function plateOutline(quad, steps) {
    const S = PLATE, r = CORNER, n = steps || 10;
    const H = homography(plateCorners(S), quad);
    if (!H) return quad;
    const pts = [];
    const corners = [[S - r, r, -90], [S - r, S - r, 0], [r, S - r, 90], [r, r, 180]];
    for (const [cx, cy, a0] of corners) {
      for (let i = 0; i <= n; i++) {
        const a = (a0 + 90 * i / n) * Math.PI / 180;
        pts.push(apply(H, cx + r * Math.cos(a), cy + r * Math.sin(a)));
      }
    }
    return pts;
  }

  /** Rechttrekken: img = {w, h, data (RGBA)}; quad = 4 hoeken (lb, rb, ro, lo) in img.
      Geeft een Float32Array RGB van S×S (bilineair bemonsterd). */
  function rectify(img, quad, S) {
    const H = homography(plateCorners(S), quad);          // van plaat naar camerabeeld
    const out = new Float32Array(S * S * 3);
    const { w, h, data } = img;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const W = H[6] * x + H[7] * y + H[8];
        const sx = (H[0] * x + H[1] * y + H[2]) / W, sy = (H[3] * x + H[4] * y + H[5]) / W;
        const x0 = Math.floor(sx), y0 = Math.floor(sy);
        const o = (y * S + x) * 3;
        if (x0 < 0 || y0 < 0 || x0 >= w - 1 || y0 >= h - 1) continue;
        const fx = sx - x0, fy = sy - y0;
        const i00 = (y0 * w + x0) * 4, i10 = i00 + 4, i01 = i00 + w * 4, i11 = i01 + 4;
        const a = (1 - fx) * (1 - fy), b = fx * (1 - fy), c = (1 - fx) * fy, d = fx * fy;
        out[o] = a * data[i00] + b * data[i10] + c * data[i01] + d * data[i11];
        out[o + 1] = a * data[i00 + 1] + b * data[i10 + 1] + c * data[i01 + 1] + d * data[i11 + 1];
        out[o + 2] = a * data[i00 + 2] + b * data[i10 + 2] + c * data[i01 + 2] + d * data[i11 + 2];
      }
    }
    return out;
  }

  function average(frames) {
    const out = new Float32Array(frames[0].length);
    for (const f of frames) for (let i = 0; i < out.length; i++) out[i] += f[i];
    for (let i = 0; i < out.length; i++) out[i] /= frames.length;
    return out;
  }

  // ------------------------------------------------------------------ klok zoeken
  function isWood(r, g, b) {
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    if (max < 70) return false;
    const s = (max - min) / max;
    if (s < 0.1 || s > 0.75) return false;
    let hue;
    const d = max - min;
    if (max === r) hue = 60 * (((g - b) / d) % 6);
    else if (max === g) hue = 60 * ((b - r) / d + 2);
    else hue = 60 * ((r - g) / d + 4);
    hue = norm(hue);
    return hue >= 14 && hue <= 58 && r >= b;
  }

  /** Referentiekleur van de plaat: mediaan in een ring rond het midden van het beeld
      (de klok staat ongeveer in het midden; de donkere as en wijzers vallen weg). */
  function plateColor(img) {
    const { w, h, data } = img, cx = w / 2, cy = h / 2, m = Math.min(w, h);
    const rs = [], gs = [], bs = [], Ls = [];
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) {
      const r = Math.hypot(x - cx, y - cy);
      if (r < 0.1 * m || r > 0.28 * m) continue;
      const i = (y * w + x) * 4;
      rs.push(data[i]); gs.push(data[i + 1]); bs.push(data[i + 2]); Ls.push(data[i] + data[i + 1] + data[i + 2]);
    }
    const med = (a) => { a.sort((p, q) => p - q); return a[a.length >> 1]; };
    const Lm = med(Ls.slice());
    // donkere iconen en wijzers eruit
    const keep = Ls.map((L, i) => (L > 0.7 * Lm ? i : -1)).filter((i) => i >= 0);
    return [med(keep.map((i) => rs[i])), med(keep.map((i) => gs[i])), med(keep.map((i) => bs[i]))];
  }

  /** Zoek de houten plaat in een (klein) beeld. Geeft {quad, fill, size} of null.
      Eerst op de kleur van de plaat zelf (past zich aan het licht aan), anders op houtkleur. */
  function findBoard(img) {
    const { w, h, data } = img;
    const ref = plateColor(img), Lr = ref[0] + ref[1] + ref[2] + 1;
    const masks = [];
    if (Lr > 90) {
      const m = new Uint8Array(w * h), cr = ref[0] / Lr, cg = ref[1] / Lr;
      for (let i = 0, p = 0; i < m.length; i++, p += 4) {
        const L = data[p] + data[p + 1] + data[p + 2] + 1, q = L / Lr;
        if (q < 0.5 || q > 1.6) continue;
        if (Math.abs(data[p] / L - cr) + Math.abs(data[p + 1] / L - cg) < 0.024) m[i] = 1;
      }
      masks.push(m);
    }
    const wood = new Uint8Array(w * h);
    for (let i = 0, p = 0; i < wood.length; i++, p += 4) wood[i] = isWood(data[p], data[p + 1], data[p + 2]) ? 1 : 0;
    masks.push(wood);
    for (const m of masks) {
      const r = boardFromMask(m, w, h);
      if (r) return r;
    }
    return null;
  }

  function boardFromMask(raw, w, h) {
    const mask = morph(morph(raw, w, h, 1, false), w, h, 1, true);        // losse spikkels weg
    const lab = new Int32Array(w * h).fill(-1);
    let best = null;
    const x0 = w * 0.3, x1 = w * 0.7, y0 = h * 0.3, y1 = h * 0.7;
    const stack = [];
    let id = 0;
    for (let i = 0; i < mask.length; i++) {
      if (!mask[i] || lab[i] >= 0) continue;
      let n = 0, central = 0;
      const pts = [];
      stack.push(i); lab[i] = id;
      while (stack.length) {
        const j = stack.pop();
        const x = j % w, y = (j / w) | 0;
        n++; pts.push(j);
        if (x > x0 && x < x1 && y > y0 && y < y1) central++;
        if (x > 0 && mask[j - 1] && lab[j - 1] < 0) { lab[j - 1] = id; stack.push(j - 1); }
        if (x < w - 1 && mask[j + 1] && lab[j + 1] < 0) { lab[j + 1] = id; stack.push(j + 1); }
        if (y > 0 && mask[j - w] && lab[j - w] < 0) { lab[j - w] = id; stack.push(j - w); }
        if (y < h - 1 && mask[j + w] && lab[j + w] < 0) { lab[j + w] = id; stack.push(j + w); }
      }
      if (!best || central > best.central) best = { central, n, id };
      id++;
    }
    if (!best || best.n < 0.08 * w * h || best.central < 0.3 * (x1 - x0) * (y1 - y0)) return null;
    // Gaten (iconen, as, wijzers) opvullen: alles wat de rand van het beeld niet bereikt.
    const comp = new Uint8Array(w * h);
    for (let i = 0; i < comp.length; i++) comp[i] = lab[i] === best.id ? 1 : 0;
    const outside = new Uint8Array(w * h);
    for (let x = 0; x < w; x++) for (const y of [0, h - 1]) { const j = y * w + x; if (!comp[j] && !outside[j]) { outside[j] = 1; stack.push(j); } }
    for (let y = 0; y < h; y++) for (const x of [0, w - 1]) { const j = y * w + x; if (!comp[j] && !outside[j]) { outside[j] = 1; stack.push(j); } }
    while (stack.length) {
      const j = stack.pop(), x = j % w, y = (j / w) | 0;
      for (const k of [x > 0 ? j - 1 : -1, x < w - 1 ? j + 1 : -1, y > 0 ? j - w : -1, y < h - 1 ? j + w : -1]) {
        if (k >= 0 && !comp[k] && !outside[k]) { outside[k] = 1; stack.push(k); }
      }
    }
    let n = 0;
    let tl = [1e9, 0, 0], br = [-1e9, 0, 0], tr = [-1e9, 0, 0], bl = [1e9, 0, 0];
    const edge = [];
    for (let j = 0; j < comp.length; j++) {
      if (outside[j]) continue;
      n++;
      const xi = j % w, yi = (j / w) | 0, x = xi + 0.5, y = yi + 0.5;
      if (x + y < tl[0]) tl = [x + y, x, y];
      if (x + y > br[0]) br = [x + y, x, y];
      if (x - y > tr[0]) tr = [x - y, x, y];
      if (x - y < bl[0]) bl = [x - y, x, y];
      if (xi === 0 || yi === 0 || xi === w - 1 || yi === h - 1 || outside[j - 1] || outside[j + 1] || outside[j - w] || outside[j + w]) edge.push(x, y);
    }
    const rough = [[tl[1], tl[2]], [tr[1], tr[2]], [br[1], br[2]], [bl[1], bl[2]]];
    let quad = rough;
    for (let it = 0; it < 3; it++) {
      const q = refineQuad(quad, edge);
      if (!q) return null;
      quad = q;
    }
    const side = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const sides = [side(quad[0], quad[1]), side(quad[1], quad[2]), side(quad[2], quad[3]), side(quad[3], quad[0])];
    const mn = Math.min(...sides), mx = Math.max(...sides);
    if (root.SC_DEBUG) root.SC_DEBUG({ quad, sides, n });
    if (mn < 0.25 * Math.min(w, h) || mx / mn > 1.45) return null;
    // Moet een vierkant zijn: de vlek vult de vierhoek grotendeels.
    const area = Math.abs(cross(quad[0], quad[1], quad[2])) / 2 + Math.abs(cross(quad[0], quad[2], quad[3])) / 2;
    const fill = n / area;
    if (fill < 0.85 || fill > 1.08) return null;
    return { quad, fill, size: (sides[0] + sides[1] + sides[2] + sides[3]) / 4 };
  }

  /** Echte (scherpe) hoeken: per zijde een rechte door de randpixels (zonder de afgeronde hoeken),
      dan de snijpunten van opeenvolgende zijden. */
  function refineQuad(rough, edge) {
    const lines = [];
    for (let s = 0; s < 4; s++) {
      const a = rough[s], b = rough[(s + 1) % 4];
      const vx = b[0] - a[0], vy = b[1] - a[1], L = Math.hypot(vx, vy);
      if (L < 10) return null;
      const ux = vx / L, uy = vy / L;
      let pts = [];
      for (let i = 0; i < edge.length; i += 2) {
        const px = edge[i] - a[0], py = edge[i + 1] - a[1];
        const t = (px * ux + py * uy) / L, d = Math.abs(px * uy - py * ux);
        if (t > 0.18 && t < 0.82 && d < 0.08 * L) pts.push([edge[i], edge[i + 1]]);
      }
      let line = null;
      for (let it = 0; it < 3; it++) {
        if (pts.length < 8) return null;
        line = fitLine(pts);
        const keep = pts.filter(([x, y]) => Math.abs((x - line.x) * line.ny - (y - line.y) * line.nx) < 2.5 - it * 0.5);
        if (keep.length < 8) break;
        pts = keep;
      }
      if (pts.length < 0.45 * 0.64 * L) return null;     // te weinig rand gezien: geen echte zijde
      lines.push(line);
    }
    const out = [];
    for (let s = 0; s < 4; s++) {
      const p = intersect(lines[(s + 3) % 4], lines[s]);
      if (!p) return null;
      out.push(p);
    }
    return out;
  }
  function fitLine(pts) {
    let mx = 0, my = 0;
    for (const [x, y] of pts) { mx += x; my += y; }
    mx /= pts.length; my /= pts.length;
    let sxx = 0, syy = 0, sxy = 0;
    for (const [x, y] of pts) { sxx += (x - mx) ** 2; syy += (y - my) ** 2; sxy += (x - mx) * (y - my); }
    const th = 0.5 * Math.atan2(2 * sxy, sxx - syy);
    return { x: mx, y: my, nx: Math.cos(th), ny: Math.sin(th) };      // (nx, ny) = richting
  }
  function intersect(l1, l2) {
    const det = l1.nx * (-l2.ny) - l1.ny * (-l2.nx);
    if (Math.abs(det) < 1e-6) return null;
    const dx = l2.x - l1.x, dy = l2.y - l1.y;
    const t = (dx * (-l2.ny) - dy * (-l2.nx)) / det;
    return [l1.x + t * l1.nx, l1.y + t * l1.ny];
  }
  function cross(a, b, c) { return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); }
  function morph(m, w, h, r, dilate) {
    // Gescheiden vierkante dilatatie/erosie.
    const tmp = new Uint8Array(m.length), out = new Uint8Array(m.length);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let v = dilate ? 0 : 1;
      for (let k = -r; k <= r; k++) {
        const xx = x + k;
        const val = xx < 0 || xx >= w ? (dilate ? 0 : 1) : m[y * w + xx];
        if (dilate ? val : !val) { v = dilate ? 1 : 0; break; }
      }
      tmp[y * w + x] = v;
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let v = dilate ? 0 : 1;
      for (let k = -r; k <= r; k++) {
        const yy = y + k;
        const val = yy < 0 || yy >= h ? (dilate ? 0 : 1) : tmp[yy * w + x];
        if (dilate ? val : !val) { v = dilate ? 1 : 0; break; }
      }
      out[y * w + x] = v;
    }
    return out;
  }

  /** Hoeveel verschuift quad b t.o.v. a, als deel van de plaatgrootte. */
  function quadShift(a, b) {
    const size = (Math.hypot(a[0][0] - a[2][0], a[0][1] - a[2][1]) + Math.hypot(a[1][0] - a[3][0], a[1][1] - a[3][1])) / 2 / Math.SQRT2;
    let m = 0;
    for (let i = 0; i < 4; i++) m = Math.max(m, Math.hypot(a[i][0] - b[i][0], a[i][1] - b[i][1]));
    return m / size;
  }
  function meanQuad(list) {
    return [0, 1, 2, 3].map((i) => [0, 1].map((k) => list.reduce((s, q) => s + q[i][k], 0) / list.length));
  }

  // ------------------------------------------------------------------ geometrie in het rechtgetrokken beeld
  function geom(S) {
    const k = S / PLATE;
    const tips = {};
    for (const h in TIP) tips[h] = TIP[h] * k;
    return { S, k, iconR: ICON_R * k, icon: ICON * k, knob: KNOB * k, tips, rMin: 1.9 * KNOB * k };
  }

  /** Lege plaat: per pixel de mediaan van de beelden waar daar geen wijzer verwacht wordt.
      expected[f] = {hand: hoek} voor beeld f. */
  function background(frames, expected, pivot, G, margin) {
    const S = G.S, n = frames.length, out = new Float32Array(S * S * 3);
    const [cx, cy] = pivot;
    const m = margin || 14;
    const vals = [new Float32Array(n), new Float32Array(n), new Float32Array(n)];
    const lists = expected.map((e) => Object.entries(e).map(([h, a]) => [a, G.tips[h] + 0.06 * S]));
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy), a = deg(dx, dy);
        let c = 0;
        for (let f = 0; f < n; f++) {
          let covered = false;
          if (r < G.knob * 1.6) covered = false;
          else for (const [ea, tip] of lists[f]) {
            if (r < tip && Math.abs(wrap(a - ea)) < m + 400 / Math.max(r, 20)) { covered = true; break; }
          }
          if (covered) continue;
          const o = (y * S + x) * 3;
          vals[0][c] = frames[f][o]; vals[1][c] = frames[f][o + 1]; vals[2][c] = frames[f][o + 2];
          c++;
        }
        const o = (y * S + x) * 3;
        if (!c) {                      // overal bedekt (zou niet mogen): gewone mediaan
          for (let f = 0; f < n; f++) { vals[0][f] = frames[f][o]; vals[1][f] = frames[f][o + 1]; vals[2][f] = frames[f][o + 2]; }
          c = n;
        }
        for (let ch = 0; ch < 3; ch++) out[o + ch] = median(vals[ch], c);
      }
    }
    return out;
  }
  function median(arr, n) {
    const a = Array.prototype.slice.call(arr, 0, n).sort((p, q) => p - q);
    return n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2;
  }

  /** Belichting gelijk trekken met de lege plaat (camera past belichting soms aan). */
  function matchExposure(frame, bg, G) {
    const S = G.S, c = S / 2;
    const sf = [0, 0, 0], sb = [0, 0, 0];
    for (let y = 0; y < S; y += 2) for (let x = 0; x < S; x += 2) {
      const r = Math.hypot(x - c, y - c);
      if (r < G.iconR + G.icon * 0.9 || x < S * 0.04 || y < S * 0.04 || x > S * 0.96 || y > S * 0.96) continue;
      const o = (y * S + x) * 3;
      for (let ch = 0; ch < 3; ch++) { sf[ch] += frame[o + ch]; sb[ch] += bg[o + ch]; }
    }
    const g = sb.map((b, ch) => (sf[ch] > 0 ? b / sf[ch] : 1));
    const out = new Float32Array(frame.length);
    for (let i = 0; i < frame.length; i++) out[i] = frame[i] * g[i % 3];
    return out;
  }

  /** Eén wijzer meten. Geeft {angle, n, mx, my, ax, ay, elong} of null. */
  function measureHand(frame, bg, pivot, hand, expected, G, opts) {
    const o = opts || {};
    const S = G.S, [cx, cy] = pivot;
    const win = o.window || 22, thr = o.thr || 34;
    const rMax = G.tips[hand] + 0.02 * S, rMin = G.rMin;
    const black = Number(hand) === 6;
    const x0 = Math.max(0, Math.floor(cx - rMax)), x1 = Math.min(S - 1, Math.ceil(cx + rMax));
    const y0 = Math.max(0, Math.floor(cy - rMax)), y1 = Math.min(S - 1, Math.ceil(cy + rMax));
    const pts = [];
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy);
        if (r < rMin || r > rMax) continue;
        const a = deg(dx, dy);
        if (Math.abs(wrap(a - expected)) > win) continue;
        const i = (y * S + x) * 3;
        const fr = frame[i], fg = frame[i + 1], fb = frame[i + 2];
        const br = bg[i], bgc = bg[i + 1], bb = bg[i + 2];
        const d = Math.hypot(fr - br, fg - bgc, fb - bb);
        if (d < thr) continue;
        const Lf = fr + fg + fb + 1, Lb = br + bgc + bb + 1;
        if (black) {
          if (Lf > 0.62 * Lb) continue;                       // zwarte wijzer: echt donker
        } else if (Lf < Lb) {
          // Schaduw = alleen donkerder, zelfde kleur → negeren.
          const chroma = Math.abs(fr / Lf - br / Lb) + Math.abs(fg / Lf - bgc / Lb);
          if (chroma < 0.045 && Lf > 0.3 * Lb) continue;
        }
        pts.push(x, y, r, a);
      }
    }
    const minPix = o.minPix || Math.max(25, 0.0006 * S * S);
    if (pts.length / 4 < minPix) return null;
    let res = centroid(pts, cx, cy, null, 0);
    // Tweede ronde: alleen pixels dicht bij de eerste schatting (losse vlekjes eruit).
    const res2 = centroid(pts, cx, cy, res.angle, o.tight || 8);
    if (res2 && res2.n >= minPix * 0.6) res = res2;
    return res;
  }
  function centroid(pts, cx, cy, around, tol) {
    let sx = 0, sy = 0, n = 0, mx = 0, my = 0;
    const keep = [];
    for (let i = 0; i < pts.length; i += 4) {
      if (around != null && Math.abs(wrap(pts[i + 3] - around)) > tol + 300 / Math.max(pts[i + 2], 20)) continue;
      const dx = pts[i] - cx, dy = pts[i + 1] - cy, w = pts[i + 2];
      sx += dx * w; sy += dy * w; n++; mx += pts[i]; my += pts[i + 1];
      keep.push(pts[i], pts[i + 1]);
    }
    if (!n) return null;
    mx /= n; my /= n;
    let cxx = 0, cyy = 0, cxy = 0;
    for (let i = 0; i < keep.length; i += 2) {
      const a = keep[i] - mx, b = keep[i + 1] - my;
      cxx += a * a; cyy += b * b; cxy += a * b;
    }
    cxx /= n; cyy /= n; cxy /= n;
    const tr = cxx + cyy, det = cxx * cyy - cxy * cxy;
    const l1 = tr / 2 + Math.sqrt(Math.max(0, tr * tr / 4 - det)), l2 = tr / 2 - Math.sqrt(Math.max(0, tr * tr / 4 - det));
    let ax = cxy, ay = l1 - cxx;
    if (Math.abs(ax) + Math.abs(ay) < 1e-9) { ax = cxx >= cyy ? 1 : 0; ay = cxx >= cyy ? 0 : 1; }
    const L = Math.hypot(ax, ay);
    return { angle: deg(sx, sy), n, mx, my, ax: ax / L, ay: ay / L, elong: l1 / Math.max(l2, 1e-6) };
  }

  /** Draaipunt = punt waar alle wijzerlijnen samenkomen (kleinste kwadraten). */
  function fitPivot(blobs, guess, maxShift) {
    let a = 0, b = 0, c = 0, p = 0, q = 0, used = 0;
    for (const m of blobs) {
      if (!m || m.elong < 6 || m.n < 60) continue;
      const P = [1 - m.ax * m.ax, -m.ax * m.ay, 1 - m.ay * m.ay];
      a += P[0]; b += P[1]; c += P[2];
      p += P[0] * m.mx + P[1] * m.my; q += P[1] * m.mx + P[2] * m.my;
      used++;
    }
    const det = a * c - b * b;
    if (used < 3 || det < 1e-6) return { pivot: guess, used };
    const x = (c * p - b * q) / det, y = (a * q - b * p) / det;
    if (Math.hypot(x - guess[0], y - guess[1]) > maxShift) return { pivot: guess, used: 0 };
    return { pivot: [x, y], used };
  }

  /** Hoek van de 12 iconen (index 0 = 1 uur ... 11 = 12 uur): grootste donkere vorm per uur. */
  function iconAngles(bg, pivot, G) {
    const S = G.S, [cx, cy] = pivot;
    const lum = new Float32Array(S * S);
    for (let i = 0; i < S * S; i++) lum[i] = (bg[i * 3] + bg[i * 3 + 1] + bg[i * 3 + 2]) / 3;
    const R = Math.max(3, Math.round(G.icon * 0.9));
    const local = boxBlur(lum, S, R);
    const rIn = G.iconR - G.icon * 0.75, rOut = G.iconR + G.icon * 0.6;
    const dark = new Uint8Array(S * S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const r = Math.hypot(x - cx, y - cy);
      if (r < rIn || r > rOut) continue;
      const i = y * S + x;
      if (lum[i] < local[i] - 18) dark[i] = 1;
    }
    // Componenten; per uur de grootste binnen ±13°.
    const lab = new Int32Array(S * S).fill(-1), comps = [];
    const stack = [];
    for (let i = 0; i < dark.length; i++) {
      if (!dark[i] || lab[i] >= 0) continue;
      const id = comps.length;
      let n = 0, sx = 0, sy = 0, x0 = S, x1 = 0, y0 = S, y1 = 0;
      stack.push(i); lab[i] = id;
      while (stack.length) {
        const j = stack.pop(), x = j % S, y = (j / S) | 0;
        n++; sx += x; sy += y;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        for (const k of [j - 1, j + 1, j - S, j + S, j - S - 1, j - S + 1, j + S - 1, j + S + 1]) {
          if (k >= 0 && k < dark.length && dark[k] && lab[k] < 0) { lab[k] = id; stack.push(k); }
        }
      }
      // Bounding box als oppervlakte: een lijnicoon (ring) telt zo als één grote vorm.
      comps.push({ n, x: sx / n, y: sy / n, box: (x1 - x0 + 1) * (y1 - y0 + 1) });
    }
    const out = [];
    for (let k = 0; k < 12; k++) {
      const want = (k + 1) * 30;
      let best = null;
      for (const c of comps) {
        const a = deg(c.x - cx, c.y - cy);
        if (Math.abs(wrap(a - want)) > 13 || c.n < 8) continue;
        if (c.box < 0.25 * G.icon * G.icon) continue;
        if (!best || c.box > best.box) best = c;
      }
      out.push(best ? deg(best.x - cx, best.y - cy) : null);
    }
    return out;
  }
  function boxBlur(src, S, R) {
    const I = new Float64Array((S + 1) * (S + 1));
    for (let y = 0; y < S; y++) {
      let row = 0;
      for (let x = 0; x < S; x++) { row += src[y * S + x]; I[(y + 1) * (S + 1) + x + 1] = I[y * (S + 1) + x + 1] + row; }
    }
    const out = new Float32Array(S * S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const xa = Math.max(0, x - R), xb = Math.min(S, x + R + 1), ya = Math.max(0, y - R), yb = Math.min(S, y + R + 1);
      out[y * S + x] = (I[yb * (S + 1) + xb] - I[ya * (S + 1) + xb] - I[yb * (S + 1) + xa] + I[ya * (S + 1) + xa]) / ((xb - xa) * (yb - ya));
    }
    return out;
  }
  function circMedian(list) {
    if (!list.length) return 0;
    const s = list.slice().sort((a, b) => a - b);
    return s[(s.length - 1) >> 1];
  }

  /** Referentiehoek per uur: het icoon als dat gevonden is en klopt, anders uur*30 + globale draaiing. */
  function references(icons, fallbackOffset) {
    const offs = [];
    icons.forEach((a, k) => { if (a != null) offs.push(wrap(a - (k + 1) * 30)); });
    const enough = offs.length >= 8;
    const off = enough ? circMedian(offs) : (fallbackOffset || 0);
    const refs = icons.map((a, k) => {
      const nominal = norm((k + 1) * 30 + off);
      return a != null && enough && Math.abs(wrap(a - nominal)) < 4 ? a : nominal;
    });
    return { refs, offset: off, icons: offs.length, fromIcons: enough };
  }

  // ------------------------------------------------------------------ van graden naar ticks
  /** Ticks per graad met de klok mee, per sector (index 0 = 1 uur), uit de kalibratietabel. */
  function slopes(table) {
    const n = 12, diffs = [];
    for (let i = 0; i < n; i++) diffs.push(table[(i + 1) % n] - table[i]);       // van uur i+1 naar i+2
    const seam = diffs.reduce((bi, d, i) => (Math.abs(d) > Math.abs(diffs[bi]) ? i : bi), 0);
    const others = diffs.filter((_, i) => i !== seam);
    const avg = others.reduce((s, d) => s + d, 0) / others.length;
    const out = [];
    for (let s = 0; s < n; s++) {
      const cand = [diffs[(s + n - 1) % n], diffs[s]].filter((d, j) => (j ? s : (s + n - 1) % n) !== seam &&
        Math.sign(d) === Math.sign(avg) && Math.abs(d) > 0.4 * Math.abs(avg) && Math.abs(d) < 1.8 * Math.abs(avg));
      const d = cand.length ? cand.reduce((a, b) => a + b, 0) / cand.length : avg;
      out.push(d / 30);
    }
    return out;
  }

  /** Bijstelling in ticks voor een hoekfout (+ = met de klok mee voorbij het icoon). */
  function correction(err, slope, o) {
    const opt = Object.assign({ gain: 0.8, dead: 0.6, step: 12 }, o || {});
    if (Math.abs(err) < opt.dead) return 0;
    let t = Math.round(-opt.gain * err * slope);
    if (!t) t = -Math.sign(err * slope);
    return Math.max(-opt.step, Math.min(opt.step, t));
  }

  root.SCVision = {
    PLATE, ICON_R, TIP, wrap, plateOutline, norm, deg, homography, apply, plateCorners, rectify, average,
    findBoard, quadShift, meanQuad, geom, background, matchExposure, measureHand, fitPivot,
    iconAngles, references, slopes, correction, isWood,
  };
})(typeof self !== "undefined" ? self : globalThis);
