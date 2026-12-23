// Geometry helpers for the Belém town models (town*.js). A facade is drawn in its own plane: x along the wall, y up, looking to +z.
import * as THREE from 'three';
import { merge, tint, place } from '../kit.js';
const { sin, cos, hypot, max, min, PI, round, abs } = Math;

/** Triangle soup (flat normals) or indexed mesh (smooth normals). */
export function mesh(pos, color, index) {
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (index) { g.setIndex(index); g.computeVertexNormals(); g = g.toNonIndexed(); } else g.computeVertexNormals();
  return tint(g, color);
}
const area = (o) => { let s = 0; for (let i = 0; i < o.length; i++) { const p = o[i], q = o[(i + 1) % o.length]; s += p[0] * q[1] - q[0] * p[1]; } return s / 2; };
export const ccw = (o) => (area(o) > 0 ? o : [...o].reverse());
/** Flat lid over an [x,z] outline; up = true faces the sky. */
export function lid(o, y, color, up = true) {
  o = ccw(o); const v = o.map((p) => new THREE.Vector2(p[0], p[1])), pos = [];
  for (const t of THREE.ShapeUtils.triangulateShape(v, [])) for (const i of up ? [t[0], t[2], t[1]] : t) pos.push(o[i][0], y, o[i][1]);
  return mesh(pos, color);
}
/** Skin through closed rings of [x,y,z] (counter-clockwise in x/z, bottom to top). */
export function rings(list, color, smooth = false) {
  const n = list[0].length, out = [];
  if (smooth) { const ix = []; for (let r = 0; r + 1 < list.length; r++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = r * n; ix.push(a + i, a + n + j, a + j, a + i, a + n + i, a + n + j); } return mesh(list.flat(2), color, ix); }
  for (let r = 0; r + 1 < list.length; r++) { const A = list[r], B = list[r + 1]; for (let i = 0; i < n; i++) { const j = (i + 1) % n; out.push(...A[i], ...B[j], ...A[j], ...A[i], ...B[i], ...B[j]); } }
  return mesh(out, color);
}
export const quad = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
/** Walls over an outline from y0 to y1, with a lid. */
export const prism = (o, y0, y1, color, top = color) => { o = ccw(o); return merge(rings([o.map((p) => [p[0], y0, p[1]]), o.map((p) => [p[0], y1, p[1]])], color), top && lid(o, y1, top)); };
/** Upright turned body with n sides: prof = [[radius, y], ...]; turn = start angle. */
export const turned = (prof, n, color, x = 0, z = 0, smooth = false, turn = PI / n) => rings(prof.map(([r, y]) => Array.from({ length: n }, (_, i) => { const a = turn + (i / n) * 2 * PI; return [x + r * cos(a), y, z + r * sin(a)]; })), color, smooth);
/** Box without its hidden bottom (10 triangles), base at y. */
export function slab(w, h, d, color, x = 0, y = 0, z = 0, ry = 0) {
  const a = w / 2, b = d / 2, q = [], f = (p1, p2, p3, p4) => q.push(...p1, ...p2, ...p3, ...p1, ...p3, ...p4);
  f([-a, 0, b], [a, 0, b], [a, h, b], [-a, h, b]); f([a, 0, -b], [-a, 0, -b], [-a, h, -b], [a, h, -b]);
  f([a, 0, b], [a, 0, -b], [a, h, -b], [a, h, b]); f([-a, 0, -b], [-a, 0, b], [-a, h, b], [-a, h, -b]); f([-a, h, b], [a, h, b], [a, h, -b], [-a, h, -b]);
  return place(mesh(q, color), x, y, z, [0, ry, 0]);
}
/** Same by its edges. */
export const block = (x0, x1, y0, y1, z0, z1, color) => slab(x1 - x0, y1 - y0, z1 - z0, color, (x0 + x1) / 2, y0, (z0 + z1) / 2);
export const under = (x0, x1, z0, z1, y, color) => lid(quad(x0, x1, z0, z1), y, color, false);
/** Upright square bar without ends (8 triangles). */
export function post(w, h, color, x = 0, y = 0, z = 0) { const r = w / 2; return rings([[[x - r, y, z - r], [x + r, y, z - r], [x + r, y, z + r], [x - r, y, z + r]], [[x - r, y + h, z - r], [x + r, y + h, z - r], [x + r, y + h, z + r], [x - r, y + h, z + r]]], color); }
/** Flat picture facing +z. */
export function decal(o, color, x = 0, y = 0, z = 0) { const g = new THREE.ShapeGeometry(new THREE.Shape(o.map((p) => new THREE.Vector2(...p)))).toNonIndexed(); g.deleteAttribute('uv'); return place(tint(g, color), x, y, z); }
export const rect = (w, h, y = 0, x = 0) => [[x + w / 2, y], [x + w / 2, y + h], [x - w / 2, y + h], [x - w / 2, y]];
/** Opening with a round head: half width w, springing s, floor y0. */
export const arch = (w, s, y0 = 0, n = 8, x = 0) => [[x + w, y0], ...Array.from({ length: n + 1 }, (_, i) => [x + w * cos((i / n) * PI), s + w * sin((i / n) * PI)]), [x - w, y0]];
/** Flat (basket) arch: rise r. */
export const basket = (w, s, r, y0 = 0, n = 8, x = 0) => [[x + w, y0], ...Array.from({ length: n + 1 }, (_, i) => [x + w * cos((i / n) * PI), s + r * sin((i / n) * PI)]), [x - w, y0]];
/** Wall face with real openings: front with holes, jambs d deep, dark pane at the back. */
export function wall(o, holes, color, { d = 0.5, jamb = color, glass = '#59605f', blocks = null } = {}) {
  const s = new THREE.Shape(o.map((p) => new THREE.Vector2(...p))), out = [];
  for (const h of holes) {
    s.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(...p)))); const q = [];
    for (let i = 0; i < h.length; i++) { const p = h[i], r = h[(i + 1) % h.length]; if (hypot(p[0] - r[0], p[1] - r[1]) < 1e-4) continue; q.push(...p, 0, ...r, 0, ...r, -d, ...p, 0, ...r, -d, ...p, -d); }
    out.push(mesh(q, jamb)); if (glass) out.push(decal(h, glass, 0, 0, -d));
  }
  const g = new THREE.ShapeGeometry(s).toNonIndexed(); g.deleteAttribute('uv'); return merge(blocks ? ashlar(g, color, ...blocks) : tint(g, color), out);
}
/** Cuts a flat facade into stone blocks bw x bh in broken bond, each with its own shade (jit = share of light and dark). */
function ashlar(g, color, bw, bh, jit = 0.05, seed = 1) {
  const P = g.attributes.position.array, pos = [], col = [], c = new THREE.Color(color);
  const clip = (o, k, v, s) => { const r = []; for (let i = 0; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length], A = (a[k] - v) * s, B = (b[k] - v) * s; if (A >= 0) r.push(a); if ((A > 0 && B < 0) || (A < 0 && B > 0)) { const t = A / (A - B); r.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return r; };
  for (let i = 0; i < P.length; i += 9) {
    const T = [[P[i], P[i + 1]], [P[i + 3], P[i + 4]], [P[i + 6], P[i + 7]]], y0 = min(...T.map((p) => p[1])), y1 = max(...T.map((p) => p[1]));
    for (let j = Math.floor(y0 / bh); j * bh < y1 - 1e-6; j++) { const R = clip(clip(T, 1, j * bh, 1), 1, (j + 1) * bh, -1); if (R.length < 3) continue; const o = (((j * 5) % 7) / 7) * bw, x0 = min(...R.map((p) => p[0])), x1 = max(...R.map((p) => p[0]));
      for (let q = Math.floor((x0 - o) / bw); q * bw + o < x1 - 1e-6; q++) { const S = clip(clip(R, 0, q * bw + o, 1), 0, (q + 1) * bw + o, -1); if (S.length < 3) continue; const h = sin(q * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453, f = 1 + (h - Math.floor(h) - 0.5) * 2 * jit;
        for (let k = 1; k + 1 < S.length; k++) for (const p of [S[0], S[k], S[k + 1]]) { pos.push(p[0], p[1], 0); col.push(c.r * f, c.g * f, c.b * f * (1 - (f - 1) * 0.35)); } } }
  }
  const r = mesh(pos, color); r.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return r;
}
/** Raised band between two outlines with the same number of points (open at the foot). */
export function band(outer, inner, z0, z1, color, sides = true) {
  const q = []; for (let i = 0; i + 1 < outer.length; i++) { const a = outer[i], b = outer[i + 1], c = inner[i], e = inner[i + 1];
    q.push(...a, z1, ...b, z1, ...e, z1, ...a, z1, ...e, z1, ...c, z1);
    if (sides) q.push(...a, z0, ...b, z0, ...b, z1, ...a, z0, ...b, z1, ...a, z1, ...c, z1, ...e, z1, ...e, z0, ...c, z1, ...e, z0, ...c, z0); }
  return mesh(q, color);
}
/** Stone wall in courses with rectangular cuts: holes = [x0, y0, x1, y1]; each course and block gets its own shade. */
export function courses(w, y0, y1, holes, color, { cw = 3.4, ch = 1.6, d = 1, glass = '#3f4446', jit = 0.06, seed = 1, jamb } = {}) {
  const xs = new Set(), ys = new Set(), add = (s, v) => { for (const k of s) if (abs(k - v) < 0.02) return; s.add(v); };
  for (const h of holes) { add(xs, h[0]); add(xs, h[2]); add(ys, h[1]); add(ys, h[3]); } add(xs, -w / 2); add(xs, w / 2); add(ys, y0); add(ys, y1);
  const nx = max(1, round(w / cw)), ny = max(1, round((y1 - y0) / ch)); const near = (s, v, t) => [...s].some((k) => abs(k - v) < t);
  for (let i = 1; i < nx; i++) { const v = -w / 2 + (w * i) / nx; if (!near(xs, v, cw * 0.35)) xs.add(v); } for (let i = 1; i < ny; i++) { const v = y0 + ((y1 - y0) * i) / ny; if (!near(ys, v, ch * 0.35)) ys.add(v); }
  const X = [...xs].sort((a, b) => a - b), Y = [...ys].sort((a, b) => a - b), pos = [], col = [], c = new THREE.Color(color); let k = seed * 7919;
  for (let j = 0; j + 1 < Y.length; j++) for (let i = 0; i + 1 < X.length; i++) {
    const cx = (X[i] + X[i + 1]) / 2, cy = (Y[j] + Y[j + 1]) / 2; k = (k * 16807 + 11) % 2147483647; const f = 1 + ((k / 2147483647) - 0.5) * 2 * jit;
    if (holes.some((h) => cx > h[0] && cx < h[2] && cy > h[1] && cy < h[3])) continue;
    pos.push(X[i], Y[j], 0, X[i + 1], Y[j], 0, X[i + 1], Y[j + 1], 0, X[i], Y[j], 0, X[i + 1], Y[j + 1], 0, X[i], Y[j + 1], 0); for (let q = 0; q < 6; q++) col.push(c.r * f, c.g * f, c.b * f);
  }
  const g = mesh(pos, color); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); const out = [g];
  for (const h of holes) { const o = [[h[2], h[1]], [h[2], h[3]], [h[0], h[3]], [h[0], h[1]]], q = []; for (let i = 0; i < 4; i++) { const p = o[i], r = o[(i + 1) % 4]; q.push(...p, 0, ...r, 0, ...r, -d, ...p, 0, ...r, -d, ...p, -d); } out.push(mesh(q, jamb ?? color)); if (glass) out.push(decal(o, glass, 0, 0, -d)); }
  return merge(out);
}
/** Put a facade on side s of the rectangle x0..x1, z0..z1: 's' (+z), 'n', 'e', 'w'. Its own x = 0 is the middle of that side. */
export function side(g, s, x0, x1, z0, z1) { const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2; return s === 's' ? place(g, mx, 0, z1) : s === 'n' ? place(g, mx, 0, z0, [0, PI, 0]) : s === 'e' ? place(g, x1, 0, mz, [0, PI / 2, 0]) : place(g, x0, 0, mz, [0, -PI / 2, 0]); }
/** Hipped (k > 0) or gabled (k = 0) roof over a rectangle, ridge along the longer side. */
export function roof(x0, x1, z0, z1, y, rise, color, k = 1, gable = '#d9cdb4') {
  const lx = x1 - x0 >= z1 - z0, W = lx ? z1 - z0 : x1 - x0, i = k * W * 0.5, m = lx ? (z0 + z1) / 2 : (x0 + x1) / 2, q = [], g = [];
  const A = [x0, y, z1], B = [x1, y, z1], C = [x1, y, z0], D = [x0, y, z0], E = lx ? [x1 - i, y + rise, m] : [m, y + rise, z1 - i], F = lx ? [x0 + i, y + rise, m] : [m, y + rise, z0 + i];
  if (lx) { q.push(...A, ...B, ...E, ...A, ...E, ...F, ...C, ...D, ...F, ...C, ...F, ...E); (k ? q : g).push(...B, ...C, ...E, ...D, ...A, ...F); }
  else { q.push(...B, ...C, ...F, ...B, ...F, ...E, ...D, ...A, ...E, ...D, ...E, ...F); (k ? q : g).push(...A, ...B, ...E, ...C, ...D, ...F); }
  return merge(mesh(q, color), g.length && mesh(g, gable));
}
/** Slow stains and a darker foot, painted into the vertex colours. */
export function weather(g, amt = 0.07, foot = 0.12, footH = 3) {
  const p = g.attributes.position.array, c = g.attributes.color.array;
  for (let i = 0; i < p.length; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2], n = sin(x * 0.71 + y * 0.37 + 1.3) * sin(z * 0.63 - y * 0.41 + 0.7) + 0.6 * sin(x * 1.9 + z * 2.3 + y * 1.1), f = (1 + amt * n * 0.62) * (1 - foot * max(0, 1 - max(0, y) / footH)); c[i] *= f; c[i + 1] *= f; c[i + 2] *= f; }
  return g;
}
/** Local plan -> world: turns by a around the point o = [x, z] of the plan that lies on `at`. */
export const bake = (a, o, ...parts) => merge(parts).translate(-o[0], 0, -o[1]).rotateY(a);
/** Colliders from plan rectangles [x0, x1, z0, z1, h]. */
export const boxes = (a, o, list) => list.map(([x0, x1, z0, z1, h]) => { const x = (x0 + x1) / 2 - o[0], z = (z0 + z1) / 2 - o[1]; return { x: +(x * cos(a) + z * sin(a)).toFixed(2), z: +(-x * sin(a) + z * cos(a)).toFixed(2), hx: +((x1 - x0) / 2).toFixed(2), hz: +((z1 - z0) / 2).toFixed(2), yaw: a, h }; });
/** World position of the plan point o when plan zero lies at (X, Z). */
export const spot = (X, Z, a, o) => ({ x: +(X + o[0] * cos(a) + o[1] * sin(a)).toFixed(2), z: +(Z - o[0] * sin(a) + o[1] * cos(a)).toFixed(2) });
/** Robed figure of height h, feet at y, about 90 triangles. */
export function saint(h, color, x = 0, y = 0, z = 0, ry = 0, n = 6) {
  const p = [[0.15, 0.13, 0], [0.13, 0.11, 0.3], [0.115, 0.09, 0.52], [0.135, 0.085, 0.72], [0.12, 0.07, 0.8], [0.04, 0.04, 0.86], [0.062, 0.066, 0.92], [0.04, 0.045, 0.99], [0.001, 0.001, 1.0]];
  return place(rings(p.map(([a, b, t]) => Array.from({ length: n }, (_, i) => { const k = (i / n) * 2 * PI + PI / n; return [a * cos(k), t, b * sin(k)]; })), color, true), x, y, z, [0, ry, 0], h);
}
/** Pinnacle: shaft, collar, crocketed spire. w = shaft width, foot at y. */
export const pinnacle = (w, h, color, x = 0, y = 0, z = 0, n = 4) => turned([[0.7, 0], [0.7, 0.36], [0.98, 0.4], [0.98, 0.45], [0.5, 0.5], [0.36, 0.68], [0.6, 0.72], [0.26, 0.77], [0.02, 1]].map(([r, t]) => [r * w, y + t * h]), n, color, x, z);
/** Openwork Manueline cresting from x0 to x1 in the facade plane at height y. */
export function crest(x0, x1, y, color, { h = 1.5, step = 1.15, z = 0 } = {}) {
  const L = x1 - x0, n = max(1, round(L / step)), s = L / n, q = [], t = 0.09, out = [slab(L, 0.28, 0.34, color, (x0 + x1) / 2, y, z), slab(L, 0.16, 0.26, color, (x0 + x1) / 2, y + h * 0.66, z)];
  const f = (a, b, c, e) => { for (const [d, o] of [[0.1, [a, b, c, a, c, e]], [-0.1, [a, c, b, a, e, c]]]) for (const p of o) q.push(p[0], p[1], z + d); };
  const lo = y + 0.28, hi = y + h * 0.66;
  for (let i = 0; i < n; i++) { const a = x0 + i * s, b = a + s, m = (a + b) / 2; f([a, lo], [a + t * 2, lo], [b, hi], [b - t * 2, hi]); f([b - t * 2, lo], [b, lo], [a + t * 2, hi], [a, hi]); const w = s * 0.24, u = hi + 0.14; f([m - w, u + h * 0.12], [m, u], [m + w, u + h * 0.12], [m, u + h * 0.34]); }
  return merge(out, mesh(q, color));
}
/** Row of balusters with rail. */
export function balustrade(x0, x1, y, color, { h = 1.05, step = 0.55, z = 0, w = 0.16 } = {}) {
  const L = x1 - x0, n = max(1, round(L / step)), out = [slab(L, 0.16, 0.34, color, (x0 + x1) / 2, y, z), slab(L, 0.16, 0.36, color, (x0 + x1) / 2, y + h - 0.16, z)];
  for (let i = 0; i < n; i++) out.push(post(w, h - 0.3, color, x0 + ((i + 0.5) * L) / n, y + 0.15, z)); return merge(out);
}
