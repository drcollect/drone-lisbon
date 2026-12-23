// layers.json -> public/world/*.bin : quantised, meshopt-coded, deflated tiles. Run after 1_layers.py.
import fs from 'node:fs'; import path from 'node:path';
import earcut from 'earcut'; import { zlibSync } from 'fflate';
import { MeshoptEncoder } from 'meshoptimizer/encoder'; 
import { rng } from '../src/util.js'; import { levels, bayOf, floorY, signY } from '../src/houses.js'; import * as HOUSE from './houses.mjs';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; // the wasm build only checks for a browser-like global
const { SkeletonBuilder } = (await import('straight-skeleton')).default;
const ROOT = path.resolve(import.meta.dirname, '..'), SFX = process.env.PLACE ? '_' + process.env.PLACE : '', OUT = ROOT + '/public/world' + SFX; fs.mkdirSync(OUT, { recursive: true });
const t0 = Date.now(), log = (...a) => console.log(`[${((Date.now() - t0) / 1e3).toFixed(1)}s]`, ...a);
const D = JSON.parse(fs.readFileSync(ROOT + `/data/build${SFX}/layers.json`, 'utf8')); await MeshoptEncoder.ready; await SkeletonBuilder.init();
const { tile: T, grid: G, X0, Z0, NX, NZ, I0, I1, J0, J1 } = D.cfg, H = D.H;
const ground = (x, z) => { // two flat triangles a cell, same as src/sim/terrain.js
  const fx = (x - X0) / G, fz = (z - Z0) / G, i = Math.min(Math.max(Math.floor(fx), 0), NX - 2), j = Math.min(Math.max(Math.floor(fz), 0), NZ - 2), u = fx - i, v = fz - j;
  const a = H[j * NX + i], b = H[j * NX + i + 1], c = H[(j + 1) * NX + i], d = H[(j + 1) * NX + i + 1];
  return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
};
const gnorm = (x, z) => { const e = 6, a = ground(x - e, z) - ground(x + e, z), b = ground(x, z - e) - ground(x, z + e), l = Math.hypot(a, 2 * e, b); return [a / l, 2 * e / l, b / l]; };
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const key = (x, z) => Math.min(Math.max(Math.floor(x / T), I0), I1 - 1) + '_' + Math.min(Math.max(Math.floor(z / T), J0), J1 - 1);

// ---------- growing vertex streams
class Mesh {
  constructor(cx, cz, extra) { this.cx = cx; this.cz = cz; this.p = []; this.n = []; this.x = extra ? { a: [], c: [], s: [] } : null; this.i = []; this.map = new Map(); }
  v(x, y, z, n, w = 0, a, c, s) {
    const q = [Math.round((x - this.cx) * 100), Math.round(y * 100), Math.round((z - this.cz) * 100), w], m = n.map((k) => Math.round(k * 127)), k = q.join() + '|' + m.join() + (a ? '|' + a.join() + '|' + c.join() + '|' + s.join() : '');
    let i = this.map.get(k); if (i !== undefined) return i; i = this.p.length / 4; this.map.set(k, i);
    this.p.push(...q); this.n.push(...m, 0); if (a) { this.x.a.push(...a); this.x.c.push(...c); this.x.s.push(...s); } return i;
  }
  t(a, b, c) { if (a !== b && b !== c && a !== c) this.i.push(a, b, c); }
}
const tiles = new Map(); for (let j = J0; j < J1; j++) for (let i = I0; i < I1; i++) { const cx = (i + .5) * T, cz = (j + .5) * T;
  tiles.set(i + '_' + j, { i, j, cx, cz, g: new Mesh(cx, cz), d: new Mesh(cx, cz), ao: new Mesh(cx, cz), b: new Mesh(cx, cz, 1), col: [], balc: [], wal: [], signs: [], laundry: [], props: {}, trees: [], cars: [] }); }

