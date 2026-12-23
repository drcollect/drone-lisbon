// Street furniture of Lisbon. Every factory returns one merged, non-indexed geometry (position, normal, color).
// Things stand on y = 0 and face -z. Wall things (lampWall, awning, laundry, balcony) have their origin on the wall and reach toward -z.
// Glass is opaque and pale: the colours carry it. Single-sided materials are fine, thin cloth and bars have both faces.
import * as THREE from 'three';
import { box, lathe, merge, place, tint } from './kit.js';
import { rng, lerp } from '../util.js';

// Bulb positions [x, y, z] in the model's own space
export const LAMP_POST_LIGHT = [0, 3.58, 0];
export const LAMP_WALL_LIGHT = [0, .33, -.58];
export const LAMP_MODERN_LIGHT = [0, 7.86, -1.75];
// Chairs at the café tables: [x, z, rotation.y]. A person from makeSeated() goes at exactly this place.
export const CAFE_TABLE_SEATS = [[-.72, .05, -Math.PI / 2 - .1], [.70, -.12, Math.PI / 2 - .2]];
export const CAFE_SET_SEATS = [[0, .82, 0], [0, -.82, Math.PI], [-.82, 0, -Math.PI / 2], [.82, 0, Math.PI / 2]];

const GREEN = '#2b5c46', IRON = '#353b3c', STEEL = '#9aa1a4', STONE = '#d8d0bf', GLASS = '#fff0c2';
const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);
const col = (c, k = 1) => new THREE.Color(c).multiplyScalar(k);

// ---------------------------------------------------------------------------------------------- small parts

/** Join, and drop triangles that cost but never show: those without area and those lying face down on the ground. */
function join(...list) {
  const g = merge(...list), p = g.attributes.position, keep = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a);
    const down = [0, 1, 2].every((k) => Math.abs(p.getY(i + k)) < 1e-3) && b.clone().cross(c).y < 0;
    if (!down && b.cross(c).lengthSq() > 1e-14) keep.push(i, i + 1, i + 2);
  }
  const o = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'color']) {
    const s = g.attributes[k].array, d = new Float32Array(keep.length * 3);
    keep.forEach((q, i) => { d[i * 3] = s[q * 3]; d[i * 3 + 1] = s[q * 3 + 1]; d[i * 3 + 2] = s[q * 3 + 2]; });
    o.setAttribute(k, new THREE.BufferAttribute(d, 3));
  }
  o.computeBoundingBox(); o.computeBoundingSphere(); return o;
}
/** Hard edges: one normal per face. */
const flat = (g) => { g.deleteAttribute('normal'); g.computeVertexNormals(); return g; };
/** Flat polygon (fan), counter-clockwise seen from its front. both = also the back. cols = one colour per corner. */
function poly(pts, color, both = false, cols = null) {
  const p = [], c = [], t = (i, j, k) => { for (const q of [i, j, k]) { p.push(...pts[q]); const x = cols ? cols[q] : col(color); c.push(x.r, x.g, x.b); } };
  for (let i = 1; i < pts.length - 1; i++) { t(0, i, i + 1); if (both) t(0, i + 1, i); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.computeVertexNormals();
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(c), 3)); return g;
}
/** Open tube through a list of points, 2 * seg triangles per span. r = number or (t) => radius. squash flattens it sideways. */
function pipe(pts, r, color, seg = 4, closed = false) {
  const P = pts.map(V), n = P.length, R = typeof r === 'function' ? r : () => r, rows = []; let x = null;
  for (let i = 0; i < n; i++) {
    const a = P[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = P[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], d = b.clone().sub(a).normalize();
    if (!x) x = Math.abs(d.y) > .7 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    x = x.clone().addScaledVector(d, -x.dot(d)).normalize(); const z = x.clone().cross(d), rr = R(i / (n - 1));
    rows.push(Array.from({ length: seg }, (_, k) => { const q = (k + .5) / seg * Math.PI * 2, o = x.clone().multiplyScalar(Math.cos(q)).addScaledVector(z, Math.sin(q)); return [P[i].clone().addScaledVector(o, rr), o]; }));
  }
  const p = [], m = [], put = (v) => { p.push(...v[0].toArray()); m.push(...v[1].toArray()); };
  for (let i = 0; i < (closed ? n : n - 1); i++) for (let k = 0; k < seg; k++) { const l = (k + 1) % seg, A = rows[i], B = rows[(i + 1) % n]; [A[k], B[k], B[l], A[k], B[l], A[l]].forEach(put); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(m), 3));
  return tint(g, color);
}
const rod = (a, b, r, color, seg = 4) => pipe([a, b], r, color, seg);
/** Four-sided turned shape with hard faces, sides square to the axes. pts = [[half width, y], ...] */
const square = (pts, color, x = 0, y = 0, z = 0) => place(flat(lathe(pts.map((p) => [p[0] * Math.SQRT2, p[1]]), color, 4)), x, y, z, [0, Math.PI / 4, 0]);
const disc = (r, y, color, seg = 10, x = 0, z = 0) => poly(Array.from({ length: seg }, (_, k) => { const a = -k / seg * Math.PI * 2; return [x + Math.cos(a) * r, y, z + Math.sin(a) * r]; }), color);
/** Darken toward the bottom / brighten toward the top: k(y) multiplies the colour. */
function shade(g, k) { const p = g.attributes.position, c = g.attributes.color; for (let i = 0; i < p.count; i++) { const q = k(p.getY(i), p.getX(i), p.getZ(i)); c.setXYZ(i, c.getX(i) * q, c.getY(i) * q, c.getZ(i) * q); } return g; }
/** Soft cloth: a grid of points at(u, v) → [x, y, z] with smooth normals, both faces. 4 * nu * nv triangles. */
function cloth(at, nu, nv, color, k = () => 1) {
  const e = .02, N = (u, v) => { const a = V(at(u + e, v)).sub(V(at(u - e, v))), b = V(at(u, v + e)).sub(V(at(u, v - e))); return a.cross(b).normalize(); }, p = [], n = [], c = [], C = col(color);
  const put = (u, v, s) => { p.push(...at(u, v)); const q = N(u, v).multiplyScalar(s); n.push(q.x, q.y, q.z); const w = k(u, v); c.push(C.r * w, C.g * w, C.b * w); };
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = [i / nu, j / nv], b = [(i + 1) / nu, j / nv], d = [(i + 1) / nu, (j + 1) / nv], f = [i / nu, (j + 1) / nv];
    for (const q of [a, b, d, a, d, f]) put(...q, 1); for (const q of [a, d, b, a, f, d]) put(...q, -1);
  }
  const g = new THREE.BufferGeometry(); [['position', p], ['normal', n], ['color', c]].forEach(([name, q]) => g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(q), 3))); return g;
}

