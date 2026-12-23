// The world as the drone meets it: ground height, surface, solid things (solid.js). No three.js here, so the robot tester runs the same code in Node.
import { openFile } from '../worldfile.js'; import * as Solid from './solid.js';
import { clamp } from '../util.js';

export const SURF = { CALC: 0, ASPH: 1, SETT: 2, CYC: 3, GRASS: 4, GRAVEL: 5, STEPS: 6, YARD: 7, WATER: 8, RAIL: 9, SAND: 10, WAVE: 11, PLAZA: 12, KERB: 13, CYCR: 14, SEA: 254, BUILDING: 255 };
export const SURF_NAME = ['calçada', 'asphalt', 'basalt setts', 'cycle path', 'grass', 'gravel', 'steps', 'yard', 'water', 'rail bed', 'sand', 'calçada', 'stone square', 'kerb', 'cycle lane'];
const LOW = new Set([1, 2, 14]);
// roughness (rattle, metres) and rolling resistance by surface
export const FEEL = { 0: [.004, .009], 1: [.0012, .006], 2: [.0085, .012], 3: [.001, .0055], 4: [.006, .035], 5: [.006, .018], 6: [.006, .012], 7: [.003, .009], 8: [.01, .12], 9: [.02, .05], 10: [.006, .04], 11: [.004, .009], 12: [.003, .008], 13: [.003, .008], 14: [.0012, .006] };
const RES = 2, N = 500; // surface raster: 2 px per metre, 500 px per tile

