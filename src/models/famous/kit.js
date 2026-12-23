// Tools for the well-known buildings: walls with real openings, mouldings, columns, balustrades, figures, roofs.
// Plain numbers only (no three.js), so a building is put together in a worker and never holds up a frame.
//
// A front is drawn in its own frame: x to the right as one stands before it, y up, z towards the viewer, the wall face on z = 0.
// Heights count from the ground at the building's door, which is read from the terrain when the building is made: nothing here knows a height above the sea.
// Every tool has a second, much simpler shape for the view from afar (b.far), so one description gives both stages.
// Vertices carry the same data as the houses of the city (aA wall coordinates, aC colour, aS style, kind, flags, seed; see src/render/materials.js),
// plus four kinds that src/render/famous.js adds: 11 paint, 12 bronze and iron, 13 carved stone, 14 gilding.
import earcut from 'earcut';
const { sin, cos, PI, hypot, abs, min, max, sqrt, atan2, round, floor, ceil, sign } = Math, TAU = PI * 2;
export const lerp = (a, b, t) => a + (b - a) * t, DEEP = -7; // walls reach this far below the door, so no slope leaves a gap
const U32 = (n) => n >>> 0;
/** The random numbers of the wall shader. */
const hs = (a, b, c) => { let h = U32(Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 2246822519)); h = U32(Math.imul(h ^ (h >>> 13), 1274126177)); h = U32(h ^ (h >>> 16)); return [(h & 1023) / 1023, ((h >>> 10) & 1023) / 1023, ((h >>> 20) & 1023) / 1023]; };
/** A wall seed whose first two random numbers lie in the wanted ranges: the first above .56 lets plaster flake, the second below .6 gives white window frames, to .8 green, above brown. */
export const seed = (a = [.05, .5], b = [0, .55], skip = 0) => { for (let s = 0; s < 256; s++) { const r = hs(s, 77, 5); if (r[0] >= a[0] && r[0] <= a[1] && r[1] >= b[0] && r[1] <= b[1] && !skip--) return s; } return 7; };
export const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const plainSeed = seed(), glassSeed = seed([0, .5], [0, .5]);

// ---------------------------------------------------------------- materials
/** Carved limestone; ao 0 to 1 darkens what lies deep. */
export const stone = (c = '#ece4d3', ao = 1) => ({ k: 43, c: hex(c), st: 3, fl: 0, sd: 0, lv: round(ao * 255) });
export const paint = (c) => ({ k: 41, c: hex(c), st: 0, fl: 0, sd: 0, lv: 255 });
export const metal = (c = '#4b5a50') => ({ k: 42, c: hex(c), st: 0, fl: 0, sd: 0, lv: 255 });
export const gold = (c = '#d9ae52') => ({ k: 44, c: hex(c), st: 0, fl: 0, sd: 0, lv: 255 });
/** A plain wall as the city has them, H metres high: weather comes from the shared shader. style 0 plaster, 3 ashlar. */
export const wallMat = (c, H, { style = 0, sd = plainSeed, kind = 1 } = {}) => { const lv = ceil(H / 3.1 + 3.6); return { k: kind, c: hex(c), st: style, fl: 8, sd, lv, vo: 4 + (lv - 1) * 3.1 - H, wall: 1 }; };
export const tiles = (sd = 3) => ({ k: 3, c: [0, 0, 0], st: 0, fl: 0, sd, lv: 0 });
export const slab = (c = '#b8b2a4') => ({ k: 9, c: hex(c), st: 0, fl: 0, sd: 0, lv: 0 });
export const dark = paint('#1b1a18');

