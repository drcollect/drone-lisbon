// Builds the street trees for tools/bake_props.mjs (node only, no drawing). A tree is wood (tubes) plus bent cards that show leaf clusters.
// The jacaranda takes its wood and the places of its leaves from the Poly Haven source; the other kinds grow here by themselves (space colonisation).
// Every vertex also gets how much sky and sun reaches it through the crown, measured by marching through the leaf density.
import * as THREE from 'three'; import fs from 'node:fs'; import { MeshoptSimplifier as MS } from 'meshoptimizer/simplifier'; import { rng, clamp, lerp, smooth } from '../src/util.js'; import { ROWS } from './bake_layout.mjs'; import { palm } from './bake_palms.mjs';
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), ROOT = new URL('..', import.meta.url).pathname;
const lin = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }, rnd = (r) => { const y = r() * 2 - 1, a = r() * 6.28318, s = Math.sqrt(1 - y * y); return V(Math.cos(a) * s, y, Math.sin(a) * s); };

/** Plain reader for a glTF with one .bin: [{ material, P, N, UV, I, matrix }] */
export function readGltf(name) {
  const dir = `${ROOT}data/assets/models/${name}/`, d = JSON.parse(fs.readFileSync(`${dir}${name}.gltf`)), bin = fs.readFileSync(dir + decodeURI(d.buffers[0].uri)), T = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, K = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  const acc = (i) => { const a = d.accessors[i], v = d.bufferViews[a.bufferView], A = T[a.componentType], n = a.count * K[a.type], o = (v.byteOffset ?? 0) + (a.byteOffset ?? 0); return new A(bin.buffer.slice(bin.byteOffset + o, bin.byteOffset + o + n * A.BYTES_PER_ELEMENT)); };
  return d.nodes.filter((n) => n.mesh !== undefined).flatMap((n) => { const m = new THREE.Matrix4().compose(V(...(n.translation ?? [0, 0, 0])), new THREE.Quaternion(...(n.rotation ?? [0, 0, 0, 1])), V(...(n.scale ?? [1, 1, 1]))); return d.meshes[n.mesh].primitives.map((p) => ({ node: n.name, material: d.materials[p.material].name, matrix: m, P: acc(p.attributes.POSITION), N: acc(p.attributes.NORMAL), UV: acc(p.attributes.TEXCOORD_0), I: Uint32Array.from(acc(p.indices)) })); });
}
/** Connected parts: label per vertex (vertices at the same place count as one) */
export function parts(P, I) {
  const n = P.length / 3, at = new Map(), w = new Uint32Array(n), f = []; for (let i = 0; i < n; i++) { const k = `${Math.round(P[i * 3] * 1e4)},${Math.round(P[i * 3 + 1] * 1e4)},${Math.round(P[i * 3 + 2] * 1e4)}`; let j = at.get(k); if (j === undefined) at.set(k, j = f.push(f.length) - 1); w[i] = j; }
  const root = (a) => { while (f[a] !== a) a = f[a] = f[f[a]]; return a; }; for (let i = 0; i < I.length; i += 3) { const a = root(w[I[i]]); f[root(w[I[i + 1]])] = a; f[root(w[I[i + 2]])] = a; }
  const id = new Map(), lab = new Uint32Array(n); for (let i = 0; i < n; i++) { const q = root(w[i]); if (!id.has(q)) id.set(q, id.size); lab[i] = id.get(q); } return { lab, count: id.size };
}
/** Keep only the triangles in I and renumber */
export function compact(m) { const map = new Map(), P = [], N = [], UV = [], I = []; for (const i of m.I) { let j = map.get(i); if (j === undefined) { map.set(i, j = map.size); P.push(m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2]); N.push(m.N[i * 3], m.N[i * 3 + 1], m.N[i * 3 + 2]); if (m.UV) UV.push(m.UV[i * 2], m.UV[i * 2 + 1]); } I.push(j); } return { P: new Float32Array(P), N: new Float32Array(N), UV: new Float32Array(UV), I: new Uint32Array(I) }; }
export function weld(m) { const at = new Map(), map = new Uint32Array(m.P.length / 3), P = [], N = []; for (let i = 0; i < map.length; i++) { const k = `${Math.round(m.P[i * 3] * 2e3)},${Math.round(m.P[i * 3 + 1] * 2e3)},${Math.round(m.P[i * 3 + 2] * 2e3)}`; let j = at.get(k); if (j === undefined) { at.set(k, j = at.size); P.push(m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2]); N.push(0, 0, 0); } for (let q = 0; q < 3; q++) N[j * 3 + q] += m.N[i * 3 + q]; map[i] = j; } for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; } const I = []; for (let i = 0; i < m.I.length; i += 3) { const a = map[m.I[i]], b = map[m.I[i + 1]], c = map[m.I[i + 2]]; if (a !== b && b !== c && a !== c) I.push(a, b, c); } return { P: new Float32Array(P), N: new Float32Array(N), I: new Uint32Array(I) }; }

