// Shared pieces for the Belém river models. The geometry helpers are the ones of ../landmarks.js (which does not export them).
import * as THREE from 'three';
import { box, cyl, cone, sphere, tube, lathe, extrude, merge, tint, place } from '../kit.js';
import { rng, lerp, clamp } from '../../util.js';
const PI = Math.PI, { sin, cos, sqrt, atan2, abs, hypot, floor, round, max, min } = Math;
const LIME3 = '#bcb09b';
// ---------------------------------------------------------------- geometry helpers
/** Triangle soup (flat normals) or indexed mesh (smooth normals) to a kit-style geometry. */
function mesh(pos, color, index) {
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (index) { g.setIndex(index); g.computeVertexNormals(); g = g.toNonIndexed(); } else g.computeVertexNormals();
  return tint(g, color);
}
const area = (o) => { let s = 0; for (let i = 0; i < o.length; i++) { const p = o[i], q = o[(i + 1) % o.length]; s += p[0] * q[1] - q[0] * p[1]; } return s / 2; };
const ccw = (o) => (area(o) > 0 ? o : [...o].reverse());
/** Grow (d > 0) or shrink a closed [x,z] outline with mitred corners. */
function offset(o, d) {
  const n = o.length;
  return o.map((p, i) => {
    const a = o[(i + n - 1) % n], b = o[(i + 1) % n];
    let e = [p[0] - a[0], p[1] - a[1]], f = [b[0] - p[0], b[1] - p[1]];
    const le = hypot(...e) || 1, lf = hypot(...f) || 1; e = [e[1] / le, -e[0] / le]; f = [f[1] / lf, -f[0] / lf];
    const m = [e[0] + f[0], e[1] + f[1]], k = 2 / max(0.5, m[0] * m[0] + m[1] * m[1]);
    return [p[0] + m[0] * k * d, p[1] + m[1] * k * d];
  });
}
/** Lid over an outline. up = true faces the sky. */
function lid(o, y, color, up = true) {
  const v = o.map((p) => new THREE.Vector2(p[0], p[1])), pos = [];
  for (const t of THREE.ShapeUtils.triangulateShape(v, [])) for (const i of up ? [t[0], t[2], t[1]] : t) pos.push(o[i][0], y, o[i][1]);
  return mesh(pos, color);
}
/** Skin through closed rings of [x,y,z] (same count, counter-clockwise in x/z, bottom to top). Normals are smooth around, hard between bands. */
function rings(list, color, { smooth = true, all = false } = {}) {
  const n = list[0].length, out = [];
  if (all) {
    const pos = list.flat(2), ix = [];
    for (let r = 0; r + 1 < list.length; r++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = r * n; ix.push(a + i, a + n + j, a + j, a + i, a + n + i, a + n + j); }
    return mesh(pos, color, ix);
  }
  for (let r = 0; r + 1 < list.length; r++) {
    const A = list[r], B = list[r + 1], c = Array.isArray(color) ? color[r % color.length] : color;
    if (smooth) {
      const ix = []; for (let i = 0; i < n; i++) { const j = (i + 1) % n; ix.push(i, n + j, j, i, n + i, n + j); }
      out.push(mesh([...A, ...B].flat(), c, ix));
    } else {
      const pos = []; for (let i = 0; i < n; i++) { const j = (i + 1) % n; pos.push(...A[i], ...B[j], ...A[j], ...A[i], ...B[i], ...B[j]); }
      out.push(mesh(pos, c));
    }
  }
  return merge(out);
}
/** Outline pushed up from y0 to y1, with a lid. */
const prism = (o, y0, y1, color, { top = color, smooth = false } = {}) => { o = ccw(o);
  return merge(rings([o.map((p) => [p[0], y0, p[1]]), o.map((p) => [p[0], y1, p[1]])], color, { smooth }), top && lid(o, y1, top)); };
/** Moulded body: profile = [[offset, y], ...] applied to an outline. */
const moulded = (o, profile, color, { top = color, smooth = false } = {}) => { o = ccw(o);
  const rs = profile.map(([d, y]) => offset(o, d).map((p) => [p[0], y, p[1]]));
  return merge(rings(rs, color, { smooth }), top && lid(rs.at(-1).map((p) => [p[0], p[2]]), profile.at(-1)[1], top)); };