// ---------------------------------------------------------------- outlines in the plane of a wall, from the lower left round the top to the lower right
export const rect = (x, w, y0, y1) => [[x - w / 2, y0], [x - w / 2, y1], [x + w / 2, y1], [x + w / 2, y0]];
/** Part of a circle, angles in turns, counted from the right and going up. */
export const arc = (cx, cy, r, a0, a1, n, ry = r) => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n) * TAU; return [cx + r * cos(a), cy + ry * sin(a)]; });
/** Round arch: ys = where the curve begins. */
export const round_ = (x, w, y0, ys, n = 10, rise = w / 2) => [[x - w / 2, y0], ...arc(x, ys, w / 2, .5, 0, n, rise), [x + w / 2, y0]];
/** Flat (segmental) arch of the given rise. */
export function seg_(x, w, y0, ys, rise, n = 6) { const h = w / 2, r = (h * h + rise * rise) / (2 * rise), a = Math.asin(min(1, h / r)) / TAU; return [[x - h, y0], ...arc(x, ys + rise - r, r, .25 + a, .25 - a, n), [x + h, y0]]; }
/** Horseshoe arch: the circle closes in below its middle by `tuck` of a turn. */
export function shoe(x, w, y0, ys, tuck = .07, n = 16) { const r = w / 2 / cos(tuck * TAU); return [[x - w / 2, y0], ...arc(x, ys + r * sin(tuck * TAU), r, .5 + tuck, -tuck, n), [x + w / 2, y0]]; }
/** Keel arch: round shoulders that turn up to a point. */
export function keel(x, w, y0, ys, rise, n = 5) { const h = w / 2, L = Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [x - h * (1 - t) - h * .18 * sin(t * PI) * (1 - t), ys + rise * (t < .6 ? .62 * sin((t / .6) * PI / 2) : .62 + .38 * ((t - .6) / .4) ** 1.6)]; }); return [[x - h, y0], ...L, ...L.slice(0, -1).reverse().map(([a, b]) => [2 * x - a, b]), [x + h, y0]]; }
/** Three-lobed arch, a favourite of the time of King Manuel. */
export function trefoil(x, w, y0, ys, n = 4) { const h = w / 2, r = h * .5; return [[x - h, y0], ...arc(x - h + r, ys, r, .5, .22, n), ...arc(x, ys + r * 1.05, h * .56, .47, .03, n + 2), ...arc(x + h - r, ys, r, .28, 0, n), [x + h, y0]]; }
const bbox = (p) => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [x, y] of p) { a = min(a, x); b = max(b, x); c = min(c, y); d = max(d, y); } return [a, b, c, d]; };
const unit2 = (v) => { const l = hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
/** Mitred offset of a line: its left hand is outside. */
function mitres(p, closed) {
  const n = p.length, seg = p.map((a, i) => { const b = p[(i + 1) % n], l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
  return { seg, m: p.map((_, i) => { const e = closed || i > 0 ? seg[(i + n - 1) % n] : seg[i], f = closed || i < n - 1 ? seg[i] : seg[i - 1], x = e[0] + f[0], y = e[1] + f[1], k = 2 / max(.35, x * x + y * y); return [x * k, y * k, e[0] * f[0] + e[1] * f[1]]; }) };
}
/** Plan lines whose outside is outwards. */
export const square = (r, q = r) => [[-r, q], [r, q], [r, -q], [-r, -q]], plan = (x0, x1, z0, z1) => [[x0, z1], [x1, z1], [x1, z0], [x0, z0]];
export const ngon = (r, n, turn = 0) => Array.from({ length: n }, (_, i) => { const a = -(i / n + turn) * TAU; return [r * cos(a), r * sin(a)]; });
/** n places evenly between a and b, half a step from the ends. */
export const bays = (a, b, n) => Array.from({ length: n }, (_, i) => lerp(a, b, (i + .5) / n));
const HANG = [[.115, .775, 0, .034], [.15, .62, .01, .028], [.14, .47, .05, .02]];
/** Arms for figures: s = 1 left, -1 right. */
export const UP = (s = 1) => [[s * .11, .775, 0, .034], [s * .2, .88, .05, .028], [s * .21, 1.05, .1, .02]], FWD = (s = 1) => [[s * .115, .775, 0, .034], [s * .15, .64, .06, .028], [s * .08, .6, .18, .02]];

export class B {
  /** at = world place [x, z] of the door; ground(x, z) = height of the street there, less that at the door. */
  constructor({ far = false, at = [0, 0], ground = () => 0 } = {}) {
    this.far = far; this.o = at; this.g = ground; this.nv = this.ni = 0; this.cell = 1; this.M = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]; this.N = [1, 0, 0, 0, 1, 0, 0, 0, 1]; this.stack = []; this.grow(1 << 14); this.gi = new Uint32Array(1 << 16); this.m = stone();
  }
  grow(n) { const c = (A, k, o) => { const a = new A(n * k); if (o) a.set(o); return a; }; this.P = c(Float32Array, 3, this.P); this.Q = c(Int8Array, 4, this.Q); this.A = c(Int16Array, 4, this.A); this.C = c(Uint8Array, 4, this.C); this.S = c(Uint8Array, 4, this.S); this.cap = n; }
  /** Draw with another material and come back. */
  with(m, f) { const o = this.m; this.m = m; f(); this.m = o; return this; }
  /** Draw in a moved, turned (rz, then rx, then ry) and scaled frame. */
  at(x, y, z, o, f) {
    if (typeof o === 'function') { f = o; o = {}; } const { ry = 0, rx = 0, rz = 0, s = 1 } = o, [sx, sy, sz] = Array.isArray(s) ? s : [s, s, s], a = cos(ry), b = sin(ry), c = cos(rx), d = sin(rx), e = cos(rz), g = sin(rz);
    const R = [a * e + b * d * g, -a * g + b * d * e, b * c, c * g, c * e, -d, -b * e + a * d * g, b * g + a * d * e, a * c], O = this.M, N = this.N, L = [R[0] * sx, R[1] * sy, R[2] * sz, x, R[3] * sx, R[4] * sy, R[5] * sz, y, R[6] * sx, R[7] * sy, R[8] * sz, z], K = [R[0] / sx, R[1] / sy, R[2] / sz, R[3] / sx, R[4] / sy, R[5] / sz, R[6] / sx, R[7] / sy, R[8] / sz], T = new Array(12), U = new Array(9);
    for (let i = 0; i < 3; i++) { for (let j = 0; j < 4; j++) T[i * 4 + j] = O[i * 4] * L[j] + O[i * 4 + 1] * L[4 + j] + O[i * 4 + 2] * L[8 + j] + (j === 3 ? O[i * 4 + 3] : 0); for (let j = 0; j < 3; j++) U[i * 3 + j] = N[i * 3] * K[j] + N[i * 3 + 1] * K[3 + j] + N[i * 3 + 2] * K[6 + j]; }
    this.stack.push(O, N); this.M = T; this.N = U; f(this); this.N = this.stack.pop(); this.M = this.stack.pop(); return this;
  }
  /** A front from A to C, world places as seen from outside from left to right; f(half) draws it with x from -half to half. */
  front(A, C, f, y = 0) { const dx = C[0] - A[0], dz = C[1] - A[1]; return this.at((A[0] + C[0]) / 2 - this.o[0], y, (A[1] + C[1]) / 2 - this.o[1], { ry: atan2(-dz, dx) }, () => f(hypot(dx, dz) / 2)); }
  /** Street height at a place of the current frame, in that frame. */
  street(x, z = 1) { const M = this.M; return this.g(M[0] * x + M[2] * z + M[3], M[8] * x + M[10] * z + M[11]) - M[7]; }
  /** One vertex; u, v, vg, bay only matter to walls, panes and tiles. */
  v(x, y, z, nx, ny, nz, u, v, vg, bay = 0) {
    const M = this.M, N = this.N, m = this.m, i = this.nv++; if (i >= this.cap) this.grow(this.cap * 2); const X = M[0] * x + M[1] * y + M[2] * z + M[3], Y = M[4] * x + M[5] * y + M[6] * z + M[7], Z = M[8] * x + M[9] * y + M[10] * z + M[11];
    let a = N[0] * nx + N[1] * ny + N[2] * nz, b = N[3] * nx + N[4] * ny + N[5] * nz, c = N[6] * nx + N[7] * ny + N[8] * nz; const l = 127 / (hypot(a, b, c) || 1), P = this.P, Q = this.Q, A = this.A, C = this.C, S = this.S, p = i * 3, q = i * 4;
    P[p] = X; P[p + 1] = Y; P[p + 2] = Z; Q[q] = round(a * l); Q[q + 1] = round(b * l); Q[q + 2] = round(c * l); if (vg === undefined) { vg = Y - this.g(X, Z); u = x + z * .83; v = m.wall ? y + m.vo : y; }
    const s = (k, w) => { A[q + k] = round(max(-327, min(327, w)) * 100); }; s(0, u); s(1, v); s(2, vg); s(3, bay); C[q] = m.c[0]; C[q + 1] = m.c[1]; C[q + 2] = m.c[2]; C[q + 3] = m.lv; S[q] = m.st; S[q + 1] = m.k; S[q + 2] = m.fl; S[q + 3] = m.sd; return i;
  }
  t(a, b, c) { if (this.ni + 3 > this.gi.length) { const o = this.gi; this.gi = new Uint32Array(o.length * 2); this.gi.set(o); } const g = this.gi; g[this.ni++] = a; g[this.ni++] = b; g[this.ni++] = c; }
  /** Four points (d may be left out) with one normal n or four, wound so that the face looks along n. uv = [u, v, vg, bay] for each. */
  q(a, b, c, d, n, uv) {
    const h_ = d ?? c, e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], h = [h_[0] - a[0], h_[1] - a[1], h_[2] - a[2]]; let x = e[1] * f[2] - e[2] * f[1] + f[1] * h[2] - f[2] * h[1], y = e[2] * f[0] - e[0] * f[2] + f[2] * h[0] - f[0] * h[2], z = e[0] * f[1] - e[1] * f[0] + f[0] * h[1] - f[1] * h[0]; const l = hypot(x, y, z); if (l < 1e-7) return this;
    n ??= [x / l, y / l, z / l]; const many = Array.isArray(n[0]), k = many ? n : [n, n, n, n], ok = x * (k[0][0] + k[2][0]) + y * (k[0][1] + k[2][1]) + z * (k[0][2] + k[2][2]) >= 0, i = this.nv, p = d ? [a, b, c, d] : [a, b, c]; p.forEach((o, j) => { const m = k[j], r = uv?.[j]; r ? this.v(o[0], o[1], o[2], m[0], m[1], m[2], r[0], r[1], r[2], r[3]) : this.v(o[0], o[1], o[2], m[0], m[1], m[2]); });
    if (ok) { this.t(i, i + 1, i + 2); if (d) this.t(i, i + 2, i + 3); } else { this.t(i, i + 2, i + 1); if (d) this.t(i, i + 3, i + 2); } return this;
  }
  /** Block between two corners. skip: faces to leave out: l r (x), d u (y), b f (z). */
  box(x0, x1, y0, y1, z0, z1, skip = 'bd') {
    const s = (c) => !skip.includes(c); if (s('f')) this.q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]); if (s('b')) this.q([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1]); if (s('l')) this.q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]);
    if (s('r')) this.q([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0]); if (s('u')) this.q([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0]); if (s('d')) this.q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]); return this;
  }
  tris(f, holes, put, flip) { const ix = earcut(f, holes), i0 = this.nv; for (let i = 0; i < f.length; i += 2) put(f[i], f[i + 1]); for (let i = 0; i < ix.length; i += 3) { const [a, b, c] = [ix[i], ix[i + 1], ix[i + 2]], s = (f[b * 2] - f[a * 2]) * (f[c * 2 + 1] - f[a * 2 + 1]) - (f[b * 2 + 1] - f[a * 2 + 1]) * (f[c * 2] - f[a * 2]); if (s * flip > 0) this.t(i0 + a, i0 + b, i0 + c); else this.t(i0 + a, i0 + c, i0 + b); } return this; }
  /** Flat face with holes in the plane z, looking along +z or -z. */
  sheet(outline, holes = [], z = 0, dir = 1) { const f = outline.flat(), h = []; for (const o of holes) { h.push(f.length / 2); for (const p of o) f.push(p[0], p[1]); } return this.tris(f, h, (x, y) => this.v(x, y, z, 0, 0, dir), dir); }
  /** Flat lid over a plan outline at height y. */
  lid(o, y, up = 1) { return this.tris(o.flat(), [], (x, z) => this.v(x, y, z, 0, up, 0, x, z, 90), -up); }
  /** The inside of an opening, from z0 back to z1. open leaves out the floor edge. */
  reveal(o, z0, z1, open = true) { const n = o.length, { seg, m } = mitres(o, true); for (let i = 0; i < (open ? n - 1 : n); i++) { const a = o[i], b = o[(i + 1) % n], N = (j) => { const c = m[j][2] > .8 ? unit2(m[j]) : seg[i]; return [-c[0], -c[1], 0]; }, p = N(i), q = N((i + 1) % n); this.q([a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1], [p, q, q, p]); } return this; }
  /** Moulding round an opening: prof = [[outwards, z], ...] from the inner edge to the outer. */
  sweep(path, prof, { closed = false, soft = .8 } = {}) {
    const { seg, m } = mitres(path, closed), n = path.length; if (this.far && prof.length > 3) prof = [prof[0], prof.reduce((a, c) => (c[1] > a[1] ? c : a)), prof[prof.length - 1]];
    for (let i = 0; i < (closed ? n : n - 1); i++) { const j = (i + 1) % n, A = path[i], C = path[j], na = m[i][2] > soft ? unit2(m[i]) : seg[i], nc = m[j][2] > soft ? unit2(m[j]) : seg[i];
      for (let k = 0; k + 1 < prof.length; k++) { const [o0, z0] = prof[k], [o1, z1] = prof[k + 1], l = hypot(o1 - o0, z1 - z0) || 1, r = -(z1 - z0) / l, f = (o1 - o0) / l, P = (p, q, o, z) => [p[0] + q[0] * o, p[1] + q[1] * o, z], u = [na[0] * r, na[1] * r, f], w = [nc[0] * r, nc[1] * r, f]; this.q(P(A, m[i], o0, z0), P(C, m[j], o0, z0), P(C, m[j], o1, z1), P(A, m[i], o1, z1), [u, w, w, u]); } }
    return this;
  }
  /** Moulding along a plan line whose left... outside is +z for a line going to +x. prof = [[out, y], ...] from the bottom up. */
  run(path, prof, { closed = false, soft = .8, caps = true } = {}) {
    const { seg, m } = mitres(path, closed), n = path.length; if (this.far && prof.length > 3) { const o = max(...prof.map((p) => p[0])), i = prof.findIndex((p) => p[0] === o), e = prof[prof.length - 1]; prof = [prof[0], prof[i], [o, e[1]], e]; }
    for (let i = 0; i < (closed ? n : n - 1); i++) { const j = (i + 1) % n, A = path[i], C = path[j], na = m[i][2] > soft ? unit2(m[i]) : seg[i], nc = m[j][2] > soft ? unit2(m[j]) : seg[i];
      for (let k = 0; k + 1 < prof.length; k++) { const [o0, y0] = prof[k], [o1, y1] = prof[k + 1], l = hypot(o1 - o0, y1 - y0) || 1, r = (y1 - y0) / l, f = -(o1 - o0) / l, P = (p, q, o, y) => [p[0] + q[0] * o, y, p[1] + q[1] * o], u = [na[0] * r, f, na[1] * r], w = [nc[0] * r, f, nc[1] * r]; this.q(P(A, m[i], o0, y0), P(C, m[j], o0, y0), P(C, m[j], o1, y1), P(A, m[i], o1, y1), [u, w, w, u]); } }
    if (caps && !closed && prof.length > 2) for (const [i, d] of [[0, -1], [n - 1, 1]]) { const s = seg[max(0, min(i, n - 2))], t = [s[1] * d, -s[0] * d], p = path[i], c = prof.map(([o, y]) => [p[0] + s[0] * o, y, p[1] + s[1] * o]); for (let k = 1; k + 1 < c.length; k++) this.q(c[0], c[k], c[k + 1], null, [t[0], 0, t[1]]); }
    return this;
  }
  /** Main cornice of height h and reach d along a plan line, its top at y; dent = step of the tooth row. */
  cornice(path, y, h, d, { dent = 0, closed = false, caps = true } = {}) {
    this.run(path, [[0, y - h], [d * .1, y - h], [d * .1, y - h * .82], [d * .2, y - h * .76], [d * .24, y - h * .52], [d * .82, y - h * .46], [d * .84, y - h * .2], [d * .9, y - h * .17], [d, y - h * .05], [d, y], [0, y]], { closed, caps });
    if (dent && !this.far) for (let i = 0; i + 1 < path.length + (closed ? 1 : 0); i++) { const [ax, az] = path[i], [bx, bz] = path[(i + 1) % path.length], L = hypot(bx - ax, bz - az), n = round(L / dent); if (L < 1) continue; this.at(ax, 0, az, { ry: -atan2(bz - az, bx - ax) }, () => { for (let k = 0; k < n; k++) { const x = (k + .5) * L / n, w = dent * .27; this.box(x - w, x + w, y - h * .72, y - h * .5, d * .2, d * .5, 'bu'); } }); }
    return this;
  }
  /** Turned body: prof = [[radius, y], ...] bottom to top; a0, a1 in turns; uv = { r } for roof tiles. */
  lathe(prof, sg = 12, { a0 = 0, a1 = 1, soft = .72, uv = null } = {}) {
    if (this.far) sg = max(4, ceil(sg / 2.5)); const n = prof.length, N = []; for (let i = 0; i + 1 < n; i++) { const dr = prof[i + 1][0] - prof[i][0], dy = prof[i + 1][1] - prof[i][1], l = hypot(dr, dy) || 1; N.push([dy / l, -dr / l]); }
    const mix = (e, q) => { if (!q || e[0] * q[0] + e[1] * q[1] < soft) return e; return unit2([e[0] + q[0], e[1] + q[1]]); }; let vv = 0;
    for (let i = 0; i + 1 < n; i++) { const [r0, y0] = prof[i], [r1, y1] = prof[i + 1]; if (r0 < 1e-5 && r1 < 1e-5) continue; const A = mix(N[i], N[i - 1]), C = mix(N[i], N[i + 1]), b0 = this.nv, L = hypot(r1 - r0, y1 - y0);
      for (let j = 0; j <= sg; j++) { const w = lerp(a0, a1, j / sg) * TAU, c = cos(w), s = sin(w), U = uv ? [w * uv.r, vv, 90] : [], W = uv ? [w * uv.r, vv + L, 90] : []; this.v(r0 * c, y0, r0 * s, A[0] * c, A[1], A[0] * s, ...U); this.v(r1 * c, y1, r1 * s, C[0] * c, C[1], C[0] * s, ...W); }
      vv += L; for (let j = 0; j < sg; j++) { const p = b0 + j * 2; if (r1 > 1e-5) this.t(p, p + 1, p + 3); if (r0 > 1e-5) this.t(p, p + 3, p + 2); } } return this;
  }
  /** Soft limb: path = [[x, y, z, r, r2, folds], ...]; r is measured along the side direction ref. */
  limb(path, sg = 7, { ref } = {}) {
    if (this.far) { sg = 4; if (path.length > 4) path = [path[0], path[floor(path.length / 2)], path[path.length - 1]]; } const n = path.length, sp = [0, 1, 2].map((k) => path[n - 1][k] - path[0][k]), R = ref ?? (abs(sp[0]) > max(abs(sp[1]), abs(sp[2])) ? [0, 0, 1] : [1, 0, 0]), rows = [], un = (v) => { const l = hypot(...v) || 1; return v.map((q) => q / l); }, X = (a, c) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]], dir = (i) => { const a = path[max(i - 1, 0)], b = path[min(i + 1, n - 1)]; return un([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); };
    path.forEach((c, i) => { const t = dir(i), d = R[0] * t[0] + R[1] * t[1] + R[2] * t[2], s = un([R[0] - t[0] * d, R[1] - t[1] * d, R[2] - t[2] * d]), u = X(t, s), r = c[3], q = c[4] ?? r, f = c[5] ?? 0; rows.push(Array.from({ length: sg }, (_, k) => { const w = (k / sg) * TAU, m = 1 + (k % 2 ? -f : f), x = cos(w) * r * m, y = sin(w) * q * m; return [c[0] + s[0] * x + u[0] * y, c[1] + s[1] * x + u[1] * y, c[2] + s[2] * x + u[2] * y]; })); });
    const b0 = this.nv; for (let i = 0; i < n; i++) for (let k = 0; k < sg; k++) { const a = rows[max(i - 1, 0)][k], b = rows[min(i + 1, n - 1)][k], c = rows[i][(k + sg - 1) % sg], d = rows[i][(k + 1) % sg], e = X([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [d[0] - c[0], d[1] - c[1], d[2] - c[2]]), p = rows[i][k]; this.v(p[0], p[1], p[2], -e[0], -e[1], -e[2]); }
    for (let i = 0; i + 1 < n; i++) for (let k = 0; k < sg; k++) { const j = (k + 1) % sg, a = b0 + i * sg, b = a + sg; this.t(a + k, a + j, b + k); this.t(a + j, b + j, b + k); }
    for (const [i, f] of [[0, -1], [n - 1, 1]]) { const p = path[i], t = dir(i).map((v) => v * f), c = this.v(p[0], p[1], p[2], ...t), r0 = this.nv; for (const q of rows[i]) this.v(q[0], q[1], q[2], ...t); for (let k = 0; k < sg; k++) { const j = (k + 1) % sg; f < 0 ? this.t(c, r0 + j, r0 + k) : this.t(c, r0 + k, r0 + j); } } return this;
  }
  ball(x, y, z, r, s = [1, 1, 1], sg = 10, rg = 6) { if (this.far) rg = 3; const p = []; for (let i = 0; i <= rg; i++) { const a = -PI / 2 + (i / rg) * PI; p.push([max(0, cos(a)) * r, sin(a) * r]); } return this.at(x, y, z, { s }, () => this.lathe(p, sg, { soft: -1 })); }
  bar(a, b, r, sg = 5, r2 = r) { return this.limb([[...a, r], [...b, r2]], sg, { ref: abs(b[1] - a[1]) > abs(b[0] - a[0]) ? [1, 0, 0] : [0, 1, 0] }); }
  /** Smooth skin through closed rows of points, bottom to top. */
  skin(rows) { const n = rows.length, sg = rows[0].length, b0 = this.nv; for (let i = 0; i < n; i++) for (let k = 0; k < sg; k++) { const a = rows[max(i - 1, 0)][k], b = rows[min(i + 1, n - 1)][k], c = rows[i][(k + sg - 1) % sg], d = rows[i][(k + 1) % sg], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [d[0] - c[0], d[1] - c[1], d[2] - c[2]], p = rows[i][k]; this.v(p[0], p[1], p[2], u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]); } for (let i = 0; i + 1 < n; i++) for (let k = 0; k < sg; k++) { const j = (k + 1) % sg, a = b0 + i * sg, b = a + sg; this.t(a + k, b + k, a + j); this.t(a + j, b + k, b + j); } return this; }
  /** Twisted shaft. */
  twist(x, y, z, h, r, turns = 3, { sg = 10, lobes = 3, deep = .16 } = {}) { const n = this.far ? 3 : ceil(turns * 9), rows = []; if (this.far) sg = 5; for (let i = 0; i <= n; i++) { const t = i / n, a = t * turns * TAU; rows.push(Array.from({ length: sg }, (_, k) => { const w = (k / sg) * TAU, q = r * (1 + deep * cos(lobes * w - a)); return [x + cos(w) * q, y + t * h, z + sin(w) * q]; })); } return this.skin(rows); }

  // ---------------------------------------------------------------- windows and doors
  /** Glass that fills an outline: the window of the shared wall shader is stretched over it, with panes, curtains, mirrored street and lamplight. nx, ny split it into lights. */
  pane(o, z, { nx = 1, ny = 1, sd = glassSeed, style = 3 } = {}) {
    const [x0, x1, y0, y1] = bbox(o), old = this.m, hx = style === 3 ? .62 : .52, lo = style === 3 ? .6 : .75, hi = style === 3 ? 2.6 : 2.45, bay = 2; this.m = { k: 1, c: [120, 116, 106], st: style, fl: 0, sd, lv: 40 };
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const bi = this.cell; this.cell = (this.cell + 1) % 120; const a = lerp(x0, x1, i / nx), b = lerp(x0, x1, (i + 1) / nx), c = lerp(y0, y1, j / ny), d = lerp(y0, y1, (j + 1) / ny), uv = (x, y) => { const v = 4 + lo + ((y - c) / (d - c)) * (hi - lo); return [(bi + .5) * bay + ((x - a) / (b - a) * 2 - 1) * hx * .995, v, max(min(y, 60), v - 3.4), bay]; };
      if (o.length === 4) this.q([a, c, z], [b, c, z], [b, d, z], [a, d, z], [0, 0, 1], [uv(a, c), uv(b, c), uv(b, d), uv(a, d)]); else { const q = nx * ny === 1 ? o : clip(o, a, b, c, d); if (q.length > 2) this.tris(q.flat(), [], (x, y) => this.v(x, y, z, 0, 0, 1, ...uv(x, y)), 1); } }
    this.m = old; return this;
  }
  /** Panelled door filling an outline. */
  door(o, z, c = '#35503f', { leaves = 2, rows = 3 } = {}) {
    const [x0, x1, y0, y1] = bbox(o), top = o.length === 4 ? y1 : o[1][1]; return this.with(paint(c), () => { this.sheet(o, [], z); if (this.far) return; const w = (x1 - x0) / leaves, H = top - y0 - .1, t = rows === 3 ? [0, .3, .62, 1] : Array.from({ length: rows + 1 }, (_, i) => i / rows);
      for (let i = 0; i < leaves; i++) for (let j = 0; j < rows; j++) { const a = x0 + i * w + w * .14, b = x0 + (i + 1) * w - w * .14, e = y0 + .18 + H * t[j], f = y0 + .02 + H * t[j + 1]; if (f - e > .15) this.sweep(rect((a + b) / 2, b - a, e, f), [[-.05, z], [-.02, z + .035], [.02, z + .035], [.05, z]], { closed: true, soft: 2 }); }
      for (let i = 1; i < leaves; i++) this.box(x0 + i * w - .03, x0 + i * w + .03, y0, top, z, z + .045); if (o.length > 4) this.box(x0, x1, top - .05, top + .05, z, z + .06); });
  }
  /** Iron railing between x0 and x1, standing out to z. */
  railing(x0, x1, y, z, { h = 1, step = .13, c = '#23282a', back = .02 } = {}) {
    if (this.far) return this; return this.with(metal(c), () => { const F = (a, b, y0, y1, d) => { this.q([a, y0, d], [b, y0, d], [b, y1, d], [a, y1, d], [0, 0, 1]); }; this.box(x0, x1, y + h - .04, y + h, z - .045, z, 'd'); this.box(x0, x1, y + .06, y + .09, z - .035, z - .005, 'db');
      for (const x of [x0, x1]) { this.box(x - .02, x + .02, y, y + h, z - .045, z, 'd'); if (z - back > .15) { this.box(x - .015, x + .015, y + h - .04, y + h, back, z, 'bf'); for (let q = back + step; q < z - .05; q += step) this.q([x, y, q - .009], [x, y, q + .009], [x, y + h, q + .009], [x, y + h, q - .009], [x === x0 ? -1 : 1, 0, 0]); } } // seen from the street side, so flat bars are enough
      const n = max(1, round((x1 - x0) / step)); for (let i = 1; i < n; i++) { const X = lerp(x0, x1, i / n); F(X - .009, X + .009, y + .08, y + h - .03, z - .012); this.q([X - .009, y + .08, z - .03], [X + .009, y + .08, z - .03], [X + .009, y + h - .03, z - .03], [X - .009, y + h - .03, z - .03], [0, 0, -1]); } });
  }
  /** Stone balcony plate with brackets and a railing. */
  balcony(x, w, y, d = .6, o = {}) { const t = o.t ?? .16, a = x - w / 2, b = x + w / 2; this.run([[a, 0], [a, d], [b, d], [b, 0]], [[-.06, y - t], [0, y - t * .6], [0, y]], { caps: false }); this.q([a, y, 0], [b, y, 0], [b, y, d], [a, y, d], [0, 1, 0]); this.q([a, y - t, 0], [b, y - t, 0], [b, y - t, d], [a, y - t, d], [0, -1, 0]); for (const s of o.brackets ?? [-.36, .36]) this.bracket(x + s * w, y - t, .16, .42, d * .75); if (!o.bare) this.railing(a + .05, b - .05, y, d - .05, o); return this; }
  /** Scrolled bracket under a ledge at height y. */
  bracket(x, y, w, h, d, z = 0) { if (this.far) return this; const p = [[0, y], [d, y], [d, y - h * .25], [d * .6, y - h * .55], [d * .24, y - h], [0, y - h]], a = x - w / 2, c = x + w / 2; for (let i = 1; i < 5; i++) this.q([a, p[i][1], z + p[i][0]], [c, p[i][1], z + p[i][0]], [c, p[i + 1][1], z + p[i + 1][0]], [a, p[i + 1][1], z + p[i + 1][0]]); for (const [X, s] of [[a, -1], [c, 1]]) for (let i = 1; i < 4; i++) this.q([X, p[0][1], z], [X, p[i][1], z + p[i][0]], [X, p[i + 1][1], z + p[i + 1][0]], null, [s, 0, 0]); return this; }
  face(o) { return new Face(this, o); }
  /** A side wall as the city's houses have them, with the windows of the shared shader: lv storeys, n windows. */
  house(A, C, y1, { c = '#efe3c8', style = 0, lv = 3, n, kind = 1, sd = plainSeed, y0 = DEEP } = {}) { return this.front(A, C, (h) => { const k = (4 + (lv - 1) * 3.1) / y1, N = n ?? max(1, round(2 * h / 3.4)), bay = 2 * h / N, m = this.m, S = max(1, ceil(h / 5)); this.m = { k: kind, c: hex(c), st: style, fl: 8, sd, lv }; for (let i = 0; i < S; i++) { const a = lerp(-h, h, i / S), b = lerp(-h, h, (i + 1) / S), u = (x, y) => [x + h, y * k, y - this.street(x, .3), bay]; this.q([a, y0, 0], [b, y0, 0], [b, y1, 0], [a, y1, 0], [0, 0, 1], [u(a, y0), u(b, y0), u(b, y1), u(a, y1)]); } this.m = m; }); }

  /** Plinth along a front, open at the doors: gaps = [[x, half width], ...] */
  plinth(x0, x1, y1, z = 0, out = .12, gaps = []) { let s = x0; for (const [x, w] of [...gaps.filter(([x, w]) => x + w > x0 && x - w < x1).sort((p, q) => p[0] - q[0]), [x1 + 9, 9]]) { if (x - w - s > .04) this.box(s, min(x1, x - w), DEEP, y1, z, z + out, 'bd'); s = max(s, x + w); } return this; }
  /**
   * A side in the manner of the front: plinth, rows of windows, string courses, corner strips, cornice. H = top of the cornice, n = windows in a row.
   * rows = [{ y0, y1, w, sur, arch, hood, out, sill, nx, ny, door, balcony }]; door = every how many bays the row has a door on the street, dh = its height at most, when(g) = only where the street lies at g. What would lie under the street is left out.
   */
  flank(A, C, { H, mat, trim = stone(), n, rows = [], plinth = .9, strings = [], cor = [.8, .55], dent = 0, balu = 0, strips = .7, deep = .3, sds = [plainSeed, plainSeed], col = '#35503f', edge = .5, base, foot, extra } = {}) { // foot: up to this height the wall is of stone
    return this.front(A, C, (h) => { const N = n ?? max(1, round((2 * h - 2 * edge) / 3.4)), X = bays(-h + edge, h - edge, N), top = H - cor[0] * .85, G = X.map((x) => max(this.street(x - .5, .5), this.street(x + .5, .5))), fc = (y0, y1, mat) => this.face({ x0: -h, x1: h, y0, y1, mat, trim, deep }), f0 = foot && fc(DEEP + min(0, ...G), foot, trim), f = fc(foot ?? DEEP + min(0, ...G), top, mat);
      const low = rows.some((r) => r.y1 < plinth), way = []; // low: rows below the main floor, so the plinth goes down with the street
      const tops = []; for (const pass of [1, 0]) rows.forEach((r, j) => X.forEach((x, i) => { const door = r.door && i % r.door === (r.at ?? (r.door >> 1)) && !(r.when && !r.when(G[i])), y0 = door ? G[i] + .03 : r.y0, y1 = door ? min(r.y1, y0 + (r.dh ?? 3.9)) : r.y1, w = r.w ?? 1.3; if (!!door !== !!pass || !door && y0 < (tops[i] ?? -99) + .3 && y1 > G[i]) return; if (y0 > r.y1 - 1.6 && door || !door && G[i] > r.y0 - (r.y1 < plinth ? .65 : .25) || !door && r.when && !r.when(G[i], i)) return; if (door) tops[i] = max(tops[i] ?? -99, y1), way.push([x - w / 2 - .22, x + w / 2 + .22, y1]); const o = r.arch ? round_(x, w, y0, y1 - w / 2, 7) : rect(x, w, y0, y1); (foot && r.y1 < foot ? f0 : f).open({ o, sur: r.sur ?? .22, out: r.out ?? .08, hood: r.hood, hoodOut: r.hoodOut ?? .24, sill: r.sill ?? !r.balcony, floor: door, fill: door ? 'door' : 'glass', col: r.col ?? col, rows: 4, nx: r.nx, ny: r.ny, key: r.key, sd: sds[(i + j) % sds.length] }); if (r.balcony && !door) this.with(trim, () => this.balcony(x, w + .8, r.y0, .5, { h: .95, step: .16, brackets: [] })); })); f0?.end(); f.end();
      const lo = min(...G), hi = max(...G); this.with(base ?? trim, () => { const S = max(1, ceil(h / 4)); for (let i = 0; i < S; i++) { const a = lerp(-h, h, i / S), c = lerp(-h, h, (i + 1) / S), g = max(this.street(a, .4), this.street(c, .4)), y = low ? g + .55 : max(plinth, g + .35), gaps = way.filter(([p, q]) => q > a && p < c).sort((p, q) => p[0] - q[0]); let s = a; for (const [p, q] of [...gaps, [c, c]]) { if (min(p, c) - s > .05) this.box(s, min(p, c), DEEP + lo, y, 0, .1, 'bd'); s = max(s, q); } } if (low && hi < plinth - .5) { let s = -h; for (const [p, q] of [...way.filter((g) => g[2] > plinth - .3).sort((p, q) => p[0] - q[0]), [h, h]]) { if (p - s > .05) this.box(s, p, plinth - .24, plinth, 0, .09, 'b'); s = q; } } });
      this.with(trim, () => { for (const y of strings) if (y > hi) this.run([[-h, 0], [h, 0]], [[0, y - .16], [.12, y - .08], [.12, y + .06], [0, y + .14]]); if (strips) for (const s of [-1, 1]) this.box(s * (h - strips / 2) - strips / 2, s * (h - strips / 2) + strips / 2, DEEP + lo, top, 0, .13, 'bdu'); this.cornice([[-h, 0], [h, 0]], H, cor[0], cor[1], { dent }); if (balu) this.balusters([[-h, .1], [h, .1]], H, { h: balu, step: .5, post: 4 }); }); extra?.(h, X, G); });
  }

  // ---------------------------------------------------------------- orders
  /** Column of height h standing on y; order: tuscan, ionic, corinthian; ped = height of its pedestal; half = only the front half shows. */
  column(x, y, z, h, r, { order = 'tuscan', sg = 14, base = true, ped = 0, half = false } = {}) {
    const a = half ? { a0: 0, a1: .5 } : {}, q = (k, y0, y1, s = 'd') => this.box(-r * k, r * k, y0, y1, half ? 0 : -r * k, r * k, s); return this.at(x, y, z, () => { let b = 0; if (ped) { q(1.45, 0, ped); if (!this.far) { q(1.6, 0, .22); q(1.6, ped - .16, ped); } b = ped; }
      if (this.far) { this.lathe([[r, b], [r * .88, h - r]], sg, a); q(1.2, h - r * .9, h, ''); return; }
      if (base) { q(1.4, b, b + r * .32); this.lathe([[r * 1.36, b + r * .32], [r * 1.42, b + r * .45], [r * 1.34, b + r * .58], [r * 1.12, b + r * .68], [r * 1.24, b + r * .8], [r * 1.05, b + r * .98]], sg, a); b += r * .98; }
      const top = order === 'corinthian' ? h - r * 2.35 : order === 'ionic' ? h - r * 1.05 : h - r * .95; this.lathe([[r * 1.04, b], [r, b + r * .25], [r, b + (top - b) * .33], [r * .94, b + (top - b) * .68], [r * .85, top - r * .12], [r * .94, top - r * .06], [r * .94, top + r * .03], [r * .86, top + r * .05]], sg, a); this.at(0, top, 0, () => this.capital(order, r * .86, h - top, sg, half)); });
  }
  capital(order, r, h, sg = 14, half = false) {
    const a = half ? { a0: 0, a1: .5 } : {}, q = (x, z, y0, y1) => this.box(-r * x, r * x, y0, y1, half ? 0 : -r * z, r * z, '');
    if (order === 'tuscan') { this.lathe([[r, 0], [r, h * .35], [r * 1.12, h * .42], [r * 1.36, h * .68]], sg, a); q(1.42, 1.42, h * .68, h); }
    else if (order === 'ionic') { this.lathe([[r, 0], [r * 1.25, h * .3], [r * 1.25, h * .5]], sg, a); q(1.3, 1.02, h * .42, h * .74); q(1.36, 1.3, h * .78, h); q(1.2, 1.1, h * .74, h * .78); const R = r * .5, d = r * 1.12, back = half ? 0 : -d, p = [[R * .8, back], [R * .8, d * .5], [R, d - .03], [R * .95, d + .02], [R * .68, d + .02], [R * .62, d - .02], [R * .3, d - .02], [R * .28, d + .05], [0, d + .05]]; for (const s of [1, -1]) this.at(s * r * 1.28, h * .34, 0, { rx: PI / 2 }, () => this.lathe(half ? p : [[0, -d - .03], [R, -d - .03], ...p.slice(1)], 10)); }
    else { this.lathe([[r * .98, 0], [r, h * .5], [r * 1.12, h * .75], [r * 1.35, h * .86]], sg, a); const leaf = (an, y0, H, k) => this.at(0, y0, 0, { ry: an }, () => { const w = r * .36, p = [[r, 0, 1], [r * 1.1, H * .45, 1.1], [r * 1.2, H * .8, .9], [r * 1.42, H * .95, .55], [r * 1.44, H * .78, .25]]; for (let i = 0; i + 1 < p.length; i++) for (const s of [1, -1]) { const A = p[i], C = p[i + 1]; this.q([0, A[1], A[0] + .05 * r], [s * w * A[2] * k, A[1], A[0] - .12 * r], [s * w * C[2] * k, C[1], C[0] - .12 * r], [0, C[1], C[0] + .05 * r], i < 3 ? [s * .5, .1, 1] : [s * .4, 1, .4]); } });
      for (let i = 0; i < 8; i++) { const an = (i / 8) * TAU; if (half && cos(an) < -.1) continue; leaf(an, 0, h * .42, 1); if (!half || cos(an + PI / 8) > 0) leaf(an + PI / 8, h * .12, h * .62, .95); } for (const an of [PI / 4, -PI / 4, 3 * PI / 4, -3 * PI / 4]) { if (half && cos(an) < 0) continue; this.at(0, 0, 0, { ry: an }, () => this.limb([[0, h * .5, r, .1 * r, .08 * r], [0, h * .74, r * 1.35, .1 * r, .09 * r], [0, h * .84, r * 1.68, .13 * r, .14 * r], [0, h * .7, r * 1.74, .1 * r, .08 * r]], 5)); } q(1.42, 1.42, h * .87, h); }
    return this;
  }
  /** Flat pilaster from y0 to y1, w wide, standing out d from the wall face. */
  pilaster(x, y0, y1, w, d, { order = 'tuscan', base = .5, cap = .5, z = 0, panel = false } = {}) {
    const P = [[x - w / 2, z], [x - w / 2, z + d], [x + w / 2, z + d], [x + w / 2, z]], R = (p) => this.run(P, p, { caps: false }); this.box(x - w / 2, x + w / 2, y0, y1, z, z + d, 'bdu'); if (this.far) { if (cap) this.box(x - w / 2 - .08, x + w / 2 + .08, y1 - cap * .5, y1, z, z + d + .08, 'bu'); return this; }
    if (base) R([[.1, y0], [.1, y0 + base * .55], [.04, y0 + base * .75], [.06, y0 + base * .88], [0, y0 + base]]); if (panel) this.sweep(rect(x, w * .55, y0 + base + w * .3, y1 - cap - w * .3), [[-.04, z + d + .001], [0, z + d + .03], [.04, z + d + .001]], { closed: true, soft: 2 });
    if (!cap) return this; if (order === 'tuscan') return R([[0, y1 - cap], [.05, y1 - cap * .92], [.05, y1 - cap * .8], [.01, y1 - cap * .76], [.01, y1 - cap * .5], [.1, y1 - cap * .3], [.1, y1], [0, y1]]); R([[0, y1 - cap], [.04, y1 - cap * .93], [0, y1 - cap * .86]]); R([[.03, y1 - cap * .18], [.1, y1 - cap * .14], [.1, y1], [0, y1]]);
    if (order === 'ionic') { this.box(x - w / 2 - .02, x + w / 2 + .02, y1 - cap * .55, y1 - cap * .18, z, z + d + .04, 'b'); for (const s of [1, -1]) this.at(x + s * (w / 2 - .02), y1 - cap * .5, z + d, { rx: PI / 2 }, () => this.lathe([[cap * .34, 0], [cap * .34, .07], [cap * .22, .07], [cap * .22, .04], [cap * .1, .04], [cap * .1, .09], [0, .09]], 9)); return this; }
    for (const [k, H] of [[[-.36, 0, .36], .42], [[-.2, .2], .66], [[-.48, .48], .8]]) for (const s of k) { const X = x + s * w, y = y1 - cap * .88, a = w * .17, t = y + cap * H * .85; this.q([X - a, y, z + d + .01], [X + a, y, z + d + .01], [X + a * .7, t, z + d + .06], [X - a * .7, t, z + d + .06]); this.q([X - a * .7, t, z + d + .06], [X + a * .7, t, z + d + .06], [X + a * .5, t - cap * .04, z + d + .16], [X - a * .5, t - cap * .04, z + d + .16], [0, .6, .8]); } return this;
  }
  /** Balustrade along a plan line at height y. */
  balusters(path, y, { h = 1.05, step = .36, post = 3.2, w = .3, solid = false, ends = true, urn = 0 } = {}) {
    for (let i = 0; i + 1 < path.length; i++) { const [ax, az] = path[i], [bx, bz] = path[i + 1], L = hypot(bx - ax, bz - az), t = w / 2; if (L < .2) continue; this.at(ax, y, az, { ry: -atan2(bz - az, bx - ax) }, () => { const n = max(1, round(L / post)); if (urn && !(this.far && n > 6)) for (let k = 0; k <= n; k++) this.urn((k / n) * L, h + .03, 0, urn, 8); if (this.far) { this.box(0, L, 0, h, -t * .5, t * .5, 'dlr'); return; }
      this.box(0, L, 0, .16, -t, t, 'dlr'); this.box(0, L, h - .15, h, -t * 1.15, t * 1.15, 'lr'); for (let k = ends ? 0 : 1; k <= (ends ? n : n - 1); k++) { const X = (k / n) * L; this.box(X - t * 1.25, X + t * 1.25, 0, h + .03, -t * 1.25, t * 1.25, 'd'); } if (solid) { this.box(0, L, .16, h - .15, -t * .4, t * .4, 'dulr'); return; }
      const H = h - .31; for (let k = 0; k < n; k++) { const a = (k / n) * L + t * 1.25, b = ((k + 1) / n) * L - t * 1.25, m = max(1, round((b - a) / step)); for (let q = 0; q < m; q++) this.at(lerp(a, b, (q + .5) / m), .16, 0, () => this.lathe([[t * .5, 0], [t * .62, H * .34], [t * .28, H * .78], [t * .5, H]], 5, { soft: -1 })); } }); } return this;
  }

  // ---------------------------------------------------------------- crowning parts
  /** Triangular gable on y from x0 to x1, h high, its field on z = d, the moulded rake standing further out; roofed back to z = -back. */
  pediment(x0, x1, y, h, d, { back = .6, t = .45, reach = .4 } = {}) {
    const L = (x1 - x0) / 2, m = (x0 + x1) / 2, k = h / L, e = reach, path = [[x0 - e, y - e * k], [m, y + h], [x1 + e, y - e * k]], c = sqrt(1 + k * k), T = y + h + t * c; this.sheet([[x0, y], [m, y + h], [x1, y]], [], d); this.sweep(path, [[-.12, d], [-.1, d + .12], [t * .3, d + .16], [t * .4, d + reach * .75], [t * .75, d + reach * .8], [t, d + reach]], { soft: 2 });
    for (const s of [1, -1]) this.q([m, T, d + reach], [m, T, -back], [m - s * (L + e), y - e * k + t * c, -back], [m - s * (L + e), y - e * k + t * c, d + reach], [-s * h, L, 0]); return this;
  }
  urn(x, y, z, h, sg = 9) { return this.at(x, y, z, { s: h }, () => { this.box(-.17, .17, 0, .12, -.17, .17, 'd'); this.lathe(this.far ? [[.1, .12], [.24, .6], [0, 1]] : [[.1, .12], [.06, .22], [.2, .42], [.24, .6], [.2, .68], [.22, .72], [.05, .86], [.07, .92], [0, 1]], sg, { soft: .2 }); }); }
  /** Slim gothic pinnacle with crockets. */
  pinnacle(x, y, z, h, w = .3) { return this.at(x, y, z, () => { this.box(-w / 2, w / 2, 0, h * .42, -w / 2, w / 2, 'd'); this.at(0, 0, 0, { ry: PI / 4 }, () => this.lathe(this.far ? [[w * .75, h * .42], [0, h]] : [[w * .72, h * .4], [w * .95, h * .43], [w * .62, h * .45], [w * .14, h * .88], [w * .3, h * .92], [0, h]], 4, { soft: 2 })); if (this.far) return; for (let i = 0; i < 3; i++) for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const t = .53 + i * .13, r = lerp(w * .42, w * .1, (t - .45) / .43) + w * .05, k = w * .08; this.box(a * r - k, a * r + k, h * t, h * (t + .04), c * r - k, c * r + k, 'd'); } }); }
  /** Shield with crown and scrolls, about h high, foot at y, on the plane z. */
  arms(x, y, z, h, { crown = true, wide = 1 } = {}) { return this.at(x, y, z, { s: [h * wide, h, h * .8] }, () => { const o = [[-.32, .4], [-.3, .68], [0, .72], [.3, .68], [.32, .4], [.2, .14], [0, 0], [-.2, .14]]; this.sheet(o, [], .14); if (this.far) return; this.sweep(o, [[-.05, .14], [-.02, .19], [.03, .17], [.05, 0]], { closed: true, soft: .5 }); this.ball(0, .38, .12, .17, [1, 1.1, .5], 8, 5); for (const s of [1, -1]) this.limb([[s * .32, .72, .05, .05], [s * .48, .74, .06, .06], [s * .5, .58, .06, .05], [s * .42, .5, .06, .05], [s * .5, .3, .06, .06], [s * .4, .12, .05, .05], [s * .2, 0, .04, .04]], 5, { ref: [0, 0, 1] }); if (crown) this.at(0, 0, .06, { s: [1, 1, .6] }, () => { this.lathe([[.22, .74], [.25, .8], [.2, .82], [.27, .92], [.17, 1], [0, 1.05]], 10, { soft: .3 }); this.ball(0, 1.07, 0, .05, [1, 1, 1], 6, 4); }); }); }
  /** Armillary sphere of radius r, the sign of King Manuel. */
  armil(x, y, z, r, m = metal('#6d6a52')) { return this.with(m, () => this.at(x, y, z, { rz: .4 }, () => { if (this.far) return this.ball(0, 0, 0, r, [1, 1, 1], 8, 4); const ring = (o, w) => this.at(0, 0, 0, o, () => this.lathe([[r - w, -w * 1.6], [r, -w * 1.6], [r, w * 1.6], [r - w, w * 1.6], [r - w, -w * 1.6]], 20)); ring({}, r * .07); ring({ rx: PI / 2 }, r * .045); ring({ rz: PI / 2 }, r * .045); ring({ rx: .42 }, r * .09); this.ball(0, 0, 0, r * .16, [1, 1, 1], 7, 5); this.bar([0, -r, 0], [0, r, 0], r * .03, 4); })); }
  clock(x, y, z, r, { h = 10, m = 9, face = '#f2eee2' } = {}) { this.with(paint(face), () => this.at(x, y, z, { rx: PI / 2 }, () => this.lathe([[r, 0], [0, .001]], 28, { soft: 2 }))); if (this.far) return this; return this.with(dark, () => { for (let i = 0; i < 12; i++) this.at(x, y, z + .012, { rz: (-i / 12) * TAU }, () => this.box(-r * (i % 3 ? .022 : .04), r * (i % 3 ? .022 : .04), r * .72, r * .92, 0, .01)); for (const [t, l, w] of [[((h % 12) + m / 60) / 12, .52, .05], [m / 60, .8, .032]]) this.at(x, y, z + .03, { rz: -t * TAU }, () => this.box(-r * w, r * w, -r * .12, r * l, 0, .012)); }); }
  /** Raised letters, drawn as strokes, centred on x. */
  text(s, x, y, z, h, { gap = .24, w = .09, d = .03 } = {}) { if (this.far) return this; const L = [...s].map((c) => GLYPH[c] ?? [.35, []]), W = L.reduce((a, g) => a + g[0] + gap, -gap) * h; let X = x - W / 2; for (const [gw, st] of L) { for (const q of st) for (let i = 0; i + 1 < q.length; i++) { const [ax, ay] = q[i], [bx, by] = q[i + 1], l = hypot(bx - ax, by - ay) * h; this.at(X + ax * h, y + ay * h, z, { rz: atan2(by - ay, bx - ax) }, () => this.box(-w * h / 2, l + w * h / 2, -w * h / 2, w * h / 2, 0, d, 'b')); } X += (gw + gap) * h; } return this; }

  // ---------------------------------------------------------------- roofs
  /** Tiled slope: a, b along the eave, c, d along the ridge above b and a (d may be left out). */
  slope(a, b, c, d) { const L = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, e = [(b[0] - a[0]) / L, (b[1] - a[1]) / L, (b[2] - a[2]) / L], f = (p) => { const w = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], u = w[0] * e[0] + w[1] * e[1] + w[2] * e[2]; return [u, sqrt(max(0, w[0] ** 2 + w[1] ** 2 + w[2] ** 2 - u * u)), 90, 0]; }, x = e, y = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; let n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]; if (n[1] < 0) n = n.map((v) => -v); const l = hypot(...n) || 1; return this.q(a, b, c, d, n.map((v) => v / l), [f(a), f(b), f(c), f(d ?? c)]); }
  /** Hipped roof over a rectangle, ridge along the longer side; inset = how far the ridge ends lie inside (0 gives gables). */
  hip(x0, x1, z0, z1, y, rise, { eave = .35, inset, m = tiles() } = {}) { x0 -= eave; x1 += eave; z0 -= eave; z1 += eave; const lx = x1 - x0, lz = z1 - z0, Y = y + rise; return this.with(m, () => { const i = min(inset ?? min(lx, lz) / 2, max(lx, lz) / 2), A = [x0, y, z1], C = [x1, y, z1], D = [x1, y, z0], E = [x0, y, z0]; if (lx >= lz) { const a = [x0 + i, Y, (z0 + z1) / 2], b = [x1 - i, Y, (z0 + z1) / 2]; this.slope(A, C, b, a); this.slope(D, E, a, b); if (i > .01) { this.slope(E, A, a); this.slope(C, D, b); } } else { const a = [(x0 + x1) / 2, Y, z0 + i], b = [(x0 + x1) / 2, Y, z1 - i]; this.slope(C, D, a, b); this.slope(E, A, b, a); if (i > .01) { this.slope(A, C, b); this.slope(D, E, a); } } }); }

  // ---------------------------------------------------------------- figures (face +z, feet on y = 0; paths in units of the height)
  figure(x, y, z, h, { ry = 0, armL = HANG, armR, cloak = false, folds = .12, legs = false, sg = 9, extra } = {}) {
    const R = armR ?? HANG.map(([a, ...r]) => [-a, ...r]), arm = (a) => this.limb([[sign(a[0][0]) * .05, .785, 0, .036], ...a], 5), body = [[0, .5, 0, .108, .088, folds * .6], [0, .61, 0, .083, .066, .02], [0, .72, .012, .107, .08, 0], [0, .79, 0, .112, .064, 0], [0, .84, 0, .055, .045, 0], [0, .89, .005, .034]]; return this.at(x, y, z, { ry, s: h }, () => {
      if (this.far) { this.limb([[0, 0, 0, .15, .13], [0, .5, 0, .11, .09], [0, .76, 0, .125, .075], [0, .86, 0, .05]], 5); this.ball(0, .93, 0, .07, [1, 1, 1], 5, 3); return; }
      if (legs) { for (const s of [1, -1]) this.limb([[s * .06, 0, .06, .034, .03], [s * .06, .04, s > 0 ? .03 : 0, .034, .037], [s * .058, .25, s > 0 ? .02 : 0, .042], [s * .05, .5, 0, .055]], 6); this.limb([[0, .38, 0, .13, .105, folds], ...body], sg); } else this.limb([[0, 0, 0, .155, .135, folds], [.005, .12, 0, .14, .12, folds], [.012, .32, 0, .115, .098, folds], ...body], sg);
      if (cloak) this.limb([[0, .05, -.13, .16, .05, .12], [0, .35, -.11, .15, .05, .12], [0, .65, -.075, .125, .05, .05], [0, .82, -.03, .09, .05, 0]], sg); arm(armL); arm(R); this.ball(0, .935, .008, .056, [.86, 1.14, 1], 8, 5); if (!this.far) this.ball(0, .95, -.012, .056, [.98, 1.05, 1], 8, 4); extra?.(this); });
  }
  reclining(x, y, z, l, { ry = 0, flip = false } = {}) { return this.at(x, y, z, { ry: ry + (flip ? PI : 0), s: l }, () => { this.limb([[-.55, .05, .05, .05], [-.25, .16, .06, .1], [0, .13, 0, .13], [.16, .24, 0, .12], [.3, .42, 0, .13], [.36, .5, 0, .06], [.38, .56, 0, .045]], 7); this.limb([[-.5, .04, -.06, .045], [-.2, .09, -.08, .08], [0, .12, -.03, .1]], 5); for (const s of [1, -1]) this.limb([[.3, .45, s * .1, .045], [.45, .2, s * .12, .04], [.5, .03, s * .1, .04]], 4); this.ball(.4, .62, 0, .075, [.95, 1.15, .95], 7, 5); }); }
  /** Flight of steps going down towards +z from height y at z0: n steps of height h and tread t; its sides are closed down to y0. */
  steps(x0, x1, y, z0, n, { h = .16, t = .34, y0 = DEEP, sides = true } = {}) { if (this.far) { this.q([x0, y, z0], [x1, y, z0], [x1, y - n * h, z0 + n * t], [x0, y - n * h, z0 + n * t], [0, .9, .43]); if (sides) for (const [X, s] of [[x0, -1], [x1, 1]]) this.q([X, y0, z0], [X, y0, z0 + n * t], [X, y - n * h, z0 + n * t], [X, y, z0], [s, 0, 0]); return this; } for (let i = 0; i < n; i++) { const Y = y - i * h, Z = z0 + i * t; this.q([x0, Y, Z], [x1, Y, Z], [x1, Y, Z + t], [x0, Y, Z + t], [0, 1, 0]); this.q([x0, i === n - 1 ? y0 : Y - h, Z + t], [x1, i === n - 1 ? y0 : Y - h, Z + t], [x1, Y, Z + t], [x0, Y, Z + t], [0, 0, 1]); if (sides) for (const [X, s] of [[x0, -1], [x1, 1]]) this.q([X, y0, Z], [X, y0, Z + t], [X, Y, Z + t], [X, Y, Z], [s, 0, 0]); } return this; }
  /** Steps from a threshold down to the street, however deep that lies before this door (at most `most` steps). */
  stoop(x, w, y = .05, z0 = 0, { t = .34, h = .16, most = 14, side = .25, ...o } = {}) { const n = max(1, min(most, ceil((y - this.street(x, z0 + 1.2) - .1) / h))); for (let i = 0; i < 1; i++) this.steps(x - w / 2 - side, x + w / 2 + side, y, z0, n, { h, t, ...o }); return n * t; }

  /** What was built, as tight arrays, with its bounds. */
  done() { const n = this.nv, o = { p: this.P.slice(0, n * 3), n: this.Q.slice(0, n * 4), a: this.A.slice(0, n * 4), c: this.C.slice(0, n * 4), s: this.S.slice(0, n * 4), i: n > 65535 ? this.gi.slice(0, this.ni) : new Uint16Array(this.gi.subarray(0, this.ni)), box: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9] }; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const v = o.p[i * 3 + k]; if (v < o.box[k]) o.box[k] = v; if (v > o.box[k + 3]) o.box[k + 3] = v; } return o; }
}
// capital letters as strokes in a box one high
const GLYPH = { A: [.7, [[[0, 0], [.35, 1], [.7, 0]], [[.14, .36], [.56, .36]]]], C: [.66, [[[.66, .84], [.42, 1], [.12, .86], [0, .5], [.12, .14], [.42, 0], [.66, .16]]]], E: [.55, [[[.55, 1], [0, 1], [0, 0], [.55, 0]], [[0, .52], [.45, .52]]]], L: [.5, [[[0, 1], [0, 0], [.5, 0]]]], N: [.68, [[[0, 0], [0, 1], [.68, 0], [.68, 1]]]], O: [.76, [[[.38, 0], [.1, .14], [0, .5], [.1, .86], [.38, 1], [.66, .86], [.76, .5], [.66, .14], [.38, 0]]]], R: [.62, [[[0, 0], [0, 1], [.42, 1], [.6, .76], [.42, .5], [0, .5]], [[.3, .5], [.62, 0]]]], S: [.58, [[[.56, .86], [.3, 1], [.05, .84], [.1, .58], [.48, .42], [.55, .16], [.28, 0], [0, .14]]]], T: [.66, [[[0, 1], [.66, 1]], [[.33, 1], [.33, 0]]]], H: [.68, [[[0, 0], [0, 1]], [[.68, 0], [.68, 1]], [[0, .52], [.68, .52]]]], Z: [.6, [[[0, 1], [.6, 1], [0, 0], [.6, 0]]]], I: [.06, [[[.03, 0], [.03, 1]]]], M: [.8, [[[0, 0], [.06, 1], [.4, .2], [.74, 1], [.8, 0]]]], D: [.68, [[[0, 0], [0, 1], [.36, 1], [.62, .8], [.68, .5], [.62, .2], [.36, 0], [0, 0]]]], P: [.58, [[[0, 0], [0, 1], [.4, 1], [.58, .75], [.4, .48], [0, .48]]]], B: [.6, [[[0, 0], [0, 1], [.38, 1], [.52, .77], [.38, .53], [0, .53]], [[.38, .53], [.6, .27], [.38, 0], [0, 0]]]], U: [.66, [[[0, 1], [0, .25], [.2, 0], [.46, 0], [.66, .25], [.66, 1]]]], V: [.7, [[[0, 1], [.35, 0], [.7, 1]]]], '~': [0, []] };
GLYPH.F = [.54, [[[.54, 1], [0, 1], [0, 0]], [[0, .52], [.44, .52]]]]; GLYPH.G = [.7, [[[.66, .84], [.42, 1], [.12, .86], [0, .5], [.12, .14], [.42, 0], [.68, .16], [.68, .46], [.42, .46]]]]; GLYPH['É'] = [.55, [...GLYPH.E[1], [[.2, 1.12], [.42, 1.28]]]]; GLYPH['Ç'] = [.66, [...GLYPH.C[1], [[.4, 0], [.46, -.16], [.32, -.22]]]]; GLYPH['Ã'] = [.7, [...GLYPH.A[1], [[.14, 1.14], [.28, 1.22], [.42, 1.14], [.56, 1.22]]]];
function clip(o, x0, x1, y0, y1) { let p = o; for (const [k, v, s] of [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]]) { const q = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], fa = (a[k] - v) * s, fb = (b[k] - v) * s; if (fa >= 0) q.push(a); if ((fa > 0 && fb < 0) || (fa < 0 && fb > 0)) { const t = fa / (fa - fb); q.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t)]); } } p = q; } return p; }