// ---------------------------------------------------------------------------------------------- lamps

/** Square glass lantern, tapering downward, base at y = 0, 0.80 m high with its finial. 86 triangles. */
function lantern(color, x, y, z, s = 1) {
  const a = .115, b = .185, h = .40, w = .012, g = [];
  g.push(square([[.045, 0], [a + .015, .045]], color), square([[a, .045], [b, .045 + h]], GLASS));
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.push(rod([i * a, .045, j * a], [i * b, .045 + h, j * b], w, color, 3));
  g.push(square([[b + .005, .44], [b + .035, .455], [b + .02, .48], [.105, .585], [.07, .60], [.075, .655], [.02, .70]], color), lathe([[.012, .69], [.032, .735], [0, .80]], color, 5));
  return place(join(shade(g[1], (q) => lerp(.8, 1.15, q / .5)), g[0], g.slice(2)), x, y, z, [0, 0, 0], s);
}

export function lampPost() {
  const post = lathe([[.25, 0], [.25, .10], [.175, .17], [.165, .52], [.20, .58], [.115, .68], [.085, .88], [.105, .96], [.045, 2.86], [.082, 2.95], [.05, 3.04], [.05, 3.33]], GREEN, 8);
  const g = [shade(post, (y) => lerp(.72, 1.1, Math.min(1, y / 1.2))), lantern(GREEN, 0, 3.30, 0, 1.13)];
  g.push(rod([-.34, 2.80, 0], [.34, 2.80, 0], .016, GREEN, 4));
  for (const m of [-1, 1]) { g.push(pipe([[m * .04, 3.02, 0], [m * .17, 3.10, 0], [m * .16, 3.24, 0], [m * .11, 3.34, 0]], .013, GREEN, 3), lathe([[0, -.03], [.026, 0], [0, .03]], GREEN, 4, m * .35, 2.80, 0)); }
  return join(g);
}

export function lampWall() {
  const c = IRON, g = [box(.10, .52, .025, c, 0, -.36, -.0125), rod([0, 0, 0], [0, 0, -.70], .017, c, 4)];
  const spiral = (z, y, r, a0, turn, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = a0 + turn * t, q = r * (1 - .72 * t); return [0, y + Math.sin(a) * q, z + Math.cos(a) * q]; });
  // big scroll from the foot of the plate up to the arm, ending in a curl
  g.push(pipe([[0, -.32, -.02], [0, -.30, -.16], [0, -.20, -.31], [0, -.07, -.40], ...spiral(-.50, -.095, .10, .3, -4.4, 5)], (t) => .015 - .006 * t, c, 3));
  g.push(pipe(spiral(-.10, -.10, .085, 1.2, 4.2, 3), .010, c, 3), lantern(c, 0, .02, -.58, .98));
  return join(g);
}

export function lampModern() {
  const c = '#6f777b', g = [lathe([[.15, 0], [.15, .5], [.085, .56], [.055, 7.2]], c, 8)];
  g.push(pipe([[0, 7.15, 0], [0, 7.72, -.08], [0, 7.95, -.5], [0, 7.97, -1.55]], (t) => .052 - .014 * t, c, 6));
  g.push(place(flat(lathe([[.10, 0], [.15, .05], [.10, .11], [0, .13]], '#596064', 4)), 0, 7.90, -1.7, [0, Math.PI / 4, 0], [1, 1, 1]), poly([[-.09, 7.895, -1.62], [.09, 7.895, -1.62], [.09, 7.895, -1.79], [-.09, 7.895, -1.79]].reverse(), '#fff6dd'));
  const head = g[2]; head.translate(0, 0, 1.7); head.scale(1, 1, 2.1); head.translate(0, 0, -1.7);
  return join(g);
}

// ---------------------------------------------------------------------------------------------- small furniture

export function bench() {
  const wood = ['#8d4024', '#7d3820', '#984a2b'], g = [], W = 1.75;
  for (let i = 0; i < 4; i++) g.push(box(W, .034, .098, wood[i % 3], 0, .43 + (i === 0 ? -.008 : 0) - i * .006, -.20 + i * .115, [i === 0 ? -.12 : 0, 0, 0]));
  for (let i = 0; i < 3; i++) g.push(place(box(W, .098, .032, wood[(i + 1) % 3]), 0, .56 + i * .125, .245 + i * .036, [.28, 0, 0]));
  for (const m of [-1, 1]) {
    const x = m * (W / 2 - .16);
    g.push(pipe([[x, 0, -.25], [x, .20, -.16], [x, .415, -.20]], .021, IRON, 3), pipe([[x, 0, .30], [x, .41, .19], [x, .90, .345]], .021, IRON, 3), rod([x, .405, -.24], [x, .39, .22], .02, IRON, 3));
  }
  return join(g);
}

export function bin() {
  const c = '#36694f', g = [lathe([[.19, 0], [.205, .10], [.235, .79]], c, 10), lathe([[.262, .765], [.25, .86], [0, .93]], '#2a5441', 10)];
  g.push(poly([[-.11, .60, -.232], [-.11, .70, -.236], [.11, .70, -.236], [.11, .60, -.232]], '#0d1210'), poly([[-.125, .705, -.232], [-.125, .73, -.285], [.125, .73, -.285], [.125, .705, -.232]], c, true));
  return join(shade(g[0], (y) => lerp(.7, 1.05, y)), g.slice(1));
}

