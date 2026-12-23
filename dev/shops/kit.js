// Scene builder for the shop bakes: collects world-space triangles, materials, lights and images for tracer.js.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
export const rng = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const col = (h) => Array.isArray(h) ? h : (() => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; })();
const V = THREE.Vector3, Q = new THREE.Quaternion(), E = new THREE.Euler(), M4 = THREE.Matrix4, lum = (c) => .2126 * c[0] + .7152 * c[1] + .0722 * c[2];

/** Bevelled box, base at y=0, metric uv (or 0..1 per face with fit). */
export function cbox(w, h, d, b = .004, fit = false) {
  b = Math.min(b, w * .45, h * .45, d * .45); const X = w / 2, Y = h / 2, Z = d / 2, P = [], N = [], U = [], I = [], id = {};
  const F = [[0, 1, 2, 1], [0, 1, 2, -1], [2, 1, 0, -1], [2, 1, 0, 1], [0, 2, 1, -1], [0, 2, 1, 1]], H = [X, Y, Z], ax = ['+z', '-z', '-x', '+x', '-y', '+y'], f3 = [[0, 1, 2, 1, 1], [0, 1, 2, -1, -1], [2, 1, 0, -1, 1], [2, 1, 0, 1, -1], [0, 2, 1, -1, 1], [0, 2, 1, 1, -1]];
  f3.forEach(([u, v, n, s, fu], fi) => { for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = [0, 0, 0], q = [0, 0, 0]; p[u] = a * (H[u] - b); p[v] = c * (H[v] - b); p[n] = s * H[n]; q[n] = s; id[fi + ':' + Math.sign(p[0]) + Math.sign(p[1]) + Math.sign(p[2])] = P.length / 3; P.push(p[0], p[1] + Y, p[2]); N.push(...q); const uu = a * fu; U.push(...(fit ? [(uu + 1) / 2, (c + 1) / 2] : [uu * H[u] + H[u], c * H[v] + H[v]])); } });
  const quad = (a, b_, c, d_) => { const v = (i) => new V(P[i * 3], P[i * 3 + 1] - Y, P[i * 3 + 2]), n = v(b_).sub(v(a)).cross(v(c).sub(v(a))), m = v(a).add(v(b_)).add(v(c)); if (n.dot(m) > 0) I.push(a, b_, c, a, c, d_); else I.push(a, c, b_, a, d_, c); };
  for (let f = 0; f < 6; f++) quad(f * 4, f * 4 + 1, f * 4 + 2, f * 4 + 3);
  const sg = (x, y, z) => '' + x + y + z; const fz = (s) => (s > 0 ? 0 : 1), fx = (s) => (s > 0 ? 3 : 2), fy = (s) => (s > 0 ? 5 : 4);
  for (const s of [-1, 1]) for (const t of [-1, 1]) { quad(id[fx(s) + ':' + sg(s, -1, t)], id[fx(s) + ':' + sg(s, 1, t)], id[fz(t) + ':' + sg(s, 1, t)], id[fz(t) + ':' + sg(s, -1, t)]); quad(id[fy(s) + ':' + sg(-1, s, t)], id[fy(s) + ':' + sg(1, s, t)], id[fz(t) + ':' + sg(1, s, t)], id[fz(t) + ':' + sg(-1, s, t)]); quad(id[fx(s) + ':' + sg(s, t, -1)], id[fx(s) + ':' + sg(s, t, 1)], id[fy(t) + ':' + sg(s, t, 1)], id[fy(t) + ':' + sg(s, t, -1)]); }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { const a = id[fx(x) + ':' + sg(x, y, z)], b_ = id[fy(y) + ':' + sg(x, y, z)], c = id[fz(z) + ':' + sg(x, y, z)]; if (x * y * z > 0) I.push(a, b_, c); else I.push(a, c, b_); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
}
/** Loft of closed rings: rings [{y, rx, rz, x, z, e}] bottom to top; fold(theta, t) scales the radius. Front (+z) is u = .5. */
export function loft(rings, seg = 28, { fold, caps = true, axis } = {}) {
  const P = [], U = [], I = [], n = rings.length; let len = 0; const ys = rings.map((r, i) => { if (i) { const q = rings[i - 1]; len += Math.hypot(r.y - q.y, (r.rx - q.rx), (r.z ?? 0) - (q.z ?? 0)) + 1e-6; } return len; });
  rings.forEach((r, i) => { for (let k = 0; k <= seg; k++) { const a = (k / seg) * Math.PI * 2, s = -Math.sin(a), c = -Math.cos(a), e = 2 / (r.e ?? 2), f = fold ? fold(a, i / (n - 1), i) : 1; P.push((r.x ?? 0) + Math.sign(s) * Math.abs(s) ** e * r.rx * f, r.y, (r.z ?? 0) + Math.sign(c) * Math.abs(c) ** e * r.rz * f); U.push(k / seg, ys[i] / len); if (i && k) { const q = i * (seg + 1) + k, d = q - seg - 1; I.push(d - 1, q, d, d - 1, q - 1, q); } } });
  if (caps) for (const [i, up] of [[0, 0], [n - 1, 1]]) { const r = rings[i], c = P.length / 3; P.push(r.x ?? 0, r.y, r.z ?? 0); U.push(.5, up); for (let k = 0; k <= seg; k++) { const q = (i * (seg + 1) + k) * 3; P.push(P[q], P[q + 1], P[q + 2]); U.push(k / seg, up); if (k) up ? I.push(c, c + k + 1, c + k) : I.push(c, c + k, c + k + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  const N = g.attributes.normal; for (let i = 0; i < n; i++) { const a = i * (seg + 1), b = a + seg, v = new V(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); } if (axis === 'z') g.rotateX(Math.PI / 2); return g;
}
export const uvRect = (g, u0, v0, u1, v1) => { const c = g.clone(), u = c.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u0 + u.getX(i) * (u1 - u0), v0 + u.getY(i) * (v1 - v0)); return c; };
export const lathe = (pts, seg = 20, a = 0, l = Math.PI * 2) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), seg, a, l);