// ------------------------------------------------------------------------------------------ wood
/** Tube through points with a radius at each, added to a wood mesh. */
function tube(W, pts, rad, seg, tone = 1) {
  let side = null; const base = W.P.length / 3, n = pts.length; for (let i = 0; i < n; i++) {
    const d = pts[Math.min(n - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(); side = side ?? (Math.abs(d.x) < .8 ? V(1) : V(0, 0, 1)); side = side.clone().addScaledVector(d, -side.dot(d)).normalize(); const b = d.clone().cross(side);
    for (let k = 0; k < seg; k++) { const a = k / seg * 6.28318, o = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(b, -Math.sin(a)), R = typeof rad[i] === 'function' ? rad[i](a) : rad[i]; W.P.push(pts[i].x + o.x * R, pts[i].y + o.y * R, pts[i].z + o.z * R); W.N.push(o.x, o.y, o.z); W.C.push(tone); }
    if (i) for (let k = 0; k < seg; k++) { const p = base + (i - 1) * seg, q = p + seg, l = (k + 1) % seg; W.I.push(p + k, q + k, q + l, p + k, q + l, p + l); }
  }
}
const inside = (p, l) => { const x = (p.x - l.c[0]) / l.r[0], y = (p.y - l.c[1]) / l.r[1], z = (p.z - l.c[2]) / l.r[2]; return x * x + y * y + z * z; };
/** Grow a skeleton toward points spread in the crown. Returns nodes { p, up (parent), kids, tips, r }. */
function grow(s, r) {
  const pts = []; while (pts.length < s.pull) { const l = s.lobes[(r() * s.lobes.length) | 0], d = rnd(r), k = Math.cbrt(lerp(s.hollow ?? .12, 1, r())), p = V(l.c[0] + d.x * l.r[0] * k, l.c[1] + d.y * l.r[1] * k, l.c[2] + d.z * l.r[2] * k); if (p.y > s.floor) pts.push(p); }
  const N = [], add = (p, up) => { const o = { p, up, kids: [], i: N.length }; if (up) up.kids.push(o); N.push(o); return o; }, lean = s.lean ?? [0, 0]; let o = add(V(0, -.05, 0), null); const h = s.fork, m = Math.ceil(h / s.step); for (let i = 1; i <= m; i++) { const t = i / m; o = add(V(lean[0] * t * t + Math.sin(t * 5 + 1) * .03 * h * .15, h * t, lean[1] * t * t + Math.cos(t * 4) * .03 * h * .15), o); }
  // main limbs first, so the crown stands on a few strong arms
  const fork = o; for (let i = 0; i < s.arms; i++) { const a = (i + r() * .5) / s.arms * 6.283, up = lerp(s.rise[0], s.rise[1], r()), d = V(Math.cos(a) * Math.cos(up), Math.sin(up), Math.sin(a) * Math.cos(up)); let q = i % 2 ? fork.up ?? fork : fork; const L = s.arm * (.8 + .4 * r()), k = Math.round(L / s.step); for (let j = 0; j < k; j++) { d.y += s.bend * s.step; d.add(rnd(r).multiplyScalar(.16)).normalize(); q = add(q.p.clone().addScaledVector(d, s.step), q); } }
  const alive = pts.map(() => true), start = Math.max(0, m - 1); for (let it = 0; it < 90; it++) {
    const acc = new Map(); let any = false; for (let i = 0; i < pts.length; i++) { if (!alive[i]) continue; let b = null, bd = s.reach * s.reach; for (let k = start; k < N.length; k++) { const q = N[k].p, dx = q.x - pts[i].x, dy = q.y - pts[i].y, dz = q.z - pts[i].z, d = dx * dx + dy * dy + dz * dz; if (d < bd) { bd = d; b = N[k]; } } if (!b) continue; if (bd < s.kill * s.kill) { alive[i] = false; continue; } any = true; const e = acc.get(b) ?? acc.set(b, V()).get(b); e.add(pts[i].clone().sub(b.p).normalize()); }
    if (!any) break; let made = 0; for (const [b, d] of acc) { const dir = b.up ? b.p.clone().sub(b.up.p).normalize() : UP; const v = d.normalize().addScaledVector(dir, .55).addScaledVector(rnd(r), .22).add(V(0, s.lift ?? .05, 0)).normalize(), p = b.p.clone().addScaledVector(v, s.step); if (b.kids.some((k) => k.p.distanceTo(p) < s.step * .45)) continue; add(p, b); made++; } if (!made) break;
  }
  for (let i = N.length - 1; i >= 0; i--) { const o = N[i]; o.tips = o.kids.length ? o.kids.reduce((a, k) => a + k.tips, 0) : 1; } const e = s.pipe ?? .46, k = s.trunk / Math.pow(fork.tips, e); for (const o of N) o.r = Math.max(.006, k * Math.pow(o.tips, e)); return N;
}
/** Skeleton → tubes, thick ones round, thin ones three-sided. */
function woodOf(N, s, { seg, thin, every, flare = true }) {
  const W = { P: [], N: [], C: [], I: [] }, todo = [[N[0], null]]; while (todo.length) {
    const [a, from] = todo.pop(), line = from ? [from, a] : [a]; let o = a; for (;;) { const k = o.kids.slice().sort((x, y) => y.tips - x.tips); if (!k.length) break; for (const q of k.slice(1)) todo.push([q, o]); o = k[0]; line.push(o); } if ((from ? a.r : 9) < thin) continue;
    let L = line.filter((q) => q.r >= thin * .7 || q === line[1]); if (L.length < 2) continue; const last = L[L.length - 1]; const keep = !from ? every * 1 : every; const pick = L.filter((q, i) => i === 0 || (i === 1 && !from) || i % keep === 0); if (pick[pick.length - 1] !== last) pick.push(last); L = pick;
    const top = from ? Math.min(from.r * .92, a.r * 1.5) : N[0].r, R = L.map((q, i) => i === 0 ? top : Math.min(q.r, from ? a.r * 1.05 : 9)); R[R.length - 1] *= .45; const n = seg(from ? a.r : N[0].r);
    tube(W, L.map((q) => q.p), R.map((x, i) => { if (from || !flare) return x; const y = L[i].p.y, f = Math.exp(-Math.max(0, y) / (s.trunk * 1.5)) * .55, b = s.bulge ?? .05; return (an) => x * (1 + f * (1 + .35 * Math.sin(an * 3 + 1) + .2 * Math.sin(an * 5)) + b * Math.sin(an * 2 + y * 2.1) + b * .7 * Math.sin(an * 3 - y * 1.3)); }), n);
  } return W;
}
/** Leaf clusters: pick thin wood, spread evenly. Returns [{ p, dir }] */
function tipsOf(N, s, count, r) {
  const thin = N.filter((o) => o.up && o.tips <= s.leafy), c = []; for (const o of thin) { const dir = o.p.clone().sub(o.up.p).normalize(); for (let k = 0; k < 3; k++) c.push({ p: o.p.clone().addScaledVector(dir, s.step * .4 * r()).addScaledVector(rnd(r), s.spread * r()), dir }); } return spread(c, count, r);
}
function spread(c, count, r) { // farthest point sampling
  const d = new Float32Array(c.length).fill(1e9), out = []; let q = (r() * c.length) | 0; while (out.length < Math.min(count, c.length)) { out.push(c[q]); let b = -1; for (let i = 0; i < c.length; i++) { const e = c[i].p.distanceToSquared(c[q].p); if (e < d[i]) d[i] = e; if (d[i] > b) { b = d[i]; } } let n = 0; b *= .82; const from = (r() * c.length) | 0; for (let i = 0; i < c.length; i++) { const j = (from + i) % c.length; if (d[j] >= b) { n = j; break; } } q = n; } return out;
}
function kmeans(P, K, r, it = 7) {
  const n = P.length / 3, C = new Float64Array(K * 3), L = new Uint16Array(n); { const c = []; for (let i = 0; i < n; i += Math.max(1, Math.floor(n / 9000))) c.push({ p: V(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]) }); spread(c, K, r).forEach((o, i) => o.p.toArray(C, i * 3)); }
  for (let t = 0; t < it; t++) { const S = new Float64Array(K * 4); for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; let b = 0, bd = 1e9; for (let k = 0; k < K; k++) { const dx = C[k * 3] - x, dy = C[k * 3 + 1] - y, dz = C[k * 3 + 2] - z, d = dx * dx + dy * dy + dz * dz; if (d < bd) { bd = d; b = k; } } L[i] = b; S[b * 4] += x; S[b * 4 + 1] += y; S[b * 4 + 2] += z; S[b * 4 + 3]++; } for (let k = 0; k < K; k++) if (S[k * 4 + 3]) for (let q = 0; q < 3; q++) C[k * 3 + q] = S[k * 4 + q] / S[k * 4 + 3]; }
  const R = new Float64Array(K), M = new Float64Array(K); for (let i = 0; i < n; i++) { const k = L[i]; R[k] += (P[i * 3] - C[k * 3]) ** 2 + (P[i * 3 + 1] - C[k * 3 + 1]) ** 2 + (P[i * 3 + 2] - C[k * 3 + 2]) ** 2; M[k]++; } return Array.from({ length: K }, (_, k) => ({ p: V(C[k * 3], C[k * 3 + 1], C[k * 3 + 2]), rms: Math.sqrt(R[k] / Math.max(1, M[k])), n: M[k] })).filter((c) => c.n > 0);
}