/** Smooth limb: path = [[x,y,z, r, r2], ...]; r is measured along the side axis (x, or z for limbs that run along x). folds = drapery depth. */
function limb(path, color, seg = 7, { folds = 0, ref } = {}) {
  const P = path.map((p) => new THREE.Vector3(p[0], p[1], p[2])), n = P.length, pos = [], ix = [];
  const span = P[n - 1].clone().sub(P[0]); const R = ref ? new THREE.Vector3(...ref) : abs(span.x) > max(abs(span.y), abs(span.z)) ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
  P.forEach((c, i) => {
    const t = P[min(i + 1, n - 1)].clone().sub(P[max(i - 1, 0)]).normalize();
    const s = R.clone().addScaledVector(t, -R.dot(t)).normalize(), u = t.clone().cross(s), r = path[i][3], q = path[i][4] ?? r, f = path[i][5] ?? folds;
    for (let k = 0; k < seg; k++) { const a = (k / seg) * 2 * PI, m = 1 + (k % 2 ? -f : f); const v = c.clone().addScaledVector(s, cos(a) * r * m).addScaledVector(u, sin(a) * q * m); pos.push(v.x, v.y, v.z); }
  });
  for (let i = 0; i + 1 < n; i++) for (let k = 0; k < seg; k++) { const j = (k + 1) % seg, a = i * seg, b = a + seg; ix.push(a + k, a + j, b + k, a + j, b + j, b + k); }
  for (const [i, f] of [[0, 1], [n - 1, 0]]) { const c = pos.length / 3; pos.push(P[i].x, P[i].y, P[i].z); for (let k = 0; k < seg; k++) { const j = (k + 1) % seg, a = i * seg; f ? ix.push(c, a + j, a + k) : ix.push(c, a + k, a + j); } }
  return mesh(pos, color, ix);
}
/** Thin sheet seen from both sides, in the x/y plane. The two faces stand 8 cm apart so that they do not shade each other. */
function sheet(outline, holes, color, x = 0, y = 0, z = 0, rot) {
  const s = new THREE.Shape(outline.map((p) => new THREE.Vector2(...p))); for (const h of holes) s.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(...p))));
  const f = new THREE.ShapeGeometry(s).toNonIndexed(); f.deleteAttribute('uv'); tint(f, color);
  return place(merge(f.clone().translate(0, 0, 0.04), flip(f).translate(0, 0, -0.04)), x, y, z, rot);
}
/** Turn a geometry inside out (order of vertices and normals). */
function flip(g, normals = true) {
  for (const a of Object.values(g.attributes)) for (let i = 0; i < a.count; i += 3) for (let k = 0; k < 3; k++) { const i1 = (i + 1) * 3 + k, i2 = (i + 2) * 3 + k, t = a.array[i1]; a.array[i1] = a.array[i2]; a.array[i2] = t; }
  if (normals) { const n = g.attributes.normal.array; for (let i = 0; i < n.length; i++) n[i] = -n[i]; }
  return g;
}
const mirrorX = (g) => { const o = g.clone(); for (const k of ['position', 'normal']) { const a = o.attributes[k].array; for (let i = 0; i < a.length; i += 3) a[i] = -a[i]; } return flip(o, false); };
const at = (g, x, y, z, ry = 0, s = 1) => place(g.clone(), x, y, z, [0, ry, 0], s);
/** Box without its hidden bottom (10 triangles). */
function slab(w, h, d, color, x = 0, y = 0, z = 0, ry = 0) {
  const a = w / 2, b = d / 2, q = [], f = (p1, p2, p3, p4) => q.push(...p1, ...p2, ...p3, ...p1, ...p3, ...p4);
  f([-a, 0, b], [a, 0, b], [a, h, b], [-a, h, b]); f([a, 0, -b], [-a, 0, -b], [-a, h, -b], [a, h, -b]);
  f([a, 0, b], [a, 0, -b], [a, h, -b], [a, h, b]); f([-a, 0, -b], [-a, 0, b], [-a, h, b], [-a, h, -b]); f([-a, h, b], [a, h, b], [a, h, -b], [-a, h, -b]);
  return place(mesh(q, color), x, y, z, [0, ry, 0]);
}
/** Flat picture on a wall: outline in x/y facing +z, then placed. Use for dark windows. */
function decal(outline, color, x, y, z, ry = 0) {
  const g = new THREE.ShapeGeometry(new THREE.Shape(outline.map((p) => new THREE.Vector2(...p)))).toNonIndexed(); g.deleteAttribute('uv');
  return place(tint(g, color), x, y, z, [0, ry, 0]);
}
const UNIT = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
const rect = (w, h, y = 0) => [[-w / 2, y], [w / 2, y], [w / 2, y + h], [-w / 2, y + h]];
/** Opening with a round head: half width w, springing height s, floor y0. */
const round_ = (w, s, y0 = 0, n = 10, x = 0) => [[x + w, y0], ...Array.from({ length: n + 1 }, (_, i) => [x + w * cos((i / n) * PI), s + w * sin((i / n) * PI)]), [x - w, y0]];
/** Opening with a pointed head, apex h above the springing. */
function pointed(w, s, h, y0 = 0, n = 5, x = 0) {
  const R = (h * h + w * w) / (2 * w), e = atan2(h, R - w), o = [[x + w, y0]];
  for (let i = 0; i <= n; i++) { const t = (i / n) * e; o.push([x + w - R + R * cos(t), s + R * sin(t)]); }
  for (let i = n - 1; i >= 0; i--) { const t = (i / n) * e; o.push([x - w + R - R * cos(t), s + R * sin(t)]); }
  o.push([x - w, y0]); return o;
}
/** Wall outline x0..x1, y0..y1 with openings that reach the floor (each a list from round_/pointed, right to left). */
const gateWall = (x0, x1, y0, y1, ...open) => [[x0, y0], ...open.flatMap((o) => [...o].reverse()), [x1, y0], [x1, y1], [x0, y1]];
/** Band around an arch head: outline between two openings of the same kind. */
const archBand = (outer, inner) => [...outer, ...[...inner].reverse()];
const circle = (r, n = 16, x = 0, y = 0) => Array.from({ length: n }, (_, i) => [x + r * cos((i / n) * 2 * PI), y + r * sin((i / n) * 2 * PI)]);
/** Merlons along a line at height y. */
function merlons(ax, az, bx, bz, y, color, { w = 0.9, gap = 0.75, h = 1.2, t = 0.5 } = {}) {
  const L = hypot(bx - ax, bz - az), n = max(1, round((L + gap) / (w + gap))), ry = -atan2(bz - az, bx - ax), out = [];
  for (let i = 0; i < n; i++) { const k = n === 1 ? 0.5 : (w / 2 + (i * (L - w)) / (n - 1)) / L; const c = Array.isArray(color) ? color[(i * 7 + round(abs(ax))) % color.length] : color;
    out.push(slab(w, h, t, c, lerp(ax, bx, k), y, lerp(az, bz, k), ry)); }
  return out;
}
/** Hipped roof over a four-sided outline; the ridge runs along the longer side. inset pulls the ridge ends in. */
function hip(o, y, rise, color, inset = 1, eave = 0.3) {
  o = offset(ccw(o), eave); const d = (p, q) => hypot(p[0] - q[0], p[1] - q[1]); if (d(o[0], o[1]) < d(o[1], o[2])) o = [o[1], o[2], o[3], o[0]];
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], e = mid(o[1], o[2]), f = mid(o[3], o[0]), L = d(e, f), W = d(o[1], o[2]), k = min(0.5, (inset * W) / 2 / L);
  const E = [lerp(e[0], f[0], k), y + rise, lerp(e[1], f[1], k)], F = [lerp(f[0], e[0], k), y + rise, lerp(f[1], e[1], k)], [a, b, c, g] = o.map((p) => [p[0], y, p[1]]);
  return merge(mesh([...a, ...E, ...b, ...a, ...F, ...E, ...b, ...E, ...c, ...c, ...F, ...g, ...c, ...E, ...F, ...g, ...F, ...a], color), lid(o, y, LIME3, false));
}
const quad = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
/** Soft stains: low-frequency noise per vertex plus a darker foot. */
function weather(g, amt = 0.07, foot = 0, footH = 3) {
  const p = g.attributes.position.array, c = g.attributes.color.array;
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i], y = p[i + 1], z = p[i + 2]; const n = sin(x * 0.71 + y * 0.37 + 1.3) * sin(z * 0.63 - y * 0.41 + 0.7) + 0.6 * sin(x * 1.9 + z * 2.3 + y * 1.1);
    const f = (1 + amt * n * 0.62) * (1 - foot * max(0, 1 - max(0, y) / footH)); c[i] *= f; c[i + 1] *= f; c[i + 2] *= f;
  }
  return g;
}
const bake = (a, ...parts) => merge(parts).rotateY(a);
const solid = (a, ...list) => list.map(([x, z, hx, hz, h, yaw = 0]) => ({ x: +(x * cos(a) + z * sin(a)).toFixed(2), z: +(-x * sin(a) + z * cos(a)).toFixed(2), hx, hz, yaw: a + yaw, h }));