export function postBox() {
  const red = '#d8262f', g = [lathe([[.235, 0], [.235, .10], [.20, .13]], '#2a1c1c', 10), lathe([[.20, .13], [.20, 1.20], [.245, 1.24], [.245, 1.30], [.17, 1.40], [0, 1.45]], red, 10)];
  g.push(poly([[-.085, 1.04, -.2], [-.085, 1.075, -.2], [.085, 1.075, -.2], [.085, 1.04, -.2]], '#160a0a'), poly([[-.11, 1.085, -.19], [-.10, 1.07, -.245], [.10, 1.07, -.245], [.11, 1.085, -.19]], '#a01820', true));
  g.push(poly([[-.07, .76, -.202], [-.07, .94, -.202], [.07, .94, -.202], [.07, .76, -.202]], '#efe7d2'), poly([[-.09, .34, -.2005], [-.09, .69, -.2005], [.09, .69, -.2005], [.09, .34, -.2005]], '#ab1a24'));
  return join(shade(g[1], (y) => lerp(.82, 1.08, y / 1.4)), g[0], g.slice(2));
}

export function bollard() {
  return join(shade(lathe([[.095, 0], [.06, .14], [.052, .64], [.08, .70], [.055, .79], [0, .82]], '#3a4642', 6), (y) => lerp(.75, 1.15, y)));
}

export function bikeStand() {
  const arc = Array.from({ length: 6 }, (_, i) => { const a = Math.PI * i / 5; return [-Math.cos(a) * .36, .52 + Math.sin(a) * .28, 0]; });
  return join(pipe([[-.36, 0, 0], ...arc, [.36, 0, 0]], .025, STEEL, 5), disc(.075, .008, STEEL, 6, -.36), disc(.075, .008, STEEL, 6, .36));
}

export function planter() {
  const r = rng(5), g = [flat(lathe([[.30, 0], [.40, .42], [.46, .44], [.46, .50], [.40, .50], [.39, .45]], '#c4b8a2', 8)), disc(.40, .455, '#4a3626', 8)];
  // shrub: a dark core covered with single leaves that lift off it; all normals point outward, so it shades as one soft mass
  const p = [], n = [], c = [], O = [0, .86, 0], leaf = ['#5b8a42', '#6f9f4e', '#4a7638', '#8ab35c'].map((q) => col(q)), put = (v, q, k) => { const m = V([v[0] - O[0], (v[1] - O[1]) * 1.1 + .06, v[2]]).normalize(); p.push(...v); n.push(m.x, m.y, m.z); c.push(q.r * k, q.g * k, q.b * k); };
  const ico = new THREE.IcosahedronGeometry(1, 0).attributes.position; for (let i = 0; i < ico.count; i++) put([ico.getX(i) * .37, O[1] + ico.getY(i) * .37, ico.getZ(i) * .37], leaf[2], lerp(.3, .6, ico.getY(i) * .5 + .5));
  const N = 94; for (let i = 0; i < N; i++) {
    const y = 1 - 1.72 * (i + .5) / N, a = i * 2.39996, q = Math.sqrt(1 - y * y), d = V([Math.cos(a) * q, y, Math.sin(a) * q]), u = V([r() - .5, r() - .2, r() - .5]).cross(d).normalize(), t = u.clone().cross(d).normalize();
    const R = .37 + .07 * r(), L = .13 + .06 * r(), w = .062, k = lerp(.55, 1.05, y * .5 + .5) * (.85 + .3 * r()), C = leaf[Math.floor(r() * 4)], o = V(O);
    const at = (x, z, h) => o.clone().addScaledVector(d, R + h).addScaledVector(u, x).addScaledVector(t, z).toArray();
    put(at(-w, 0, -.03), C, k * .75); const A = [at(w, 0, -.03), at(0, L, .055)], f = V(at(w, 0, -.03)).sub(V(at(-w, 0, -.03))).cross(V(at(0, L, .055)).sub(V(at(-w, 0, -.03)))).dot(d); if (f < 0) A.reverse(); A.forEach((v) => put(v, C, k));
  }
  const s = new THREE.BufferGeometry(); [['position', p], ['normal', n], ['color', c]].forEach(([k, q]) => s.setAttribute(k, new THREE.BufferAttribute(new Float32Array(q), 3))); g.push(s);
  return join(g);
}

export function trafficLight() {
  const c = '#49524e', k = '#262b2c', g = [lathe([[.11, 0], [.11, .30], [.055, .36], [.05, 3.35]], c, 6), box(.27, .86, .17, k, 0, 2.55, -.13), rod([0, 2.72, 0], [0, 2.72, -.10], .025, c, 3), rod([0, 3.24, 0], [0, 3.24, -.10], .025, c, 3)];
  [['#ff3a24', 3.27], ['#ffb021', 2.985], ['#2fe07a', 2.70]].forEach(([q, y], i) => {
    const ring = Array.from({ length: 8 }, (_, n) => { const a = n / 8 * Math.PI * 2; return [Math.cos(a) * .088, y + Math.sin(a) * .088, -.217]; });
    g.push(poly(ring.slice().reverse(), col(q, .16)));
    const hood = [30, 70, 110, 150].map((a) => [Math.cos(a / 57.3) * .105, y + Math.sin(a / 57.3) * .105]); // visor
    for (let n = 0; n < 3; n++) g.push(poly([[...hood[n], -.215], [...hood[n + 1], -.215], [hood[n + 1][0], hood[n + 1][1] - .01, -.35], [hood[n][0], hood[n][1] - .01, -.35]], k, true));
  });
  g.push(box(.20, .20, .10, k, 0, 1.0, -.09), poly([[-.05, 1.05, -.142], [-.05, 1.15, -.142], [.05, 1.15, -.142], [.05, 1.05, -.142]], '#e8b53a')); // push button
  return join(g);
}