export class World {
  /** load(name) → Promise<Uint8Array> ; RAPIER may be null (then nothing is solid). */
  constructor(load, RAPIER) { this.load = load; this.open = async (name) => openFile(await this.load(name), name === 'base.bin' ? undefined : this.only); this.R = RAPIER; this.tiles = new Map(); this.pending = new Map(); this.colliders = new Map(); this.what = new Map(); this.shapes = new Map(); }
  async init() {
    const b = await this.open('base.bin'); this.base = b; this.cfg = b.cfg; this.H = b.buf.H;
    this.index = new Set(b.tiles.map((t) => t[0] + '_' + t[1]));
    if (this.R) this.phys = new this.R.World({ x: 0, y: 0, z: 0 });
    this.graph = buildGraph(b.graph); return this;
  }
  key(x, z) { const T = this.cfg.tile; return Math.floor(x / T) + '_' + Math.floor(z / T); }
  /** Loads a tile's data once. */
  tile(k) {
    if (!this.index.has(k)) return Promise.resolve(null);
    if (this.tiles.has(k)) return Promise.resolve(this.tiles.get(k));
    if (!this.pending.has(k)) this.pending.set(k, (async () => { const t = await this.open(`t_${k}.bin`); t.key = k; this.tiles.set(k, t); this.pending.delete(k); return t; })());
    return this.pending.get(k);
  }
  height(x, z) { // bare terrain
    const { X0, Z0, NX, NZ, grid: G } = this.cfg, H = this.H, fx = clamp((x - X0) / G, 0, NX - 1.001), fz = clamp((z - Z0) / G, 0, NZ - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, q = j * NX + i;
    const a = H[q], b = H[q + 1], c = H[q + NX], d = H[q + NX + 1]; return (u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v)) / 100;
  }
  /** Metres to the middle of the nearest tram line, 9 if there is none so near. A tram is 2.4 m wide: things keep 1.65 m away. */
  tram(x, z) {
    const C = 10, K = (i, j) => i * 4096 + j; if (!this.tramGrid) { const G = this.tramGrid = new Map(); for (const t of this.base.trams) for (let i = 1; i < t.p.length; i++) { const [a, b] = t.p[i - 1], [c, d] = t.p[i], n = Math.ceil(Math.hypot(c - a, d - b) / 3) || 1, s = [a, b, c - a, d - b]; let last = null; for (let q = 0; q <= n; q++) { const k = K(Math.floor((a + s[2] * q / n) / C), Math.floor((b + s[3] * q / n) / C)); if (k !== last) { if (!G.has(k)) G.set(k, []); if (!G.get(k).includes(s)) G.get(k).push(s); last = k; } } } }
    let m = 81; const i0 = Math.floor(x / C), j0 = Math.floor(z / C); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const [a, b, dx, dz] of this.tramGrid.get(K(i0 + i, j0 + j)) ?? []) { const u = clamp(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1), 0, 1), e = a + dx * u - x, f = b + dz * u - z; m = Math.min(m, e * e + f * f); } return Math.sqrt(m);
  }
  surface(x, z) {
    const T = this.cfg.tile, i = Math.floor(x / T), j = Math.floor(z / T), t = this.tiles.get(i + '_' + j); if (!t) return this.index.has(i + '_' + j) ? 7 : 254;
    return t.buf.ras[Math.min(N - 1, ((z - j * T) * RES) | 0) * N + Math.min(N - 1, ((x - i * T) * RES) | 0)];
  }
  lift(s) { return LOW.has(s) ? 0 : s === 8 ? .02 : .12; }
  /** Height under a tyre: terrain, kerbs and stair treads. */
  ride(x, z) { const s = this.surface(x, z), h = this.height(x, z); return s === 6 ? Math.ceil(h / .15) * .15 + .05 : h + this.lift(s); }
  slope(x, z, dx, dz) { const e = 1.2; return (this.height(x + dx * e, z + dz * e) - this.height(x - dx * e, z - dz * e)) / (2 * e); }

  /** Houses, trees, lamps and parked cars of a tile become solid. */
  solidify(k) { const t = this.tiles.get(k); if (this.R && t && !this.colliders.has(k)) Solid.solidTile(this, t, k); }
  /** How high anything reaches at a place (roofs, treetops, landmarks), and the highest within r metres. */
  top(x, z) { return Solid.top(this, x, z); }
  topNear(x, z, r) { return Solid.topNear(this, x, z, r); }
  addShape(id, pos, index, x, y, z) { Solid.addShape(this, id, pos, index, x, y, z); }
  box(x, z, hx, hz, yaw, h, list = []) { const y = this.height(x, z), s = Math.sin(-yaw / 2), c = Math.cos(-yaw / 2); list.push(this.phys.createCollider(this.R.ColliderDesc.cuboid(hx, h / 2 + .4, hz).setTranslation(x, y + h / 2, z).setRotation({ x: 0, y: s, z: 0, w: c }))); return list; }
  /** Boxes of the landmark models, given as [{ at, colliders }]: street furniture and people keep clear of them (places.js). The drone meets the drawn shapes instead. */
  addLandmarks(list) { this.extra = new Map(); for (const l of list) for (const c of l.colliders) { const b = { ...c, x: l.at.x + c.x, z: l.at.z + c.z }, k = this.key(b.x, b.z); if (!this.extra.has(k)) this.extra.set(k, []); this.extra.get(k).push(b); } }
  soften(k) { for (const c of this.colliders.get(k) ?? []) { this.what.delete(c.handle); this.phys.removeCollider(c, false); } this.colliders.delete(k); }
  keepSolid(x, z, r, now) { return Solid.keepSolid(this, x, z, r, now); }
}

