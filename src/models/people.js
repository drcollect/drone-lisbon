// People. Indexed geometries: position, normal, color + float `part` and float `slot`.
//   part: 0 torso/head · 1 left leg · 2 right leg · 3 left arm · 4 right arm · 5 left shin · 6 right shin  (left = -x, facing -z)
//         The fraction carries the body scale: part = id + (1 - scale), so the child (0.7) has 0.3, 1.3 … Use floor(part) or int(part).
//   slot: 0 fixed colour (use `color`) · 1 top · 2 trousers or skirt · 3 skin · 4 hair  (1-4: tint * color, color is a shade near white)
//
// PERSON_VERTEX bends `transformed` and `objectNormal`. Declare before main():
//   attribute float part; attribute vec2 aWalk; uniform float uTime;      aWalk = (phase in radians, stride 0..1)
// It must run before the normal leaves for the fragment shader: patchPerson(shader) hooks it into a built-in material,
// patchPerson(shader, true) into a depth material. At stride 1 an adult covers WALK_SPEED m/s without sliding feet
// (speed goes linearly with stride; the child covers WALK_SPEED * 0.84).
import * as THREE from 'three';
import { lerp, smooth } from '../util.js';

export const PERSON_COUNT = 6;
export const WALK_RATE = 5.7;    // radians per second
export const WALK_SPEED = 1.32;  // metres per second at stride 1

export const PERSON_VERTEX = /* glsl */`
{
  float pId = floor(part + .001), pS = 1. - (part - pId);          // limb and body scale
  float pA = clamp(aWalk.y, 0., 1.), pPh = aWalk.x + uTime * ${WALK_RATE.toFixed(2)} / sqrt(pS);
  float pSide = (pId == 1. || pId == 3. || pId == 5.) ? 1. : -1.;  // left +1, right -1
  vec3 pP = transformed / pS, pN = objectNormal;
  const float HIP = .90, KNEE = .485, SHO = 1.365, ELB = 1.10;
  float pSw = sin(pPh), pIdle = uTime * .9 + aWalk.x;
  #define P_ROT(y0, z0, a) { float c_ = cos(a), s_ = sin(a); vec2 q_ = pP.yz - vec2(y0, z0); pP.yz = vec2(y0, z0) + vec2(q_.x * c_ - q_.y * s_, q_.x * s_ + q_.y * c_); pN.yz = vec2(pN.y * c_ - pN.z * s_, pN.y * s_ + pN.z * c_); }
  if (pId == 1. || pId == 2. || pId > 4.5) {                       // leg: knee first, then the hip
    float th = pA * (.43 * pSide * pSw + .04), kn = pA * (.10 + .95 * pow(max(0., cos(pPh * 1. + (pSide > 0. ? .35 : 3.4916))), 2.));
    if (pId > 4.5) P_ROT(KNEE, 0., -kn)
    P_ROT(HIP, 0., th)
  } else if (pId > 2.5) {                                          // arm: soft elbow, then the shoulder
    float ar = -.34 * pA * pSide * pSw + .03 * (1. - pA) * sin(pIdle * .7 + pSide), el = pA * (.22 + .22 * max(0., -pSide * pSw));
    P_ROT(ELB, .01, el * smoothstep(ELB + .05, ELB - .07, pP.y))
    P_ROT(SHO, .01, ar)
  } else if (pP.y < HIP) {                                         // skirt, coat hem, seat of the trousers: follow the nearer leg
    float th = pA * .43 * pSw * smoothstep(-.11, .11, -pP.x) - pA * .43 * pSw * smoothstep(-.11, .11, pP.x);
    float d = HIP - pP.y; pP.z -= d * sin(th); pP.y += d * (1. - cos(th)) * .8;
  }
  if (pId < .5 || (pId > 2.5 && pId < 4.5)) {                      // upper body turns against the hips
    float tw = .10 * pA * pSw * smoothstep(HIP, 1.35, pP.y) * (1. - .8 * smoothstep(1.46, 1.55, pP.y)), c_ = cos(tw), s_ = sin(tw);
    pP.xz = vec2(pP.x * c_ - pP.z * s_, pP.x * s_ + pP.z * c_); pN.xz = vec2(pN.x * c_ - pN.z * s_, pN.x * s_ + pN.z * c_);
    pP.z -= pA * .045 * smoothstep(HIP, 1.7, pP.y);                // slight forward lean
  }
  float pUp = smoothstep(.05, 1.6, pP.y);
  pP.y -= .9 * (1. - cos(.43 * pA * pSw)) * .8;                    // hips sink as the legs open
  pP.x += pA * .018 * cos(pPh) * pUp + (1. - pA) * .014 * sin(pIdle) * pUp;
  pP.z += (1. - pA) * .008 * sin(pIdle * 1.3 + 1.) * pUp;
  transformed = pP * pS; objectNormal = normalize(pN);
}
`;