export function busStop() {
  const c = '#4b5357', g = [], W = 3.9, D = 1.35, H = 2.45;
  g.push(place(box(W + .3, .09, D + .35, '#d7dbd9'), 0, H, -.08, [-.03, 0, 0]), box(W + .32, .05, .04, '#e0a92e', 0, H - .03, -D / 2 - .27));
  for (const x of [-W / 2, 0, W / 2]) g.push(place(rod([0, 0, 0], [0, H + .02, 0], .042, c, 4), x, 0, D / 2));
  for (const x of [-W / 2, W / 2]) g.push(rod([x, 0, -D / 2 + .05], [x, H, -D / 2 + .05], .036, c, 4));
  const pane = (a, b, y0, y1) => { // sheet of glass with a sky-coloured gradient and a slanted reflection
    const lo = col('#7f9ca0'), hi = col('#cfe2e6'), p = (t, y) => [lerp(a[0], b[0], t), y, lerp(a[1], b[1], t)], e = (t, y, o) => { const q = p(t, y), n = [b[1] - a[1], a[0] - b[0]], l = Math.hypot(...n); return [q[0] + n[0] / l * o, q[1], q[2] + n[1] / l * o]; };
    const r = [poly([p(0, y0), p(0, y1), p(1, y1), p(1, y0)], null, true, [lo, hi, hi, lo])];
    for (const o of [.004, -.004]) { const q = [e(.25, y0, o), e(.62, y1, o), e(.8, y1, o), e(.43, y0, o)]; r.push(poly(o * 1 > 0 ? q.slice().reverse() : q, '#e2eef0')); }
    return r;
  };
  g.push(pane([-W / 2 + .05, D / 2], [-.05, D / 2], .25, 2.2), pane([.05, D / 2], [W / 2 - .05, D / 2], .25, 2.2), pane([W / 2, -D / 2 + .12], [W / 2, D / 2 - .06], .25, 2.2));
  // light box with an abstract poster on the other end
  g.push(box(.14, 1.95, D - .2, c, -W / 2, .25, .02));
  for (const s of [-1, 1]) { const x = -W / 2 + s * .072, z0 = -D / 2 + .2, z1 = D / 2 - .16, q = (y0, y1, k) => { const f = [[x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1]]; return poly(s > 0 ? f : f.reverse(), k); }; g.push(q(.36, 1.0, '#e6b84a'), q(1.0, 1.6, '#d8684a'), q(1.6, 2.1, '#2f7f8f')); }
  for (let i = 0; i < 3; i++) g.push(box(2.3, .03, .10, '#8d4a2b', .25, .46, D / 2 - .42 + i * .12)); // seat
  for (const x of [-.7, 1.2]) g.push(rod([x, 0, D / 2 - .3], [x, .46, D / 2 - .3], .03, c, 4));
  return join(g);
}

// ---------------------------------------------------------------------------------------------- cafés

/** Bent-tube terrace chair with a pressed-metal seat and back; the arms run round behind. 0.45 m seat, faces -z. */
function chair(metal, sheet) {
  const w = .255, g = [], arm = [[-w - .01, 0, -.23], [-w, .62, -.20], [-w, .685, -.10], [-w, .70, .12], [-.17, .775, .245], [.17, .775, .245], [w, .70, .12], [w, .685, -.10], [w, .62, -.20], [w + .01, 0, -.23]];
  g.push(pipe(arm, .0135, metal, 3));
  for (const m of [-1, 1]) g.push(rod([m * (w - .01), .70, .13], [m * (w + .01), 0, .24], .0135, metal, 3));
  g.push(square([[.215, .425], [.225, .452], [0, .440]], sheet, 0, 0, -.01));
  g.push(cloth((u, v) => { const a = lerp(-.95, .95, u); return [Math.sin(a) * .245, lerp(.53, .80, v) + (v > .5 ? .02 * Math.cos(a) : 0), .035 + Math.cos(a) * .20 + v * .035]; }, 3, 1, sheet));
  return join(g);
}
const cup = (x, y, z) => [disc(.062, y + .006, '#f3f0e8', 6, x, z), lathe([[.022, .006], [.036, .055]], '#f7f4ec', 5, x, y, z), disc(.031, y + .046, '#3b2114', 5, x, z)];
function tableTop(r, y, top, metal) {
  return [lathe([[0, y - .028], [r - .01, y - .028], [r, y - .014], [r - .006, y], [0, y]], top, 12), pipe([[0, .03, 0], [0, y - .02, 0]], .026, metal, 5),
    ...[0, 1, 2].map((k) => { const a = k * 2.094 + .4; return pipe([[0, .10, 0], [Math.cos(a) * .16, .07, Math.sin(a) * .16], [Math.cos(a) * .27, .012, Math.sin(a) * .27]], .018, metal, 3); })];
}
const seats = (list, metal, sheet) => list.map(([x, z, a]) => place(chair(metal, sheet), x, 0, z, [0, a, 0]));

export function cafeTable(sheet = '#b9bfc0') {
  return join(tableTop(.33, .72, '#e9e4da', IRON), cup(-.13, .72, .03), cup(.12, .72, -.06), box(.075, .10, .05, '#c9382f', .02, .72, .16), seats(CAFE_TABLE_SEATS, '#a7adaf', sheet));
}