// ------------------------------------------------------------------------------------------ light in the crown
class Field { // leaf density on a grid; answers how much light comes from a direction
  constructor(cards, h) { this.h = h; const lo = this.lo = V(1e9, 1e9, 1e9), hi = V(-1e9, -1e9, -1e9); for (const c of cards) { lo.min(c.p); hi.max(c.p); } lo.addScalar(-1.2); hi.addScalar(1.2); const n = this.n = hi.sub(lo).divideScalar(h).ceil().toArray(); this.d = new Float32Array(n[0] * n[1] * n[2]); let mid = V(); for (const c of cards) { mid.add(c.p); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) this.put(c.p.clone().addScaledVector(c.x, a * c.w * .3).addScaledVector(c.y, b * c.h * .3), c.w * c.h / 9); } mid.divideScalar(cards.length); this.k = 1; let s = 0; const D = sphere(48); for (const d of D) s += this.depth(mid, d); this.k = 1.9 / (s / D.length); }
  put(p, v) { const h = this.h, x = (p.x - this.lo.x) / h - .5, y = (p.y - this.lo.y) / h - .5, z = (p.z - this.lo.z) / h - .5, X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), n = this.n; for (let i = 0; i < 8; i++) { const a = X + (i & 1), b = Y + (i >> 1 & 1), c = Z + (i >> 2); if (a < 0 || b < 0 || c < 0 || a >= n[0] || b >= n[1] || c >= n[2]) continue; this.d[a + n[0] * (b + n[1] * c)] += v * (i & 1 ? x - X : 1 - x + X) * (i >> 1 & 1 ? y - Y : 1 - y + Y) * (i >> 2 ? z - Z : 1 - z + Z); } }
  depth(p, d) { const h = this.h, n = this.n; let s = 0; for (let t = h * .6; t < 26; t += h * .9) { const x = Math.floor((p.x + d.x * t - this.lo.x) / h), y = Math.floor((p.y + d.y * t - this.lo.y) / h), z = Math.floor((p.z + d.z * t - this.lo.z) / h); if (x < 0 || y < 0 || z < 0 || x >= n[0] || y >= n[1] || z >= n[2]) { if (t > 3) break; continue; } s += this.d[x + n[0] * (y + n[1] * z)]; } return s * this.k; }
  /** a + b·L fits the light from direction L; sky = share of the sky dome that is seen */
  at(p) { const D = DIRS; let a = 0, sky = 0, sw = 0; const b = V(); for (const d of D) { const t = Math.exp(-this.depth(p, d)); a += t; b.addScaledVector(d, t); const w = d.y > 0 ? .4 + .6 * d.y : .10; sky += t * w; sw += w; } a /= D.length; b.multiplyScalar(3 / D.length); return { a, b, sky: sky / sw }; }
}
const sphere = (n) => Array.from({ length: n }, (_, i) => { const y = 1 - 2 * (i + .5) / n, q = Math.sqrt(1 - y * y), a = i * 2.399963; return V(Math.cos(a) * q, y, Math.sin(a) * q); }), DIRS = sphere(40);