const cache = new Map(), geo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
export const cached = geo; let imgId = 0; const imgs = new Map();
/** Cached canvas texture. */
export function tex(name, w, h, draw) { if (!imgs.has(name)) { const c = new OffscreenCanvas(w, h), g = c.getContext('2d'); draw(g, w, h, rng(name.split('').reduce((a, b) => (a * 31 + b.charCodeAt(0)) | 0, 7))); c._id = imgId++; imgs.set(name, c); } return imgs.get(name); }
const gl = new Map(), loader = new GLTFLoader();
export async function preload(names) { await Promise.all(names.map(async (n) => { if (!gl.has(n)) gl.set(n, (await loader.loadAsync(`/data/assets/models/${n}/${n}.gltf`)).scene); })); }

export class Shop {
  constructor(seed) { this.r = rng(seed); this.pos = []; this.nor = []; this.uv = []; this.mat = []; this.tnt = []; this.flg = []; this.n = 0; this.mats = []; this.key = new Map(); this.lights = []; this.images = []; this.im = new Map(); this.m = new M4(); this.front = false; this.sky = [.36, .33, .29]; this.gnd = [.15, .14, .125]; this.rel = false; this.ev = 0; this.key_ = .2; this.wb = .42; }
  rr(a, b) { return a + (b - a) * this.r(); } ri(a, b) { return Math.floor(this.rr(a, b + 1)); } pick(a) { return a[(this.r() * a.length) | 0]; }
  img(c) { if (!c) return -1; if (!this.im.has(c)) { this.im.set(c, this.images.length); this.images.push(c); } return this.im.get(c); }
  /** Material: colour, roughness, options m metal, map, n normal map, arm, us/vs uv scale, e emission colour, ei strength, t transmission, coat, sheen, tl translucency, fl flags (1 always emits, 2 emission * colour, 4 emitter only), ns shadowless */
  M(c, r = .6, o = {}) {
    const k = JSON.stringify([c, r, { ...o, map: o.map && this.img(o.map), n: o.n && this.img(o.n), arm: o.arm && this.img(o.arm) }]); if (this.key.has(k)) return this.key.get(k); const i = this.mats.length, s = o.us ?? 1;
    this.mats.push({ c: col(c), rough: r, e: o.e ? col(o.e).map((v) => v * (o.ei ?? 1)) : [0, 0, 0], metal: o.m ?? 0, trans: o.t ?? 0, coat: o.coat ?? 0, map: this.img(o.map), nmap: this.img(o.n), arm: this.img(o.arm), us: s, vs: o.vs ?? s, flags: o.fl ?? 0, sheen: o.sheen ?? 0, ns: o.nstr ?? 1, tl: o.tl ?? 0, noShadow: o.noShadow ?? (o.t > 0) }); this.key.set(k, i); return i;
  }
  at(x, y, z, ry, f, s = 1, rx = 0, rz = 0) { const o = this.m; this.m = o.clone().multiply(new M4().compose(new V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), Array.isArray(s) ? new V(...s) : new V(s, s, s))); f(); this.m = o; return this; }
  put(g, mat, x = 0, y = 0, z = 0, o = {}) {
    let a = g.userData.flat; if (!a) { const q = g.index ? g.toNonIndexed() : g; if (!q.attributes.normal) q.computeVertexNormals(); a = g.userData.flat = [q.attributes.position.array, q.attributes.normal.array, q.attributes.uv?.array ?? new Float32Array(q.attributes.position.count * 2)]; }
    const s = o.s ?? 1, m = new M4().compose(new V(x, y, z), Q.setFromEuler(E.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, 'YXZ')), new V(s * (o.sx ?? 1), s * (o.sy ?? 1), s * (o.sz ?? 1))).premultiply(this.m), e = m.elements, nm = new THREE.Matrix3().getNormalMatrix(m).elements, [p, n, u] = a, c = p.length / 3, P = new Float32Array(p.length), N = new Float32Array(p.length);
    for (let i = 0; i < p.length; i += 3) { const X = p[i], Y = p[i + 1], Z = p[i + 2], A = n[i], B = n[i + 1], C = n[i + 2]; P[i] = e[0] * X + e[4] * Y + e[8] * Z + e[12]; P[i + 1] = e[1] * X + e[5] * Y + e[9] * Z + e[13]; P[i + 2] = e[2] * X + e[6] * Y + e[10] * Z + e[14]; N[i] = nm[0] * A + nm[3] * B + nm[6] * C; N[i + 1] = nm[1] * A + nm[4] * B + nm[7] * C; N[i + 2] = nm[2] * A + nm[5] * B + nm[8] * C; }
    const t = c / 3, ti = o.tint ? col(o.tint) : [1, 1, 1], f = (v) => Math.min(255, Math.round(Math.sqrt(v / 2) * 255)); this.pos.push(P); this.nor.push(N); this.uv.push(u); this.mat.push(new Uint32Array(t).fill(mat)); this.tnt.push(new Uint32Array(t).fill((f(ti[0]) | f(ti[1]) << 8 | f(ti[2]) << 16 | 255 << 24) >>> 0)); this.flg.push(new Uint32Array(t).fill((this.front ? 1 : 2) | (this.mats[mat].noShadow || o.ns ? 4 : 0))); this.n += t; return this;
  }
  box(w, h, d, m, x = 0, y = 0, z = 0, o = {}) { const b = o.b ?? Math.min(.004, w / 6, h / 6, d / 6), k = [w, h, d, b, o.fit].map((v) => typeof v === 'number' ? v.toFixed(4) : v).join(); return this.put(geo('b' + k, () => cbox(w, h, d, b, o.fit)), m, x, y, z, o); }
  cyl(r1, r0, h, m, x = 0, y = 0, z = 0, o = {}) { const b = Math.min(o.b ?? .003, h / 4, Math.max(r0, r1) / 4), sg = o.seg ?? 20, k = `c${r1.toFixed(4)},${r0.toFixed(4)},${h.toFixed(4)},${sg},${b}`; return this.put(geo(k, () => { const p = [[1e-5, 0], [Math.max(r0 - b, 1e-5), 0], [r0, b], [r1, h - b], [Math.max(r1 - b, 1e-5), h], [1e-5, h]], q = []; p.forEach((v, i) => { q.push(v); }); return hard(q, sg); }), m, x, y, z, o); }
  lat(key, pts, m, x = 0, y = 0, z = 0, o = {}) { return this.put(geo('l' + key, () => lathe(typeof pts === 'function' ? pts() : pts, o.seg ?? 20)), m, x, y, z, o); }
  sph(r, m, x = 0, y = 0, z = 0, o = {}) { return this.put(geo('sph' + (o.seg ?? 16), () => new THREE.SphereGeometry(1, o.seg ?? 16, Math.round((o.seg ?? 16) * .7))), m, x, y, z, { ...o, s: r }); }
  quad(w, h, m, x = 0, y = 0, z = 0, o = {}) { return this.put(geo('q', () => new THREE.PlaneGeometry(1, 1)), m, x, y, z, { ...o, sx: w, sy: h }); }
  tube(pts, r, m, o = {}) { return this.put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new V(...p)), !!o.closed), o.n ?? pts.length * 5, r, o.seg ?? 8, !!o.closed), m, 0, 0, 0, o); }
  ext(key, pts, d, m, x = 0, y = 0, z = 0, o = {}) { return this.put(geo('e' + key, () => { const s = pts instanceof THREE.Shape ? pts : new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1]))), b = o.b ?? .004; const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelSize: b, bevelThickness: b, bevelSegments: o.bs ?? 2, curveSegments: 10 }); g.translate(0, 0, b); return g; }), m, x, y, z, o); }
  gltf(name, x, y, z, o = {}) { // o.nodes: name filter, o.home: move the node to the origin
    const root = gl.get(name), s = o.s ?? 1; root.updateMatrixWorld(true); this.at(x, y, z, o.ry ?? 0, () => root.traverse((k) => {
      if (!k.isMesh) return; let q = k; const nm = k.name + '|' + (k.parent?.name ?? ''); if (o.nodes && !nm.includes(o.nodes)) return; const mt = k.material, im = (t) => { const i = t?.image; return i; };
      const w = k.matrixWorld.clone(); if (o.home) { const t = new V().setFromMatrixPosition(w); w.premultiply(new M4().makeTranslation(-t.x, -t.y, -t.z)); }
      const g = k.geometry; if (!g.userData.fl2) { const c = g.index ? g.toNonIndexed() : g.clone(); const u = c.attributes.uv; if (u) { const a = new Float32Array(u.count * 2); for (let i = 0; i < u.count; i++) { a[i * 2] = u.getX(i); a[i * 2 + 1] = 1 - u.getY(i); } c.setAttribute('uv', new THREE.BufferAttribute(a, 2)); } const N = c.attributes.normal, pp = c.attributes.position, A = new Float32Array(N.count * 3), B = new Float32Array(N.count * 3); for (let i = 0; i < N.count; i++) { A[i * 3] = N.getX(i); A[i * 3 + 1] = N.getY(i); A[i * 3 + 2] = N.getZ(i); B[i * 3] = pp.getX(i); B[i * 3 + 1] = pp.getY(i); B[i * 3 + 2] = pp.getZ(i); } const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.BufferAttribute(B, 3)); f.setAttribute('normal', new THREE.BufferAttribute(A, 3)); if (u) f.setAttribute('uv', c.attributes.uv); g.userData.fl2 = f; }
      const glass = /glass/.test(mt.name) && name.startsWith('wine'); const c = [mt.color.r, mt.color.g, mt.color.b];
      const mi = glass ? this.M(o.glass ?? (/orange/.test(mt.name) ? '#2a1405' : /green/.test(mt.name) ? '#14240f' : /yellow/.test(mt.name) ? '#5a5a20' : '#b9c4b4'), .06, { t: .4 }) : this.M(c, mt.roughness, { m: mt.metalness, map: im(mt.map), n: im(mt.normalMap), arm: im(mt.roughnessMap), tl: /leaves/.test(mt.name) ? .3 : 0, ...(o.mat ?? {}) });
      const old = this.m; this.m = old.clone().multiply(w); this.put(g.userData.fl2, mi, 0, 0, 0, { tint: o.tint }); this.m = old;
    }), s, o.rx ?? 0, o.rz ?? 0); return this;
  }
  // lights; power P: irradiance P / d^2
  L(l) { l.rel = this.rel; this.lights.push(l); } w(x, y, z) { return new V(x, y, z).applyMatrix4(this.m).toArray(); } dir(x, y, z) { return new V(x, y, z).transformDirection(this.m).toArray(); }
  sphL(x, y, z, r, c, P) { const k = col(c), l = lum(k), L = k.map((v) => v / l * P / (Math.PI * r * r)); this.L({ t: 1, p: this.w(x, y, z), u: [0, 0, 0], v: [0, 0, 0], n: [0, 0, 1], r, c0: 0, c1: 0, L, pw: P }); }
  rectL(x, y, z, w, h, n, up, c, P) { const N = new V(...n).normalize(), u = new V(...up).cross(N).normalize(), v = N.clone().cross(u), k = col(c), l = lum(k), L = k.map((q) => q / l * P / (w * h)); this.L({ t: 0, p: this.w(x, y, z), u: this.dir(...u.toArray()).map((q) => q * w / 2), v: this.dir(...v.toArray()).map((q) => q * h / 2), n: this.dir(...N.toArray()), r: Math.max(w, h) / 2, c0: 0, c1: 0, L, pw: P }); }
  spotL(x, y, z, tx, ty, tz, deg, c, P, r = .03, soft = .35) { const a = this.w(x, y, z), b = this.w(tx, ty, tz), n = new V(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize().toArray(), k = col(c), l = lum(k), L = k.map((q) => q / l * P / (Math.PI * r * r)); this.L({ t: 2, p: a, u: [0, 0, 0], v: [0, 0, 0], n, r, c0: Math.cos(deg * Math.PI / 360), c1: Math.cos(deg * Math.PI / 360 * (1 - soft)), L, pw: P }); }
  data() { const cat = (l, T) => { const o = new T(l.reduce((s, a) => s + a.length, 0)); let i = 0; for (const a of l) { o.set(a, i); i += a.length; } return o; }; return { pos: cat(this.pos, Float32Array), nor: cat(this.nor, Float32Array), uv: cat(this.uv, Float32Array), mat: cat(this.mat, Uint32Array), tint: cat(this.tnt, Uint32Array), flag: cat(this.flg, Uint32Array), mats: this.mats, lights: this.lights, images: this.images, sky: this.sky, gnd: this.gnd }; }
}
/** Lathe with hard edges between straight runs (duplicated points). */
export function hard(pts, seg = 20, a0 = 0, al = Math.PI * 2) {
  const P = [], N = [], U = [], I = [], tot = pts.reduce((s, p, i) => s + (i ? Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0); let l = 0;
  for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9, nx = (b[1] - a[1]) / d, ny = -(b[0] - a[0]) / d, s = P.length / 3; for (let k = 0; k <= seg; k++) { const t = a0 + k / seg * al, c = Math.sin(t), z = Math.cos(t); P.push(a[0] * c, a[1], a[0] * z, b[0] * c, b[1], b[0] * z); N.push(nx * c, ny, nx * z, nx * c, ny, nx * z); U.push(k / seg, l / tot, k / seg, (l + d) / tot); if (k) { const q = s + k * 2; I.push(q - 2, q, q - 1, q - 1, q, q + 1); } } l += d; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
}