export function cafeSet(fabric = '#efe6d2') {
  const g = [tableTop(.42, .72, '#e9e4da', IRON), cup(-.2, .72, .10), cup(.18, .72, .14), rod([0, .02, 0], [0, 2.66, 0], .022, '#cfc8b8', 5), seats(CAFE_SET_SEATS, '#8c9496', '#a9342e')];
  const n = 8, R = 1.42, C = [col(fabric), col(fabric, .86)], at = (k, r, y) => [Math.cos((k + .5) / n * 6.2832) * r, y, Math.sin((k + .5) / n * 6.2832) * r];
  for (let k = 0; k < n; k++) { // panels, their shaded undersides and a short hanging edge
    const a = at(k, R, 2.16), b = at(k + 1, R, 2.16), t = [0, 2.64, 0], c = C[k % 2], u = [0, 2.60, 0];
    g.push(poly([a, t, b], null, false, [c, c, c]), poly([a, b, u], col(fabric, .55)));
    g.push(poly([a, b, at(k + 1, R, 1.99), at(k, R, 1.99)], col(c, .95), true));
  }
  g.push(lathe([[.24, 0], [.24, .06], [.05, .09]], '#8f8b84', 6));
  return join(g);
}

export function kiosk(paint = 'green') {
  const C = paint === 'green' ? '#1f4a3a' : paint === 'pink' ? '#d59a93' : paint, trim = paint === 'green' ? '#2f6650' : col(C, 1.22), gold = '#c9a24a', R = 1.35, g = [], oct = (pts, c) => flat(lathe(pts, c, 8).rotateY(Math.PI / 8));
  const ap = Math.cos(Math.PI / 8), hw = R * Math.sin(Math.PI / 8); // apothem factor, half width of a side
  const side = (k, list) => list.flat(Infinity).map((q) => q.rotateY(k * Math.PI / 4)); // built facing -z, then turned to side k
  const OPEN = [0, 2, 6];
  g.push(oct([[1.62, 0], [1.62, .12], [1.45, .14], [1.42, .24], [R, .27], [R, 1.0]], C), oct([[R, .98], [1.60, 1.01], [1.62, 1.06], [1.60, 1.08], [1.0, 1.08]], '#e7dcc6'));
  g.push(oct([[R - .02, 2.32], [R + .04, 2.36], [R + .04, 2.60], [1.52, 2.72], [1.60, 2.74], [1.60, 2.80]], C));
  const roof = [[1.66, 2.78], [1.36, 2.88], [1.12, 3.04], [.98, 3.24], [.80, 3.42], [.52, 3.55], [.26, 3.62]];
  g.push(oct([[1.60, 2.79], [1.66, 2.78]], trim), shade(oct(roof, C), (y) => lerp(.9, 1.35, (y - 2.8) / .8)));
  g.push(lathe([[.25, 3.60], [.25, 3.76], [.31, 3.80], [.12, 3.92], [.055, 3.97], [.10, 4.06], [.05, 4.15], [.018, 4.20], [0, 4.52]], gold, 8));
  for (let k = 0; k < 8; k++) {
    const z = -R * ap, a = (k + .5) * Math.PI / 4, q = (r, y) => [Math.sin(a) * r, y, Math.cos(a) * r], s = [];
    g.push(pipe([q(R, 1.06), q(R, 2.34)], .052, trim, 4), pipe([q(R, 2.16), q(R + .03, 2.34)], .078, trim, 4)); // corner post with a bracket head
    g.push(pipe([[1.66, 2.79], [1.13, 3.05], [.81, 3.43], [.27, 3.63]].map(([r, y]) => q(r, y)), .026, trim, 3)); // roof rib
    // sunk panel below the counter
    const o = [[-hw + .10, .36], [-hw + .10, .90], [hw - .10, .90], [hw - .10, .36]], i = [[-hw + .16, .42], [-hw + .16, .84], [hw - .16, .84], [hw - .16, .42]];
    for (let e = 0; e < 4; e++) { const f = (e + 1) % 4; s.push(poly([[...o[e], z - .022], [...o[f], z - .022], [...i[f], z - .004], [...i[e], z - .004]], trim)); }
    s.push(poly(i.map((p) => [...p, z - .004]), col(C, .8)));
    for (let n = 0; n < 5; n++) { const w = (R + .22) * Math.tan(Math.PI / 8) * 2, x = (n - 2) * w / 5; s.push(poly([[x - w / 10, 2.80, -1.60 * ap], [x + w / 10, 2.80, -1.60 * ap], [x, 2.62, -1.60 * ap]], trim, true)); } // cut-out edge under the eave
    if (OPEN.includes(k)) {
      s.push(poly([[-hw, 2.33, z], [hw, 2.33, z], [hw, 2.24, z], [-hw, 2.24, z]], trim, true));
      const y0 = 2.30, y1 = 1.98, z1 = z - .95, n = 6, W = hw + .05; // striped awning
      for (let j = 0; j < n; j++) { const a = lerp(-W, W, j / n), b = lerp(-W, W, (j + 1) / n), c = j % 2 ? (paint === 'green' ? '#2f6b52' : '#c97f78') : '#f3ead8'; s.push(poly([[a, y0, z], [b, y0, z], [b, y1, z1], [a, y1, z1]], c), poly([[a, y1, z1], [b, y1, z1], [b, y1 - .11, z1], [(a + b) / 2, y1 - .16, z1], [a, y1 - .11, z1]], c)); }
      s.push(poly([[-W, y0 - .01, z], [-W, y1 - .01, z1], [W, y1 - .01, z1], [W, y0 - .01, z]], '#b3aa98'), poly([[-W, y1, z1 + .004], [-W, y1 - .11, z1 + .004], [W, y1 - .11, z1 + .004], [W, y1, z1 + .004]], '#b3aa98'));
      for (const m of [-1, 1]) s.push(poly([[m * W, y0, z], [m * W, y1, z1], [m * W, y1 - .11, z1]], '#e2d8c4', true));
    } else { // glazed side with a transom and a middle bar
      s.push(poly([[-hw, 1.08, z + .02], [-hw, 2.33, z + .02], [hw, 2.33, z + .02], [hw, 1.08, z + .02]], null, false, [col('#33484a'), col('#8fb0b4'), col('#a9c6c8'), col('#46605f')]));
      for (const [x0, x1, y0, y1] of [[-hw, hw, 1.92, 1.97], [-.02, .02, 1.08, 2.33], [-hw, hw, 1.08, 1.13]]) s.push(poly([[x0, y0, z], [x0, y1, z], [x1, y1, z], [x1, y0, z]], trim));
    }
    g.push(side(k, s));
  }
  // inside: warm core with shelves of bottles, seen through the open sides
  g.push(oct([[.62, 1.08], [.62, 2.4]], '#7a5234'), poly(Array.from({ length: 8 }, (_, k) => { const a = (k + .5) * Math.PI / 4; return [Math.cos(a) * 1.3, 2.33, Math.sin(a) * 1.3]; }), '#d8b98a'));
  const r = rng(3), glass = ['#3f7a4a', '#b5472f', '#d9a441', '#e9e2cf', '#7d3a5a', '#3d6f8f'];
  for (const k of OPEN) { const s = []; for (const y of [1.45, 1.85]) { s.push(poly([[-.26, y, -.58], [.26, y, -.58], [.26, y, -.74], [-.26, y, -.74]].reverse(), '#caa877'), poly([[-.26, y, -.74], [.26, y, -.74], [.26, y - .03, -.74], [-.26, y - .03, -.74]], '#a07a4c'));
    for (let i = 0; i < 5 - (k ? 1 : 0); i++) s.push(place(lathe([[.034, 0], [.034, .16], [.011, .25]], glass[Math.floor(r() * 6)], 3), -.21 + i * .105, y, -.67)); } s.push(cup(.28, 1.08, -1.38)); g.push(side(k, s)); }
  return join(g);
}