// ---------------------------------------------------------------- figures (all face +z, feet on y = 0)
const HANG = [[0.115, 0.775, 0, 0.034], [0.15, 0.62, 0.01, 0.028], [0.14, 0.47, 0.05, 0.02]];
/** Standing figure of height h. armL is on +x, armR on -x; paths are in units of the height. */
function figure(h, color, { seg = 12, armL = HANG, armR, legs = false, cloak = false, hair = true, low = false, folds = 0.12, head = 8, extra = [] } = {}) {
  if (low) { seg = 8; head = 6; hair = false; }
  const p = [], R = armR ?? HANG.map(([x, ...r]) => [-x, ...r]);
  if (legs) {
    for (const s of [1, -1]) p.push(limb([[s * 0.06, 0, 0.075, 0.03, 0.02], [s * 0.06, 0.03, s > 0 ? 0.03 : 0, 0.032, 0.035], [s * 0.058, 0.25, s > 0 ? 0.02 : 0, 0.042], [s * 0.05, 0.5, 0, 0.055]], color, 6));
    p.push(limb([[0, 0.3, 0, 0.135, 0.11, folds], [0, 0.45, 0, 0.115, 0.095, folds], [0, 0.6, 0, 0.09, 0.075, 0.02], [0, 0.72, 0.01, 0.11, 0.08, 0], [0, 0.79, 0, 0.115, 0.065, 0], [0, 0.84, 0, 0.055, 0.045, 0], [0, 0.89, 0.005, 0.034, 0.034, 0]], color, seg));
  } else {
    p.push(limb([[0, 0, 0, 0.155, 0.135, folds], [0.005, 0.12, 0, 0.14, 0.12, folds], [0.012, 0.32, 0, 0.115, 0.098, folds], [0.012, 0.5, 0, 0.108, 0.088, folds * 0.6], [0.004, 0.61, 0, 0.083, 0.066, 0.02], [0, 0.72, 0.012, 0.107, 0.08, 0], [0, 0.79, 0, 0.112, 0.063, 0], [0, 0.84, 0, 0.055, 0.045, 0], [0, 0.89, 0.005, 0.033, 0.033, 0]], color, seg));
  }
  if (cloak) p.push(limb([[0, 0.05, -0.13, 0.16, 0.05, 0.12], [0, 0.35, -0.11, 0.15, 0.05, 0.12], [0, 0.65, -0.075, 0.125, 0.05, 0.05], [0, 0.82, -0.03, 0.09, 0.05, 0]], color, seg));
  const joint = (a) => [[Math.sign(a[0][0]) * 0.05, 0.785, 0, 0.036], ...a]; // shoulders grow out of the chest
  p.push(limb(joint(armL), color, low ? 4 : 5), limb(joint(R), color, low ? 4 : 5), sphere(0.056, color, 0, 0.935, 0.008, [0.86, 1.14, 1], head, 5), hair && sphere(0.056, color, 0, 0.95, -0.012, [0.98, 1.05, 1], head, 4), ...extra);
  return place(merge(p), 0, 0, 0, [0, 0, 0], h);
}
/** Seated draped figure; h is its height when it would stand. */
function seated(h, color, { armL = [[0.115, 0.5, 0, 0.034], [0.15, 0.36, 0.05, 0.028], [0.1, 0.27, 0.16, 0.02]], armR, seg = 10, head = 8, extra = [] } = {}) {
  const R = armR ?? armL.map(([x, ...r]) => [-x, ...r]);
  return place(merge(
    limb([[0, 0, 0.275, 0.125, 0.08, 0.16], [0, 0.11, 0.27, 0.112, 0.066, 0.16], [0, 0.22, 0.245, 0.115, 0.075, 0.08], [0, 0.265, 0.12, 0.13, 0.075, 0.04], [0, 0.25, -0.02, 0.125, 0.09, 0]], color, seg, { ref: [1, 0, 0] }),
    limb([[0, 0.16, -0.02, 0.12, 0.1], [0, 0.3, -0.01, 0.095, 0.08], [0, 0.44, 0.01, 0.107, 0.078], [0, 0.52, 0, 0.11, 0.06], [0, 0.565, 0, 0.05, 0.042], [0, 0.61, 0.008, 0.033]], color, seg),
    limb([[0.05, 0.51, 0, 0.036], ...armL], color, 5), limb([[-0.05, 0.51, 0, 0.036], ...R], color, 5), sphere(0.056, color, 0, 0.665, 0.012, [0.86, 1.14, 1], head, 5), sphere(0.056, color, 0, 0.68, -0.01, [0.98, 1.05, 1], head, 4), ...extra), 0, 0, 0, [0, 0, 0], h);
}
/** Reclining figure along x (head at +x), length about l. */
const reclining = (l, color) => place(merge(
  limb([[-0.55, 0.05, 0.05, 0.05], [-0.25, 0.16, 0.06, 0.1], [0, 0.13, 0, 0.13], [0.16, 0.24, 0, 0.12], [0.3, 0.42, 0, 0.13], [0.36, 0.5, 0, 0.06], [0.38, 0.56, 0, 0.045]], color, 7),
  limb([[-0.5, 0.04, -0.06, 0.045], [-0.2, 0.09, -0.08, 0.08], [0, 0.12, -0.03, 0.1]], color, 5), limb([[0.3, 0.45, 0.1, 0.045], [0.45, 0.2, 0.12, 0.04], [0.5, 0.03, 0.1, 0.04]], color, 4),
  limb([[0.3, 0.45, -0.08, 0.045], [0.12, 0.34, -0.14, 0.04], [-0.1, 0.24, -0.1, 0.03]], color, 4), sphere(0.075, color, 0.4, 0.62, 0, [0.95, 1.15, 0.95], 7, 5)), 0, 0, 0, [0, 0, 0], l);