// ---------- flat things: triangulate, then cut along the terrain grid so that they lie exactly on it
const LIFT = (c) => (c === 1 || c === 2 || c === 14 ? 0 : c === 8 ? .06 : .12);
const plain = (x, z) => D.plain[Math.min(Math.max(Math.floor((z - Z0) / G / 2), 0), (NZ - 1) / 2 - 1) * ((NX - 1) / 2) + Math.min(Math.max(Math.floor((x - X0) / G / 2), 0), (NX - 1) / 2 - 1)];
const cutTri = (tri, emit) => cutAt(tri, G * 2, (P) => { const c = [0, 1].map((k) => P.reduce((s, p) => s + p[k], 0) / P.length); if (plain(...c)) emit(P); else cutAt(P, G, emit); }); // the ground is plain over most 10 m cells
function cutAt(tri, G, emit) {
  const slice = (list, f) => { const lo = [], hi = []; for (const P of list) { let neg = [], pos = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], fa = f(a), fb = f(b);
    if (fa <= 1e-6) neg.push(a); if (fa >= -1e-6) pos.push(a); if ((fa > 1e-6 && fb < -1e-6) || (fa < -1e-6 && fb > 1e-6)) { const t = fa / (fa - fb), m = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; neg.push(m); pos.push(m); } }
    if (neg.length > 2) lo.push(neg); if (pos.length > 2) hi.push(pos); } return [lo, hi]; };
  const xs = tri.map((p) => p[0]), zs = tri.map((p) => p[1]); let work = [tri], out = [];
  const run = (min, max, f) => { for (let g = Math.ceil(min / G - 1e-6); g * G < max - 1e-6; g++) { const [lo, hi] = slice(work, f(g * G)); if (g * G > min + 1e-6) { out.push(...lo); work = hi; } } work = out.concat(work); out = []; };
  run(Math.min(...xs), Math.max(...xs), (g) => (p) => p[0] - g); run(Math.min(...zs), Math.max(...zs), (g) => (p) => p[1] - g);
  const ds = tri.map((p) => p[0] + p[1]); run(Math.min(...ds), Math.max(...ds), (g) => (p) => p[0] + p[1] - g);
  for (const P of work) emit(P);
}
const area2 = (P) => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
function flat(rings, mesh, w, lift, cell) {
  const pts = [], holes = []; rings.forEach((r, k) => { if (k) holes.push(pts.length); pts.push(...r); }); const f = pts.flat(), ix = earcut(f, holes);
  const each = cell ? (tri, f) => f(tri) : cutTri; // ground pieces already sit inside one terrain triangle
  for (let i = 0; i < ix.length; i += 3) each([pts[ix[i]], pts[ix[i + 1]], pts[ix[i + 2]]], (P) => {
    const a = area2(P); if (Math.abs(a) < 1e-4) return; if (a > 0) P = P.slice().reverse(); // seen from above, z points south
    const m = typeof mesh === 'function' ? mesh(P) : mesh; if (!m) return; const v = P.map(([x, z]) => m.v(x, ground(x, z) + lift, z, gnorm(x, z), w)); for (let k = 1; k < v.length - 1; k++) m.t(v[0], v[k], v[k + 1]); });
}
for (const [k, t] of Object.entries(D.tiles)) { const m = tiles.get(k); for (const [c, rings] of t.ground) flat(rings, m.g, c, LIFT(c), true);
  for (const rings of t.kerb) for (const r of rings) for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .05 || (Math.abs(a[0] - b[0]) < .01 && Math.abs(a[0] % T) < .02) || (Math.abs(a[1] - b[1]) < .01 && Math.abs(a[1] % T) < .02)) continue;
    const s = area2(r) > 0 ? 1 : -1, n = [(b[1] - a[1]) / L, 0, -(b[0] - a[0]) / L], N = Math.ceil(L / 5); // rings: outer or hole, both sides drawn by orientation
    for (let q = 0; q < N; q++) { const p = (u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], A = p(q / N), B = p((q + 1) / N), ga = ground(...A), gb = ground(...B);
      const nn = rings.indexOf(r) ? (s < 0 ? n : n.map((v) => -v)) : (s > 0 ? n : n.map((v) => -v)), v = [m.g.v(A[0], ga - .03, A[1], nn, 13), m.g.v(B[0], gb - .03, B[1], nn, 13), m.g.v(B[0], gb + .12, B[1], nn, 13), m.g.v(A[0], ga + .12, A[1], nn, 13)];
      const f = (-(B[1] - A[1])) * nn[0] + (B[0] - A[0]) * nn[2] > 0; if (f) { m.g.t(v[0], v[1], v[2]); m.g.t(v[0], v[2], v[3]); } else { m.g.t(v[0], v[2], v[1]); m.g.t(v[0], v[3], v[2]); } } } }
for (const [k, rings] of D.decals) flat(rings, (P) => tiles.get(key(...[0, 1].map((q) => P.reduce((s, p) => s + p[q], 0) / P.length)))?.d, k, .012); // rails run through many tiles: every piece goes to its own
log('ground done');