/** Road graph with arc lengths and neighbour lists. */
export function buildGraph(g) {
  const nodes = g.nodes, edges = g.edges, adj = nodes.map(() => []);
  edges.forEach((e, i) => { let L = 0; e.s_ = [0]; for (let k = 1; k < e.p.length; k++) e.s_.push(L += Math.hypot(e.p[k][0] - e.p[k - 1][0], e.p[k][1] - e.p[k - 1][1])); e.len = L; e.i = i; adj[e.a].push([i, e.b, 1]); adj[e.b].push([i, e.a, -1]); });
  const comp = new Int32Array(nodes.length).fill(-1), size = []; for (let s = 0; s < nodes.length; s++) if (comp[s] < 0) { const st = [s]; comp[s] = size.length; let n = 0; while (st.length) { const v = st.pop(); n++; for (const [, w] of adj[v]) if (comp[w] < 0) { comp[w] = comp[s]; st.push(w); } } size.push(n); }
  const main = size.indexOf(Math.max(...size)), cell = 60, grid = new Map();
  edges.forEach((e) => { const seen = new Set(); for (let k = 1; k < e.p.length; k++) { const [ax, az] = e.p[k - 1], [bx, bz] = e.p[k], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 25) || 1; for (let q = 0; q <= n; q++) { const c = Math.floor((ax + (bx - ax) * q / n) / cell) + '_' + Math.floor((az + (bz - az) * q / n) / cell); if (!seen.has(c)) { seen.add(c); if (!grid.has(c)) grid.set(c, []); grid.get(c).push(e.i); } } } });
  return { nodes, edges, adj, comp, main, grid, cell };
}
/** Point and heading at distance s along an edge. */
export function along(e, s) { s = clamp(s, 0, e.len); let k = 1; while (k < e.s_.length - 1 && e.s_[k] < s) k++; const [ax, az] = e.p[k - 1], [bx, bz] = e.p[k], l = e.s_[k] - e.s_[k - 1] || 1, t = (s - e.s_[k - 1]) / l; return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, dx: (bx - ax) / l, dz: (bz - az) / l }; }
/** Nearest edge to a point: { e, d, s }. */
export function nearestEdge(g, x, z, ok = () => true) {
  let best = null; for (let r = 0; r < 6 && !(best && best.d < r * g.cell - 30); r++) { const ci = Math.floor(x / g.cell), cj = Math.floor(z / g.cell);
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; for (const id of g.grid.get(ci + i + '_' + (cj + j)) ?? []) { const e = g.edges[id]; if (!ok(e)) continue;
      for (let k = 1; k < e.p.length; k++) { const [ax, az] = e.p[k - 1], [bx, bz] = e.p[k], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, t = clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1), d = Math.hypot(ax + dx * t - x, az + dz * t - z); if (!best || d < best.d) best = { e, d, s: e.s_[k - 1] + Math.sqrt(l2) * t }; } } } } return best;
}
/** Shortest rideable way between two nodes as a point list (A*, climbs cost extra). */
export function route(g, from, to, world) {
  const N = g.nodes, open = new Heap(), G = new Map([[from, 0]]), prev = new Map(), h = (n) => Math.hypot(N[n][0] - N[to][0], N[n][1] - N[to][1]); open.push(from, h(from));
  while (open.size) { const n = open.pop(); if (n === to) break; for (const [ei, m, dir] of g.adj[n]) { const e = g.edges[ei], up = world ? Math.max(0, world.height(...N[m]) - world.height(...N[n])) : 0, c = G.get(n) + e.len * (e.k === 1 ? 1.15 : 1) + up * 6; if (c < (G.get(m) ?? Infinity)) { G.set(m, c); prev.set(m, [n, ei, dir]); open.push(m, c + h(m)); } } }
  if (!prev.has(to)) return null; const legs = []; for (let n = to; n !== from;) { const [p, ei, dir] = prev.get(n); legs.push([ei, dir]); n = p; } legs.reverse(); const pts = [];
  for (const [ei, dir] of legs) { const p = g.edges[ei].p; for (const q of dir > 0 ? p : p.slice().reverse()) { const l = pts[pts.length - 1]; if (!l || Math.hypot(l[0] - q[0], l[1] - q[1]) > .05) pts.push(q); } } return { pts, legs };
}
class Heap { constructor() { this.a = []; } get size() { return this.a.length; }
  push(v, k) { const a = this.a; a.push([k, v]); let i = a.length - 1; while (i) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }
  pop() { const a = this.a, r = a[0][1], l = a.pop(); if (a.length) { a[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= a.length) break; if (c + 1 < a.length && a[c + 1][0] < a[c][0]) c++; if (a[i][0] <= a[c][0]) break; [a[c], a[i]] = [a[i], a[c]]; i = c; } } return r; } }
