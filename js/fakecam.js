/* Nepcamera voor de simulatie (Mac) en de test: tekent een virtuele Stata Clock zoals een
   iPhone-camera hem zou zien (scheef, met ruis), met wijzers die expres een beetje fout staan.
   Puur rekenwerk, zonder DOM. Alleen gebruikt in simulatie, nooit op de echte klok. */
(function (root) {
  "use strict";
  const V = root.SCVision;
  const MM = 0.55, HALF = 110, CORNER = 11;
  const HAND_RGB = { 1: [228, 230, 232], 2: [47, 125, 80], 3: [177, 46, 64], 4: [217, 182, 80], 5: [63, 159, 226], 6: [35, 35, 37] };

  function rng(seed) {
    let s = seed >>> 0 || 1;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }

  /** Waarheid: welke hoek een wijzer echt heeft bij een aantal ticks (met vaste fouten per uur). */
  class Truth {
    constructor(tables, seed, maxErr) {
      const r = rng(seed || 7);
      this.maps = {};
      for (const [h, table] of Object.entries(tables)) {
        const pts = table.map((t, s) => [t, (s + 1) * 30 + (r() * 2 - 1) * (maxErr || 3.5)]).sort((a, b) => a[0] - b[0]);
        for (let i = 1; i < pts.length; i++) {            // hoeken doorlopend maken
          while (pts[i][1] - pts[i - 1][1] > 180) pts[i][1] -= 360;
          while (pts[i][1] - pts[i - 1][1] < -180) pts[i][1] += 360;
        }
        this.maps[h] = pts;
      }
    }
    angle(hand, ticks) {
      const p = this.maps[hand];
      if (!p) return null;
      let i = 1;
      while (i < p.length - 1 && ticks > p[i][0]) i++;
      const [t0, a0] = p[i - 1], [t1, a1] = p[i];
      return V.norm(a0 + (a1 - a0) * (ticks - t0) / (t1 - t0));
    }
  }

  function seg(px, py, ax, ay, bx, by) {
    const vx = bx - ax, vy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy)));
    return Math.hypot(px - ax - t * vx, py - ay - t * vy);
  }

  /** Vlakke plaat (S×S, RGB Float32) met wijzers op de opgegeven hoeken {wijzer: graden}. */
  function renderFace(angles, S) {
    const u = S / 220;                         // pixels per eenheid
    const out = new Float32Array(S * S * 3);
    const hands = Object.keys(angles).map(Number).sort((a, b) => a - b);
    const geo = hands.map((h) => {
      const a = angles[h] * Math.PI / 180, T = V.TIP[h];
      return { h, sx: Math.sin(a), sy: -Math.cos(a), T, rgb: HAND_RGB[h] };
    });
    const icons = [];
    for (let k = 1; k <= 12; k++) {
      const a = k * 30 * Math.PI / 180;
      icons.push([Math.sin(a) * 87, -Math.cos(a) * 87]);
    }
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const X = x / u - HALF, Y = y / u - HALF;       // eenheden, as in (0,0)
        const o = (y * S + x) * 3;
        // houten plaat met nerf
        const g = 1 + 0.035 * Math.sin(X * 0.35 + Math.sin(Y * 0.05) * 3) + 0.02 * (X + Y) / 220;
        let c = [220 * g, 186 * g, 144 * g];
        for (const [ix, iy] of icons) {
          const d = Math.hypot(X - ix, Y - iy);
          if (Math.abs(d - 6) < 0.6 || (d < 6 && (Math.abs(X - ix) < 0.5 || Math.abs(Y - iy) < 0.5))) c = [30, 27, 24];
          const ty = Y - (iy + 10);                         // label onder het icoon
          if (ty > 0 && ty < 3 && Math.abs(X - ix) < 9 && ((X - ix + 20) % 3.2) < 1.6) c = [40, 36, 31];
        }
        // schaduw van de wijzers
        for (const w of geo) {
          const SX = X - 0.6, SY = Y - 1.1;
          if (handHit(SX, SY, w)) { c = c.map((v) => v * 0.72); break; }
        }
        // wijzers, langste onderaan
        for (const w of geo) if (handHit(X, Y, w)) c = w.rgb.slice();
        if (Math.hypot(X, Y) < 8) c = [29, 28, 27];
        out[o] = c[0]; out[o + 1] = c[1]; out[o + 2] = c[2];
      }
    }
    return out;
  }
  function handHit(X, Y, w) {
    const r = X * w.sx + Y * w.sy;                      // langs de wijzer
    if (r < 0 || r > w.T) return false;
    const cx = w.sx * (w.T - 10), cy = w.sy * (w.T - 10);
    if (Math.hypot(X - cx, Y - cy) < 6.2) return true;
    if (seg(X, Y, 0, 0, w.sx * w.T, w.sy * w.T) < (r > w.T - 10 ? 1.6 * (w.T - r) / 10 + 0.3 : 1.4)) return true;
    return false;
  }

  /** Camerabeeld (RGBA) met de plaat op de vierhoek quad (lb, rb, ro, lo). */
  function renderCamera(face, S, quad, W, H, seed, gain) {
    const r = rng(seed || 1);
    const data = new Uint8ClampedArray(W * H * 4);
    const Hm = V.homography(quad, [[0, 0], [S, 0], [S, S], [0, S]]);
    const k = gain || 1;
    const c = CORNER / 220 * S;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const [fx, fy] = V.apply(Hm, x + 0.5, y + 0.5);
        let rgb;
        const inside = fx >= 0 && fy >= 0 && fx < S - 1 && fy < S - 1;
        const dx = Math.max(0, c - fx, fx - (S - c)), dy = Math.max(0, c - fy, fy - (S - c));
        if (inside && Math.hypot(dx, dy) <= c) {
          const x0 = fx | 0, y0 = fy | 0, ax = fx - x0, ay = fy - y0;
          const i = (y0 * S + x0) * 3, j = i + S * 3;
          rgb = [0, 1, 2].map((ch) => (1 - ax) * (1 - ay) * face[i + ch] + ax * (1 - ay) * face[i + 3 + ch] +
                                        (1 - ax) * ay * face[j + ch] + ax * ay * face[j + 3 + ch]);
        } else {
          const t = 150 + 20 * y / H;
          rgb = [t, t, t + 6];
        }
        const o = (y * W + x) * 4;
        const n = (r() - 0.5) * 10;
        data[o] = rgb[0] * k + n; data[o + 1] = rgb[1] * k + n; data[o + 2] = rgb[2] * k + n; data[o + 3] = 255;
      }
    }
    return { w: W, h: H, data };
  }

  const DEFAULT_QUAD = [[100, 190], [628, 214], [612, 742], [88, 722]];

  root.SCFakeCam = { Truth, renderFace, renderCamera, DEFAULT_QUAD, rng };
})(typeof self !== "undefined" ? self : globalThis);