// ---------- buildings
const K = { BLANK: 0, STREET: 1, BACK: 2, ROOF: 3, FLAT: 4, RUBBLE: 5, HEDGE: 6, QUAY: 7, PASS: 8, TRIM: 9, CHIM: 10, ...HOUSE.K2 };
const cm = (v) => Math.max(-32700, Math.min(32700, Math.round(v * 100)));
/** One flat face. pts = [[x,y,z,u,v,vg],...] in order; turned so that it faces n. */
function face(m, pts, n, bay, col, st) {
  const [a, b, c] = pts, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const d = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2]; if (d < 0) pts = pts.slice().reverse();
  const own = [K.TRIM, K.CHIM, K.ROOF, K.FLAT].includes(st[1]), N_ = st[1] === K.TRIM || st[1] === K.CHIM ? [0, 1, 0] : n, v = pts.map((p) => m.v(p[0], p[1], p[2], N_, 0, own ? [0, 0, 0, 0] : [cm(p[3]), cm(p[4]), cm(p[5] ?? 90), Math.round(bay * 100)], col, st)); /* trim and roofs take their texture from the place they are at; faces of trim share their corners, the shader finds out which way they look */ for (let k = 1; k < v.length - 1; k++) m.t(v[0], v[k], v[k + 1]);
}
const STONE = [226, 218, 198]; let WI = 0, nb = 0, roofs = 0, flats = 0, dormers = 0; const B = D.builds;
for (const b of B) { const r = rng(b.seed + Math.round(b.poly[0][0][0] * 13 + b.poly[0][0][1] * 7)); b.r = r; b.rgb = hex(b.col); b.v = Math.floor(r() * 256);
  const T = b.T = b.t ?? 0; b.lv = levels(T, b.eave); b.sw = [];
  b.bay = bayOf(T, b.style, T || b.style < 2 ? r() : 0); const q = r(); b.balc = b.style === 2 || b.style === 4 || b.lv < 2 ? 0 : T === 1 ? (q < .7 ? 0 : 1) : T === 2 ? (q < .5 ? 1 : 2) : T === 3 ? (q < .12 ? 0 : q < .4 ? 1 : 2) : T === 4 ? (q < .25 ? 0 : q < .6 ? 1 : 2) : b.style === 3 ? (q < .5 ? 1 : 0) : q < .42 ? 0 : q < .8 ? 1 : 2; b.top = b.ref + b.eave; }
