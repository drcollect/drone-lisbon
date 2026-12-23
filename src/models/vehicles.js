// Trams, cars, tuk-tuk and boats. Everything faces -z, is centred on x/z and stands on y = 0 (boats: y = 0 is the water).
import * as THREE from 'three';
import { box, cyl, tube, merge, place } from './kit.js';
import { skin, soup, sweep, turned, wheelRing, softBox, mirrorX } from './bike.js';
import { M as S, Part, asBy, finish, gap, picture, block, turn, smooth, PIC } from './shape.js'; import { LIT, seat, pole, place as sit, withSeats } from './inside.js';

const PI = Math.PI, TAU = PI * 2, lerp = (a, b, t) => a + (b - a) * t;
const TYRE = '#0f1011', TRIM = '#17191b', YEL = '#f6bb02', CREAM = '#f2ede0', WOOD = '#6a4325', GLASS = '#1b2429', ROOF = '#c3c7c5', IRON = '#1e2022', STEEL = '#8b9094', BRASS = '#b58a3c', RED = '#a5120f', LAMP = '#fff4d8';

/** Thin open-ended bar: 2 triangles per side. */
const bar = (a, b, r, color, seg = 3) => { const v = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]) + Math.abs(b[2] - a[2]); return sweep([a, b], r, color, { line: true, seg, caps: [false, false], side: v ? [0, 1, 0] : [1, 0, 0] }); };

/** Collects flat quads that each know which way they face. */
class Quads {
  pos = []; cols = []; I = null; // I: Part for the inner side of walls
  tri(a, b, c, color, n) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (Math.hypot(...x) < 1e-9) return;
    if (x[0] * n[0] + x[1] * n[1] + x[2] * n[2] < 0) [b, c] = [c, b];
    this.pos.push(...a, ...b, ...c); this.cols.push(color);
  }
  quad(a, b, c, d, color, n) { this.tri(a, b, c, color, n); this.tri(a, c, d, color, n); }
  done(crease = 0.5) { return soup(this.pos, this.cols, { flip: false, crease }); }
}

const quadOf = (a, b, c, d, color, n) => { const Q = new Quads(); Q.quad(a, b, c, d, color, n); return Q.done(); };

/**
 * Upright wall from plan point A to B ([x,z]; the outside is on the right-hand side when seen from above with -z up, going
 * front -> right -> back -> left), between y0 and y1 (color may be y => colour, changing at height `cut`), with openings: { t0, t1, y0, y1, depth, frame, frameColor, glass, bar }.
 */
function wall(Q, A, B, y0, y1, color, ops = [], cut = y0) {
  const dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz), d = [dx / L, dz / L], n = [d[1], 0, -d[0]];
  const P = (t, y, dep = 0) => [A[0] + d[0] * t - n[0] * dep, y, A[1] + d[1] * t - n[2] * dep];
  const uniq = (a) => [...new Set(a.map((v) => +v.toFixed(5)))].sort((p, q) => p - q);
  const ts = uniq([0, L, ...ops.flatMap((o) => [o.t0, o.t1])]), ys = uniq([y0, cut, y1, ...ops.flatMap((o) => [o.y0, o.y1])]);
  for (let i = 0; i < ts.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
    const t = (ts[i] + ts[i + 1]) / 2, y = (ys[j] + ys[j + 1]) / 2; if (ops.some((o) => t > o.t0 && t < o.t1 && y > o.y0 && y < o.y1)) continue;
    Q.quad(P(ts[i], ys[j]), P(ts[i + 1], ys[j]), P(ts[i + 1], ys[j + 1]), P(ts[i], ys[j + 1]), typeof color === 'function' ? color(y) : color, n);
  }
  if (Q.I && y1 > 0.7) { const F = 0.62, e = 0.075, io = ops.map((o) => { const f = (o.frame ?? 0.04) * 0.8; return { t0: o.t0 + f, t1: o.t1 - f, y0: Math.max(o.y0 + (o.glass === null ? 0 : f), F), y1: o.y1 - f }; }), us = uniq([0, L, ...io.flatMap((o) => [o.t0, o.t1])]), vs = uniq([Math.max(y0, F), y1, ...(y0 < 1.38 && y1 > 1.38 ? [1.38] : []), ...io.flatMap((o) => [o.y0, o.y1])]);
    for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < vs.length - 1; j++) { const t = (us[i] + us[i + 1]) / 2, y = (vs[j] + vs[j + 1]) / 2; if (io.some((o) => t > o.t0 && t < o.t1 && y > o.y0 && y < o.y1)) continue; Q.I.quad(P(us[i], vs[j], e), P(us[i + 1], vs[j], e), P(us[i + 1], vs[j + 1], e), P(us[i], vs[j + 1], e), y < 1.38 ? '#7d5130' : '#8f6540', [S.wood, 0, LIT], [-n[0], 0, -n[2]]); } }
  for (const o of ops) {
    const dep = o.depth ?? 0.055, f = o.frame ?? 0.04, fc = o.frameColor ?? WOOD, fd = f ? 0.014 : 0, up = [0, 1, 0], rt = [d[0], 0, d[1]], neg = (v) => v.map((q) => -q), g = 0.012;
    const a0 = o.t0, a1 = o.t1, b0 = o.y0, b1 = o.y1, i0 = a0 + f, i1 = a1 - f, j0 = b0 + f, j1 = b1 - f;
    if (f) { // frame face, reaching a little behind the wall so that no gap shows
      Q.quad(P(a0 - g, b0 - g, fd), P(a1 + g, b0 - g, fd), P(i1, j0, fd), P(i0, j0, fd), fc, n); Q.quad(P(a0 - g, b1 + g, fd), P(a1 + g, b1 + g, fd), P(i1, j1, fd), P(i0, j1, fd), fc, n);
      Q.quad(P(a0 - g, b0 - g, fd), P(a0 - g, b1 + g, fd), P(i0, j1, fd), P(i0, j0, fd), fc, n); Q.quad(P(a1 + g, b0 - g, fd), P(a1 + g, b1 + g, fd), P(i1, j1, fd), P(i1, j0, fd), fc, n);
    }
    const rc = o.reveal ?? fc;
    Q.quad(P(i0, j0, fd), P(i1, j0, fd), P(i1, j0, dep), P(i0, j0, dep), rc, up); Q.quad(P(i0, j1, fd), P(i1, j1, fd), P(i1, j1, dep), P(i0, j1, dep), rc, neg(up));
    Q.quad(P(i0, j0, fd), P(i0, j1, fd), P(i0, j1, dep), P(i0, j0, dep), rc, rt); Q.quad(P(i1, j0, fd), P(i1, j1, fd), P(i1, j1, dep), P(i1, j0, dep), rc, neg(rt));
    if (o.glass !== null) Q.quad(P(i0, j0, dep), P(i1, j0, dep), P(i1, j1, dep), P(i0, j1, dep), o.glass ?? GLASS, n);
    for (const y of o.bar ?? []) Q.quad(P(i0, y - 0.016, dep - 0.02), P(i1, y - 0.016, dep - 0.02), P(i1, y + 0.016, dep - 0.02), P(i0, y + 0.016, dep - 0.02), fc, n);
  }
  return P;
}
const flanged = (r, w, seg, x) => { const g = wheelRing([[-w / 2, r * 0.7], [-w / 2, r * 1.06], [-w * 0.2, r * 1.06], [-w * 0.2, r], [w / 2, r], [w / 2, r * 0.8], [w * 0.2, r * 0.74], [w * 0.3, r * 0.25], [w / 2, r * 0.2], [w / 2, 0]], (i, j) => (j < 6 ? '#6d7174' : '#2b2d2f'), seg, { crease: 0.5 }); return x > 0 ? g.translate(x, 0, 0) : mirrorX(g).translate(x, 0, 0); };

// ---------------------------------------------------------------- the historic tram