/** Wing that rises from (0,0) to the outside (+x) and up. */
const wing = (h, color) => sheet([[0, 0], [0.1, -0.12], [0.2, -0.3], [0.3, -0.24], [0.4, -0.05], [0.5, 0.2], [0.52, 0.45], [0.44, 0.52], [0.3, 0.42], [0.12, 0.22]].map(([x, y]) => [x * h, y * h]), [], color);
/** Horse facing +z in real metres (withers 1.6). raise = the lifted foreleg. */
function horse(color, dark, { low = false } = {}) {
  const leg = (pts) => limb(pts, color, 6), p = [];
  p.push(limb([[0, 1.3, -0.95, 0.1, 0.12], [0, 1.33, -0.84, 0.25, 0.27], [0, 1.3, -0.55, 0.31, 0.35], [0, 1.24, -0.15, 0.31, 0.34], [0, 1.24, 0.25, 0.3, 0.35], [0, 1.32, 0.58, 0.24, 0.33], [0, 1.4, 0.76, 0.12, 0.18]], color, 10));
  p.push(limb([[0, 1.3, 0.42, 0.2, 0.32], [0, 1.6, 0.74, 0.15, 0.25], [0, 1.88, 0.94, 0.115, 0.18], [0, 2.08, 1.02, 0.1, 0.14], [0, 2.18, 1.03, 0.07, 0.09]], color, 9));
  p.push(limb([[0, 2.17, 0.93, 0.07, 0.08], [0, 2.12, 1.05, 0.105, 0.13], [0, 1.98, 1.24, 0.085, 0.11], [0, 1.8, 1.42, 0.06, 0.075], [0, 1.74, 1.47, 0.055, 0.06]], color, 8));
  for (const s of [1, -1]) p.push(cone(0.035, 0.15, color, s * 0.06, 2.2, 0.98, 4));
  p.push(limb([[0, 2.24, 1.02, 0.03, 0.06], [0, 2.1, 0.86, 0.045, 0.1], [0, 1.85, 0.72, 0.05, 0.13], [0, 1.6, 0.48, 0.05, 0.12]], dark, 6));
  p.push(limb([[0, 1.45, -0.86, 0.05], [0, 1.48, -1.06, 0.075], [0, 1.2, -1.28, 0.1], [0, 0.8, -1.34, 0.085], [0, 0.45, -1.28, 0.03]], dark, 7));
  if (!low) {
    p.push(leg([[0.16, 1.2, 0.52, 0.13, 0.17], [0.17, 1.0, 0.72, 0.09, 0.11], [0.17, 0.92, 0.96, 0.065], [0.17, 0.68, 0.94, 0.045], [0.17, 0.52, 0.84, 0.05], [0.17, 0.44, 0.76, 0.055]]));
    p.push(leg([[-0.16, 1.2, 0.5, 0.12, 0.17], [-0.16, 0.85, 0.52, 0.075, 0.09], [-0.16, 0.5, 0.54, 0.055], [-0.16, 0.16, 0.54, 0.045], [-0.16, 0.08, 0.58, 0.065], [-0.16, 0, 0.6, 0.075]]));
    p.push(leg([[0.17, 1.25, -0.66, 0.14, 0.26], [0.18, 0.88, -0.72, 0.09, 0.14], [0.18, 0.58, -0.94, 0.055, 0.07], [0.18, 0.18, -0.88, 0.045], [0.18, 0.08, -0.84, 0.065], [0.18, 0, -0.82, 0.075]]));
    p.push(leg([[-0.17, 1.25, -0.6, 0.14, 0.26], [-0.18, 0.88, -0.5, 0.09, 0.14], [-0.18, 0.56, -0.62, 0.055, 0.07], [-0.18, 0.18, -0.5, 0.045], [-0.18, 0.08, -0.46, 0.065], [-0.18, 0, -0.44, 0.075]]));
  }
  return merge(p);
}
/** Rider in armour with cloak and plumed helmet, for horse(). */
const rider = (color, dark) => merge(
  limb([[0, 1.5, -0.12, 0.2, 0.17], [0, 1.72, -0.12, 0.15, 0.13], [0, 1.95, -0.1, 0.2, 0.14], [0, 2.07, -0.12, 0.2, 0.11], [0, 2.14, -0.12, 0.1, 0.08], [0, 2.22, -0.1, 0.06]], color, 10),
  ...[1, -1].map((s) => limb([[s * 0.12, 1.55, -0.08, 0.13], [s * 0.34, 1.42, 0.16, 0.1], [s * 0.39, 1.05, 0.12, 0.075], [s * 0.38, 0.86, 0.1, 0.055], [s * 0.38, 0.82, 0.28, 0.04]], color, 6, { ref: [0, 0, 1] })),
  limb([[-0.2, 2.02, -0.1, 0.075], [-0.38, 1.85, 0.05, 0.06], [-0.4, 1.95, 0.36, 0.045], [-0.4, 1.98, 0.42, 0.05]], color, 6, { ref: [0, 1, 0] }), tube([-0.4, 1.78, 0.46], [-0.4, 2.5, 0.34], 0.025, dark, 4),
  limb([[0.2, 2.02, -0.1, 0.075], [0.32, 1.8, 0.02, 0.06], [0.14, 1.68, 0.3, 0.045]], color, 6),
  limb([[0, 2.08, -0.2, 0.2, 0.06], [0, 1.8, -0.36, 0.27, 0.08, 0.12], [0, 1.5, -0.62, 0.34, 0.08, 0.14], [0, 1.28, -0.9, 0.34, 0.06, 0.14]], dark, 10),
  sphere(0.115, color, 0, 2.32, -0.08, [0.86, 1.12, 1], 8, 6), sphere(0.13, dark, 0, 2.38, -0.1, [0.95, 0.85, 1.1], 8, 5),
  limb([[0, 2.42, 0.02, 0.03], [0, 2.56, -0.06, 0.07], [0, 2.58, -0.2, 0.075], [0, 2.42, -0.34, 0.05], [0, 2.26, -0.36, 0.02]], dark, 6));