const CATS = ['rest', 'bar', 'cafe', 'hotel', 'fash', 'hair', 'food', 'home', 'book', 'art', 'bank', 'pharm', 'gift', 'tech', 'tour', 'wash'], FILL = [0, 2, 4, 6, 7, 8, 12, 4, 0, 2, 9, 5]; // kinds for shop fronts without a known tenant
const onWall = new Map(); for (const s of D.shops) { if (!onWall.has(s.w)) onWall.set(s.w, []); onWall.get(s.w).push(s); } let extra = 0;
const X = { D, T, key, raster: (k) => `${ROOT}/data/build${SFX}/raster/${k}.bin`, face, ground, cm, K, count: () => { nb++; } }, end = (x, z) => Math.round(x * 20) + '_' + Math.round(z * 20); for (const w of D.walls) if (w.k === 1 && w.bot === null && w.lint !== 1 && !w.fam) { const e = B[w.b].ends ??= new Map(); for (const k of [end(w.p[0], w.p[1]), end(w.p[2], w.p[3])]) e.set(k, (e.get(k) ?? 0) + 1); }
const tramNear = (x, z) => { let m = 9; for (const t of D.trams) for (let i = 1; i < t.p.length; i++) { const [a, c] = t.p[i - 1], [e, g] = t.p[i]; if (Math.abs(a - x) > 40 || Math.abs(c - z) > 40) continue; const u = Math.max(0, Math.min(1, ((x - a) * (e - a) + (z - c) * (g - c)) / ((e - a) ** 2 + (g - c) ** 2 || 1))); m = Math.min(m, Math.hypot(a + (e - a) * u - x, c + (g - c) * u - z)); } return m; };
for (const w of D.walls) {
  const wi = WI++; if (w.fam) continue; // drawn by src/models/famous
  const b = B[w.b], [x1, z1, x2, z2] = w.p, L = Math.hypot(x2 - x1, z2 - z1), t = tiles.get(key((x1 + x2) / 2, (z1 + z2) / 2)), dx = (x2 - x1) / L, dz = (z2 - z1) / L, n = [dz, 0, -dx], m = t.b;
  let kind = w.k === 3 ? K.PASS : w.k; if (L < 1.25 && kind) kind = kind === K.PASS ? kind : 0; const slots = w.shop ? Math.max(1, Math.floor(L / 4.6)) : 0, n_ = slots ? slots * Math.max(1, Math.round(L / slots / b.bay)) : Math.max(1, Math.floor(L / b.bay)), bay = kind === 1 || kind === 2 ? L / n_ : 0; // shop fronts begin and end between two windows
  const N = slots || Math.max(1, Math.ceil(L / 6)), fl = (w.shop ? 1 : 0) | (b.balc << 1) | (kind === 1 && !w.shop && !w.bare && w.bot === null && w.lint !== 1 && HOUSE.stairs(X, b, { x1, z1, x2, z2, L, dx, dz, n, n_, bay, N: Math.max(1, Math.ceil(L / 6)), t, m }) ? 8 : 0), cat = Array.from({ length: slots }, () => -1), T = b.T << 4, st = [b.style | T, kind, fl, b.v], col = [...b.rgb, b.lv], top = w.k === 3 ? null : b.top;
  if (slots) { for (const s of onWall.get(wi) ?? []) cat[Math.min(slots - 1, Math.floor(s.u / L * slots))] = Math.max(0, CATS.indexOf(s.k)); for (let q = 0; q < slots; q++) if (cat[q] < 0) { cat[q] = FILL[(b.v * 7 + q * 5 + wi) % FILL.length]; if ((b.v + q * 3) % 4 && kind === 1) { D.shops.push({ w: wi, u: (q + .5) * L / slots, k: CATS[cat[q]] }); extra++; } } }
  if ((kind === 1 || kind === 2) && w.lint !== 1 && w.bot === null) t.wal.push(cm(x1 - t.cx), cm(z1 - t.cz), cm(x2 - t.cx), cm(z2 - t.cz), cm(b.ref), cm(b.top), Math.round(bay * 100), b.style | kind << 4 | fl << 8 | b.T << 12, b.v | b.lv << 8, b.rgb[0] >> 3 | (b.rgb[1] >> 2) << 5 | (b.rgb[2] >> 3) << 11);
  for (let q = 0; q < N; q++) { const A = [x1 + dx * L * q / N, z1 + dz * L * q / N], C = [x1 + dx * L * (q + 1) / N, z1 + dz * L * (q + 1) / N], ga = ground(...A), gc = ground(...C);
    let dip = .7; for (const k of [.25, .5, .75]) dip = Math.max(dip, .4 + ga + (gc - ga) * k - ground(A[0] + (C[0] - A[0]) * k, A[1] + (C[1] - A[1]) * k)); let ba = ga - dip, bc = gc - dip; /* walls reach the ground where it dips between their ends */ if (w.bot !== null) { ba = Math.max(ba, w.bot); bc = Math.max(bc, w.bot); } if (w.lint === 1) { ba = ga + 4.2; bc = gc + 4.2; } const ta = top ?? ga + 4.2, tc = top ?? gc + 4.2; if (ba >= ta && bc >= tc) continue;
    const u0 = L * q / N, u1 = L * (q + 1) / N, vg = (y, g) => (w.bot !== null || w.lint === 1 ? 90 : y - g);
    face(m, [[A[0], ba, A[1], u0, ba - b.ref, vg(ba, ga)], [C[0], bc, C[1], u1, bc - b.ref, vg(bc, gc)], [C[0], tc, C[1], u1, tc - b.ref, vg(tc, gc)], [A[0], ta, A[1], u0, ta - b.ref, vg(ta, ga)]], n, bay, col, slots ? [b.style | T, kind, fl | Math.max(0, cat[q]) << 4, b.v] : st);
    if (w.lint !== 1 && w.bot === null) { const o = 1.3, up = (g) => g + .15; // soft contact shade on the ground
      const a0 = t.ao.v(A[0], up(ga), A[1], [0, 1, 0], 1), c0 = t.ao.v(C[0], up(gc), C[1], [0, 1, 0], 1), a1 = t.ao.v(A[0] + n[0] * o, up(ground(A[0] + n[0] * o, A[1] + n[2] * o)), A[1] + n[2] * o, [0, 1, 0], 0), c1 = t.ao.v(C[0] + n[0] * o, up(ground(C[0] + n[0] * o, C[1] + n[2] * o)), C[1] + n[2] * o, [0, 1, 0], 0); t.ao.t(a0, a1, c1); t.ao.t(a0, c1, c0); } }
  if (w.lint !== 1) t.col.push(x1, z1, x2, z2, (w.bot ?? Math.min(ground(x1, z1), ground(x2, z2)) - 1), Math.min(b.top, (w.bot ?? ground(x1, z1)) + 12));
  if (w.lint !== 1) HOUSE.hollow(X, b, m, w); let own = false; if (kind === K.STREET && w.lint !== 1) { const W = { x1, z1, x2, z2, L, dx, dz, n, n_, bay, N, t, m, shop: w.shop, cor: w.cor, stairs: (fl & 8) > 0, open0: (b.ends?.get(end(x1, z1)) ?? 0) > 1, open1: (b.ends?.get(end(x2, z2)) ?? 0) > 1 }; if (b.T === 5) W.deep = Math.min(.85, Math.min(tramNear(x1, z1), tramNear(x2, z2), tramNear((x1 + x2) / 2, (z1 + z2) / 2)) - 1.85); b.sw.push(W); own = HOUSE.street(X, b, W); }
  if (kind === K.STREET && w.lint !== 1 && !own) { // cornice
    const o = b.style === 3 ? .5 : b.style === 2 ? .12 : .34, h = b.style === 3 ? .6 : .3, y = b.top, P = [x1, z1], Q = [x2, z2], O = (p) => [p[0] + n[0] * o, p[1] + n[2] * o], p1 = O(P), q1 = O(Q), s = [b.style, K.TRIM, 0, b.v], c = [...(b.style === 2 ? b.rgb : STONE), 0];
    face(m, [[...[p1[0], y - h, p1[1]], 0, 0], [q1[0], y - h, q1[1], L, 0], [q1[0], y + .04, q1[1], L, h], [p1[0], y + .04, p1[1], 0, h]], n, 0, c, s); face(m, [[P[0], y - h - .12, P[1], 0, 0], [Q[0], y - h - .12, Q[1], L, 0], [q1[0], y - h, q1[1], L, o], [p1[0], y - h, p1[1], 0, o]], [0, -1, 0], 0, c, s);
    face(m, [[p1[0], y + .04, p1[1], 0, 0], [q1[0], y + .04, q1[1], L, 0], [Q[0], y + .04, Q[1], L, o], [P[0], y + .04, P[1], 0, o]], [0, 1, 0], 0, c, s);
    if (b.balc) for (let f = 1; f < b.lv; f++) { if (b.balc === 1 && f > 1) break; for (let k = 0; k < n_; k++) { const u = (k + .5) * bay, x = x1 + dx * u, z = z1 + dz * u, y = b.ref + 4 + (f - 1) * 3.1; if (y - ground(x, z) < 2.7 || y > b.top - 2.4) continue; t.balc.push(cm(x - t.cx), cm(y), cm(z - t.cz), Math.round(Math.atan2(-n[0], -n[2]) * 1e4)); nb++; } } }
}
for (const b of B) {
  const [c0] = b.poly, cx = c0.reduce((s, p) => s + p[0], 0) / c0.length, cz = c0.reduce((s, p) => s + p[1], 0) / c0.length, t = tiles.get(key(cx, cz)), m = t.b; let ok = false;
  const rc = b.rc ? hex(b.rc) : [0, 0, 0], tone = b.rc ? 1 : 0;
  if (!b.flat) { let sk = null; const near = (a, c) => Math.hypot(a[0] - c[0], a[1] - c[1]) < .05; const rings = b.poly.map((r) => { const o = r.filter((p, i) => !near(p, r[(i + 1) % r.length])).map((p) => [p[0] - cx, p[1] - cz]); return [...o, o[0]]; }).filter((r) => r.length > 3);
    try { sk = SkeletonBuilder.buildFromPolygon(rings); } catch { sk = null; }
    if (sk) { const mt = Math.max(...sk.vertices.map((v) => v[2])), tan = b.T === 2 ? Math.min(.68, 5.4 / Math.max(mt, .1)) : Math.min(.5, 4.4 / Math.max(mt, .1)); ok = true; dormers += HOUSE.dormers(X, b, tan, mt); HOUSE.turrets(X, b, m);
      for (const f of sk.polygons) { const P = f.map((i) => sk.vertices[i]), base = P.map((p, i) => [p, P[(i + 1) % P.length]]).find(([a, c]) => a[2] < 1e-3 && c[2] < 1e-3); if (!base) continue;
        const [e0, e1] = base, L = Math.hypot(e1[0] - e0[0], e1[1] - e0[1]); if (L < .02) continue; const ex = (e1[0] - e0[0]) / L, ez = (e1[1] - e0[1]) / L; let ix = -ez, iz = ex; const far = P.reduce((a, c) => (c[2] > a[2] ? c : a)); if ((far[0] - e0[0]) * ix + (far[1] - e0[1]) * iz < 0) { ix = -ix; iz = -iz; }
        const nl = Math.hypot(tan, 1), nn = [-ix * tan / nl, 1 / nl, -iz * tan / nl], ii = earcut(P.flatMap((p) => [p[0], p[1]])), V = (p) => { const u = (p[0] - e0[0]) * ex + (p[1] - e0[1]) * ez, d = p[2]; return [p[0] + cx, b.top + d * tan, p[1] + cz, u, d * nl]; };
        for (let i = 0; i < ii.length; i += 3) face(m, [V(P[ii[i]]), V(P[ii[i + 1]]), V(P[ii[i + 2]])], nn, 0, [...rc, 0], [b.style, K.ROOF, tone, b.v]); }
      const rg = sk.vertices.filter((v) => v[2] > Math.max(1.6, mt * .45)); for (let k = 0; k < Math.min(3, b.area / 90) && rg.length; k++) { const v = rg[Math.floor(b.r() * rg.length)], s = .28 + b.r() * .2, l = .35 + b.r() * .7, x = v[0] + cx + (b.r() - .5), z = v[1] + cz + (b.r() - .5), y0 = b.top, y1 = b.top + v[2] * tan + 1 + b.r() * .7, c = [...b.rgb.map((q) => (q * 2 + 235) / 3 | 0), 0], q = [b.style, K.CHIM, 0, b.v];
        for (const [nx, nz, w, d] of [[1, 0, s, l], [-1, 0, s, l], [0, 1, l, s], [0, -1, l, s]]) { const ox = x + nx * (nx ? s : 0), oz = z + nz * (nz ? l : 0), hx = nz ? s : 0, hz = nx ? l : 0; face(m, [[ox - hx, y0, oz - hz, 0, 0], [ox + hx, y0, oz + hz, 1, 0], [ox + hx, y1, oz + hz, 1, y1 - y0], [ox - hx, y1, oz - hz, 0, y1 - y0]], [nx, 0, nz], 0, c, q); }
        face(m, [[x - s, y1, z - l, 0, 0], [x + s, y1, z - l, 0, 0], [x + s, y1, z + l, 0, 0], [x - s, y1, z + l, 0, 0]], [0, 1, 0], 0, [150, 80, 56, 0], q); }
      if (b.v % 6 === 1 && rg.length && b.lv > 1) { const v = rg[b.v % rg.length]; HOUSE.aerial(X, b, m, v[0] + cx, b.top + v[2] * tan - .1, v[1] + cz); }
      if (sk.free) sk.free(); } }
  if (ok) roofs++; else { flats++; const pts = [], holes = []; b.poly.forEach((r, k) => { if (k) holes.push(pts.length); pts.push(...r); }); const ii = earcut(pts.flat(), holes), y = b.top - (b.T === 6 ? 2.6 : b.T === 5 ? -.02 : b.flat ? .45 : 0); if (b.T === 5 && b.v % 3 === 0 && b.area > 60) HOUSE.aerial(X, b, m, cx, y, cz); if (b.T === 4) HOUSE.turrets(X, b, m); for (let i = 0; i < ii.length; i += 3) face(m, [0, 1, 2].map((q) => { const p = pts[ii[i + q]]; return [p[0], y, p[1], p[0] - cx, p[1] - cz]; }), [0, 1, 0], 0, [...rc, 0], [b.style, K.FLAT, tone, b.v]); }
}
for (const c of D.ceil) { const pts = c.poly[0], ii = earcut(pts.flat()), t = tiles.get(key(...pts[0])); for (let i = 0; i < ii.length; i += 3) face(t.b, [0, 1, 2].map((q) => { const p = pts[ii[i + q]]; return [p[0], ground(...p) + 4.2, p[1], p[0] - pts[0][0], p[1] - pts[0][1]]; }), [0, -1, 0], 0, [214, 206, 190, 0], [0, K.PASS, 0, 0]); }
for (const c of D.canopies) { const pts = [], holes = []; c.poly.forEach((r, k) => { if (k) holes.push(pts.length); pts.push(...r); }); const g = Math.max(...c.poly[0].map((p) => ground(...p))), ii = earcut(pts.flat(), holes), t = tiles.get(key(...pts[0]));
  for (const [y, n] of [[g + c.h, 1], [g + c.h - .25, -1]]) for (let i = 0; i < ii.length; i += 3) face(t.b, [0, 1, 2].map((q) => { const p = pts[ii[i + q]]; return [p[0], y, p[1], p[0] - pts[0][0], p[1] - pts[0][1]]; }), [0, n, 0], 0, [205, 205, 200, 0], [2, K.TRIM, 0, 0]);
  for (const r of c.poly) r.forEach((a, i) => { const e = r[(i + 1) % r.length], L = Math.hypot(e[0] - a[0], e[1] - a[1]); if (L > .1) face(t.b, [[a[0], g + c.h - .25, a[1], 0, 0], [e[0], g + c.h - .25, e[1], L, 0], [e[0], g + c.h, e[1], L, .25], [a[0], g + c.h, a[1], 0, .25]], [(e[1] - a[1]) / L, 0, -(e[0] - a[0]) / L], 0, [205, 205, 200, 0], [2, K.TRIM, 0, 0]); }); }