/** Hook PERSON_VERTEX into a built-in material from onBeforeCompile. depth = true for MeshDepth/MeshDistanceMaterial. */
export function patchPerson(shader, depth = false) {
  let v = shader.vertexShader.replace('void main() {', 'attribute float part;\nattribute vec2 aWalk;\nuniform float uTime;\nvoid main() {');
  v = depth ? v.replace('#include <begin_vertex>', `vec3 transformed = vec3( position ); vec3 objectNormal = vec3( normal );\n${PERSON_VERTEX}`)
    : v.replace('#include <begin_vertex>', '').replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\nvec3 transformed = vec3( position );\n${PERSON_VERTEX}`);
  shader.vertexShader = v; return shader;
}

// ---------------------------------------------------------------------------------------------- body builder

const TOP = 1, LEGS = 2, SKIN = 3, HAIR = 4, FIXED = 0;
const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

class Body {
  constructor() { this.p = []; this.c = []; this.part = []; this.slot = []; this.i = []; this.smooth = []; }
  v(p, c, part, slot) { this.p.push(p[0], p[1], p[2]); this.c.push(c[0], c[1], c[2]); this.part.push(part); this.slot.push(slot); return this.p.length / 3 - 1; }
  /** Skin over a stack of rings. ring = { c: [x,y,z], r: [rx, rz], n?: axis, sq?: squareness, k?: shade, slot?, part?, col?, f?: (angle, point) => point }.
      Rings run from the first to the last; a ring whose slot or part changes is doubled, which gives a crisp colour edge. caps close the ends. */
  tube(rings, seg, { part = 0, slot = TOP, col = null, capA = false, capB = false, phase = 0 } = {}) {
    const rows = [], along = Math.sign(rings[rings.length - 1].c[1] - rings[0].c[1]) || 1; let cur = { part, slot, col }, px = null;
    const ringPts = (R) => {
      const ax = V(...(R.n ?? [0, along, 0])).normalize(), x = px ? px.clone() : Math.abs(ax.z) > .9 ? V(1) : ax.clone().cross(V(0, 0, 1)); // the frame is carried along, so limbs do not twist
      x.addScaledVector(ax, -x.dot(ax)).normalize(); px = x; const z = x.clone().cross(ax);
      return Array.from({ length: seg }, (_, k) => { // k = 0 looks to -z
        const a = (k + phase) / seg * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), e = 1 / Math.pow(Math.pow(Math.abs(s), R.sq ?? 2) + Math.pow(Math.abs(c), R.sq ?? 2), 1 / (R.sq ?? 2));
        const q = V(...R.c).addScaledVector(x, s * e * R.r[0]).addScaledVector(z, -c * e * R.r[1]); const o = [q.x, q.y, q.z]; return R.f ? R.f(a, o) : o;
      });
    };
    const put = (R, pts) => pts.map((p, k) => { const kk = typeof R.k === 'function' ? R.k(k / seg * Math.PI * 2, p) : R.k ?? 1; const base = cur.col ?? [1, 1, 1];
      return this.v(p, base.map((b) => b * kk), cur.part, cur.slot); });
    rings.forEach((R) => {
      const pts = ringPts(R), next = { part: R.part ?? cur.part, slot: R.slot ?? cur.slot, col: 'col' in R ? R.col : cur.col };
      const change = rows.length && (next.slot !== cur.slot || next.col !== cur.col || next.part !== cur.part);
      const joint = change && next.part !== cur.part, shift = (d, q) => pts.map((p) => [lerp(R.c[0], p[0], q), p[1] + d, lerp(R.c[2], p[2], q)]);
      if (change) rows.push({ ids: put(R, joint ? shift(-.022, 1) : pts), end: true });
      cur = next; rows.push({ ids: put(R, joint ? shift(.026, .97) : pts) }); // at the knee the two halves overlap, so no slit opens
    });
    for (let i = 0; i < rows.length - 1; i++) { if (rows[i].end) { this.weld(rows[i].ids, rows[i + 1].ids); continue; }
      const A = rows[i].ids, B = rows[i + 1].ids;
      for (let k = 0; k < seg; k++) { const l = (k + 1) % seg; this.i.push(A[k], B[k], B[l], A[k], B[l], A[l]); } }
    const cap = (row, R, flip) => { const m = this.v(R.tip ?? R.c, row.ids.length ? this.c.slice(row.ids[0] * 3, row.ids[0] * 3 + 3) : [1, 1, 1], this.part[row.ids[0]], this.slot[row.ids[0]]);
      for (let k = 0; k < seg; k++) { const l = (k + 1) % seg; if (flip) this.i.push(row.ids[k], row.ids[l], m); else this.i.push(row.ids[l], row.ids[k], m); } };
    if (capA) cap(rows[0], rings[0], true);
    if (capB) cap(rows[rows.length - 1], rings[rings.length - 1], false);
    return rows;
  }
  weld(a, b) { a.forEach((x, k) => this.smooth.push([x, b[k]])); }
  tri(a, b, c) { this.i.push(a, b, c); }
  build(scale = 1) {
    const g = new THREE.BufferGeometry(), f = (a, k) => new THREE.BufferAttribute(new Float32Array(a), k);
    g.setAttribute('position', f(this.p.map((x) => x * scale), 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(this.i), 1)); g.computeVertexNormals();
    const n = g.attributes.normal; for (const [a, b] of this.smooth) { const m = V().fromBufferAttribute(n, a).add(V().fromBufferAttribute(n, b)).normalize(); n.setXYZ(a, m.x, m.y, m.z); n.setXYZ(b, m.x, m.y, m.z); }
    g.setAttribute('color', f(this.c, 3)); g.setAttribute('part', f(this.part.map((x) => x + (1 - scale)), 1)); g.setAttribute('slot', f(this.slot, 1));
    g.computeBoundingBox(); g.computeBoundingSphere(); return g;
  }
}

// Build: shoulder half-width, waist, hips, chest and seat depth of each figure (metres, for a 1.70 m body)
const LOOKS = [
  { name: 'man', sh: .205, ch: .152, wa: .138, hi: .150, dep: .112, bust: 0, leg: 1.0, hair: 'short', sleeve: 'short', neck: .056 },
  { name: 'woman', sh: .178, ch: .134, wa: .112, hi: .156, dep: .098, bust: .024, leg: .94, hair: 'long', sleeve: 'short', neck: .046 },
  { name: 'dress', sh: .174, ch: .132, wa: .108, hi: .154, dep: .096, bust: .024, leg: .84, hair: 'bun', sleeve: 'none', neck: .045, skirt: true },
  { name: 'older', sh: .196, ch: .156, wa: .164, hi: .158, dep: .122, bust: 0, belly: .035, leg: 1.04, hair: 'grey', sleeve: 'long', neck: .056, cap: true, stoop: .022 },
  { name: 'backpack', sh: .192, ch: .144, wa: .130, hi: .150, dep: .106, bust: .006, leg: .98, hair: 'mop', sleeve: 'long', neck: .052, pack: true },
  { name: 'child', sh: .168, ch: .136, wa: .134, hi: .142, dep: .106, bust: 0, leg: .96, hair: 'mop', sleeve: 'short', neck: .047, child: true },
];

function head(b, L, cx, cy, cz, seg = 10) {
  // cy = chin height. The ring vertex that faces -z is pushed out for the nose; its neighbours are darker at eye level.
  const S = L.child ? 1.2 : 1, y = (t) => cy + t * S, eye = (dark) => (a) => { const d = Math.abs(Math.sin(a)); return Math.cos(a) > .5 && d > .3 ? dark : 1; };
  const nose = (o) => (a, p) => (a < .01 ? [p[0], p[1] - .006, p[2] - o] : p);
  b.tube([
    { c: [cx, y(.004), cz - .018], r: [.036 * S, .044 * S], k: .8 },
    { c: [cx, y(.040), cz - .010], r: [.056 * S, .072 * S], k: (a) => (a < .01 ? .84 : .97) },
    { c: [cx, y(.088), cz - .002], r: [.069 * S, .084 * S], f: nose(.024), k: 1.02 },
    { c: [cx, y(.122), cz], r: [.072 * S, .086 * S], f: nose(.004), k: eye(.5) },
    { c: [cx, y(.168), cz + .002], r: [.070 * S, .085 * S], k: 1 },
  ], seg, { slot: SKIN, capA: true });
  // hair: a shell from the crown down to a line that is high on the brow and low on the neck
  const H = { short: [.092, 1.08], grey: [.088, 1.06], mop: [.080, 1.13], long: [-.045, 1.12], bun: [.060, 1.08] }[L.hair], back = H[0], fat = H[1];
  const line = (a, p, lift = 0) => { const f = smooth(-.15, .75, Math.cos(a)), side = Math.exp(-Math.pow((Math.cos(a) - .05) / .35, 2)); const yy = lerp(y(back + lift), y(.166 + lift * .3), f) + (L.hair === 'long' ? 0 : side * .012); return [p[0], yy, p[2]]; };
  const k = (v) => (a) => v * (.86 + .14 * Math.cos(a * 5));
  const long = L.hair === 'long', rr = (q) => [.073 * S * fat * q, .088 * S * fat * q];
  b.tube([
    { c: [cx, y(back), cz + (long ? .012 : 0)], r: long ? [.060 * S, .070 * S] : [.066 * S, .078 * S], f: (a, p) => line(a, p), k: .5 }, // rim, closes the shell against the head
    { c: [cx, y(back), cz + .006], r: long ? [.084 * S, .092 * S] : rr(.99), f: (a, p) => line(a, p), k: k(.74) },
    { c: [cx, y(.15), cz + .006], r: rr(1.03), f: (a, p) => { const q = line(a, p, .05); return [p[0], Math.max(q[1], y(L.cap ? .182 : .13)), p[2]]; }, k: k(.92) },
    ...(L.cap ? [] : [{ c: [cx, y(.205), cz + .008], r: rr(.86), k: k(1) }, { c: [cx, y(.232), cz + .010], r: rr(.45), k: k(1.06), tip: [cx, y(L.hair === 'mop' ? .243 : .238), cz + .01] }]),
  ], seg, { slot: HAIR, capB: !L.cap });
  if (L.hair === 'bun') b.tube([{ c: [cx, y(.150), cz + .088], r: [.022, .022], n: [0, .35, 1] }, { c: [cx, y(.160), cz + .112], r: [.040, .040], n: [0, .35, 1] }, { c: [cx, y(.170), cz + .138], r: [.026, .026], n: [0, .35, 1], tip: [cx, y(.173), cz + .146] }], 6, { slot: HAIR, capB: true });
  if (L.cap) { // flat cap: low crown leaning forward and a short peak
    const c = lin('#5d5648');
    b.tube([{ c: [cx, y(.170), cz + .002], r: [.082, .098], k: .7 }, { c: [cx, y(.200), cz - .008], r: [.094, .116], k: 1 }, { c: [cx, y(.228), cz + .002], r: [.074, .088], k: 1.12, tip: [cx, y(.240), cz + .006] }], 8, { slot: FIXED, col: c, capB: true });
    const y0 = y(.176), z0 = cz - .084, id = [[-.066, 0, .014], [-.036, -.012, -.050], [.036, -.012, -.050], [.066, 0, .014]].map((p) => b.v([cx + p[0], y0 + p[1], z0 + p[2]], c.map((x) => x * .8), 0, FIXED)), lo = [[-.066, 0, .014], [-.036, -.012, -.050], [.036, -.012, -.050], [.066, 0, .014]].map((p) => b.v([cx + p[0], y0 + p[1] - .008, z0 + p[2]], c.map((x) => x * .45), 0, FIXED));
    b.tri(id[0], id[3], id[2]); b.tri(id[0], id[2], id[1]); b.tri(lo[0], lo[2], lo[3]); b.tri(lo[0], lo[1], lo[2]);
  }
}

function torso(b, L, seg = 8, seated = false) {
  const s = L.stoop ?? 0, B = L.bust, front = (o) => (a, p) => { const c = Math.cos(a); return c > .2 ? [p[0] * (1 + o), p[1], p[2] - o * (B ? (Math.abs(Math.sin(a)) > .3 ? 1.1 : .5) : c)] : p; };
  const hip = L.skirt ? [] : [
    ...(seated ? [] : [{ c: [0, .790, .004], r: [L.hi * .5, L.dep * .45], k: .78, slot: LEGS }]),
    { c: [0, .870, .006], r: [L.hi * 1.03, L.dep * 1.10], sq: 2.3, k: .93, slot: LEGS },
    { c: [0, .965, .003], r: [L.hi * .97, L.dep * 1.03], sq: 2.3, k: .96 },
  ];
  const skirt = L.skirt ? [ // A-line, just over the knee
    { c: [0, .50, 0], r: [.236, .196], k: (a) => .84 + .16 * Math.cos(a * 5), slot: LEGS }, { c: [0, .70, 0], r: [.198, .158], k: (a) => .92 + .08 * Math.cos(a * 5) }, { c: [0, .88, .004], r: [L.hi * 1.06, L.dep * 1.16], k: 1 }, { c: [0, 1.03, 0], r: [L.wa * 1.03, L.dep * .92], k: .9 },
  ] : [];
  b.tube([...skirt, ...hip,
    L.skirt ? { c: [0, 1.032, 0], r: [L.wa * 1.05, L.dep * .94], k: .84, slot: TOP } : { c: [0, .955, .002], r: [L.hi * 1.04, L.dep * 1.12], sq: 2.3, k: .86, slot: TOP },
    ...(L.skirt || L.child || seated ? [] : [{ c: [0, 1.07, 0], r: [L.wa * 1.05, L.dep * 1.0], sq: 2.2, k: .95, f: L.belly ? front(L.belly) : null }]),
    { c: [0, 1.215, .002 - s * .3], r: [L.ch * 1.03, L.dep * 1.06], sq: 2.3, f: B ? front(B) : L.belly ? front(L.belly * .4) : null, k: 1 },
    { c: [0, 1.340, .006 - s], r: [L.sh * .93, L.dep * .98], sq: 2.3, k: 1.02 },
    ...(seated || L.pack || L.child ? [] : [{ c: [0, 1.394, .008 - s], r: [L.sh * .80, L.dep * .76], k: 1.05 }]),
    { c: [0, seated || L.pack || L.child ? 1.426 : 1.436, .010 - s * 1.2], r: [L.neck * (seated || L.pack || L.child ? 2.1 : 1.6), L.neck * 1.4], k: 1 },
    { c: [0, 1.443, .010 - s * 1.2], r: [L.neck * 1.12, L.neck * 1.12], k: .78, slot: SKIN },
    { c: [0, 1.51, .002 - s * 1.8], r: [L.neck, L.neck * 1.05], k: .72 },
  ], seg, { capA: !L.skirt });
  return s;
}

const SHOE = lin('#3a322c'), SOLE = lin('#c9c4ba');
function leg(b, L, side, seg = 6) {
  const x = side * L.hi * .55, w = L.leg, id = side < 0 ? 1 : 2, sh = side < 0 ? 5 : 6, bare = L.skirt || L.child, m = side, shin = bare ? SKIN : LEGS;
  const inner = (d) => (a, p) => ((p[0] - x) * side < -.02 ? d : 1);
  b.tube([
    { c: [x * .98, .905, .006], r: [.068 * w, .088 * w], k: .92 },
    { c: [x * 1.02, .735, -.002], r: [.078 * w, .088 * w], k: inner(.78) },
    { c: [x * .98, .535, -.004], r: [bare ? .054 * w : .060 * w, bare ? .058 * w : .066 * w], k: bare ? .9 : .92, ...(L.child ? { slot: LEGS } : {}) },
    ...(L.child ? [{ c: [x * .98, .53, -.004], r: [.046, .050], slot: SKIN, k: .85 }] : []),
    { c: [x * .97, .485, -.004], r: [bare ? .047 * w : .056 * w, bare ? .052 * w : .062 * w], k: .98, part: sh },
    { c: [x * .96, .36, .010], r: [bare ? .048 * w : .053 * w, bare ? .056 * w : .061 * w], k: 1 },
    { c: [x * .95, bare ? .10 : .072, .008], r: bare ? [.030, .036] : [.047, .056], k: .86 },
  ], seg, { part: id, slot: L.skirt ? SKIN : LEGS });
  // shoe: a tube lying along z, flat below, heel at the back, rounded toe in front
  const c = L.child || L.pack ? lin('#d9d4c8') : L.skirt ? lin('#8a3b32') : SHOE, floor = (a, p) => [p[0], Math.max(p[1], .002), p[2]], fx = x * .97 + m * .006;
  b.tube([
    { c: [fx, .048, .070], r: [.030, .046], n: [0, 0, -1], f: floor, k: .8 },
    { c: [fx, .058, .020], r: [.040, .062], n: [0, 0, -1], f: floor, k: 1 },
    { c: [fx + m * .004, .036, -.085], r: [.046, .038], n: [0, 0, -1], f: floor, k: 1.1 },
    { c: [fx + m * .004, .024, -.158], r: [.028, .022], n: [0, 0, -1], f: floor, k: 1, tip: [fx + m * .004, .016, -.172] },
  ], 5, { part: sh, slot: FIXED, col: c, capA: true, capB: true });
}

function arm(b, L, side, s, { pose = null, seg = 5, part = side < 0 ? 3 : 4 } = {}) {
  const w = L.child ? .92 : L.bust > .02 ? .82 : 1, X = side * (L.sh - .018), long = L.sleeve === 'long', none = L.sleeve === 'none';
  const o = L.skirt ? .032 : 0, P = pose ?? { sh: [X, 1.338, .008 - s], el: [side * (L.sh + .028 + o * .6), 1.10, .018 - s], wr: [side * (L.sh + .030 + o), .865, -.030 - s], ha: [side * (L.sh + .024 + o), .775, -.052 - s] };
  const A = V(...P.sh), E = V(...P.el), W = V(...P.wr), T = V(...P.ha), at = (p, q, t) => p.clone().lerp(q, t).toArray(), dir = (p, q) => q.clone().sub(p).normalize().toArray(), d1 = dir(A, E), d2 = dir(E, W), d3 = dir(W, T), dm = V(...d1).add(V(...d2)).normalize().toArray();
  const inner = (d) => (a, p) => (Math.abs(p[0]) < Math.abs(A.x) - .005 ? d : 1);
  b.tube([
    { c: [A.x - side * .020, A.y + .022, A.z], r: [.036 * w, .046 * w], n: V(side * .9, -.45, 0).toArray(), slot: none ? SKIN : TOP, k: 1.04, tip: [A.x - side * .05, A.y + .035, A.z] },
    { c: [A.x + side * .006, A.y - .012, A.z], r: [.050 * w, .056 * w], n: V(side * .5, -.87, 0).toArray(), k: 1.02 },
    { c: at(A, E, .52), r: [(long ? .048 : none ? .037 : .052) * w, (long ? .052 : none ? .042 : .056) * w], n: d1, k: inner(.72) },
    ...(long || none ? [] : [{ c: at(A, E, .54), r: [.037 * w, .042 * w], n: d1, slot: SKIN, k: .74 }]),
    { c: P.el, r: [(long ? .042 : .034) * w, (long ? .046 : .038) * w], n: dm, k: .94 },
    ...(pose ? [] : [{ c: at(E, W, .92), r: [(long ? .034 : .023) * w, (long ? .036 : .027) * w], n: d2, k: .96 }]),
    ...(long || pose ? [{ c: at(E, W, .94), r: [.024 * w, .028 * w], n: d2, slot: SKIN, k: .8 }] : []),
    { c: at(W, T, .45), r: [.022 * w, .042 * w], n: d3, k: 1 },
    { c: P.ha, r: [.014 * w, .026 * w], n: d3, k: .95, tip: V(...P.ha).addScaledVector(V(...d3), .016).toArray() },
  ], seg, { part, slot: none ? SKIN : TOP, capB: true });
}

function backpack(b, s) {
  const c = lin('#b5482f'), dk = lin('#6e2a1d');
  b.tube([
    { c: [0, 1.02, .170], r: [.125, .070], sq: 3.2, k: .7 }, { c: [0, 1.09, .182], r: [.142, .090], sq: 3.2, k: .95 }, { c: [0, 1.30, .178], r: [.138, .084], sq: 3, k: 1.05 }, { c: [0, 1.40, .160], r: [.095, .056], sq: 2.6, k: 1.12, tip: [0, 1.42, .155] },
  ], 6, { slot: FIXED, col: c, capB: true });
  for (const m of [-1, 1]) { // shoulder straps, laid over the chest
    const path = [[.092, 1.15, -.112], [.100, 1.30, -.108], [.092, 1.398, -.040], [.090, 1.390, .095]];
    const id = path.map(([x, y, z], i) => [-.020, .020].map((o) => b.v([m * x + o, y + .004, z - .004], dk.map((q) => q * (i < 2 ? 1.1 : 1.3)), 0, FIXED)));
    for (let i = 0; i < id.length - 1; i++) { b.tri(id[i][0], id[i + 1][0], id[i + 1][1]); b.tri(id[i][0], id[i + 1][1], id[i][1]); }
  }
}

/** Standing figure, 1.70 m (child 1.19 m). variant: 0 man · 1 woman · 2 woman in a skirt · 3 older man, flat cap · 4 backpack · 5 child */
export function makePerson(variant = 0) {
  const L = LOOKS[((variant % 6) + 6) % 6], b = new Body(), s = torso(b, L);
  head(b, L, 0, L.child ? 1.445 : 1.462, -.006 - s * 1.9, L.pack ? 8 : 10);
  for (const m of [-1, 1]) { leg(b, L, m); arm(b, L, m, s); }
  if (L.pack) backpack(b, s);
  return b.build(L.child ? .7 : 1);
}

/** Seated figure for a chair with its seat 0.45 m high. Origin on the ground below the hips, facing -z. variant 0 man, 1 woman. */
export function makeSeated(variant = 0) {
  const L = { ...LOOKS[variant % 2], pack: false }, b = new Body(), drop = -.395, seg = 8;
  const up = new Body(); torso(up, L, seg, true); head(up, L, 0, 1.462, -.006, 8);
  const pose = (m) => (m < 0 ? { sh: [m * (L.sh - .018), 1.338, .008], el: [m * (L.sh + .05), 1.115, -.03], wr: [m * (L.sh - .02), 1.065, -.27], ha: [m * (L.sh - .05), 1.09, -.35] }
    : { sh: [m * (L.sh - .018), 1.338, .008], el: [m * (L.sh + .045), 1.11, .0], wr: [m * (L.sh - .02), .985, -.22], ha: [m * (L.sh - .05), .955, -.31] });
  for (const m of [-1, 1]) arm(up, L, m, 0, { pose: pose(m), seg: 4, part: 0 });
  for (let i = 1; i < up.p.length; i += 3) up.p[i] += drop;
  Object.assign(b, up);
  for (const m of [-1, 1]) {
    const x = m * .085, w = L.leg, k = m > 0 ? .02 : -.03;
    b.tube([
      { c: [x * .9, .518, .05], r: [.070 * w, .068 * w], n: [0, .1, -1], k: .7 }, { c: [x * 1.1, .535, -.20], r: [.070 * w, .072 * w], n: [0, 0, -1], k: 1 },
      { c: [x * 1.2, .515, -.42], r: [.058 * w, .066 * w], n: [0, -.7, -.7], k: 1.05 }, { c: [x * 1.2, .07, -.43 + k * 2], r: [.046, .054], n: [0, -1, 0], k: .82 },
    ], 5, { slot: LEGS });
    const z = -.43 + k * 2, floor = (a, p) => [p[0], Math.max(p[1], .002), p[2]];
    b.tube([{ c: [x * 1.2, .052, z + .055], r: [.036, .052], n: [0, 0, -1], f: floor, k: .9 }, { c: [x * 1.2, .040, z - .08], r: [.045, .042], n: [0, 0, -1], f: floor, k: 1.1 }, { c: [x * 1.2, .022, z - .16], r: [.026, .020], n: [0, 0, -1], f: floor, tip: [x * 1.2, .014, z - .172] }], 4, { slot: FIXED, col: SHOE, capA: true, capB: true });
  }
  return b.build(1);
}

// ---------------------------------------------------------------------------------------------- test scene

const WARDROBE = [['#e9e4d8', '#34465e', '#c98f6b', '#2c211b'], ['#c4513f', '#3e5c86', '#d9a47f', '#4b2d1c'], ['#e3b23c', '#2f6d68', '#8a5a3e', '#1d1613'],
  ['#7d8a78', '#5b5145', '#cf9a7a', '#b9b4aa'], ['#4a7fa5', '#8c8266', '#e0b08d', '#7a4a26'], ['#f0f0ea', '#a8433a', '#d6a07a', '#3a271a'], ['#6b8f5a', '#2d2f38', '#c98f6b', '#2c211b'], ['#f2d7cf', '#4c5a78', '#d9a47f', '#5a3420']];

/** Material for one figure with its four clothes colours as uniforms (for tests; the game colours per instance). */
function demoMaterial(cols, uTime) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = uTime; s.uniforms.uCol = { value: cols.map((c) => new THREE.Color(c)) }; patchPerson(s);
    s.vertexShader = s.vertexShader.replace('attribute float part;', 'attribute float part;\nattribute float slot;\nuniform vec3 uCol[4];')
      .replace('#include <color_vertex>', '#include <color_vertex>\n{ int k_ = int(slot + .5); if (k_ > 0) vColor.rgb *= uCol[k_ - 1]; }');
  };
  return m;
}

/** All six in mid-stride plus two seated ones. stride 0 shows them standing. phase shifts the step. */
export function demoPeople(stride = 1, phase = 1.2, only = null) {
  const G = new THREE.Group(), uTime = { value: 0 }, depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (s) => { s.uniforms.uTime = uTime; patchPerson(s, true); };
  const add = (g, i, x, w) => {
    g.setAttribute('aWalk', new THREE.InstancedBufferAttribute(new Float32Array(w), 2));
    const m = new THREE.InstancedMesh(g, demoMaterial(WARDROBE[i], uTime), 1); m.setMatrixAt(0, new THREE.Matrix4()); m.position.x = x; m.customDepthMaterial = depth; G.add(m);
  };
  const list = only ?? [0, 1, 2, 3, 4, 5, 6, 7];
  list.forEach((i, k) => add(i < 6 ? makePerson(i) : makeSeated(i - 6), i, (k - (list.length - 1) / 2) * .95, i < 6 ? [phase + (list.length > 1 ? i * .5 : 0), stride] : [0, 0]));
  G.userData.uTime = uTime; return G;
}