// ------------------------------------------------------------------------------------------ cards
/** One bent card: 3 x 2 points, folded along its middle and curled back. kind = [col, row] of the atlas. */
function cards(list, F, s, r) {
  const G = { P: [], N: [], UV: [], V: [], T: [], I: [] }, c0 = V(...s.mid); for (const c of list) {
    const b = G.P.length / 3, f = c.x.clone().cross(c.y).normalize(), e = .004, u0 = (c.cell % 4) / 4, v0 = (c.cell >> 2) / ROWS, ph = (r() * 255) | 0, flip = r() < .5 ? -1 : 1, grid = c.grid ?? [2, 1];
    for (let j = 0; j <= grid[1]; j++) for (let i = 0; i <= grid[0]; i++) {
      const u = i / grid[0], v = j / grid[1], x = u * 2 - 1, y = v * 2 - 1, q = c.p.clone().addScaledVector(c.x, x * c.w / 2).addScaledVector(c.y, y * c.h / 2).addScaledVector(f, -(x * x * .5 + (grid[1] > 1 ? y * y : 0) * .35 - .25) * c.w * c.bend); if (s.slim) c0.y = q.y - .3; const l = F.at(q), out = q.clone().sub(c0); out.y *= s.flat ?? 1; out.normalize();
      const bl = l.b.length(), n = l.b.clone().divideScalar(bl || 1).multiplyScalar(.8).addScaledVector(out, .45).addScaledVector(f, .3 * Math.sign(f.dot(out) || 1)).addScaledVector(c.x, x * .3).addScaledVector(c.y, y * .25).normalize();
      G.P.push(q.x, q.y, q.z); G.N.push(n.x, n.y, n.z, ph / 127.5 - 1); G.UV.push(u0 + (e + (flip > 0 ? u : 1 - u) * (1 - 2 * e)) / 4, v0 + (e + (1 - v) * (1 - 2 * e)) / ROWS); G.V.push(l.a, bl / 1.5, l.sky, c.gloss ?? 0); G.T.push(...c.tint, 1);
    }
    const w = grid[0] + 1; for (let j = 0; j < grid[1]; j++) for (let i = 0; i < grid[0]; i++) { const a = b + j * w + i; G.I.push(a, a + 1, a + w + 1, a, a + w + 1, a + w); }
  } return G;
}
const mixc = (a, b, t) => a.map((x, i) => lerp(x, b[i], t));
/** Clusters → cards: `per` crossing cards each, turned out from the crown and mostly upright */
function dress(tips, s, r, { per, size, grid }) {
  const c0 = V(...s.mid), out = []; for (const t of tips) { if (s.slim) c0.y = t.p.y - .3; // a slim tree is lit from its axis, not from one middle
    const o = t.p.clone().sub(c0); o.y *= .8; const depth = o.length(); o.normalize(); const D = t.dir.clone().multiplyScalar(.6).addScaledVector(o, .7).normalize(), a0 = r() * 3.14, cell = s.cells(r, t, clamp((t.p.y - s.floor) / (s.top - s.floor), 0, 1), depth), z0 = size * lerp(.82, 1.2, r()) * (t.k ?? 1);
    for (let k = 0; k < per; k++) {
      const swing = a0 + k * Math.PI / per + (r() - .5) * .5, side = Math.abs(D.y) > .92 ? V(1, 0, 0) : V(0, 1, 0), h1 = side.clone().cross(D).normalize(), h2 = D.clone().cross(h1).normalize(); // one card lies across the shoot, the others stand along it
      const f = k === 0 ? D.clone().addScaledVector(rnd(r), .45).normalize() : h1.clone().multiplyScalar(Math.cos(swing)).addScaledVector(h2, Math.sin(swing)).addScaledVector(rnd(r), .3).normalize();
      let up = D.clone().multiplyScalar(k ? .8 : .1).add(V(0, s.up ?? .75, 0)).addScaledVector(rnd(r), .3); up.addScaledVector(f, -up.dot(f)); if (up.lengthSq() < .01) up = h2.clone(); up.normalize(); const x = up.clone().cross(f).normalize();
      const w = z0 * (k ? .92 : 1), tone = lerp(s.tone[0], s.tone[1], r()), ce = Array.isArray(cell) ? cell[k % cell.length] : cell; out.push({ p: t.p.clone().addScaledVector(D, k ? w * .08 : 0), x, y: up, w, h: w, cell: ce, bend: lerp(.18, .42, r()), tint: s.tints ? mixc(lin(s.tints[(r() * s.tints.length) | 0]), [1, 1, 1], r() * .5).map((q) => q * tone) : [tone, tone, tone], grid, gloss: s.gloss ?? 0 });
    }
  } return out;
}
function woodLight(W, F, s) { const n = W.P.length / 3, V4 = []; for (let i = 0; i < n; i++) { const p = V(W.P[i * 3] + W.N[i * 3] * .06, W.P[i * 3 + 1] + W.N[i * 3 + 1] * .06, W.P[i * 3 + 2] + W.N[i * 3 + 2] * .06), l = F.at(p); V4.push(l.a, l.b.length() / 1.5, l.sky, 0); } W.V = V4; return W; }