const F0 = [0.42, 4.05], F1 = [0.90, 3.70], F2 = [0.985, 3.48], F3 = [1.2, 2.36]; // plan corners of the window band [x, |z|]
const dashCurve = (off = 0, n = 6) => { // rounded end from the left platform corner to the right one, front end (-z)
  const key = [[0, 4.115], [0.2, 4.108], [0.4, 4.08], [0.6, 4.005], [0.78, 3.88], [0.91, 3.71], [0.985, 3.48]], c = new THREE.CatmullRomCurve3(key.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const right = c.getPoints(n).map((p) => [p.x, -p.z]), all = [...right.slice(1).reverse().map(([x, z]) => [-x, z]), ...right];
  return all.map(([x, z], i) => { const a = all[Math.max(i - 1, 0)], b = all[Math.min(i + 1, all.length - 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [x + (b[1] - a[1]) / l * off, z - (b[0] - a[0]) / l * off]; });
};
/** The whole body outline as a closed loop, front -> right -> back -> left. */
const outline = (off = 0, n = 6) => { const f = dashCurve(off, n), side = [[F3[0] + off, -F3[1]], [F3[0] + off, 0], [F3[0] + off, F3[1]]]; return [...f, ...side, ...f.map(([x, z]) => [-x, -z]), ...side.map(([x, z]) => [-x, -z])]; };

/** Where the trolley pole touches the wire, relative to the tram's origin. */
export const TRAM_POLE = [0, 5.5, 4.55];
const KINDS = [[[YEL, CREAM], S.paint], [[WOOD, '#4a3020', '#6d5236', '#6e5a41', '#7b6a50', '#3a2c20'], S.wood], [GLASS, S.glass, 0.26], [[STEEL, '#6d7174', '#c9ccca'], S.metal], [BRASS, S.metal, -0.02], ['#a9bcc6', S.metal, -0.2], [LAMP, S.light, 1], [RED, S.light, 0.9], ['#f29a1f', S.light, 0.35], [[ROOF, '#a8aca9'], S.plastic, 0.22], ['#26343a', S.plastic, -0.4], ['#3b3429', S.cloth]], REST = [S.plastic, 0.12, 0];
const BACKLIT = new THREE.Color(1.5, 1.5, 1.5), LEDS = new THREE.Color(2, 2, 2);
export function tramClassic() {
  const I = new Part(0.5), out = [], Q = new Quads(); Q.I = I; const y0 = 0.48, sill = 1.33, w0 = 1.40, w1 = 2.34, top = 2.66;
  const mz = ([x, z], s) => [x, z * s], neg = ([x, z]) => [-x, z];
  // --- rounded yellow ends below the windows
  for (const s of [1, -1]) {
    const band = [[y0, IRON, 0], [0.57, IRON, 0], [0.57, YEL, 0], [1.2, YEL, 0], [1.2, CREAM, 0.006], [1.225, CREAM, 0.006], [1.225, YEL, 0], [sill, YEL, 0]];
    const cs = [0, 0.006].reduce((m, o) => (m[o] = dashCurve(o, 8), m), {}), rows = band.map(([y, , o]) => cs[o].map(([x, z]) => [x * s, y, z * s]));
    out.push(skin(rows, (i) => (i === 3 || i === 5 ? null : i === 4 ? CREAM : i < 1 ? IRON : YEL), { crease: 0.8, flip: false }));
    // belt rail hides the step between round dash and flat windows; ledge on top
    const belt = dashCurve(0.02, 8), pts = (s > 0 ? [[-F3[0] - 0.02, -F3[1]], ...belt] : [...belt, [F3[0] + 0.02, -F3[1]]]).map(([x, z]) => [x * s, 1.365, z * s]);
    out.push(sweep(pts, () => [0.038, 0.05], CREAM, { line: true, seg: 4, side: [0, 1, 0], pow: 0.55, crease: 0.6 }));
  }
  // --- window band, front centre -> right -> back -> left
  const W = (a, b, ops) => wall(Q, a, b, sill, top, CREAM, ops), len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const win = (a, b, m = 0.05, o = {}) => ({ t0: m, t1: len(a, b) - m, y0: w0, y1: w1, ...o });
  for (const s of [-1, 1]) { // s = -1 front end, 1 rear end; go clockwise in both
    const R = (p) => (s < 0 ? [p[0], -p[1]] : [-p[0], p[1]]), Lft = (p) => (s < 0 ? [-p[0], -p[1]] : [p[0], p[1]]);
    W(Lft(F0), R(F0), [win(F0, neg(F0), 0.045, { bar: [2.08] })]); W(R(F0), R(F1), [win(F0, F1, 0.045, { bar: [2.08] })]); W(Lft(F1), Lft(F0), [win(F0, F1, 0.045, { bar: [2.08] })]);
    W(R(F1), R(F2), []); W(Lft(F2), Lft(F1), []);
  }
  // main sides: five windows each, with a transom bar; below them the long yellow panel
  const five = Array.from({ length: 5 }, (_, i) => ({ t0: 0.09 + i * 0.922, t1: 0.09 + i * 0.922 + 0.832, y0: w0, y1: w1, bar: [2.03] }));
  W([F3[0], -F3[1]], [F3[0], F3[1]], five); W([-F3[0], F3[1]], [-F3[0], -F3[1]], five);
  const low = (a, b) => { wall(Q, a, b, y0, 0.57, IRON); wall(Q, a, b, 0.57, sill, YEL); };
  low([F3[0], -F3[1]], [F3[0], F3[1]]); low([-F3[0], F3[1]], [-F3[0], -F3[1]]);
  // platforms: open folding doors on the right at the front and the rear, a window on the left
  const doorL = len(F2, F3), D = { t0: 0.16, t1: doorL - 0.13 };
  for (const z of [-1, 1]) {
    const a = mz(F2, z), b = mz(F3, z), [A, B] = z < 0 ? [a, b] : [b, a], flipT = z > 0, t0 = flipT ? doorL - D.t1 : D.t0, t1 = flipT ? doorL - D.t0 : D.t1;
    const P = wall(Q, A, B, y0, top, (y) => (y > sill ? CREAM : YEL), [{ t0, t1, y0: 0.5, y1: w1 + 0.02, depth: 0.1, frame: 0.045, reveal: '#4a3020', glass: null }], sill);
    // steps, folded leaves with glass, brass handrails
    const mid = P((t0 + t1) / 2, 0, 0.12), ang = Math.atan2(B[0] - A[0], B[1] - A[1]);
    out.push(box(0.3, 0.16, t1 - t0 - 0.1, '#3a2c20', mid[0] - 0.12, 0.5, mid[2], [0, ang, 0]), box(0.22, 0.035, t1 - t0 - 0.04, IRON, mid[0] + 0.14, 0.33, mid[2], [0, ang, 0]));
    for (const [t, q] of [[t0 + 0.075, 1], [t1 - 0.075, -1]]) for (const k of [0, 1]) {
      const c = P(t + q * k * 0.05, 0, 0.13), r = [0, ang + q * (k ? 0.16 : -0.12), 0];
      out.push(box(0.27, 1.62, 0.028, WOOD, c[0], 0.68, c[2], r), box(0.17, 0.95, 0.034, GLASS, c[0], 1.22, c[2], r));
    }
    for (const t of [t0 - 0.02, t1 + 0.02]) { const p = P(t, 0, -0.035); out.push(tube([p[0], 0.75, p[2]], [p[0], 1.75, p[2]], 0.014, BRASS, 6)); }
    // left side of the same platform
    const la = neg(a), lb = neg(b), [LA, LB] = z < 0 ? [lb, la] : [la, lb];
    wall(Q, LA, LB, y0, 0.57, IRON); wall(Q, LA, LB, 0.57, sill, YEL); wall(Q, LA, LB, sill, top, CREAM, [{ t0: 0.12, t1: doorL - 0.12, y0: w0, y1: w1, bar: [2.03] }]);
  }
  out.push(Q.done());
  // side belt rails and the thin line below
  for (const s of [1, -1]) out.push(box(0.05, 0.075, 2 * F3[1], CREAM, s * (F3[0] + 0.004), 1.327, 0), box(0.012, 0.025, 2 * F3[1], CREAM, s * (F3[0] + 0.002), 1.2, 0));
  // --- roof: low curved main roof, clerestory with small windows, both light grey
  const loop = outline(0.075, 6), N = loop.length, spine = 2.15, rings = [];
  rings.push(outline(0.0, 6).map(([x, z]) => [x, top - 0.02, z]), loop.map(([x, z]) => [x, top - 0.005, z]), loop.map(([x, z]) => [x, top + 0.04, z]));
  for (const h of [0.035, 0.1, 0.2, 0.33, 0.48, 0.64]) rings.push(loop.map(([x, z]) => [lerp(x, 0, h), top + 0.04 + 0.235 * Math.sqrt(1 - (1 - h) ** 2), lerp(z, Math.max(-spine, Math.min(spine, z)), h)]));
  out.push(skin(rings, (i) => (i < 2 ? '#a8aca9' : ROOF), { loop: true, crease: 0.9 }));
  const cl = (w, l, n = 5) => { const p = []; for (const s of [-1, 1]) for (let k = 0; k <= n; k++) { const a = -PI / 2 + PI * k / n; p.push([-s * w * Math.sin(a), s * (l - w * 0.8) + s * w * 0.8 * Math.cos(a)]); } return p; };
  const cr = [[2.86, 0.52, 2.95], [3.115, 0.52, 2.95], [3.115, 0.575, 3.03], [3.145, 0.575, 3.03], [3.2, 0.5, 2.95], [3.255, 0.36, 2.8], [3.29, 0.18, 2.6]].map(([y, w, l]) => cl(w, l).map(([x, z]) => [x, y, z]));
  out.push(skin(cr, (i) => (i < 1 ? CREAM : i < 3 ? '#a8aca9' : ROOF), { loop: true, caps: [false, true], crease: 0.8 }));
  for (const s of [1, -1]) for (let i = 0; i < 8; i++) out.push(box(0.012, 0.105, 0.5, '#26343a', s * 0.522, 2.978, -2.03 + i * 0.58));
  // roof boards, ventilators
  for (const z of [-2.1, 2.2]) out.push(softBox(0.26, 0.09, 0.36, 0.03, '#a8aca9', 0, 3.32, z, [0, 0, 0], 1));
  // --- trolley pole with its spring base, and the rope down to the rear
  const T = TRAM_POLE, b = [0, 3.46, 0.35];
  out.push(box(0.5, 0.05, 1.1, '#6e5a41', 0, 3.285, 0.3), cyl(0.09, 0.14, 0.13, IRON, 0, 3.335, 0.35, 10), sweep([[0, 3.44, -0.12], b, T], (t) => 0.03 - 0.016 * t, IRON, { line: true, seg: 7 }));
  for (const x of [-0.07, 0.07]) out.push(tube([x, 3.4, -0.12], [x, 3.47, 0.75], 0.022, STEEL, 6));
  out.push(box(0.045, 0.09, 0.14, BRASS, 0, T[1] - 0.05, T[2]), tube([0, T[1] - 0.12, T[2] - 0.1], [0.25, 1.5, 4.17], 0.006, '#3b3429', 4));
  // --- ends: headlight, destination box, bumper, lifeguard, lamps, mirrors
  for (const s of [-1, 1]) {
    const e = [], z = (v) => -v; // built for the front, turned round for the rear
    e.push(softBox(0.8, 0.26, 0.1, 0.025, CREAM, 0, 2.5, z(4.06), [0, 0, 0], 1), box(0.7, 0.18, 0.012, '#141719', 0, 2.41, z(4.115))); for (const [y, h, w, r, c, zz] of [[2.5, 0.0625, 0.32, PIC.dest, BACKLIT, 4.126], [0.7, 0.05, 0.118, PIC.fleet, YEL, 4.122]]) picture(I, [0, y, s * zz], [s * w, 0, 0], [0, h, 0], r, c);
    if (s < 0) {
      e.push(turned([0, 0.93, z(4.08)], [0, 0.93, z(9)], [[0, 0.17], [0.03, 0.172], [0.05, 0.135], [0.13, 0.14], [0.145, 0.152], [0.17, 0.152], [0.176, 0.128]], (i) => (i < 2 ? YEL : i < 3 ? IRON : '#c9ccca'), 22));
      e.push(turned([0, 0.93, z(4.24)], [0, 0.93, z(9)], [[0, 0.13], [0.02, 0.118], [0.036, 0.07], [0.042, 0.002]], LAMP, 20));
      e.push(sweep([[0.05, 1.42, z(4.075)], [0.16, 1.72, z(4.08)], [0.2, 1.98, z(4.07)]], 0.008, IRON, { n: 3, seg: 4 }));
      for (const x of [1, -1]) e.push(sweep([[x * 0.93, 2.3, z(3.72)], [x * 1.13, 2.28, z(3.86)], [x * 1.16, 2.16, z(3.87)]], 0.011, IRON, { n: 5, seg: 5 }), softBox(0.15, 0.24, 0.035, 0.015, IRON, x * 1.17, 2.02, z(3.87), [0, x * -0.25, 0], 1), box(0.12, 0.2, 0.004, '#a9bcc6', x * 1.165, 1.92, z(3.85), [0, x * -0.25, 0]));
    } else e.push(softBox(0.46, 0.2, 0.03, 0.012, IRON, 0, 0.93, z(4.12), [0, 0, 0], 1));
    for (const x of [1, -1]) {
      const c = [x * 0.66, 0.8, z(3.97)], d = [x * 0.45, 0, z(1)];
      e.push(turned(c, [c[0] + d[0], c[1], c[2] + d[2]], [[0, 0.06], [0.04, 0.06], [0.055, 0.045], [0.06, 0.002]], (i) => (i < 1 ? IRON : s < 0 ? '#f29a1f' : RED), 12));
      if (s > 0) e.push(turned([c[0], 1.0, c[2]], [c[0] + d[0], 1.0, c[2] + d[2]], [[0, 0.045], [0.04, 0.045], [0.05, 0.002]], '#f29a1f', 10));
    }
    const bp = dashCurve(0.045, 7).filter(([x]) => Math.abs(x) < 0.95).map(([x, q]) => [x, 0.525, q]);
    e.push(sweep(bp, () => [0.06, 0.04], '#4a4e50', { line: true, seg: 4, side: [0, 1, 0], pow: 0.5, crease: 0.5 }), box(0.16, 0.12, 0.2, IRON, 0, 0.36, z(4.08)));
    // lifeguard: slatted wooden tray and gate under the platform
    for (let i = 0; i < 8; i++) { const x = -0.7 + i * 0.2; e.push(box(0.09, 0.022, 0.5, '#6d5236', x, 0.17, z(3.72), [0.35, 0, 0])); }
    for (const [y, q] of [[0.1, 3.94], [0.245, 3.52]]) e.push(box(1.62, 0.035, 0.035, IRON, 0, y, z(q)));
    for (const x of [-0.74, 0.74]) e.push(tube([x, 0.13, z(3.9)], [x, 0.5, z(3.8)], 0.018, IRON, 5), tube([x, 0.26, z(3.5)], [x, 0.5, z(3.5)], 0.018, IRON, 5));
    out.push(e.map((g) => (s < 0 ? g : g.rotateY(PI))));
  }
  const fl = outline(0, 5), Fq = new Quads(); // closed floor, so that no light falls through
  for (let i = 0; i < fl.length; i++) { const a = fl[i], b = fl[(i + 1) % fl.length]; Fq.tri([0, y0, 0], [a[0], y0, a[1]], [b[0], y0, b[1]], IRON, [0, -1, 0]); I.tri([0, 0.62, 0], [a[0], 0.62, a[1]], [b[0], 0.62, b[1]], '#6b4a30', [S.wood, 0, LIT], [0, 1, 0]); I.tri([0, 2.62, 0], [a[0], 2.6, a[1]], [b[0], 2.6, b[1]], '#d9ceb4', [S.plastic, 0, LIT], [0, -1, 0]); }
  classicInside(I);
  for (const s of [1, -1]) { for (const z of [-1.18, 0, 1.18]) gap(I, [0.6, 0.8, 1.0, 1.18].map((y) => [[s * (F3[0] - 0.0005), y, z], [s, 0, 0]]), { w: 0.005, b: 0.003, edge: [YEL, [S.paint + 32, 0, 0]] }); picture(I, [s * (F3[0] + 0.004), 1.02, s * -0.6], [0, 0, s * -0.115], [0, 0.049, 0], PIC.fleet, YEL); for (const z of [-1.95, 1.95]) for (let i = 0; i < 5; i++) block(I, [s * (F3[0] + 0.004), 0.72 + i * 0.045, z], [0.006, 0.008, 0.2], [YEL, [S.paint, 0, 0.25]], { roll: s * 0.5 }); }
  out.push(Fq.done());
  // --- short truck: four wheels, side frames, springs, axle boxes, motor; dark floor
  out.push(box(1.9, 0.1, 6.6, '#17181a', 0, 0.44, 0), box(0.75, 0.24, 1.3, '#17181a', 0, 0.2, 0));
  for (const s of [1, -1]) {
    for (const z of [-0.98, 0.98]) {
      out.push(flanged(0.36, 0.13, 20, s * 0.5).translate(0, 0.36, z), softBox(0.14, 0.2, 0.22, 0.03, '#33373a', s * 0.72, 0.36, z, [0, 0, 0], 1));
      for (let k = 0; k < 4; k++) out.push(box(0.07, 0.02, 0.72 - k * 0.15, '#3b3f42', s * 0.74, 0.44 + k * 0.022 - 0.02, z));
      out.push(box(0.09, 0.26, 0.06, '#2a2c2e', s * 0.5, 0.2, z * 1.44));
    }
    out.push(box(0.06, 0.1, 3.3, '#2a2c2e', s * 0.72, 0.24, 0), box(0.06, 0.06, 1.0, '#7b6a50', s * 0.52, 0.045, 0), tube([s * 0.72, 0.42, -1.6], [s * 0.72, 0.26, -1.05], 0.02, '#2a2c2e', 5), tube([s * 0.72, 0.42, 1.6], [s * 0.72, 0.26, 1.05], 0.02, '#2a2c2e', 5));
  }
  return withSeats(finish([asBy(merge(out.flat(Infinity)), KINDS, REST), I]), I);
}

function classicInside(I) {
  const wood = ['#80522f', [S.wood, 0, LIT]], hide = ['#6b2f22', [S.cloth, 1, LIT]], brass = ['#c29a4c', [S.metal, 0, LIT]], dark = ['#1d1f21', [S.plastic, 0, LIT]];
  for (const s of [1, -1]) { const c = dashCurve(-0.07, 5).map(([x, z]) => [x * s, z * s]); I.grid([c.map(([x, z]) => [x, 0.62, z]), c.map(([x, z]) => [x, 1.42, z])], wood, [0, 0, s]); }
  for (let i = 0; i < 5; i++) { const z = -1.8 + i * 0.87; seat(I, -0.7, 0.62, z, 0.4, 1, hide, brass); seat(I, 0.9, 0.62, z, 0.21, 1, hide, brass); }
  [[-0.88, 0], [-0.5, 1], [0.9, 1], [-0.86, 3], [0.9, 4], [-0.52, 4]].forEach(([x, r]) => sit(I, x, 1.085, -1.83 + r * 0.87, 1));
  sit(I, -0.12, 0.62, -3.12, 1, { stand: true, role: 'driver' }); sit(I, 0.32, 0.62, 2.75, -1, { stand: true });
  for (const z of [-2.36, 2.36]) for (const s of [1, -1]) { block(I, [s * 0.79, 1.0, z], [0.36, 0.38, 0.025], wood); for (const x of [0.45, 1.12]) block(I, [s * x, 1.98, z], [0.035, 0.62, 0.025], wood); block(I, [s * 0.79, 2.46, z], [0.36, 0.14, 0.025], wood); }
  for (const s of [1, -1]) { for (const z of [-1.4, 0.35, 2.1]) pole(I, s * 0.34, 0.62, 2.6, z, brass); turn(I, [s * 0.36, 2.44, -2.3], [0, 0, 1], [[0, 0.014], [4.6, 0.014]], brass, 5, [false, false]); for (let i = 0; i < 9; i++) block(I, [s * 0.36, 2.33, -2.0 + i * 0.5], [0.006, 0.11, 0.018], hide); }
  for (let i = 0; i < 6; i++) turn(I, [0, 2.615, -3.1 + i * 1.24], [0, -1, 0], [[0, 0.05], [0.02, 0.085], [0.06, 0.08], [0.085, 0.045], [0.09, 0.001]], (q) => (q < 1 ? brass : ['#ffe9c0', [S.light, 1.15, 0]]), 9, [false, false]);
  // driver's stand: controller with its handle, brake wheel, gauges
  block(I, [-0.42, 1.04, -3.6], [0.15, 0.42, 0.14], dark); turn(I, [-0.42, 1.46, -3.6], [0, 1, 0], [[0, 0.15], [0.02, 0.15], [0.03, 0.05], [0.07, 0.03]], brass, 12); block(I, [-0.33, 1.535, -3.56], [0.12, 0.014, 0.018], brass, { yaw: 0.5 }); pole(I, 0.36, 0.62, 1.5, -3.62, brass, 0.02); turn(I, [0.36, 1.5, -3.62], [0, 1, 0], [[0, 0.15], [0.012, 0.165], [0.024, 0.15], [0.012, 0.13]], brass, 12, [false, false]); block(I, [0.05, 1.5, -3.86], [0.09, 0.06, 0.03], dark);
}
export function tramClassicLow() {
  const half = [[0.42, -4.1], [0.92, -3.72], [1.0, -3.42], [1.2, -2.36], [1.2, 2.36], [1.0, 3.42], [0.92, 3.72], [0.42, 4.1]], ring = [...half, ...half.map(([x, z]) => [-x, -z])];
  const lv = [[0.44, 1], [0.56, 1], [1.36, 1], [2.66, 1], [2.66, 1.05], [2.84, 0.84], [2.96, 0.42]];
  const rows = lv.map(([y, k]) => ring.map(([x, z]) => [x * k, y, k >= 1 ? z + Math.sign(z) * (k - 1) * 1.4 : z - Math.sign(z) * (1 - k) * 1.6]));
  const out = [skin(rows, (i) => (i > 3 ? ROOF : i === 0 ? IRON : i === 1 ? YEL : CREAM), { loop: true, caps: [IRON, false], crease: 0.6 })], Q = new Quads();
  // glass and door openings laid over the walls
  const pane = (a, b, m, y0, y1, c, e = 0.012) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / L, 0, -(b[0] - a[0]) / L], P = (t, y) => [lerp(a[0], b[0], t / L) + n[0] * e, y, lerp(a[1], b[1], t / L) + n[2] * e]; Q.quad(P(m, y0), P(L - m, y0), P(L - m, y1), P(m, y1), c, n); };
  for (let i = 0; i < 16; i++) { const a = ring[i], b = ring[(i + 1) % 16], k = i % 8; if (k === 1 || k === 5) continue;
    if (k === 3) for (let q = 0; q < 5; q++) { const f = (t) => [a[0], lerp(a[1], b[1], t / 5)]; pane(f(q), f(q + 1), 0.06, 1.42, 2.34, GLASS); }
    else if (k === 2 && i < 8 || i === 4) pane(a, b, 0.15, 0.56, 2.36, '#17120f'); else pane(a, b, 0.06, 1.42, 2.34, GLASS); }
  out.push(Q.done());
  const cl = (y, w, l) => [[-w, -l * 0.88], [-w * 0.5, -l], [w * 0.5, -l], [w, -l * 0.88], [w, l * 0.88], [w * 0.5, l], [-w * 0.5, l], [-w, l * 0.88]].map(([x, z]) => [x, y, z]);
  out.push(skin([cl(2.84, 0.53, 3), cl(3.13, 0.53, 3), cl(3.29, 0.3, 2.8)], (i, j) => (i ? ROOF : j === 3 || j === 7 ? '#4b565a' : CREAM), { loop: true, caps: [false, true], crease: 0.5 }));
  for (const s of [1, -1]) for (const z of [-0.98, 0.98]) out.push(place(cyl(0.36, 0.36, 0.12, IRON, 0, -0.06, 0, 8), s * 0.56, 0.36, z, [0, 0, PI / 2]));
  out.push(place(cyl(0.13, 0.15, 0.14, LAMP, 0, 0, 0, 8), 0, 0.93, -4.09, [-PI / 2, 0, 0]), box(0.68, 0.16, 0.06, '#f4f1e4', 0, 2.42, -4.12), sweep([[0, 3.28, 0.3], TRAM_POLE], 0.022, IRON, { line: true, seg: 3, caps: [false, false] }), box(1.2, 0.13, 0.1, '#3a3d3f', 0, 0.46, -4.13), box(1.2, 0.13, 0.1, '#3a3d3f', 0, 0.46, 4.13));
  return finish([asBy(merge(out), [...KINDS.filter(([c]) => c !== GLASS), [GLASS, S.glass, 1], ['#17120f', S.plastic]], REST)]);
}

// ---------------------------------------------------------------- modern articulated tram

/** Section lengths front to rear and the space between them; each section turns about its own middle. */
export const TRAM_MODERN = { lengths: [8.7, 5.4, 8.7], gap: 0.6 };
const MW = '#eff0ec', MG = '#151b1f', MD = '#2a2e31';
// half cross-section, bottom to roof middle
const MP = [[0.98, 0.17], [1.16, 0.24], [1.2, 0.5], [1.2, 0.98], [1.195, 1.05], [1.15, 2.34], [1.12, 2.5], [1.06, 2.66], [0.9, 2.8], [0.6, 2.85], [0, 2.87]];
const mRing = (z, k = 1) => [...MP.map(([x, y]) => [x * k, y, typeof z === 'function' ? z(y) : z]), ...MP.slice(0, -1).reverse().map(([x, y]) => [-x * k, y, typeof z === 'function' ? z(y) : z])];
const M = MP.length, mCell = (j) => (j < M - 1 ? j : 2 * M - 3 - j); // same number for the left and right cell; -1.. = floor
const mPaint = (kind) => (j) => { const c = mCell(j); if (j === 2 * M - 2) return MD; // floor
  if (kind === 'door') return c === 0 ? MD : c < 5 ? MG : c < 6 ? MW : c < 8 ? MW : '#b9bdbc';
  if (kind === 'post') return c === 0 ? MD : c < 3 ? YEL : MW;
  return c === 0 ? MD : c < 3 ? YEL : c === 3 ? MW : c === 4 ? (kind === 'win' ? MG : MW) : c < 8 ? MW : '#b9bdbc'; };
function mBody(stations, caps = [MD, MD]) { // stations = [[z, kind of the stretch that follows], ...]
  return skin(stations.map(([z, , k]) => mRing(z, k ?? 1)), (i, j) => mPaint(stations[i][1])(j), { loop: true, crease: 0.55, caps });
}
function doorTrim(out, z0, z1) { // white frame lines, split between the leaves, step edge
  for (const s of [1, -1]) {
    for (const z of [z0, (z0 + z1) / 2, z1]) out.push(sweep([[s * 1.205, 0.3, z], [s * 1.207, 1.0, z], [s * 1.155, 2.34, z]], () => [0.022, 0.006], z === z0 || z === z1 ? MW : '#59636a', { line: true, seg: 4, side: [0, 0, 1], pow: 0.5, caps: [false, false], crease: 0.5 }));
    out.push(box(0.03, 0.03, z1 - z0, '#d9c24a', s * 1.195, 0.26, (z0 + z1) / 2));
  }
}
const bogie = (z, out) => { for (const s of [1, -1]) for (const q of [-0.85, 0.85]) out.push(place(cyl(0.31, 0.31, 0.12, '#3a3d40', 0, -0.06, 0, 12), s * 0.9, 0.31, z + q, [0, 0, PI / 2])); out.push(box(1.5, 0.22, 2.5, '#1b1d1f', 0, 0.12, z)); };
const BELLOWS = [[1.0, 0.3], [1.08, 0.55], [1.06, 2.35], [0.92, 2.66], [0.7, 2.72]].concat([[-0.7, 2.72], [-0.92, 2.66], [-1.06, 2.35], [-1.08, 0.55], [-1.0, 0.3]]);
const MK = [[[YEL, MW, '#c9cccb', '#d9c24a'], S.paint], ['#b9bdbc', S.plastic, 0.1], [MG, S.glass, 0.42], [['#59636a', '#39444a', '#34393c', '#26292c'], S.rubber], ['#f7f9fb', S.light, 1.15], [RED, S.light, 0.9], ['#f29a1f', S.light, 0.3], ['#6d7376', S.metal], [IRON, S.metal, 0.3]];
const mDone = (out, I, low) => finish([asBy(merge(out), low ? MK.map((r) => (r[0] === MG ? [MG, S.glass, 1] : r)) : MK, [S.plastic, 0, 0]), I]);
/** Inside of one section between z0 and z1: shell, floor, ceiling with light strips, seats, yellow poles, passengers. doors = [z0, z1] ranges without seats. */
function mInside(I, st, z0, z1, doors, seed) {
  const grey = ['#c4c8c8', [S.plastic, 0, LIT]], seatK = ['#28405f', [S.cloth, 0, LIT]], yel = ['#e8ab0c', [S.metal, 0.25, LIT]], fl = ['#4c5257', [S.rubber, 0.2, LIT]], R = (z) => mRing(z, 0.955).map(([x, y, q]) => [x, Math.min(y, 2.66), q]);
  I.grid(st.map(([z]) => R(z)), (i, j) => { const c = mCell(j); return j === 2 * M - 2 || c > 8 ? null : (c === 4 && st[i][1] === 'win') || (c < 5 && st[i][1] === 'door') ? null : grey; }, (x, y) => [-x, 1.4 - y, 0]);
  I.quad([-1.14, 0.36, z0], [1.14, 0.36, z0], [1.14, 0.36, z1], [-1.14, 0.36, z1], fl[0], fl[1], [0, 1, 0]); I.quad([-1.05, 2.6, z0], [1.05, 2.6, z0], [1.05, 2.6, z1], [-1.05, 2.6, z1], '#dfe2e0', [S.plastic, 0, LIT], [0, -1, 0]); for (const s of [1, -1]) block(I, [s * 0.5, 2.585, (z0 + z1) / 2], [0.07, 0.014, (z1 - z0) / 2 - 0.1], ['#f4f6f2', [S.light, 1.25, 0]], { skip: 'y' });
  let k = seed; const free = (z) => !doors.some(([a, b]) => z > a - 0.42 && z < b + 0.42); for (let z = z0 + 0.5; z < z1 - 0.45; z += 0.84) { if (!free(z)) continue; for (const s of [1, -1]) { k++; seat(I, s * 0.7, 0.36, z, 0.38, k % 5 === 0 ? -1 : 1, seatK); if (k * 7 % 5 < 2) sit(I, s * (k % 2 ? 0.86 : 0.55), 0.825, z, k % 5 === 0 ? -1 : 1); } }
  for (const [a, b] of doors) { for (const z of [a - 0.05, b + 0.05]) for (const s of [1, -1]) pole(I, s * 0.62, 0.36, 2.6, z, yel, 0.018); sit(I, seed % 2 ? 0.4 : -0.45, 0.36, (a + b) / 2, seed % 2 ? 1 : -1, { stand: true }); }
  for (const s of [1, -1]) turn(I, [s * 0.36, 2.2, z0 + 0.2], [0, 0, 1], [[0, 0.016], [z1 - z0 - 0.4, 0.016]], yel, 5, [false, false]);
}
function mEnd(front, low = false) {
  const L = TRAM_MODERN.lengths[0], H = L / 2, out = [];
  // nose: every level leans back by rake(y); the rows wrap from the flat front round to the sides
  const rake = (y) => (y < 0.4 ? 0.1 * (0.4 - y) / 0.23 : y < 1.0 ? 0 : (y - 1.0) * 0.44 + Math.max(0, y - 2.45) ** 2 * 2.4), nose = [[0, 0.70], [0.035, 0.80], [0.12, 0.895], [0.3, 0.955], [0.62, 0.99]];
  const back = 1.5, rows = nose.map(([d, k]) => mRing((y) => -H + rake(y) + (back - rake(y)) * d / back, k));
  rows.push(mRing(-H + back));
  out.push(skin(rows, (i, j) => { const c = mCell(j); return j === 2 * M - 2 ? MD : c === 0 ? MD : c < 3 ? YEL : c === 3 ? (i < 4 ? MG : MW) : c < 5 ? MG : c < 7 && i < 2 ? MG : c < 8 ? MW : '#b9bdbc'; }, { loop: true, crease: 0.75 }));
  const xs = [-1, -0.6, -0.2, 0.2, 0.6, 1], face = MP.map(([x, y]) => xs.map((f) => [f * (x < 0.5 ? 0 : x) * 0.7, y, -H + rake(y) - 0.05 * (1 - f * f)]));
  out.push(skin(face.slice(0, -1), (i) => (i === 0 ? MD : i < 3 ? YEL : i < 7 ? MG : MW), { crease: 0.6, flip: false }));
  // sides with two double doors
  const st = [[-H + back, 'post'], [-H + 1.55, 'door'], [-H + 2.55, 'post'], [-H + 2.65, 'win'], [-H + 5.55, 'post'], [-H + 5.65, 'door'], [-H + 6.95, 'post'], [-H + 7.05, 'win'], [H - 0.28, 'post'], [H - 0.06, 'post'], [H, 'post', 0.95]]; out.push(mBody(st, [false, MD])); const I = new Part(0.5);
  if (!low) { mInside(I, st, -H + back, H - 0.05, [[-H + 1.55, -H + 2.55], [-H + 5.65, -H + 6.95]], front ? 3 : 8); // cab: dashboard, driver, wall behind him
    const dk = ['#23272a', [S.plastic, 0, LIT]]; block(I, [0, 0.86, -H + 0.62], [0.84, 0.2, 0.22], dk, { pitch: 0.12 }); block(I, [0, 1.09, -H + 0.68], [0.3, 0.06, 0.05], dk, { pitch: 0.5 }); for (const s of [1, -1]) block(I, [s * 0.76, 1.5, -H + back], [0.38, 1.12, 0.02], ['#8b9092', [S.plastic, 0, LIT]]); block(I, [0, 2.42, -H + back], [0.4, 0.2, 0.02], ['#8b9092', [S.plastic, 0, LIT]]); I.quad([-1, 0.36, -H + 0.3], [1, 0.36, -H + 0.3], [1, 0.36, -H + back], [-1, 0.36, -H + back], '#33383b', [S.rubber, 0, LIT], [0, 1, 0]); I.quad([-1, 2.6, -H + 0.8], [1, 2.6, -H + 0.8], [1, 2.6, -H + back], [-1, 2.6, -H + back], '#8b9092', [S.plastic, 0, LIT], [0, -1, 0]); seat(I, 0, 0.42, -H + 1.12, 0.24, 1, dk); if (front) sit(I, 0, 0.885, -H + 1.12, 1, { role: 'driver' }); }
  doorTrim(out, -H + 1.55, -H + 2.55); doorTrim(out, -H + 5.65, -H + 6.95);
  for (const s of [1, -1]) for (const z of [4.1]) out.push(sweep([[s * 1.2, 1.06, -H + z], [s * 1.154, 2.33, -H + z]], () => [0.018, 0.005], '#39444a', { line: true, seg: 4, side: [0, 0, 1], pow: 0.5, caps: [false, false], crease: 0.5 }));
  // lamps, blank destination display, bumper, wiper, mirror arms
  for (const s of [1, -1]) {
    out.push(softBox(0.3, 0.11, 0.05, 0.02, MD, s * 0.62, 0.8, -H - 0.008, [0, s * -0.1, 0], 1), box(0.12, 0.07, 0.02, front ? '#f7f9fb' : RED, s * 0.68, 0.765, -H - 0.035, [0, s * -0.1, 0]), box(0.09, 0.07, 0.02, front ? '#f7f9fb' : '#f29a1f', s * 0.55, 0.765, -H - 0.038, [0, s * -0.1, 0]));
    if (front) out.push(softBox(0.1, 0.34, 0.12, 0.03, MD, s * 1.29, 1.95, -H + 0.62, [0, 0, 0], 1), tube([s * 1.08, 2.18, -H + 0.7], [s * 1.29, 2.1, -H + 0.63], 0.018, MD, 5));
  }
  out.push(box(1.16, 0.19, 0.02, '#0b0d0e', 0, 2.365, -H + rake(2.45) - 0.05, [-0.42, 0, 0])); picture(I, [0, 2.46 + 0.0, -H + rake(2.45) - 0.066], [-0.54, 0, 0], [0, 0.075, 0.0335], front ? PIC.dest2 : PIC.dest2, LEDS);
  out.push(softBox(1.5, 0.14, 0.12, 0.04, MD, 0, 0.42, -H - 0.02, [0, 0, 0], 1), sweep([[0.05, 1.08, -H - 0.03], [0.3, 1.6, -H + 0.2]], 0.01, IRON, { line: true, seg: 4 }));
  bogie(-H + 4.05, out);
  out.push(softBox(1.7, 0.34, 2.6, 0.08, '#c9cccb', 0, 3.0, 0.2, [0, 0, 0], 1), softBox(1.5, 0.28, 1.5, 0.08, '#b9bdbc', 0, 2.98, 2.75, [0, 0, 0], 1));
  const g = mDone(out, I, low); return withSeats(front ? g : g.rotateY(PI), I, !front);
}
function mMiddle(low = false) {
  const L = TRAM_MODERN.lengths[1], H = L / 2, gap = TRAM_MODERN.gap, out = [];
  const st = [[-H, 'post', 0.95], [-H + 0.06, 'post'], [-H + 0.28, 'win'], [-0.75, 'post'], [-0.65, 'door'], [0.65, 'post'], [0.75, 'win'], [H - 0.28, 'post'], [H - 0.06, 'post'], [H, 'post', 0.95]], I = new Part(0.5); out.push(mBody(st)); if (!low) mInside(I, st, -H + 0.05, H - 0.05, [[-0.65, 0.65]], 6);
  doorTrim(out, -0.65, 0.65);
  for (const s of [1, -1]) { // bellows, long enough to stay closed in a bend
    const n = 7, rows = Array.from({ length: n + 1 }, (_, i) => BELLOWS.map(([x, y]) => [x * (i % 2 ? 1.04 : 0.95), y, s * (H - 0.03 + (gap + 0.06) * i / n)]));
    out.push(skin(rows, (i) => (i % 2 ? '#34393c' : '#26292c'), { loop: true, caps: [true, true], crease: 0.3 }));
  }
  bogie(-1.75, out); bogie(1.75, out);
  // roof kit and pantograph up to the wire
  out.push(softBox(1.6, 0.3, 1.5, 0.08, '#c9cccb', 0, 2.98, 1.7, [0, 0, 0], 1), box(1.2, 0.06, 1.3, '#5b6063', 0, 2.92, -1.2));
  for (const s of [1, -1]) out.push(tube([s * 0.45, 3.0, -0.75], [s * 0.3, 4.2, -1.95], 0.025, '#6d7376', 5), tube([s * 0.3, 4.2, -1.95], [s * 0.12, 5.4, -0.95], 0.018, '#6d7376', 5), box(0.07, 0.12, 0.07, '#7b3a2a', s * 0.45, 2.94, -1.7));
  for (const z of [-0.12, 0.12]) out.push(sweep([[-0.85, 5.33, -0.95 + z], [-0.6, 5.45, -0.95 + z], [0.6, 5.45, -0.95 + z], [0.85, 5.33, -0.95 + z]], 0.018, IRON, { line: true, seg: 4 }));
  return withSeats(mDone(out, I, low), I);
}
export const tramModern = () => [mEnd(true), mMiddle(), mEnd(false)];
/** The same without the inside and with closed dark glass, for far away. */
export const tramModernLow = () => [mEnd(true, true), mMiddle(true), mEnd(false, true)];
/** All three sections in a straight line, as one geometry. bend turns the end sections (radians). */
export function tramModernLine(bend = 0) {
  const { lengths: l, gap } = TRAM_MODERN, d = (l[0] + gap) / 2, m = (l[1] + gap) / 2, [a, b, c] = tramModern();
  return finish([a.translate(0, 0, -d).rotateY(bend).translate(0, 0, -m), b, c.translate(0, 0, d).rotateY(-bend).translate(0, 0, m)]);
}

export { cars, carsFar, carsShadow, TAXI_COLOR, carWheelRadius } from './cars.js';

// ---------------------------------------------------------------- tuk-tuk

export function tuktuk() {
  const out = [], I = new Part(0.6), W = new Part(0.75), C = '#0e7f86', CR = '#f0e8d4', K = '#1b1d1f', CH = ['#c5c9cb', [S.metal, -0.06, 0]], BK = [K, [S.plastic, 0, 0]], RB = ['#141516', [S.rubber, 0, 0]];
  for (const [x, z, sides] of [[0.53, 0.86, [1]], [-0.53, 0.86, [-1]], [0, -1.12, [1, -1]]]) { // tyre, pressed steel rim with holes, hub cap; they turn (SPIN)
    const R = 0.24, sp = (kind) => [kind + 16, z, R], N = 20; turn(W, [x - 0.055, R, z], [1, 0, 0], [[0, R * 0.66], [-0.004, R * 0.8], [0.008, R * 0.95], [0.024, R], [0.086, R], [0.102, R * 0.95], [0.114, R * 0.8], [0.11, R * 0.66]], ['#17181a', sp(S.rubber)], N, [false, false]);
    for (const s of sides) { const rim = (a, b, k) => W.grid([a, b].map(([d, r]) => Array.from({ length: N }, (_, i) => { const w = i / N * TAU; return [x + s * d, R + r * R * Math.cos(w), z + r * R * Math.sin(w)]; })), k, [s, 0, 0], { loop: true }), al = ['#d8dbd9', sp(S.metal)], dk = ['#08090a', sp(S.plastic)]; rim([0.054, 0.67], [0.057, 0.6], al); rim([0.057, 0.6], [0.036, 0.55], al); rim([0.036, 0.55], [0.034, 0.36], (_, j) => (j % 4 < 2 ? dk : al)); rim([0.034, 0.36], [0.05, 0.3], al); rim([0.05, 0.3], [0.062, 0.2], al); rim([0.062, 0.2], [0.066, 0.001], al); }
  }
  for (const s of [1, -1]) { turn(I, [s * 0.085, 0.24, -1.12], [0, 1, 0.12], [[0, 0.016], [0.36, 0.016]], CH, 8); turn(I, [s * 0.085, 0.36, -1.105], [0, 1, 0.12], Array.from({ length: 9 }, (_, i) => [i * 0.018, i % 2 ? 0.032 : 0.02]), BK, 8, [false, false]); }
  // front cowl: narrow nose widening to the leg shield
  const sec = (z, w, y0, y1, r = 0.1) => [[w, y0], [w, y1 - r], [w * 0.8, y1 - r * 0.25], [0, y1], [-w * 0.8, y1 - r * 0.25], [-w, y1 - r], [-w, y0]].map(([x, y]) => [x, y, z]);
  out.push(skin([sec(-1.42, 0.1, 0.5, 0.74), sec(-1.36, 0.2, 0.44, 0.86), sec(-1.12, 0.3, 0.44, 1.0), sec(-0.9, 0.46, 0.3, 1.06), sec(-0.74, 0.58, 0.26, 1.07), sec(-0.68, 0.58, 0.26, 1.06)], (i, j) => (i > 1 && i < 4 && (j === 0 || j === 5) ? CR : C), { caps: [C, '#2b2f31'], crease: 0.6, flip: true }));
  out.push(skin([-1.38, -1.24, -1.08, -0.94].map((z, i) => [[0.13, 0.36 + (i === 1 || i === 2 ? 0.16 : 0.02)], [0.12, 0.52], [-0.12, 0.52], [-0.13, 0.36 + (i === 1 || i === 2 ? 0.16 : 0.02)]].map(([x, y]) => [x, y, z])), C, { crease: 0.5 }));
  out.push(turned([0, 0.79, -1.36], [0, 0.79, -3], [[0, 0.085], [0.09, 0.1], [0.1, 0.085], [0.115, 0.002]], (i) => (i < 1 ? CR : LAMP), 16)); turn(I, [0, 0.79, -1.449], [0, 0, -1], [[0, 0.1], [0.006, 0.107], [0.018, 0.104], [0.02, 0.088]], CH, 16, [false, false]);
  out.push(quadOf([-0.58, 0.26, -0.7], [0.58, 0.26, -0.7], [0.58, 0.6, -0.7], [-0.58, 0.6, -0.7], K, [0, 0, -1])); // front of the leg shield, below the nose
  // floor, rear body with wheel covers, benches
  out.push(box(1.12, 0.08, 1.5, K, 0, 0.27, -0.05));
  const rb = (z, w, y0, y1) => [[w, y0], [w, y1 - 0.05], [w - 0.05, y1], [-w + 0.05, y1], [-w, y1 - 0.05], [-w, y0]].map(([x, y]) => [x, y, z]);
  out.push(skin([rb(0.28, 0.6, 0.27, 0.66), rb(0.58, 0.62, 0.27, 0.7), rb(0.66, 0.62, 0.5, 0.72), rb(1.06, 0.62, 0.5, 0.78), rb(1.14, 0.62, 0.3, 0.8), rb(1.36, 0.58, 0.32, 0.8), rb(1.42, 0.52, 0.4, 0.76)], (i, j) => (j === 0 || j === 4 ? CR : C), { caps: [C, C], crease: 0.6, flip: true }), box(0.98, 0.34, 0.9, '#0b0c0d', 0, 0.3, 0.86));
  for (const [z, w, y] of [[-0.28, 0.5, 0.5], [0.62, 1.06, 0.74]]) out.push(softBox(w, 0.12, 0.42, 0.045, '#7a2f22', 0, y + 0.02, z, [0, 0, 0], 1), box(w, 0.42, 0.09, '#7a2f22', 0, y + 0.09, z + 0.24, [0.12, 0, 0]));
  out.push(box(0.46, 0.22, 0.36, K, 0, 0.35, -0.28));
  // canopy on thin posts, windscreen frame
  const cz = [-0.92, -0.84, -0.3, 0.4, 1.1, 1.4, 1.46], cw = [0.5, 0.6, 0.64, 0.66, 0.66, 0.63, 0.55], cy = [1.74, 1.82, 1.87, 1.89, 1.88, 1.84, 1.76];
  const can = (o) => cz.map((z, i) => [[-1, -0.13], [-0.9, -0.035], [-0.5, 0], [0.5, 0], [0.9, -0.035], [1, -0.13]].map(([f, d]) => [f * cw[i], cy[i] + d * (i === 0 || i === 6 ? 0.35 : 1) - o, z]));
  const cc = (i, j) => (j === 0 || j === 4 || i === 0 || i === 5 ? C : CR); out.push(skin(can(0), cc, { crease: 0.6, flip: false }), skin(can(0.015), '#cfc6b0', { crease: 0.6, flip: true }));
  for (const s of [1, -1]) {
    for (const [a, b] of [[[0.55, 1.03, -0.72], [0.56, 1.75, -0.84]], [[0.58, 0.68, 0.32], [0.62, 1.78, 0.32]], [[0.56, 0.78, 1.36], [0.59, 1.74, 1.4]]]) out.push(bar([a[0] * s, a[1], a[2]], [b[0] * s, b[1], b[2]], 0.018, K));
    out.push(bar([s * 0.58, 0.95, 0.32], [s * 0.57, 0.95, 1.36], 0.016, '#c5c9cb'), bar([0, 1.04, -0.78], [s * 0.3, 1.13, -0.62], 0.016, K), box(0.03, 0.12, 0.09, '#c5c9cb', s * 0.66, 1.18, -0.78), box(0.09, 0.08, 0.03, RED, s * 0.44, 0.6, 1.42), quadOf([s * 0.36, 0.86, -1.03], [s * 0.42, 0.86, -0.96], [s * 0.42, 0.92, -0.96], [s * 0.36, 0.92, -1.03], '#f29a1f', [s * 0.5, 0, -1]));
  }
  out.push(bar([-0.55, 1.42, -0.785], [0.55, 1.42, -0.785], 0.012, K), quadOf([-0.18, 0.46, 1.43], [0.18, 0.46, 1.43], [0.18, 0.56, 1.43], [-0.18, 0.56, 1.43], '#e9e9e4', [0, 0, 1]));
  // glass, handlebar with dials, driver and guests, rolled-up side curtains, scalloped edge, chrome bars, plate
  const g = [GLASS, [S.glass, 0.12, 0]]; I.quad([-0.55, 1.08, -0.728], [0.55, 1.08, -0.728], [0.555, 1.74, -0.838], [-0.555, 1.74, -0.838], g[0], g[1], [0, 0.1, -1]); block(I, [0.18, 1.24, -0.765], [0.006, 0.2, 0.006], BK, { roll: 0.5, pitch: -0.16 }); block(I, [0, 1.075, -0.722], [0.57, 0.014, 0.012], CH); block(I, [0, 1.752, -0.838], [0.57, 0.014, 0.012], BK);
  turn(I, [0, 0.7, -0.86], [0, 1, 0.3], [[0, 0.03], [0.36, 0.03]], BK, 8); for (const s of [1, -1]) { turn(I, [s * 0.18, 1.075, -0.69], [s, 0.05, 0.35], [[0, 0.018], [0.13, 0.018], [0.135, 0.012]], RB, 8); block(I, [s * 0.66, 1.18, -0.762], [0.042, 0.055, 0.003], ['#a9bcc6', [S.metal, -0.2, 0]]); }
  block(I, [0, 1.09, -0.76], [0.14, 0.05, 0.05], BK, { pitch: 0.6 }); picture(I, [0, 1.125, -0.722], [0.12, 0, 0], [0, 0.045, -0.03], PIC.dials);
  sit(I, 0, 0.6, -0.27, 1, { move: 'tuk', role: 'driver' }); sit(I, -0.24, 0.82, 0.62, 1); sit(I, 0.26, 0.82, 0.6, 1);
  for (const s of [1, -1]) {
    turn(I, [s * 0.615, 1.715, 0.38], [0, 0, 1], [[0, 0.03], [0.005, 0.038], [0.93, 0.038], [0.935, 0.03]], ['#cfc3a4', [S.cloth, 0, 0]], 8, [true, true]); for (const z of [0.55, 0.85, 1.15]) block(I, [s * 0.615, 1.715, z], [0.041, 0.041, 0.012], ['#5a3a22', [S.cloth, 1, 0]]);
    const N = 26; for (let i = 0; i < N; i++) { const f = (u) => { const z = -0.8 + (i + u) / N * 2.16, w = 0.6 + 0.06 * smooth(-0.9, 0.3, z) - 0.03 * smooth(1, 1.45, z), y = 1.69 + 0.065 * smooth(-0.92, 0.2, z) - 0.03 * smooth(1, 1.45, z); return [s * (w + 0.004), y, z]; }, a = f(0), b = f(1), m = [0.18, 0.5, 0.82].map((u, q) => { const v = f(u); v[1] -= q === 1 ? 0.075 : 0.06; return v; }), k = [i % 2 ? C : CR, [S.cloth, 0, 0]]; for (const o of [1, -1]) { I.tri(a, m[0], m[1], k[0], k[1], [s * o, 0, 0]); I.tri(a, m[1], b, k[0], k[1], [s * o, 0, 0]); I.tri(b, m[1], m[2], k[0], k[1], [s * o, 0, 0]); } }
    turn(I, [s * 0.63, 0.2, -0.55], [0, 0, 1], [[0, 0.02], [1.0, 0.02]], CH, 8, [true, true]); block(I, [s * 0.44, 0.7, 1.425], [0.045, 0.03, 0.012], ['#f29a1f', [S.light, 0.3, 0]]); block(I, [s * 0.56, 0.98, 0.32], [0.006, 0.3, 0.006], CH); turn(I, [s * 0.3, 0.33, 1.46], [0, 1, 0], [[0, 0.018], [0.14, 0.018]], CH, 8);
  }
  turn(I, [-0.52, 0.4, 1.47], [1, 0, 0], [[0, 0.02], [0.004, 0.026], [1.036, 0.026], [1.04, 0.02]], CH, 10, [true, true]); turn(I, [-0.24, 0.42, -1.5], [1, 0, 0], [[0, 0.016], [0.004, 0.02], [0.476, 0.02], [0.48, 0.016]], CH, 8, [true, true]); for (const s of [1, -1]) turn(I, [s * 0.1, 0.5, -1.38], [0, -0.6, -1], [[0, 0.012], [0.14, 0.012]], CH, 6);
  picture(I, [0, 0.56, 1.438], [0.2, 0, 0], [0, 0.043, 0], [PIC.plate[0] + 512, PIC.plate[1] + 324, PIC.plate[2], PIC.plate[3]]);
  for (const s of [1, -1]) gap(I, [0.32, 0.42, 0.52, 0.6].map((y) => [[s * 0.6205, y, 0.62], [s, 0, 0]]), { w: 0.005, b: 0.003, edge: [CR, [S.paint + 32, 0, 0]] });
  return withSeats(finish([asBy(merge(out), [[[C, CR], S.paint], ['#7a2f22', S.cloth, 1], ['#cfc6b0', S.cloth], ['#c5c9cb', S.metal, -0.05], [LAMP, S.light, 1], [RED, S.light, 0.9], ['#f29a1f', S.light, 0.3]], [S.plastic, 0, 0]), I, W]), I);
}

// ---------------------------------------------------------------- boats

/** Hull skin. st = [z, half breadth at deck, half breadth at the waterline, deck height]; levels = [[share of height, y0?], ...] */
function hull(st, keel, paint) {
  const rows = st.map(([z, bd, bw, yd]) => { const half = [[bd, yd], [lerp(bw, bd, 0.72), yd * 0.62], [lerp(bw, bd, 0.35), yd * 0.28], [bw, 0], [bw * 0.6, keel]]; return [...half, ...half.slice().reverse().map(([x, y]) => [-x, y])].map(([x, y]) => [x, y, z]); });
  return skin(rows, paint, { caps: [true, true], crease: 0.6, flip: false });
}
const deckOf = (st, y = 0, inset = 0, color) => skin(st.map(([z, bd, , yd]) => [[Math.max(0, bd - inset), yd + y, z], [-Math.max(0, bd - inset), yd + y, z]]), color, { flip: true, crease: 0.6 });

export function ferry() {
  const OR = '#e2621b', WH = '#f1f1ec', W2 = '#1c2a33', out = [], z = [-24, -23.2, -21.5, -19, -15.5, -11, 0, 11, 16, 20, 22.8, 24], bd = [0.5, 1.7, 2.9, 3.9, 4.55, 4.85, 4.9, 4.85, 4.7, 4.3, 3.6, 3.0], bw = [0.05, 0.55, 1.5, 2.6, 3.7, 4.4, 4.6, 4.5, 4.2, 3.6, 2.8, 2.2], sheer = [3.1, 2.95, 2.75, 2.55, 2.4, 2.3, 2.25, 2.3, 2.35, 2.45, 2.55, 2.6];
  const st = z.map((v, i) => [v, bd[i], bw[i], sheer[i]]);
  out.push(hull(st, -0.9, (i, j) => { const c = j < 5 ? j : 8 - j; return c === 0 ? OR : c === 1 ? OR : c === 2 ? OR : '#3a1f1a'; }), deckOf(st, -0.05, 0.02, '#7d8a86'));
  // black rubbing strake all round, white bulwark at the bow
  for (const s of [1, -1]) {
    out.push(sweep(st.map(([v, b, w, y]) => [s * (lerp(w, b, 0.86) + 0.1), y * 0.8, v]), () => [0.16, 0.13], '#17191a', { line: true, seg: 4, side: [0, 1, 0], pow: 0.6, crease: 0.6 }));
    out.push(skin(st.slice(0, 5).map(([v, b, , y], i) => [[s * b, y, v], [s * (b + 0.06), y + [0.95, 0.95, 0.9, 0.8, 0.1][i], v], [s * (b - 0.06), y + [0.95, 0.95, 0.9, 0.8, 0.1][i], v + 0.05], [s * (b - 0.08), y - 0.1, v + 0.05]]), WH, { crease: 0.5, flip: s > 0 }));
  }
  // decks as rounded lofts in plan: [half width, z front, z rear, nose length]
  const plan = (w, a, b, n, y, r = 0.6) => [[w * 0.42, a], [w * 0.78, a + n * 0.3], [w, a + n], [w, b - r], [w - r, b], [-w + r, b], [-w, b - r], [-w, a + n], [-w * 0.78, a + n * 0.3], [-w * 0.42, a]].map(([x, q]) => [x, y, q]);
  const house = (w, a, b, n, y0, y1, w0, w1, color = WH) => {
    out.push(skin([plan(w, a, b, n, y0), plan(w, a, b, n, y1)], color, { loop: true, crease: 0.5 }), skin([plan(w + 0.25, a - 0.35, b + 0.25, n, y1), plan(w + 0.25, a - 0.35, b + 0.25, n, y1 + 0.16)], WH, { loop: true, caps: [true, '#c9cfcc'], crease: 0.5 }));
    const c = Math.max(2, Math.round((b - 1 - (a + n + 0.4)) / 1.55)), step = (b - 1 - (a + n + 0.4)) / c, p = plan(w, a, b, n, 0);
    const Q = new Quads(); for (const s of [1, -1]) for (let i = 0; i < c; i++) { const z0 = a + n + 0.4 + i * step + 0.14, z1 = z0 + step - 0.28, x = s * (w + 0.012); Q.quad([x, w0, z0], [x, w0, z1], [x, w1, z1], [x, w1, z0], W2, [s, 0, 0]); }
    for (const [i, j, m] of [[9, 0, 0.04], [0, 1, 0.06], [1, 2, 0.1], [8, 9, 0.06], [7, 8, 0.1]]) { const A = p[i], B = p[j], t = (f, y) => [lerp(A[0], B[0], f) * 1.003, y, lerp(A[2], B[2], f) - 0.015]; Q.quad(t(m, w0), t(1 - m, w0), t(1 - m, w1), t(m, w1), W2, [A[0] + B[0], 0, -8]); }
    for (let i = -2; i <= 2; i++) { const x = i * w * 0.32, o = i ? 0 : y0 + 0.12; Q.quad([x - w * 0.11, o || w0, b + 0.012], [x + w * 0.11, o || w0, b + 0.012], [x + w * 0.11, w1, b + 0.012], [x - w * 0.11, w1, b + 0.012], i ? W2 : '#8f9a9a', [0, 0, 1]); }
    out.push(Q.done(0.3));
  };
  house(4.35, -16.2, 17.2, 3.4, 2.2, 4.75, 3.25, 4.25); house(3.95, -13.2, 12.2, 2.8, 4.85, 7.2, 5.75, 6.75); house(2.5, -11.3, -6.6, 1.5, 7.3, 9.6, 8.25, 9.25);
  out.push(skin([plan(4.37, -16.22, 17.22, 3.4, 2.35), plan(4.37, -16.22, 17.22, 3.4, 2.75)], OR, { loop: true, crease: 0.5 }), skin([plan(3.97, -13.22, 12.22, 2.8, 5.02), plan(3.97, -13.22, 12.22, 2.8, 5.34)], OR, { loop: true, crease: 0.5 }));
  // funnel with a dark top, mast with radar, life rafts, vents
  const fun = (y, w, l, q) => Array.from({ length: 12 }, (_, i) => { const a = i / 12 * TAU; return [w * Math.cos(a), y, q + l * Math.sin(a)]; });
  out.push(skin([fun(7.2, 1.15, 1.75, 3.2), fun(9.6, 1.0, 1.5, 3.5), fun(9.6, 1.02, 1.52, 3.5), fun(10.3, 0.98, 1.42, 3.6)], (i) => (i ? '#1b1d1f' : OR), { loop: true, caps: [false, '#0c0d0e'], crease: 0.6 }));
  out.push(tube([0, 9.7, -8], [0, 14, -7.6], 0.09, WH, 6, 0.05), box(1.9, 0.12, 0.18, WH, 0, 11.4, -7.9), box(1.5, 0.12, 0.2, '#d9dcda', 0, 12.4, -8.05), tube([-1, 11.45, -7.9], [1, 11.45, -7.9], 0.04, WH, 5), tube([0, 9.7, -6.8], [0, 12.4, -7.7], 0.05, WH, 5));
  for (const s of [1, -1]) {
    for (const q of [-4, -2.2, 8.2, 10]) out.push(place(cyl(0.36, 0.36, 1.3, '#e8e9e5', 0, -0.65, 0, 8), s * 3.35, 7.75, q, [PI / 2, 0, 0]), box(0.5, 0.1, 0.9, '#8b9094', s * 3.35, 7.34, q));
    for (const q of [-9, 0, 9]) out.push(turned([s * 4.37, 3.75 - 0.75, q], [s * 9, 3.0, q], [[0, 0.34], [0.09, 0.34], [0.1, 0.18], [0.02, 0.17]], OR, 10));
    // railings: aft main deck, upper deck stern and boat deck
    const rail = (pts, h, n) => { for (const f of [0.5, 1]) out.push(sweep(pts.map(([x, y, q]) => [x, y + h * f, q]), 0.03, WH, { line: true, seg: 3, side: [0, 1, 0.2], caps: [false, false] })); for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k <= n; k++) { const t = k / n, a = pts[i], b = pts[i + 1], x = lerp(a[0], b[0], t), y = lerp(a[1], b[1], t), q = lerp(a[2], b[2], t); out.push(sweep([[x, y, q], [x, y + h, q]], 0.03, WH, { line: true, seg: 3, caps: [false, false], side: [1, 0, 0] })); } };
    rail([[s * 4.6, 2.35, 17.5], [s * 4.2, 2.42, 20], [s * 3.5, 2.5, 22.8], [s * 2.9, 2.55, 23.9], [0, 2.55, 23.95]], 1.05, 2);
    rail([[s * 4.45, 4.9, 12.6], [s * 4.45, 4.9, 16.9], [s * 3.9, 4.9, 17.3], [0, 4.9, 17.3]], 1.05, 3); rail([[s * 4.05, 7.35, -5.5], [s * 4.05, 7.35, 11.9], [0, 7.35, 12.3]], 1.0, 6);
  }
  return merge(out);
}