// ---------------------------------------------------------------------------------------------- fountain

export function fountain() {
  const S = STONE, W = '#5f9aa6', g = [];
  g.push(shade(lathe([[3.25, 0], [3.25, .12], [3.02, .16], [2.92, .26], [2.90, .46], [3.02, .54], [3.05, .62], [2.98, .66], [2.72, .66], [2.68, .60], [2.68, .40]], S, 22), (y) => lerp(.78, 1.05, y / .66)));
  const ring = lathe([[.6, 0], [1.42, 0], [2.69, 0]].reverse(), W, 24, 0, .50, 0); shade(ring, (y, x, z) => (Math.hypot(x, z) < 1.6 ? 1.75 : .92)); g.push(ring);
  g.push(shade(lathe([[.72, .40], [.72, .72], [.60, .78], [.34, .90], [.26, 1.15], [.30, 1.42], [.40, 1.52], [.95, 1.72], [1.12, 1.86], [1.10, 1.92], [1.02, 1.90]], S, 14), (y) => lerp(.8, 1.05, y / 1.9)));
  g.push(lathe([[1.04, 1.875], [.10, 1.885]], '#7fb4bd', 14));
  g.push(lathe([[.17, 1.86], [.13, 2.05], [.10, 2.30], [.15, 2.38], [.40, 2.50], [.46, 2.58], [.40, 2.57], [.07, 2.56]], S, 9), lathe([[.07, 2.55], [.10, 2.68], [.05, 2.80], [0, 2.90]], S, 7));
  // water: thin tapering strands falling from both bowls
  const fall = (a, r0, y0, r1, y1, w, n) => { const p = (t) => { const r = lerp(r0, r1, Math.sqrt(t)), y = lerp(y0, y1, t * t * .85 + t * .15); return [r, y]; }, out = [];
    for (let i = 0; i < n; i++) { const [ra, ya] = p(i / n), [rb, yb] = p((i + 1) / n), wa = w * (1 - .7 * i / n), wb = w * (1 - .7 * (i + 1) / n), q = (r, y, s) => [Math.cos(a) * r - Math.sin(a) * s, y, Math.sin(a) * r + Math.cos(a) * s]; out.push(poly([q(ra, ya, -wa), q(ra, ya, wa), q(rb, yb, wb), q(rb, yb, -wb)], null, true, [i, i, i + 1, i + 1].map((k) => col('#e6f1f4', lerp(1.05, 1.45, k / n))))); } return out; };
  for (let k = 0; k < 17; k++) g.push(fall((k + .5) / 17 * 6.2832, 1.10, 1.93, 1.60 + (k % 3) * .05, .505, .045, 2));
  for (let k = 0; k < 6; k++) g.push(fall(k / 6 * 6.2832, .45, 2.585, .80, 1.885, .03, 2));
  return join(g);
}

// ---------------------------------------------------------------------------------------------- on the walls

/** White fabric; the instance colour multiplies it. width in metres along x. Upper edge on the wall at y = 0. */
export function awning(width = 2.4) {
  const n = 5, w = width / 2, y1 = -.52, z1 = -1.2, d = .17, g = [], c = [col('#ffffff'), col('#ffffff', .80)];
  for (let i = 0; i < n; i++) {
    const a = lerp(-w, w, i / n), b = lerp(-w, w, (i + 1) / n), k = c[i % 2], m = (a + b) / 2;
    g.push(poly([[a, 0, 0], [b, 0, 0], [b, y1, z1], [a, y1, z1]], k), poly([[a, y1, z1], [b, y1, z1], [b, y1 - d * .72, z1], [m, y1 - d, z1], [a, y1 - d * .72, z1]], col(k, .96)));
  }
  g.push(poly([[-w, -.012, 0], [-w, y1 - .012, z1], [w, y1 - .012, z1], [w, -.012, 0]], col('#ffffff', .55)), poly([[-w, y1, z1 + .006], [-w, y1 - d * .75, z1 + .006], [w, y1 - d * .75, z1 + .006], [w, y1, z1 + .006]], col('#ffffff', .6)));
  for (const m of [-1, 1]) g.push(poly([[m * w, 0, 0], [m * w, y1, z1], [m * w, y1 - d * .72, z1], [m * w, y1 - d * .72, z1 * .9]], col('#ffffff', .82), true));
  return join(g);
}