/** Walking lion facing +z, in metres (shoulder 1.1). */
const lion = (color, dark) => merge(
  limb([[0, 0.88, -0.98, 0.1], [0, 0.88, -0.86, 0.22, 0.25], [0, 0.85, -0.45, 0.23, 0.25], [0, 0.86, 0.1, 0.25, 0.29], [0, 0.95, 0.5, 0.26, 0.33], [0, 1.05, 0.72, 0.18, 0.22]], color, 9),
  sphere(0.42, dark, 0, 1.12, 0.66, [0.92, 1.08, 0.8], 10, 7), sphere(0.23, color, 0, 1.22, 1.0, [0.95, 1, 1], 8, 6), limb([[0, 1.2, 1.08, 0.13, 0.12], [0, 1.15, 1.3, 0.1, 0.09]], color, 6),
  ...[[0.17, 0.5, 0.14], [-0.17, 0.5, -0.08], [0.17, -0.7, -0.12], [-0.17, -0.7, 0.12]].map(([x, z, d]) => limb([[x, 0.85, z, 0.13, 0.17], [x, 0.48, z + d * 0.4, 0.085], [x, 0.12, z + d, 0.07], [x, 0.05, z + d + 0.05, 0.09, 0.05], [x, 0.05, z + d + 0.2, 0.08, 0.05]], color, 6, { ref: [1, 0, 0] })),
  limb([[0, 0.95, -0.95, 0.045], [0, 0.75, -1.25, 0.035], [0, 0.4, -1.3, 0.03], [0, 0.3, -1.5, 0.035], [0, 0.38, -1.62, 0.07]], dark, 5));