export function sailboat() {
  const WH = '#f2f2ee', NV = '#1f3b5c', out = [], st = [[-3.6, 0.03, 0.01, 0.98], [-2.75, 0.55, 0.26, 0.9], [-1.1, 1.09, 0.8, 0.8], [1.0, 1.2, 0.95, 0.76], [2.5, 1.02, 0.72, 0.78], [3.4, 0.84, 0.5, 0.82]];
  out.push(hull(st, -0.35, (i, j) => { const c = j < 5 ? j : 8 - j; return c === 0 ? WH : c === 1 ? WH : c === 2 ? NV : '#7a2320'; }), deckOf(st, 0, 0, '#d8d3c4'));
  const cab = (y, k, a, b) => [[-0.36 * k, a], [0.36 * k, a], [0.72 * k, a + 1.1], [0.72 * k, b], [-0.72 * k, b], [-0.72 * k, a + 1.1]].map(([x, z]) => [x, y, z]);
  out.push(skin([cab(0.74, 1, -2.0, 1.0), cab(1.14, 0.9, -1.7, 0.96)], (i, j) => WH, { loop: true, caps: [false, true], crease: 0.5 }));
  const Q = new Quads();
  for (const s of [1, -1]) { Q.quad([s * 0.708, 0.89, -0.65], [s * 0.708, 0.89, 0.75], [s * 0.682, 1.02, 0.75], [s * 0.682, 1.02, -0.5], '#17212a', [s, 0.2, 0]); out.push(bar([s * 1.1, 0.8, -0.3], [0, 7.2, -0.62], 0.008, '#9ba1a5'), bar([s * 0.8, 0.82, 3.2], [s * 0.8, 1.35, 3.25], 0.016, '#c5c9cb')); }
  out.push(Q.done());
  out.push(box(1.1, 0.02, 1.7, '#8a6a44', 0, 0.795, 2.1), box(0.09, 0.16, 1.7, WH, 0.62, 0.78, 2.1), box(0.09, 0.16, 1.7, WH, -0.62, 0.78, 2.1));
  out.push(bar([0, 0.95, -0.6], [0, 9.2, -0.6], 0.055, '#c9cdd0', 4), bar([0, 1.95, -0.6], [0, 1.88, 2.5], 0.05, '#c9cdd0'));
  out.push(sweep([[0, 2.08, -0.5], [0, 2.1, 0.4], [0, 2.02, 1.5], [0, 1.95, 2.45]], (t) => [0.13 - 0.07 * t, 0.15 - 0.08 * t], NV, { n: 3, seg: 4 }));
  out.push(sweep([[0, 1.0, -3.52], [0, 5, -2.1], [0, 8.8, -0.7]], (t) => 0.055 - 0.035 * t, WH, { line: true, seg: 3, caps: [false, false] }), bar([-0.7, 6.0, -0.6], [0.7, 6.0, -0.6], 0.018, '#c9cdd0'));
  out.push(bar([-0.8, 1.35, 3.25], [0.8, 1.35, 3.25], 0.016, '#c5c9cb'), box(0.2, 0.75, 0.2, '#26292c', 0.4, 0.3, 3.55), box(0.05, 0.9, 0.32, WH, -0.1, -0.2, 3.52));
  return merge(out);
}