/** Clothes line, 2.6 m, 0.5 m off the wall. Origin on the wall in the middle of the line. */
export function laundry(seed = 1) {
  const r = rng(seed + 11), g = [], Z = -.45, sag = (x) => -.055 * (1 - Math.pow(x / 1.3, 2)), pick = (a) => a[Math.floor(r() * a.length)];
  for (const m of [-1, 1]) g.push(rod([m * 1.3, 0, 0], [m * 1.3, 0, -.5], .012, IRON, 3), rod([m * 1.3, -.22, 0], [m * 1.3, -.01, -.36], .009, IRON, 3));
  g.push(pipe([-1.3, -.65, 0, .65, 1.3].map((x) => [x, sag(x), Z]), .0045, '#d9d6cc', 3));
  const LIGHT = ['#f6f3ea', '#f3e6c8', '#cfe0ea', '#f2cfc6', '#dfe8cf'], BRIGHT = ['#c43d36', '#2f6fa8', '#e2a62e', '#3f8f6b', '#7a4f8f', '#e07f4f', '#f3efe6', '#3f5f8a'];
  // Each piece: width along the line, triangles, builder(x0)
  const wave = (a, f, p) => (u, v) => Math.sin(u * f + p + v * 1.3) * a * (.25 + v), kv = (u, v) => .86 + .14 * Math.cos(u * 9 + v * 2);
  const sheet = (w, h, nu, nv, c) => (x0) => { const z = wave(.045, 7, r() * 6), sl = (r() - .5) * .05; return [cloth((u, v) => { const x = x0 + w * (1 - u); return [x, sag(x) - v * h - v * sl * u, Z + z(u, v)]; }, nu, nv, c, kv)]; };
  const shirt = (c) => (x0) => { // pegged at the hem, so the sleeves hang from the lower end
    const w = .42, h = .56, z = wave(.03, 5, r() * 6), body = cloth((u, v) => { const x = x0 + .06 + w * (1 - u); return [x, sag(x) - v * h * (1 + .06 * Math.sin(u * 3.14)), Z + z(u, v)]; }, 3, 2, c, kv), y = sag(x0 + .25) - h;
    const sleeve = (m) => { const s = x0 + .06 + (m > 0 ? w : 0), j = .03 * r(); return cloth((u, v) => { const U = m > 0 ? 1 - u : u, x = s + m * (U * .06 + v * .055) - m * .025 * (1 - U); return [x, y + .15 - U * .0 - v * .27 - (1 - U) * .02, Z + z(m > 0 ? 0 : 1, .8) + j * v + .006]; }, 1, 2, c, () => .82); };
    return [body, sleeve(-1), sleeve(1)];
  };
  const trousers = (c) => (x0) => { const z = wave(.03, 4, r() * 6), w = .36, top = cloth((u, v) => { const x = x0 + w * (1 - u); return [x, sag(x) - v * .26, Z + z(u, v * .3)]; }, 2, 1, c, kv), y = sag(x0 + w / 2) - .26, k = [r() * .05, r() * .05];
    const l = (i) => cloth((u, v) => { const a = i ? .5 : 0, U = a + u * (.5 - .06 * v) + (i ? .06 * v : 0), x = x0 + w * (1 - U); return [x, y - v * .62, Z + z(U, .3 + v * .6) + k[i] * v]; }, 1, 3, c, (u, v) => .84 + .12 * u - .05 * v); return [top, l(0), l(1)]; };
  const socks = (c) => (x0) => [0, 1].map((i) => { const x = x0 + i * .12, y = sag(x), t = (r() - .5) * .04; const f = [[x + .075, y, Z], [x, y, Z], [x + .004, y - .19, Z + t], [x + .02, y - .235, Z + t], [x + .135, y - .235, Z + t], [x + .125, y - .185, Z + t], [x + .075, y - .165, Z + t]]; return poly([f[0], f[1], f[2], f[6]], c, true, null).constructor && join(poly([f[0], f[1], f[2], f[6]], c, true), poly([f[6], f[2], f[3], f[4], f[5]], col(c, .9), true)); });
  const kinds = { sheet: () => [.72, 32, sheet(.72, .78 + .2 * r(), 4, 2, pick(LIGHT))], towel: () => [.38, 24, sheet(.38, .5 + .15 * r(), 2, 3, pick(BRIGHT))], shirt: () => [.54, 24, shirt(pick(r() < .5 ? BRIGHT : LIGHT))], trousers: () => [.36, 24, trousers(pick(['#2f4a73', '#3a3f48', '#8a7a5c', '#23303f', '#5d7fa8']))], socks: () => [.26, 20, socks(pick(BRIGHT))] };
  let best = null; // draw line-ups until one fills the line with 5 to 7 pieces
  for (let k = 0; k < 60 && !best; k++) { const n = 5 + Math.floor(r() * 3), l = [pick(['sheet', 'sheet', 'towel']), 'shirt', pick(['trousers', 'towel']), 'socks']; while (l.length < n) l.push(pick(['shirt', 'towel', 'trousers', 'socks'])); const w = l.reduce((s, q) => s + { sheet: .72, towel: .38, shirt: .54, trousers: .36, socks: .26 }[q], 0); if (w < 2.42 && w > 1.95) best = [l, w]; }
  const [l, w] = best ?? [['towel', 'shirt', 'trousers', 'socks', 'towel'], 1.92]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
  const gap = (2.5 - w) / (l.length + 1); let x = -1.25 + gap;
  for (const q of l) { const [pw, , make] = kinds[q](); g.push(make(x)); x += pw + gap; }
  return join(g);
}