// ------------------------------------------------------------------------------------------ kinds. Atlas cells: 0-2 flowers, 3-4 jacaranda leaves, 5-6 plane, 7-8 nettle, 9-10 orange, 11-12 olive
const lobes = (r, n, c, R, q, jitter = .16) => Array.from({ length: n }, (_, i) => { const y = 1 - 1.55 * (i + .5) / n, a = i * 2.39996 + r() * .5, s = Math.sqrt(1 - y * y), k = 1 - q + (r() - .5) * jitter; return { c: [c[0] + Math.cos(a) * s * R[0] * k, c[1] + y * R[1] * k, c[2] + Math.sin(a) * s * R[2] * k], r: [R[0] * q * (.9 + .3 * r()), R[1] * q * (.95 + .3 * r()), R[2] * q * (.9 + .3 * r())] }; }).concat([{ c, r: R.map((x) => x * .62) }]);
export const KINDS = {
  jacaranda: { source: true, mid: [0, 5.9, 0], floor: 3.1, top: 10.2, tone: [.88, 1.1], up: .8, near: { clusters: 820, per: 2, size: 1.24 }, midlod: { clusters: 260, per: 2, size: 2.0 }, r: 5.1, cy: 6.7 },
  plane: { h: 15.6, mid: [0, 8.6, 0], floor: 4.7, top: 15.6, fork: 4.4, arms: 5, rise: [.75, 1.15], arm: 3.6, bend: .05, step: .42, pull: 1500, reach: 3.4, kill: .8, trunk: .33, bulge: .06, leafy: 7, spread: .5, tone: [.86, 1.12], tints: ['#ffffff', '#eaf3b8', '#d3eec0'], cells: (r) => [5, 6], near: { clusters: 820, per: 2, size: 1.42 }, midlod: { clusters: 270, per: 2, size: 2.45 }, r: 5.9, cy: 10.2, shape: (r) => lobes(r, 11, [0, 10.1, 0], [5.3, 5.3, 5.3], .42) },
  nettle: { h: 10.8, mid: [0, 6.2, 0], floor: 3.2, top: 10.9, fork: 2.9, arms: 6, rise: [.7, 1.2], arm: 2.5, bend: .04, step: .34, pull: 1400, reach: 2.6, kill: .62, trunk: .20, bulge: .03, leafy: 7, spread: .4, tone: [.86, 1.12], tints: ['#ffffff', '#eef6c4', '#cfeac0'], cells: (r) => [7, 8], near: { clusters: 720, per: 2, size: 1.12 }, midlod: { clusters: 240, per: 2, size: 1.9 }, r: 4.5, cy: 7.1, shape: (r) => lobes(r, 10, [0, 7.0, 0], [4.0, 3.6, 4.0], .45) },
  orange: { bare: [.62, 2.45], h: 4.5, mid: [0, 2.8, 0], floor: 1.7, top: 4.6, fork: 1.5, arms: 5, rise: [.6, 1.2], arm: .8, bend: .05, step: .15, pull: 800, reach: 1.2, kill: .28, trunk: .075, bulge: .02, leafy: 6, spread: .16, tone: [.85, 1.1], cells: (r, t) => r() < .42 ? [10, 9] : [9, 9], gloss: 1, near: { clusters: 520, per: 2, size: .56 }, midlod: { clusters: 170, per: 2, size: .95 }, r: 1.7, cy: 3.1, shape: (r) => lobes(r, 8, [0, 3.1, 0], [1.35, 1.3, 1.35], .5, .06) },
  olive: { h: 5, mid: [0, 3, 0], floor: 1.6, top: 5.1, fork: 1.15, arms: 4, rise: [.55, 1.1], arm: 1.5, bend: .03, step: .2, pull: 800, reach: 1.6, kill: .38, trunk: .22, bulge: .16, leafy: 5, spread: .22, tone: [.88, 1.14], up: .35, cells: () => [11, 12], near: { clusters: 520, per: 2, size: .8 }, midlod: { clusters: 170, per: 2, size: 1.35 }, r: 2.6, cy: 3.4, shape: (r) => lobes(r, 9, [0, 3.35, 0], [2.1, 1.55, 2.0], .44, .3) },
  // new kinds go to the end: the random numbers of a tree depend on its place in this list
  palm: { build: palm },
  pine: { h: 12.2, mid: [0, 8.4, 0], floor: 8.5, top: 12.5, fork: 6.7, arms: 7, rise: [.55, .95], arm: 3.7, bend: -.03, step: .4, pull: 1500, reach: 3.4, kill: .7, bare: [9, 9.1], trunk: .31, bulge: .05, leafy: 6, spread: .42, lift: .02, tone: [.84, 1.12], tints: ['#ffffff', '#f2f3b4', '#cfe6b4'], up: .3, cells: () => [16, 17], near: { clusters: 840, per: 2, size: 1.22 }, midlod: { clusters: 270, per: 2, size: 2.05 }, r: 5.8, cy: 10.5, shape: (r) => lobes(r, 15, [0, 10.15, 0], [5.3, 1.75, 5.2], .34, .22) },
  cypress: { slim: true, mid: [0, 5.5, 0], floor: .5, top: 12.3, tone: [.84, 1.14], tints: ['#ffffff', '#eef0c0', '#cfe6c8'], up: 2.4, cells: () => [18, 19], near: { clusters: 620, per: 2, size: .92 }, midlod: { clusters: 210, per: 2, size: 1.42 }, r: 1.35, cy: 6.2, build: flame },
};
/** Cypress: sprays that stand upright on a slim flame, over one straight stem. */
function flame(variant, r) {
  const hgt = variant ? 11.5 : 12, fat = variant ? 1.0 : .84, prof = (t) => fat * Math.pow(Math.sin(Math.PI * clamp(.13 + t * .87, 0, 1)), .62) * lerp(1.06, .72, t), L = Array.from({ length: 6 }, () => [r() * 6.283, .8 + r() * 1.6, 1 + ((r() * 3) | 0)]);
  const tips = (n) => Array.from({ length: n }, (_, i) => { const t = Math.pow((i + .5) / n, .93), y = lerp(.72, hgt - .42, t), a = i * 2.39996 + r() * .4, bump = 1 + .075 * L.reduce((q, l) => q + Math.sin(a * l[2] + l[0] + y * l[1]), 0), R = prof(t) * bump * lerp(.62, .98, Math.sqrt(r())); return { p: V(Math.cos(a) * R, y, Math.sin(a) * R), dir: V(Math.cos(a), .35, Math.sin(a)).normalize(), k: lerp(1.08, .62, Math.pow(t, 1.6)) }; });
  const wood = (seg, n) => { const W = { P: [], N: [], C: [], I: [] }; tube(W, Array.from({ length: n }, (_, i) => V(Math.sin(i * .9) * .02, -.06 + Math.pow(i / (n - 1), 1.3) * (hgt - 1.4), 0)), Array.from({ length: n }, (_, i) => { const y = Math.pow(i / (n - 1), 1.3) * hgt, x = lerp(.17, .02, y / hgt) + .09 * Math.exp(-y / .25); return (a) => x * (1 + .12 * Math.sin(a * 3) + .07 * Math.sin(a * 5 + y)); }), seg); return W; };
  return { tips, near: wood(10, 14), mid: wood(6, 7) };
}
const flowers = (much) => (r, t, y) => { const g = r() > much * lerp(.72, 1.06, y); return g ? (r() < .6 ? [3, 4] : [2, 4]) : [[0, 1], [1, 2], [0, 2]][(r() * 3) | 0]; };
const STEM = 1.55, stem = (w, seg) => { const W = { P: [...w.P], N: [...w.N], C: [], I: [...w.I] }, y = [-.05, .12, .4, .9, 1.4, 1.72, 1.98, 2.2, 2.5], q = [.46, .37, .31, .28, .28, .30, .345, .345, .2]; tube(W, y.map((h) => V(.04 * h + .02 * Math.sin(h * 2.4), h, -.1 - .045 * h)), q.map((x) => (a) => x * (1 + .08 * Math.sin(a * 3 + 1) + .05 * Math.sin(a * 5))), seg); return { P: Float32Array.from(W.P), N: Float32Array.from(W.N), I: Uint32Array.from(W.I) }; };
let SRC = null; async function source() { // the big source tree, at half size and a little slimmer
  if (SRC) return SRC; await MS.ready; const g = readGltf('jacaranda_tree'), S = [.42, .445, .42], by = (k) => g.find((m) => m.material.endsWith(k)), cx = -.4, cz = -.4; for (const m of g) for (let i = 0; i < m.P.length; i += 3) { m.P[i] = (m.P[i] - cx * 0) * S[0]; m.P[i + 1] *= S[1]; m.P[i + 2] *= S[2]; }
  const L = by('leaves'), l = parts(L.P, L.I), C = new Float64Array(l.count * 4); for (let i = 0; i < l.lab.length; i++) { const k = l.lab[i] * 4; C[k] += L.P[i * 3]; C[k + 1] += L.P[i * 3 + 1]; C[k + 2] += L.P[i * 3 + 2]; C[k + 3]++; } const F = new Float32Array(l.count * 3); for (let k = 0; k < l.count; k++) for (let q = 0; q < 3; q++) F[k * 3 + q] = C[k * 4 + q] / C[k * 4 + 3];
  const B = by('branches'), p = parts(B.P, B.I), cnt = new Uint32Array(p.count); for (let i = 0; i < B.I.length; i += 3) cnt[p.lab[B.I[i]]]++; const I = []; for (let i = 0; i < B.I.length; i += 3) if (cnt[p.lab[B.I[i]]] > 60) I.push(B.I[i], B.I[i + 1], B.I[i + 2]); const br = compact({ ...B, I }), tr = by('trunk'), both = weld({ P: Float32Array.from([...tr.P, ...br.P]), N: Float32Array.from([...tr.N, ...br.N]), I: Uint32Array.from([...tr.I, ...Array.from(br.I, (i) => i + tr.P.length / 3)]) });
  console.log(`source: ${l.count} fronds, wood ${both.I.length / 3} triangles`); { const J = []; for (let i = 0; i < both.I.length; i += 3) if ([0, 1, 2].every((q) => both.P[both.I[i + q] * 3 + 1] > .34)) J.push(both.I[i], both.I[i + 1], both.I[i + 2]); Object.assign(both, compact({ ...both, I: J })); } for (let i = 1; i < both.P.length; i += 3) both.P[i] += STEM; for (let i = 1; i < F.length; i += 3) F[i] += STEM; const up = []; for (let i = 0; i < F.length; i += 3) if (F[i + 1] > 3.3) up.push(F[i], F[i + 1], F[i + 2]); SRC = { F: Float32Array.from(up), wood: both }; return SRC;
}
/** Shrink a mesh to about `tris` triangles. */
export function shrink(m, tris, err = .05) { const [I] = MS.simplify(m.I, m.P, 3, Math.floor(tris) * 3, err, ['LockBorder'].slice(1)); return compact({ ...m, I }); }
/** { wood, leaf } for near and mid of one kind. */
export async function buildTree(kind, variant) {
  const s = { ...KINDS[kind] }, r = rng(4000 + Object.keys(KINDS).indexOf(kind) * 31 + variant * 7), o = {}; let N, tips = {}; if (s.source) {
    const src = await source(), w = stem(shrink(src.wood, 2500, .02), 12), w2 = stem(shrink(src.wood, 480, .2), 7), wp = []; for (let i = 0; i < w.P.length; i += 3) wp.push(V(w.P[i], w.P[i + 1], w.P[i + 2])); s.cells = flowers(variant ? .84 : .97); const turn = variant ? 1 : 0; // second tree: the same one mirrored, with other clusters and more leaves
    for (const k of ['near', 'midlod']) { tips[k] = kmeans(src.F, s[k].clusters, r).map((c) => { let b = null, bd = 1e9; for (const q of wp) { const d = q.distanceToSquared(c.p) + (q.y > c.p.y ? .3 : 0); if (d < bd) { bd = d; b = q; } } const d = c.p.clone().sub(b); return { p: c.p, dir: d.lengthSq() > 1e-4 ? d.normalize() : V(0, 1, 0), k: clamp(.62 + c.rms * (k === 'near' ? .72 : .45), .7, 1.3) }; }); }
    o.near = { wood: { ...w, C: new Array(w.P.length / 3).fill(1) } }; o.mid = { wood: { ...w2, C: new Array(w2.P.length / 3).fill(1) } }; if (turn) for (const g of [o.near.wood, o.mid.wood]) { g.P = g.P.map((x, i) => i % 3 ? x : -x); g.N = g.N.map((x, i) => i % 3 ? x : -x); for (let i = 0; i < g.I.length; i += 3) [g.I[i], g.I[i + 1]] = [g.I[i + 1], g.I[i]]; } if (turn) for (const k in tips) for (const t of tips[k]) { t.p.x *= -1; t.dir.x *= -1; }
  } else if (s.build === flame) { const q = flame(variant, r); tips = { near: q.tips(s.near.clusters), midlod: q.tips(s.midlod.clusters) }; o.near = { wood: q.near }; o.mid = { wood: q.mid };
  } else if (s.build) { const q = s.build(variant, r, { V, tube, Field, rnd, lin }), t = (g) => g.I.length / 3; console.log(kind, variant, `near ${t(q.near.wood)} wood + ${t(q.near.leaf)} leaf, mid ${t(q.mid.wood)} + ${t(q.mid.leaf)}`, q.size); return q;
  } else {
    s.lobes = s.shape(r); s.lean = [(r() - .5) * .06 * s.h, (r() - .5) * .06 * s.h]; N = grow(s, r); const b = s.trunk / .33; tips = { near: tipsOf(N, s, s.near.clusters, r), midlod: tipsOf(N, s, s.midlod.clusters, r) }; if (s.bare) for (const k in tips) tips[k] = tips[k].filter(({ p }) => p.y > s.bare[1] || Math.hypot(p.x, p.z) > s.bare[0]);
    o.near = { wood: woodOf(N, s, { seg: (q) => q > .2 * b ? 10 : q > .09 * b ? 6 : q > .04 * b ? 4 : 3, thin: .017 * Math.sqrt(b), every: 2 }) }; o.mid = { wood: woodOf(N, s, { seg: (q) => q > .2 * b ? 6 : q > .08 * b ? 4 : 3, thin: .05 * b, every: 4 }) };
  }
  const cn = dress(tips.near, s, r, s.near), cm = dress(tips.midlod, s, r, s.midlod), h = s.r > 3 ? .3 : .15, F = new Field(cn, h); // both are lit by the same crown, so they look alike
  o.near.leaf = cards(cn, F, s, r); o.mid.leaf = cards(cm, F, s, r); woodLight(o.near.wood, F, s); woodLight(o.mid.wood, F, s); o.crown = [0, s.cy, 0, s.r]; o.size = [s.r * 2, s.top, s.r * 2];
  const t = (g) => g.I.length / 3; console.log(kind, variant, `near ${t(o.near.wood)} wood + ${t(o.near.leaf)} leaf, mid ${t(o.mid.wood)} + ${t(o.mid.leaf)}`, N ? `${N.length} nodes` : ''); return o;
}