for (const w of D.bars) { const th = w.k === 1 ? .32 : w.k === 2 ? .7 : .2, kind = w.k === 1 ? K.HEDGE : K.RUBBLE; for (let i = 0; i < w.l.length - 1; i++) { const a = w.l[i], e = w.l[i + 1], L = Math.hypot(e[0] - a[0], e[1] - a[1]); if (L < .15) continue; const dx = (e[0] - a[0]) / L, dz = (e[1] - a[1]) / L, t = tiles.get(key((a[0] + e[0]) / 2, (a[1] + e[1]) / 2)), N = Math.ceil(L / 5), c = [206, 196, 176, 0], s = [w.k === 0 ? 1 : 0, kind, 0, Math.floor(Math.abs(a[0] * 7 + a[1] * 3)) % 256];
  for (let q = 0; q < N; q++) { const P = [a[0] + dx * L * q / N, a[1] + dz * L * q / N], Q = [a[0] + dx * L * (q + 1) / N, a[1] + dz * L * (q + 1) / N], gp = ground(...P), gq = ground(...Q), u0 = L * q / N, u1 = L * (q + 1) / N;
    for (const sd of [1, -1]) { const n = [dz * sd, 0, -dx * sd], o = (p) => [p[0] + n[0] * th, p[1] + n[2] * th], p = o(P), k = o(Q); face(t.b, [[p[0], gp - .5, p[1], u0, -.5, -.5], [k[0], gq - .5, k[1], u1, -.5, -.5], [k[0], gq + w.h, k[1], u1, w.h, w.h], [p[0], gp + w.h, p[1], u0, w.h, w.h]], n, 0, c, s); }
    const o = (p, sd) => [p[0] + dz * th * sd, p[1] - dx * th * sd], A = o(P, 1), A2 = o(P, -1), C = o(Q, 1), C2 = o(Q, -1); face(t.b, [[...[A[0], gp + w.h, A[1]], u0, 0], [C[0], gq + w.h, C[1], u1, 0], [C2[0], gq + w.h, C2[1], u1, th * 2], [A2[0], gp + w.h, A2[1], u0, th * 2]], [0, 1, 0], 0, c, w.k ? s : [0, K.TRIM, 0, 0]); }
  t.col.push(a[0], a[1], e[0], e[1], Math.min(ground(...a), ground(...e)) - 1, Math.max(ground(...a), ground(...e)) + Math.max(w.h, 1.3)); } }