/** Stone slab with a wrought-iron railing, 0.45 m deep. Floor level is y = 0. */
export function balcony(width = 1.5) {
  const w = width / 2, D = .45, g = [], c = '#20282a', H = 1.0;
  g.push(box(width + .06, .06, D + .03, '#ddd5c4', 0, -.06, -(D + .03) / 2), box(width - .02, .06, D - .03, '#c9c0ad', 0, -.12, -(D - .03) / 2));
  for (const m of [-1, 1]) g.push(extrudeBracket(m * (w - .22)));
  const rail = [[-w, 0], [-w, -D], [w, -D], [w, 0]], at = (y) => rail.map(([x, z]) => [x, y, z]);
  for (let i = 0; i < 3; i++) { const a = at(H), b = at(.09); g.push(pipe([a[i], a[i + 1]], .022, c, 3)); g.push(poly([[...b[i]], [...b[i + 1]], [b[i + 1][0], .115, b[i + 1][2]], [b[i][0], .115, b[i][2]]], c, true)); }
  const n = Math.max(6, Math.min(15, Math.round(width / .115))), bar = (x, z, along) => { const h = .011; g.push(poly(along ? [[x - h, .02, z], [x + h, .02, z], [x + h, H, z], [x - h, H, z]] : [[x, .02, z - h], [x, .02, z + h], [x, H, z + h], [x, H, z - h]], c, true)); };
  for (let i = 0; i < n; i++) bar(lerp(-w, w, (i + .5) / n), -D, true);
  for (const m of [-1, 1]) { for (let i = 0; i < 2; i++) bar(m * w, -D * (i + .6) / 2.2, false); g.push(rod([m * w, 0, -D], [m * w, H + .03, -D], .016, c, 3)); }
  return join(g);
}
function extrudeBracket(x) { // stone scroll below the slab: a wedge
  const h = .055, p = [[-.12, 0], [-.12, -.34], [-.36, 0]], s = (m) => p.map(([y, z]) => [x + m * h, y, z]);
  const a = s(-1), b = s(1); return [poly([a[0], a[1], a[2]].reverse(), '#cfc6b3'), poly(b, '#cfc6b3'), poly([a[1], b[1], b[2], a[2]].reverse(), '#b9b09d')];
}

export function chimney() {
  const plaster = shade(flat(square([[.31, 0], [.31, 1.16]], '#ece5d6')).scale(1, 1, .74), (y) => (y > 1 ? 1 : .84)), g = [plaster, box(.72, .07, .56, '#b9653f', 0, 1.15, 0)], x = .31;
  g.push(poly([[-x, 1.47, 0], [x, 1.47, 0], [x, 1.33, -.25], [-x, 1.33, -.25]], '#c06c44'), poly([[x, 1.47, 0], [-x, 1.47, 0], [-x, 1.33, .25], [x, 1.33, .25]], '#a95a37')); // tiles laid as a little roof
  g.push(poly([[-x, 1.22, -.2], [-x, 1.345, -.2], [x, 1.345, -.2], [x, 1.22, -.2]], '#3a302b'), poly([[-x, 1.22, .2], [x, 1.22, .2], [x, 1.345, .2], [-x, 1.345, .2]], '#3a302b'));
  g.push(poly([[x, 1.33, -.25], [x, 1.47, 0], [x, 1.33, .25]], '#8f4a2d'), poly([[-x, 1.33, .25], [-x, 1.47, 0], [-x, 1.33, -.25]], '#8f4a2d'));
  return join(g);
}

export function antenna() {
  const c = '#8d9294', g = [rod([0, 0, 0], [0, 1.9, 0], .016, c, 3), rod([-.55, 1.78, 0], [.6, 1.78, 0], .011, c, 3)];
  [[-.5, .34], [-.2, .29], [.12, .24], [.5, .18]].forEach(([x, h]) => g.push(poly([[x - .011, 1.79, -h], [x + .011, 1.79, -h], [x + .011, 1.79, h], [x - .011, 1.79, h]], c, true)));
  return join(g);
}

/** Paper flags for the June festas on a sagging string along x. The ends are at y = 0. */
export function garland(span = 8) {
  const g = [], c = ['#e5352d', '#f4b52a', '#2f8f4e', '#2f7cc4', '#e85c9b', '#f3efe4', '#f07b28'], sag = Math.min(.6, span * .055), y = (x) => -sag * (1 - Math.pow(2 * x / span, 2));
  const n = Math.max(8, Math.min(34, Math.round(span / .3))), w = span / n * .40, h = Math.min(.34, w * 2.3), P = Array.from({ length: 7 }, (_, i) => { const x = lerp(-span / 2, span / 2, i / 6); return [x, y(x), 0]; });
  g.push(pipe(P, .006, '#e8e2d2', 3));
  for (let i = 0; i < n; i++) { // pennants and two-pointed flags in turn, fluttering a little
    const x = lerp(-span / 2, span / 2, (i + .5) / n), t = Math.sin(i * 2.7) * .07, k = c[i % 7], a = [x - w, y(x - w), 0], b = [x + w, y(x + w), 0], m = [x, y(x), 0];
    if (i % 2) g.push(poly([a, [x, y(x) - h, t], b], k, true));
    else g.push(poly([a, [x - w * .8, y(x) - h * .9, t], m], k, true), poly([m, [x + w * .8, y(x) - h * .9, t], b], k, true));
  }
  return join(g);
}

/** For looking at: a factory by name, wall things on a piece of wall 2 m up. demoStreet('laundry', 3) */
export function demoStreet(name, ...args) {
  const g = { lampPost, lampWall, lampModern, bench, bin, postBox, kiosk, cafeTable, cafeSet, bollard, busStop, trafficLight, fountain, bikeStand, planter, awning, laundry, balcony, chimney, antenna, garland }[name](...args);
  const G = new THREE.Group(), wall = ['lampWall', 'awning', 'laundry', 'balcony'].includes(name), y = wall || name === 'garland' ? 1.8 : 0;
  G.add(new THREE.Mesh(g.translate(0, y, 0), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, color: name === 'awning' ? '#c8553d' : '#ffffff' })));
  if (wall) G.add(new THREE.Mesh(box(3.6, 3.2, .1, '#e8d9b8', 0, 0, .05), new THREE.MeshStandardMaterial({ vertexColors: true })));
  return G;
}