/** Ox, elephant and other broad beasts, lying: just the body with a head. */
const ox = (color) => merge(limb([[0, 0.95, -1.1, 0.12], [0, 0.95, -0.95, 0.3, 0.33], [0, 0.9, -0.3, 0.34, 0.38], [0, 0.95, 0.4, 0.31, 0.38], [0, 1.1, 0.75, 0.2, 0.26], [0, 1.1, 0.95, 0.15, 0.17], [0, 0.95, 1.25, 0.12, 0.13], [0, 0.85, 1.4, 0.09, 0.09]], color, 7),
  ...[[0.2, 0.5], [-0.2, 0.62], [0.2, -0.85], [-0.2, -0.75]].map(([x, z]) => limb([[x, 0.85, z, 0.13, 0.16], [x, 0.4, z, 0.08], [x, 0, z + 0.05, 0.075]], color, 4)),
  ...[1, -1].map((s) => limb([[s * 0.1, 1.22, 1.0, 0.045], [s * 0.3, 1.3, 1.02, 0.035], [s * 0.36, 1.48, 1.08, 0.012]], LIME3, 4)));

// ---------------------------------------------------------------- parts used by several buildings
/** Corinthian-looking column, total height h, shaft radius r. */
const column = (h, r, color, seg = 14, ped = 0) => merge(slab(r * 2.9, 0.22, r * 2.9, color), lathe([[r * 1.4, 0.2], [r * 1.42, 0.34], [r * 1.15, 0.44], [r * 1.22, 0.58], [r, 0.7], [r, h * 0.35], [r * 0.86, h - r * 2.6], [r * 0.98, h - r * 2.5], [r * 0.88, h - r * 2.35], [r * 1.02, h - r * 1.5], [r * 0.98, h - r * 1.4], [r * 1.4, h - r * 0.4]], color, seg), slab(r * 2.7, r * 0.42, r * 2.7, color, 0, h - r * 0.42, 0));
/** Royal arms: shield, crown and side scrolls; faces +z, height about h. */
const arms = (h, color, dark = color) => place(merge(
  extrude([[0, 0], [0.24, 0.12], [0.33, 0.32], [0.33, 0.62], [-0.33, 0.62], [-0.33, 0.32], [-0.24, 0.12]], 0.16, color), sphere(0.2, dark, 0, 0.38, 0.07, [0.8, 1, 0.35], 8, 6),
  place(lathe([[0.24, 0.6], [0.26, 0.68], [0.2, 0.7], [0.25, 0.8], [0.12, 0.9], [0.05, 0.93], [0.05, 1.0], [0, 1.02]], color, 8), 0, 0, 0.02, [0, 0, 0], [1, 1, 0.55]), ...[1, -1].map((s) => extrude([[0.3, 0.7], [0.42, 0.74], [0.47, 0.6], [0.55, 0.56], [0.5, 0.44], [0.55, 0.34], [0.46, 0.26], [0.46, 0.14], [0.34, 0.12], [0.26, 0], [0.16, 0.02], [0.3, 0.3]].map(([x, y]) => [s * x, y]), 0.09, dark))), 0, 0, 0, [0, 0, 0], h);