for (const l of D.quay) for (let i = 0; i < l.length - 1; i++) { const a = l[i], e = l[i + 1], L = Math.hypot(e[0] - a[0], e[1] - a[1]); if (L < .1) continue; const dx = (e[0] - a[0]) / L, dz = (e[1] - a[1]) / L, N = Math.ceil(L / 5), t = tiles.get(key((a[0] + e[0]) / 2, (a[1] + e[1]) / 2));
  for (let q = 0; q < N; q++) { const P = [a[0] + dx * L * q / N, a[1] + dz * L * q / N], Q = [a[0] + dx * L * (q + 1) / N, a[1] + dz * L * (q + 1) / N], u0 = L * q / N, u1 = L * (q + 1) / N, gp = ground(...P) + .12, gq = ground(...Q) + .12; for (const sd of [1, -1]) face(t.b, [[P[0], -2, P[1], u0, -2, -2], [Q[0], -2, Q[1], u1, -2, -2], [Q[0], gq, Q[1], u1, gq, gq], [P[0], gp, P[1], u0, gp, gp]], [dz * sd, 0, -dx * sd], 0, [196, 190, 176, 0], [0, K.QUAY, 0, 0]); }
  t.col.push(a[0], a[1], e[0], e[1], -2, Math.max(ground(...a), ground(...e)) + 2.5); }