/** A wall face that collects openings; end() draws the wall round them. */
class Face {
  constructor(b, { x0, x1, y0 = DEEP, y1, z = 0, mat, outline, trim = stone(), deep = .32 }) { Object.assign(this, { b, x0, x1, y0, y1, z, mat, trim, deep, holes: [], outline: outline ?? [[x0, y0], [x0, y1], [x1, y1], [x1, y0]] }); }
  /** Bare hole; back > 0 also draws its inside that deep. In the far stage it is a dark shape. */
  hole(o, back = 0, m, plain = dark) { const b = this.b; if (b.far) { b.with(plain, () => b.sheet(thin(o), [], this.z + .05)); return this; } this.holes.push(o); if (back) b.with(m ?? { ...this.trim, lv: 205 }, () => { b.reveal(o, this.z, this.z - back); const [p, q, d] = bbox(o); if (d !== DEEP) b.q([p, d, this.z], [q, d, this.z], [q, d, this.z - back], [p, d, this.z - back], [0, 1, 0]); }); return this; }
  /**
   * An opening with everything round it. o = outline, or x, w, y0, y1 for a plain rectangle.
   * sur = width of the stone frame, out = how far it stands out, sill, hood ('flat' | 'tri' | 'arc'), key (keystone height), fill 'glass' | 'door' | 'dark' | 'none', nx, ny panes, floor = the opening reaches the ground.
   */
  open({ o, x, w, y0, y1, sur = .2, out = .07, sill = true, hood, key = 0, fill = 'glass', deep = this.deep, nx = 1, ny = 1, col, sd, style, prof, floor = false, brackets = false, rows, leaves, hoodGap = .12, hoodOut = .26, trim = this.trim }) {
    const b = this.b, z = this.z, S = sur; o ??= rect(x, w, y0, y1); const [a, c, d, e] = bbox(o), X = (a + c) / 2, W = c - a, fillIn = (q, Z) => { if (fill === 'glass') b.pane(q, Z, { nx: b.far ? 1 : nx, ny: b.far ? 1 : ny, sd, style }); else if (fill === 'door') b.door(q, Z, col, { rows, leaves }); else if (fill === 'dark') b.with(dark, () => b.sheet(q, [], Z)); };
    if (b.far) { b.with(trim, () => { const F = (x0, x1, y0, y1, Z) => b.q([x0, y0, Z], [x1, y0, Z], [x1, y1, Z], [x0, y1, Z], [0, 0, 1]); if (S) F(a - S, c + S, floor ? d : d - .12, e + S, z + .03); if (hood) F(a - S - .15, c + S + .15, e + S, e + S + .2, z + .2); }); fillIn(thin(o), z + .06); return this; }
    this.holes.push(o); b.with({ ...trim, lv: 200 }, () => { b.reveal(o, z, z - deep, floor); if (floor && d !== DEEP) b.q([a, d, z], [c, d, z], [c, d, z - deep], [a, d, z - deep], [0, 1, 0]); }); fillIn(o, z - deep); if (!S) return this;
    b.with(trim, () => { b.sweep(o, prof ?? [[0, z], [0, z + out * .7], [S * .62, z + out * .7], [S * .66, z + out], [S, z + out], [S, z]], { closed: !floor && !sill }); if (sill && !floor) { b.box(a - S - .06, c + S + .06, d - .16, d, z - .02, z + out + .1, 'b'); if (brackets) for (const s of [-1, 1]) b.bracket(X + s * (W / 2), d - .16, .16, .36, out + .08, z); }
      if (key) { const k = max(.2, W * .1), y = e - .02, f = z + out + .08, A = [X - k * .8, y], B_ = [X - k * 1.15, y + key], C = [X + k * 1.15, y + key], D = [X + k * .8, y], P = (p, q) => [p[0], p[1], q]; b.sheet([A, B_, C, D], [], f); b.q(P(A, z), P(A, f), P(B_, f), P(B_, z), [-1, 0, 0]); b.q(P(D, z), P(D, f), P(C, f), P(C, z), [1, 0, 0]); b.q(P(A, z - deep * .4), P(D, z - deep * .4), P(D, f), P(A, f), [0, -1, 0]); b.q(P(B_, z), P(C, z), P(C, f), P(B_, f), [0, 1, 0]); }
      if (hood) { const y = e + S + hoodGap, h = hoodOut, l = a - S - .12, r = c + S + .12, T = y + .2, H = W * (hood === 'tri' ? .24 : .2) + .12, R = [[-.02, z + .06], [0, z + h * .6], [.09, z + h * .75], [.14, z + h], [.17, z + h], [.2, z]]; if (hoodGap > .05) b.box(a - S * .7, c + S * .7, e + S, y, z, z + out * .9); b.run([[l, z], [r, z]], [[0, y], [h * .35, y + .02], [h * .4, y + .08], [h * .85, y + .11], [h, y + .2], [0, y + .25]]); if (brackets) for (const s of [-1, 1]) b.bracket(X + s * (W / 2 + S * .6), y + .02, .14, .42, h * .7, z);
        if (hood === 'tri') { b.sheet([[l, T], [X, T + H], [r, T]], [], z + .06); b.sweep([[l, T], [X, T + H], [r, T]], R, { soft: 2 }); } else if (hood === 'arc') { const g = seg_(X, r - l, T, T, H, 8).slice(1, -1); b.sheet(g, [], z + .06); b.sweep(g, R); } } });
    return this;
  }
  end() { this.b.with(this.mat, () => this.b.sheet(this.outline, this.holes, this.z)); return this.b; }
}
/** An outline with few points, for the far stage. */
const thin = (o) => { const n = o.length; return n <= 7 ? o : [o[0], o[1], o[round(n * .3)], o[floor(n / 2)], o[n - 1 - round(n * .3)], o[n - 2], o[n - 1]]; };