/** Balustrade along a line: plinth, rail and posts, with dark gaps suggested by spacing. */
function balustrade(ax, az, bx, bz, y, color, { h = 1.1, step = 1.1, w = 0.32, t = 0.3 } = {}) {
  const L = hypot(bx - ax, bz - az), ry = -atan2(bz - az, bx - ax), n = max(2, round(L / step)), mx = (ax + bx) / 2, mz = (az + bz) / 2, out = [slab(L + t, 0.18, t, color, mx, y, mz, ry), box(L + t, 0.18, t * 1.25, color, mx, y + h - 0.18, mz, [0, ry, 0])];
  for (let i = 0; i <= n; i++) { const g = slab(i % 4 ? w * 0.6 : w * 1.4, h - 0.3, i % 4 ? t * 0.6 : t * 1.1, color, lerp(ax, bx, i / n), y + 0.15, lerp(az, bz, i / n), ry); out.push(g); }
  return out;
}


// ---------------------------------------------------------------- additions for Belém
/** World point to the local frame of a model (at, a): the inverse of bake(a) and the move to at. */
export const frame = (at, a) => (X, Z) => { const x = X - at.x, z = Z - at.z; return [x * cos(a) - z * sin(a), x * sin(a) + z * cos(a)]; };
const pick = (r, c) => (Array.isArray(c) ? c[floor(r() * c.length)] : c);
/** Quads with one colour each: list of [p0,p1,p2,p3] (counter-clockwise from outside) and their colours. */
export function quads(list, cols) {
  const pos = [], col = [], c = new THREE.Color();
  list.forEach((q, i) => { pos.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]); c.set(cols[i]); for (let k = 0; k < 6; k++) col.push(c.r, c.g, c.b); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
/** Stone courses on every side of an outline; batter = [offset at y0, offset at y1]; skip = edges left out. */
export function masonry(o, y0, y1, pal, { w = 1.5, h = 0.75, batter = [0, 0], seed = 1, skip = [] } = {}) {
  o = ccw(o); const r = rng(seed), A = offset(o, batter[0]), B = offset(o, batter[1]), n = max(1, round((y1 - y0) / h)), Q = [], C = [];
  for (let e = 0; e < o.length; e++) { if (skip.includes(e)) continue; const f = (e + 1) % o.length, L = hypot(o[f][0] - o[e][0], o[f][1] - o[e][1]), m = max(1, round(L / w));
    for (let j = 0; j < n; j++) { const v0 = j / n, v1 = (j + 1) / n, sh = j % 2 && m > 1 ? 0.5 : 0, cuts = [0]; for (let i = 1; i <= m - (sh ? 0 : 1); i++) cuts.push((i - sh) / m); cuts.push(1);
      const P = (u, v) => [lerp(lerp(A[e][0], A[f][0], u), lerp(B[e][0], B[f][0], u), v), lerp(y0, y1, v), lerp(lerp(A[e][1], A[f][1], u), lerp(B[e][1], B[f][1], u), v)];
      for (let i = 0; i + 1 < cuts.length; i++) { Q.push([P(cuts[i], v0), P(cuts[i], v1), P(cuts[i + 1], v1), P(cuts[i + 1], v0)]); C.push(pick(r, pal)); } } }
  return quads(Q, C);
}
/** Twisted rope along a path of [x,y,z]. */
export function rope(path, r, c1, c2, { closed = false, step = 0.66, turn = 0.76 } = {}) {
  const P = []; const src = closed ? [...path, path[0]] : path;
  for (let i = 0; i + 1 < src.length; i++) { const a = src[i], b = src[i + 1], L = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = max(1, round(L / step)); for (let k = 0; k < n; k++) P.push(a.map((v, j) => lerp(v, b[j], k / n))); } P.push(src.at(-1));
  const pos = [], col = [], ix = [], A = new THREE.Color(c1), B = new THREE.Color(c2), S = 4, t = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), s = new THREE.Vector3(), u = new THREE.Vector3();
  P.forEach((p, i) => { const a = P[max(0, i - 1)], b = P[min(P.length - 1, i + 1)]; t.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); (abs(t.y) > 0.9 ? s.set(1, 0, 0) : s.crossVectors(t, up)).normalize(); u.crossVectors(s, t);
    for (let k = 0; k < S; k++) { const q = (k / S) * 2 * PI + i * turn, m = k % 2 ? r * 0.74 : r, c = k % 2 ? B : A; pos.push(p[0] + (s.x * cos(q) + u.x * sin(q)) * m, p[1] + (s.y * cos(q) + u.y * sin(q)) * m, p[2] + (s.z * cos(q) + u.z * sin(q)) * m); col.push(c.r, c.g, c.b); } });
  for (let i = 0; i + 1 < P.length; i++) for (let k = 0; k < S; k++) { const j = (k + 1) % S, a = i * S, b = a + S; ix.push(a + k, b + k, a + j, a + j, b + k, b + j); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); const o = g.toNonIndexed(); return o;
}
/** Lid with holes at height y, facing up. */
export function floorH(o, holes, y, color) {
  const V = (l) => l.map((p) => new THREE.Vector2(p[0], p[1])), O = ccw(o), H = holes.map((h) => [...ccw(h)].reverse()), all = [O, ...H].flat(), pos = [];
  for (const t of THREE.ShapeUtils.triangulateShape(V(O), H.map(V))) for (const i of [t[0], t[2], t[1]]) pos.push(all[i][0], y, all[i][1]);
  return mesh(pos, color);
}
/** Window in the plane of a facade (x along, y up, +z outwards): dark opening, frame, optional glazing bars. head: 0 flat, 1 round, >1 pointed. */
export function win(w, h, { glass = '#3a4148', frame = '#ece4d2', t = 0.16, d = 0.22, head = 1, n = 6, bars = null, cols = 1, rows = 2, bt = 0.05, sill = true, y = 0 } = {}) {
  const a = w / 2, f = (e) => (head === 0 ? [[a + e, y], [a + e, y + h + e], [-a - e, y + h + e], [-a - e, y]] : head === 1 ? round_(a + e, y + h - a, y, n) : pointed(a + e, y + h - a * head, a * head + e, y, n >> 1)), out = [decal(f(0), glass, 0, 0, 0.06)];
  if (frame) { out.push(extrude(archBand(f(t), f(0)), d, frame, [], 0, 0, d / 2 - 0.02)); if (sill) out.push(slab(w + t * 2.6, 0.14, d + 0.14, frame, 0, y - 0.14, (d + 0.14) / 2 - 0.02)); }
  if (bars) { const H = h - (head ? a * 0.25 : 0); for (let i = 1; i < cols; i++) { const x = -a + (w * i) / cols, k = head === 1 ? y + h - a + sqrt(max(0, a * a - x * x)) : y + h; out.push(decal([[x - bt, y], [x + bt, y], [x + bt, k], [x - bt, k]], bars, 0, 0, 0.11)); } for (let j = 1; j < rows; j++) { const v = y + (H * j) / rows, c = head === 1 && v > y + h - a ? sqrt(max(0, a * a - (v - y - h + a) ** 2)) : a; out.push(decal([[-c, v - bt], [c, v - bt], [c, v + bt], [-c, v + bt]], bars, 0, 0, 0.12)); } }
  return merge(out);
}
/** Box with a stretched hexagonal look is not needed: a plain box in world terms, given as corners. */
export const beam = (a, b, w, h, color) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B), g = box(w, h, L, color, 0, -h / 2, 0), m = new THREE.Matrix4().lookAt(B, A, new THREE.Vector3(0, 1, 0)); g.applyMatrix4(m); const c = A.add(B).multiplyScalar(0.5); g.translate(c.x, c.y, c.z); return g; };
/** Boxes along a wall line [[x,z],...], thickness 2t on the inner side (dir = 1: right of the walking direction seen from above with z down). h = height or function of the middle point. */
export function wallBoxes(pts, dir, t, h, closed = false) { const o = [], n = closed ? pts.length : pts.length - 1; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], L = hypot(b[0] - a[0], b[1] - a[1]), nx = -((b[1] - a[1]) / L) * dir, nz = ((b[0] - a[0]) / L) * dir, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], H = typeof h === 'function' ? h(...m) : h; if (H <= 0 || L < 0.3) continue; const q = Math.ceil(L / 28); for (let k = 0; k < q; k++) o.push({ x: +(lerp(a[0], b[0], (k + 0.5) / q) + nx * t).toFixed(2), z: +(lerp(a[1], b[1], (k + 0.5) / q) + nz * t).toFixed(2), hx: +(L / 2 / q).toFixed(2), hz: t, yaw: +(-atan2(b[1] - a[1], b[0] - a[0])).toFixed(4), h: +H.toFixed(1) }); } return o; }
export { THREE, box, cyl, cone, sphere, tube, lathe, extrude, merge, tint, place, rng, lerp, clamp, mesh, area, ccw, offset, lid, rings, prism, moulded, limb, sheet, flip, mirrorX, at, slab, decal, UNIT, rect, round_, pointed, gateWall, archBand, circle, merlons, hip, quad, weather, bake, solid, HANG, figure, seated, column, arms, balustrade };