log('buildings', B.length, 'hipped', roofs, 'flat', flats, 'balconies', nb, 'attic windows', dormers, 'outside stairs', X.stairs, 'extra shop signs', extra);

// ---------- small things by tile
const wpos = (w, u) => { const [x1, z1, x2, z2] = D.walls[w].p, L = Math.hypot(x2 - x1, z2 - z1), dx = (x2 - x1) / L, dz = (z2 - z1) / L; return { x: x1 + dx * u, z: z1 + dz * u, a: Math.atan2(-dz, dx), b: B[D.walls[w].b], L }; };
const r2 = (v) => Math.round(v * 100) / 100;
for (const s of D.shops) { const p = wpos(s.w, s.u), t = tiles.get(key(p.x, p.z)), g = ground(p.x, p.z), y = signY(p.b.T, p.b.ref, g), sd = Math.floor(p.b.r() * 1e4); if (y > p.b.top - .4 || [-1.5, 0, 1.5].some((o) => { const h = ground(p.x + Math.cos(p.a) * o, p.z - Math.sin(p.a) * o) - p.b.ref; return h > .85 || h < -1.9; })) continue; /* the whole shop front lies at street level */ t.signs.push([r2(p.x), r2(y), r2(p.z), r2(p.a), s.k, s.c ?? sd, r2(Math.min(p.L / Math.max(1, Math.floor(p.L / 4.6)), 5)), ...(s.c !== undefined ? [s.c * 5 & 7] : [])]); } // the last number: one name all round a corner
for (const [w, u, f, v] of D.props.laundry ?? []) { const p = wpos(w, u), y = p.b.ref + floorY(p.b.T, f) - .15, g = ground(p.x, p.z); if (D.walls[w].shop && y - 1.1 < signY(p.b.T, p.b.ref, g) + .35) continue; /* not over a shop sign */ if (y - g < 3 || y > p.b.top - 1) continue; tiles.get(key(p.x, p.z)).laundry.push([r2(p.x), r2(y), r2(p.z), r2(p.a), v]); }
for (const [k, list] of Object.entries(D.props)) { if (k === 'laundry') continue; for (const p of list) { const t = tiles.get(key(p[0], p[1])); (t.props[k] ??= []).push(p); } }
for (const p of D.trees) tiles.get(key(p[0], p[1])).trees.push(p);

// ---------- write
const total = { g: 0, d: 0, b: 0, ao: 0 };
function pack(data, bufs) { const head = { data, buffers: {} }, out = []; let off = 0; for (const [k, e] of Object.entries(bufs)) { if (!e) continue; head.buffers[k] = { t: e.t, k: e.k, n: e.n, s: e.s, off, len: e.b.byteLength }; out.push(e.b); off += e.b.byteLength; }
  const js = new TextEncoder().encode(JSON.stringify(head)), all = new Uint8Array(4 + js.length + off); new DataView(all.buffer).setUint32(0, js.length, true); all.set(js, 4); let at = 4 + js.length; for (const b of out) { all.set(b, at); at += b.byteLength; } return zlibSync(all, { level: 9 }); }
const vbuf = (a, t, n, s) => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength), v = MeshoptEncoder.encodeVertexBufferLevel(u, n, s, 3), z = (x) => zlibSync(x, { level: 6 }).length; return z(u) < z(v) ? raw(a, t) : { t, k: 'v', n, s, b: v }; }; // whichever is smaller in the end: long runs of equal values pack better as they are
const raw = (a, t) => ({ t, k: 'raw', n: a.length, s: a.BYTES_PER_ELEMENT, b: new Uint8Array(a.buffer, a.byteOffset, a.byteLength) });
function meshBufs(m, pre, tot) { if (!m.i.length) return {}; const n = m.p.length / 4, src = new Uint32Array(m.i), [remap, un] = MeshoptEncoder.reorderMesh(src, true, true); total[tot] += src.length / 3;
  const re = (A, a, k) => { const o = new A(un * k); for (let i = 0; i < n; i++) { const j = remap[i]; if (j !== 0xffffffff) for (let q = 0; q < k; q++) o[j * k + q] = a[i * k + q]; } return o; };
  const V = (a, t, s) => vbuf(a, t, un, s), big = un > 65535, ix = big ? src : new Uint16Array(src);
  const o = { [pre + 'p']: V(re(Int16Array, m.p, 4), 'i16', 8), [pre + 'n']: V(re(Int8Array, m.n, 4), 'i8', 4), [pre + 'i']: { t: big ? 'u32' : 'u16', k: 'i', n: ix.length, s: big ? 4 : 2, b: MeshoptEncoder.encodeIndexBuffer(new Uint8Array(ix.buffer), ix.length, big ? 4 : 2) } };
  if (m.x) { o[pre + 'a'] = V(re(Int16Array, m.x.a, 4), 'i16', 8); o[pre + 'c'] = V(re(Uint8Array, m.x.c, 4), 'u8', 4); o[pre + 's'] = V(re(Uint8Array, m.x.s, 4), 'u8', 4); } return o; }
const list = []; let bytes = 0; for (const f of fs.readdirSync(OUT)) if (/^t_.*\.bin$/.test(f)) fs.unlinkSync(OUT + '/' + f);
for (const [k, t] of tiles) { if (!t.g.i.length && !t.b.i.length) continue; const ras = new Uint8Array(fs.readFileSync(`${ROOT}/data/build${SFX}/raster/${k}.bin`)), col = new Int16Array(t.col.length); for (let i = 0; i < t.col.length; i += 6) { col[i] = cm(t.col[i] - t.cx); col[i + 1] = cm(t.col[i + 1] - t.cz); col[i + 2] = cm(t.col[i + 2] - t.cx); col[i + 3] = cm(t.col[i + 3] - t.cz); col[i + 4] = cm(t.col[i + 4]); col[i + 5] = cm(t.col[i + 5]); }
  const f = pack({ i: t.i, j: t.j, cx: t.cx, cz: t.cz, signs: t.signs, laundry: t.laundry, props: t.props, trees: t.trees }, { ...meshBufs(t.g, 'g', 'g'), ...meshBufs(t.d, 'd', 'd'), ...meshBufs(t.ao, 'o', 'ao'), ...meshBufs(t.b, 'b', 'b'), ras: raw(ras, 'u8'), col: raw(col, 'i16'), balc: t.balc.length ? vbuf(new Int16Array(t.balc), 'i16', t.balc.length / 4, 8) : null, wal: t.wal.length ? raw(new Int16Array(new Uint16Array(t.wal.map((v) => v & 65535)).buffer), 'i16') : null });
  fs.writeFileSync(`${OUT}/t_${k}.bin`, f); bytes += f.length; list.push([t.i, t.j, f.length]); }
const base = pack({ famous: D.famous, cfg: D.cfg, tiles: list, trams: D.trams, gira: D.gira, squares: D.squares, views: D.views, graph: D.graph, far: { ...D.far, h: undefined } }, { H: raw(new Int16Array(H.map((v) => Math.round(v * 100))), 'i16'), far: raw(new Int16Array(D.far.h.map((v) => Math.round(v * 10))), 'i16') });
fs.writeFileSync(OUT + '/base.bin', base); log('triangles', total, 'tiles', list.length, (bytes / 1e6).toFixed(1) + ' MB', 'base', (base.length / 1e3).toFixed(0) + ' KB', 'largest', Math.max(...list.map((l) => l[2])) / 1e3 | 0, 'KB');
