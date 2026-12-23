// Torre de Belém (w24341353). Heights h are counted from the foot of the plinth; the whole tower is then moved down by DROP, so that the plinth stands in the river.
import { box, cyl, cone, sphere, tube, lathe, extrude, merge, place, mesh, ccw, offset, lid, prism, moulded, limb, at, slab, decal, rect, round_, pointed, archBand, circle, weather, bake, solid, figure, masonry, rope, floorH, win, beam, rings, rng } from './river_lib.js';
const PI = Math.PI, { sin, cos, hypot, atan2, round } = Math;
export const TORRE_AT = { x: -6902.02, z: 1757.12 }; const A = -0.1656, DROP = -2.4;
const PAL = ['#e4dccc', '#e0d8c7', '#e8e1d2', '#dbd2c1', '#e2dac9', '#e6dfcf', '#d8d0be'], S1 = '#ebe3d0', S2 = '#d3c7ac', S3 = '#b9ac90', DARK = '#4a4740', WET = ['#6f6a55', '#645f4c', '#7b755e', '#585443'];
const BAST = [[-12.6, 3.1], [-12.6, 27.6], [-5, 34.1], [4.8, 34.1], [12.6, 27.7], [12.6, 3]];
const K = 7, U = 5.55, UP = 1.9, OUT = 0.85; // half widths of the keep and of its top storey; how much higher the keep stands than its loggia was drawn for; how far the walk leans out over the wall

const CROSS = (() => { const s = 0.34, a = 0.07, b = 0.15; return [[a, a], [s, b], [s, -b], [a, -a], [b, -s], [-b, -s], [-a, -a], [-s, -b], [-s, b], [-a, a], [-b, s], [b, s]].reverse(); })();
/** Battlement: a broad stone shield with the cross of the Order of Christ, faces +z. */
const shield = (() => { const o = [[-0.46, 0], [0.46, 0], [0.58, 0.22], [0.58, 1.16], [0.3, 1.06], [0, 1.26], [-0.3, 1.06], [-0.58, 1.16], [-0.58, 0.22]], k = CROSS.map(([x, y]) => [x * 1.18, y * 1.18 + 0.6]); return merge(extrude(o, 0.36, S1), decal(k, '#aca28e', 0, 0, 0.19), extrude([[-0.44, 0.1], [0.44, 0.1], [0, -0.42]], 0.16, S2, [], 0, 0, 0.14)); })();
/** Parapet with shields along a line, outside to the right of a -> b seen from above in x/z when the outline is ccw. */
function shields(a, b, y, { cut = 1.1, pitch = 1.78 } = {}) {
  const L = hypot(b[0] - a[0], b[1] - a[1]), ry = atan2(-(b[1] - a[1]), b[0] - a[0]) + PI, n = Math.max(1, round((L - 2 * cut) / pitch)), p = []; // +z turned to the outside
  for (let i = 0; i < n; i++) { const k = (cut + ((i + 0.5) * (L - 2 * cut)) / n) / L; p.push(at(shield, a[0] + (b[0] - a[0]) * k, y, a[1] + (b[1] - a[1]) * k, ry)); }
  return p;
}
/** Round watch turret on a turned corbel, floor at y = 0. */
function turret(r, h, { seg = 12, slits = 4, turn = 0 } = {}) {
  const p = [lathe([[0.02, -r * 1.75], [r * 0.3, -r * 1.6], [r * 0.36, -r * 1.35], [r * 0.6, -r * 1.1], [r * 0.64, -r * 0.85], [r * 0.9, -r * 0.55], [r * 0.95, -r * 0.3], [r * 1.14, -0.12], [r * 1.14, 0.1], [r, 0.18], [r, h * 0.38], [r * 1.1, h * 0.41], [r, h * 0.44], [r, h - 0.2], [r * 1.12, h - 0.08], [r * 1.15, h + 0.1], [r, h + 0.16]], S1, seg)];
  // melon dome: sixteen lobes, pointed, with a finial of two knobs and a spike
  const D = [[1.02, 0.16], [1.08, 0.16 + r * 0.26], [1.02, 0.16 + r * 0.58], [0.82, 0.16 + r * 0.94], [0.52, 0.16 + r * 1.28], [0.25, 0.16 + r * 1.56], [0.13, 0.16 + r * 1.8]], M = 20;
  const dome = rings(D.map(([R, y], j) => Array.from({ length: M }, (_, i) => { const q = (i / M) * 2 * PI, k = R * r * (i % 2 ? 1 : 0.86 + (j > 4 ? 0.12 : 0)); return [cos(q) * k, h + y, sin(q) * k]; })), S1, { all: true }); { const P = dome.attributes.position.array, c = dome.attributes.color.array; for (let i = 0; i < P.length; i += 3) if (round((atan2(P[i + 2], P[i]) / (2 * PI)) * M + M) % 2 === 0) for (let k = 0; k < 3; k++) c[i + k] *= 0.62; } // dark grooves between the lobes
  p.push(dome, lathe([[0.13, 1.8], [0.27, 1.88], [0.12, 1.98], [0.2, 2.12], [0.07, 2.24], [0.04, 2.7], [0, 2.75]].map(([R, y]) => [R * r, h + 0.16 + r * y]), S1, 6));
  for (let i = 0; i < slits; i++) { const q = turn + (i / slits) * 2 * PI; p.push(at(decal(round_(r * 0.17, h * 0.78, h * 0.5, 4), DARK, 0, 0, 0), sin(q) * (r + 0.02), 0, cos(q) * (r + 0.02), q)); }
  return merge(p);
}
/** Twin window with a colonnette. */
const twin = (w, h) => merge(...[-1, 1].map((s) => place(win(w * 0.42, h, { frame: null, glass: DARK, n: 5 }), s * w * 0.25, 0, 0)), extrude([...round_(w * 0.62, h - w * 0.12, -0.05, 6), ...[...round_(w * 0.5, h - w * 0.21, -0.05, 6)].reverse()], 0.3, S1, [], 0, 0, 0.13), cyl(0.07, 0.07, h - w * 0.2, S1, 0, 0, 0.1, 6), slab(w * 1.35, 0.2, 0.42, S1, 0, -0.22, 0.18));
/** Corbelled balcony with two arches (north, east and west sides); faces +z, wall plane z = 0. y from 12.4 to 16.4. */
function bay() {
  const p = [], w = 2.9, d = 1.15;
  for (const x of [-1.1, 0, 1.1]) p.push(slab(0.36, 0.5, d, S2, x, 12.3, d / 2), slab(0.36, 0.5, d * 0.66, S2, x, 11.8, d * 0.33), slab(0.36, 0.5, d * 0.33, S2, x, 11.3, d * 0.16));
  p.push(slab(w, 0.25, d + 0.12, S1, 0, 12.8, d / 2), decal(rect(w - 0.2, 2.6, 13), DARK, 0, 0, 0.05), extrude([...[[-w / 2, 13.0], [w / 2, 13.0], [w / 2, 15.6], [-w / 2, 15.6]]], 0.22, S1, [round_(0.55, 14.75, 13.95, 6, -0.68).reverse(), round_(0.55, 14.75, 13.95, 6, 0.68).reverse()], 0, 0, d));
  for (const s of [-1, 1]) p.push(place(extrude([[0, 13], [d, 13], [d, 15.6], [0, 15.6]], 0.2, S1, [round_(0.32, 14.9, 13.95, 5, d * 0.45).reverse()]), s * (w / 2 - 0.1), 0, 0, [0, -PI / 2, 0]));
  p.push(mesh([-w / 2 - 0.15, 15.55, d + 0.25, w / 2 + 0.15, 15.55, d + 0.25, w / 2 + 0.15, 16.45, 0, -w / 2 - 0.15, 15.55, d + 0.25, w / 2 + 0.15, 16.45, 0, -w / 2 - 0.15, 16.45, 0], S2), slab(w + 0.3, 0.16, 0.2, S1, 0, 15.45, d + 0.17));
  for (const s of [-0.68, 0.68]) p.push(extrude(CROSS, 0.08, S2, [], s, 13.45, d + 0.14));
  return merge(p);
}
/** Venetian-looking loggia over the full south side: seven arches on corbels. Wall plane z = 0. */
function loggia() {
  const p = [], w = 13.7, d = 1.35, n = 7, st = w / n;
  for (let i = 0; i <= n * 2; i++) { const x = -w / 2 + 0.25 + (i * (w - 0.5)) / (n * 2); p.push(slab(0.34, 0.55, d, S2, x, 10.35, d / 2), slab(0.34, 0.5, d * 0.66, S2, x, 9.85, d * 0.33), slab(0.34, 0.5, d * 0.33, S2, x, 9.35, d * 0.17)); }
  p.push(slab(w + 0.2, 0.3, d + 0.2, S1, 0, 10.9, d / 2 + 0.05), slab(w, 5.4, 0.2, '#8b8371', 0, 11, 0));
  const op = []; for (let i = 0; i < n; i++) op.push(round_(st / 2 - 0.2, 14.35, 12.3, 8, -w / 2 + st * (i + 0.5)).reverse());
  p.push(extrude([[-w / 2, 11.2], [w / 2, 11.2], [w / 2, 15.9], [-w / 2, 15.9]], 0.26, S1, op, 0, 0, d));
  for (let i = 0; i <= n; i++) { const x = -w / 2 + st * i; if (i && i < n) p.push(cyl(0.13, 0.13, 2.05, S1, x, 12.3, d + 0.14, 8), sphere(0.2, S2, x, 14.4, d + 0.14, [1, 0.7, 1], 6, 4)); }
  for (let i = 0; i < n; i++) { const x = -w / 2 + st * (i + 0.5); for (const [a, b] of [[-0.86, -0.29], [-0.29, 0.29], [0.29, 0.86]]) for (const [u, v] of [[a, b], [b, a]]) p.push(beam([x + u, 11.28, d + 0.17], [x + v, 12.2, d + 0.17], 0.09, 0.09, S1)); for (const v of [-0.58, 0, 0.58]) p.push(extrude([[x + v, 11.55], [x + v + 0.14, 11.74], [x + v, 11.93], [x + v - 0.14, 11.74]], 0.1, S1, [], 0, 0, d + 0.2)); p.push(decal(rect(st - 0.3, 0.98, 11.26).map(([u, v]) => [x + u, v]), '#7c7462', 0, 0, d + 0.137), slab(st, 0.12, 0.22, S1, x, 12.2, d + 0.14), slab(st, 0.1, 0.2, S1, x, 11.18, d + 0.14), extrude(archBand(round_(st / 2 - 0.08, 14.35, 14.35, 8, x), round_(st / 2 - 0.2, 14.35, 14.35, 8, x)), 0.12, S2, [], 0, 0, d + 0.16)); }
  for (const s of [-1, 1]) p.push(place(extrude([[0, 11.2], [d, 11.2], [d, 15.9], [0, 15.9]], 0.26, S1, [round_(0.5, 14.3, 12.3, 6, d * 0.45).reverse()]), s * (w / 2 - 0.13), 0, 0, [0, -PI / 2, 0]));
  p.push(slab(w + 0.4, 0.22, 0.3, S1, 0, 15.8, d + 0.2)); const e = w / 2 + 0.25, f = d + 0.42; p.push(mesh([-e, 15.95, f, e, 15.95, f, e, 17, 0, -e, 15.95, f, e, 17, 0, -e, 17, 0], S2), mesh([-e, 15.95, 0, -e, 15.95, f, -e, 17, 0, e, 15.95, f, e, 15.95, 0, e, 17, 0], S1));
  return merge(p);
}
/** Royal arms between two armillary spheres. */
const royal = () => merge(extrude([[0, 17.7], [0.75, 18.2], [0.95, 19], [0.95, 20.1], [-0.95, 20.1], [-0.95, 19], [-0.75, 18.2]], 0.3, S1, [], 0, 0, 0.15), extrude([[0, 18.4], [0.4, 18.7], [0.45, 19.6], [-0.45, 19.6], [-0.4, 18.7]], 0.16, S2, [], 0, 0, 0.36),
  lathe([[0.62, 0], [0.7, 0.3], [0.45, 0.35], [0.6, 0.7], [0.1, 1], [0, 1.2]], S1, 8, 0, 20.15, 0.12), ...[-1, 1].map((s) => merge(sphere(0.42, S2, s * 1.75, 18.6, 0.2, [1, 1, 0.7], 8, 6), rope(circle(0.52, 12, s * 1.75, 18.6).map(([x, y]) => [x, y, 0.25]), 0.07, S1, S3, { closed: true }), cyl(0.06, 0.06, 1.7, S1, s * 1.75, 17.75, 0.2, 5))));

export function torre() {
  const p = [], sq = (k) => [[-k, -k], [k, -k], [k, k], [-k, k]];
  // ---- keep: a flared foot, dark up to the tide mark, then a tall plain shaft
  p.push(masonry(sq(K + 0.35), -2, 0.9, WET, { batter: [1.7, 0.5], w: 1.7, h: 0.72, seed: 4 }), masonry(sq(K + 0.2), 0.9, 1.7, PAL, { batter: [0.65, 0.05], w: 1.7, h: 0.8, seed: 6 }), masonry(sq(K), 1.6, 23.4 + UP, PAL, { w: 1.75, h: 0.82, seed: 7 }));
  for (const [y, r] of [[9.05, 0.2], [18.2, 0.16]]) p.push(rope(ccw(sq(K + r * 0.75)).map(([x, z]) => [x, y, z]), r, S1, S3, { closed: true }));
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) p.push(rope([[sx * (K + 0.06), 1.7, sz * (K + 0.06)], [sx * (K + 0.06), 22.6, sz * (K + 0.06)]], 0.2, S1, S3));
  p.push(moulded(sq(K), [[0.4, 1.6], [0.06, 2]], S1, { top: null }));
  const slit = win(0.26, 1.1, { glass: DARK, frame: null }), small = win(0.8, 1.7, { glass: DARK, frame: S1 });
  // to the river: the loggia, above it two arched windows with little balconies on either side of the royal arms
  const balc = merge(win(1.5, 2.2, { glass: '#5a4038', frame: S1, t: 0.34, d: 0.3, n: 10 }), slab(2.1, 0.2, 0.55, S1, 0, -0.2, 0.27), slab(2.1, 0.12, 0.12, S1, 0, 0.55, 0.48), ...[-0.9, -0.6, -0.3, 0, 0.3, 0.6, 0.9].map((x) => slab(0.1, 0.55, 0.1, S1, x, 0, 0.48)));
  const faces = [[0, at(loggia(), 0, 0.8, 0), at(royal(), 0, 1.7, 0), at(balc, -4, 19.6, 0), at(balc, 4, 19.6, 0), at(small, -4, 5.4, 0), at(small, 4, 5.4, 0)], ...[PI, PI / 2, -PI / 2].map((ry) => [ry, at(bay(), ry === PI ? 0 : ry > 0 ? 1.2 : -1.2, 1.3, 0), at(twin(2, 2.3), ry === PI ? 0 : ry > 0 ? 1.2 : -1.2, 19.7, 0), at(win(1.15, 2.2, { glass: '#5a4038', frame: S1, t: 0.24 }), ry === PI ? 0 : ry > 0 ? 1.2 : -1.2, 9.5, 0), ...(ry === PI ? [[-4.6, 13], [4.6, 13]] : [[-4.3 * Math.sign(ry), 20], [-4.3 * Math.sign(ry), 15.8], [-4.3 * Math.sign(ry), 11.4], [-4.3 * Math.sign(ry), 6.5]]).map(([x, y]) => at(slit, x, y, 0))])];
  for (const [ry, ...f] of faces) { // corbels below the walk, three steps deep, joined by small arches
    const n = 17, st = (2 * K + 0.9) / n; for (let k = 0; k <= n; k++) { const x = -K - 0.45 + k * st; f.push(slab(0.4, 0.42, OUT, S2, x, 22.78 + UP, OUT / 2), slab(0.36, 0.42, OUT * 0.64, S2, x, 22.36 + UP, OUT * 0.32), slab(0.32, 0.4, OUT * 0.3, S3, x, 21.96 + UP, OUT * 0.15)); if (k < n) f.push(decal([[x + 0.2, 23.2 + UP], [x + 0.2, 22.95 + UP], [x + st / 2, 23.12 + UP], [x + st - 0.2, 22.95 + UP], [x + st - 0.2, 23.2 + UP]], S1, 0, 0, OUT - 0.04)); }
    p.push(at(merge(f), sin(ry) * K, 0, cos(ry) * K, ry)); }
  // the walk with its broad shields
  p.push(prism(sq(K + OUT), 23.18 + UP, 23.5 + UP, S1, { top: S2 }), prism(sq(K + OUT), 23.5 + UP, 24.15 + UP, PAL[0]), rope(ccw(sq(K + OUT)).map(([x, z]) => [x, 23.25 + UP, z]), 0.13, S1, S3, { closed: true }), rope(ccw(sq(K + OUT)).map(([x, z]) => [x, 24.12 + UP, z]), 0.1, S1, S3, { closed: true }));
  { const o = ccw(sq(K + OUT - 0.18)); o.forEach((a, i) => p.push(...shields(a, o[(i + 1) % 4], 24.15 + UP, { cut: 0.15, pitch: 2.05 }))); }
  // two watch turrets half way up the corners on the land side
  for (const sx of [-1, 1]) p.push(at(turret(1.28, 3.1, { seg: 14, turn: PI / 4 }), sx * (K + 0.1), 10.6, -(K + 0.1)));
  // ---- top storey, set back, with a tall slim turret on every corner
  const T0 = 23.6 + UP, T1 = T0 + 5.9; p.push(masonry(sq(U), T0, T1, PAL, { w: 1.4, h: 0.76, seed: 11 }), prism(sq(U + 0.28), T1 - 0.1, T1 + 0.22, S1), prism(sq(U + 0.18), T1 + 0.22, T1 + 0.85, PAL[2]), rope(ccw(sq(U + 0.28)).map(([x, z]) => [x, T1 - 0.05, z]), 0.12, S1, S3, { closed: true }));
  const pin = merge(slab(0.62, 0.62, 0.4, S1), place(cyl(0.02, 0.44, 0.62, S1, 0, 0.62, 0, 4), 0, 0, 0, [0, PI / 4, 0]));
  for (const ry of [0, PI / 2, PI, -PI / 2]) { p.push(at(merge(at(win(0.95, 1.9, { glass: DARK, frame: S1 }), 0, T0 + 1.6, 0), at(slit, -2.6, T0 + 2.6, 0), at(slit, 2.6, T0 + 2.6, 0)), sin(ry) * U, 0, cos(ry) * U, ry));
    for (let k = 0; k < 8; k++) p.push(at(pin, sin(ry) * U + cos(ry) * (-3.85 + k * 1.1), T1 + 0.85, cos(ry) * U - sin(ry) * (-3.85 + k * 1.1), ry)); }
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) p.push(at(turret(0.95, 3.5, { seg: 12, turn: PI / 4 }), sx * (U + 0.12), T1 - 1.5, sz * (U + 0.12)));
  p.push(cyl(0.05, 0.08, 9.5, '#d9d9d4', 0, T1 + 0.2, 1.5, 5)); for (const [x0, x1, c] of [[0.06, 0.95, '#2f6b3c'], [0.95, 2.3, '#b8322a']]) for (const f of [1, -1]) p.push(f > 0 ? decal([[x0, T1 + 8.1], [x1, T1 + 8.1], [x1, T1 + 9.6], [x0, T1 + 9.6]], c, 0, 0, 1.51) : decal([[-x1, T1 + 8.1], [-x0, T1 + 8.1], [-x0, T1 + 9.6], [-x1, T1 + 9.6]], c, 0, 0, 1.49, PI));
  // ---- bastion
  p.push(masonry(offset(ccw(BAST), 1), -2, 0.75, WET, { batter: [1.1, 0.05], w: 1.8, h: 0.7, seed: 3 }), lid(offset(ccw(BAST), 1.05), 0.75, WET[2]), masonry(offset(ccw(BAST), 0.25), 0.75, 1.3, PAL, { batter: [0.5, 0.15], seed: 5 }), masonry(BAST, 1.2, 7.9, PAL, { w: 1.9, h: 0.84, seed: 9 }));
  const B = ccw(BAST); p.push(rope(offset(B, 0.15).map(([x, z]) => [x, 5.55, z]), 0.24, S1, S3, { closed: true }), rope(offset(B, 0.12).map(([x, z]) => [x, 7.72, z]), 0.15, S1, S3, { closed: true }));
  const rim = offset(B, 0.18), inn = offset(B, -0.35); p.push(prism(rim, 7.85, 8.7, PAL[1], { top: null }), floorH(rim, [inn], 8.7, S1), prism([...inn].reverse().map((q) => q), 7.9, 7.95, S2, { top: null }));
  { const o = ccw(inn), pos = []; for (let i = 0; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length]; pos.push(a[0], 7.95, a[1], b[0], 7.95, b[1], b[0], 8.7, b[1], a[0], 7.95, a[1], b[0], 8.7, b[1], a[0], 8.7, a[1]); } p.push(mesh(pos, S2)); }
  const well = [[-3.1, 10.3], [3.3, 10.3], [3.3, 22.1], [-3.1, 22.1]]; p.push(floorH(BAST, [well], 7.95, '#cfc3a8'), floorH(well, [], 3.24, '#a89d84'));
  B.forEach((a, i) => { const b = B[(i + 1) % B.length], L = hypot(b[0] - a[0], b[1] - a[1]); const ry = atan2(-(b[1] - a[1]), b[0] - a[0]) + PI, nx = sin(ry), nz = cos(ry);
    if (Math.abs(a[1] - b[1]) < 0.5 && a[1] < 5) { for (const [s, e] of [[-12.6, -7.6], [7.6, 12.6]]) p.push(...shields([e, 3.05 - 0.1], [s, 3.05 - 0.1], 8.65, { cut: 1.5 })); return; }
    p.push(...shields(a, b, 8.65, { cut: 1.7 }));
    const n = L > 20 ? 5 : 2; for (let k = 0; k < n; k++) { const u = (k + 0.5) / n; p.push(at(merge(win(1.15, 0.95, { glass: '#2f2d29', frame: S2, t: 0.2, d: 0.16, head: 0, sill: false }), slab(1.75, 0.14, 0.34, S1, 0, -0.14, 0.12)), a[0] + (b[0] - a[0]) * u + nx * 0.01, 2.9, a[1] + (b[1] - a[1]) * u + nz * 0.01, ry)); } });
  for (const [x, z] of B) p.push(at(turret(1.3, 3.0, { turn: atan2(x, z - 17) }), x, 7.4, z));
  // courtyard in the bastion, with a rail and the statue of the Virgin towards the sea
  { const o = ccw(well), pos = []; for (let i = 0; i < 4; i++) { const a = o[i], b = o[(i + 1) % 4], L = hypot(b[0] - a[0], b[1] - a[1]), ry = atan2(-(b[1] - a[1]), b[0] - a[0]); pos.push(a[0], 3.24, a[1], b[0], 3.24, b[1], b[0], 7.95, b[1], a[0], 3.24, a[1], b[0], 7.95, b[1], a[0], 7.95, a[1]); const n = round(L / 2.1), f = []; for (let k = 0; k < n; k++) f.push(decal(round_(0.75, 5.7, 3.3, 6, -L / 2 + ((k + 0.5) * L) / n), '#6d6656', 0, 0, 0.04)); p.push(at(merge(f), (a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, ry)); const q = offset(o, 0.2), c = q[i], d = q[(i + 1) % 4]; p.push(slab(hypot(d[0] - c[0], d[1] - c[1]) + 0.3, 1, 0.3, S1, (c[0] + d[0]) / 2, 7.95, (c[1] + d[1]) / 2, ry)); if (i % 2 === 0) for (const e of [c, d]) p.push(cyl(0.05, 0.26, 1.9, S1, e[0], 8.95, e[1], 6)); } p.push(mesh(pos, S2)); }
  p.push(cyl(0.45, 0.6, 1.3, S1, 0.1, 8.9, 22.6, 8), at(figure(1.9, S1, { cloak: true }), 0.1, 10.2, 22.65), slab(1.1, 3.4, 0.3, S1, 0.1, 9, 22.05), lathe([[0.85, 12.3], [0.9, 12.6], [0.5, 13.1], [0.3, 13.9], [0.05, 14.6]], S1, 8, 0.1, 0, 22.5));
  // ---- landing with the gate, drawbridge and wooden footbridge from the bank
  p.push(masonry([[6.9, -7], [12.6, -7], [12.6, -1.5], [6.9, -1.5]], -2, 3.24, PAL, { seed: 21 }), lid(ccw([[6.9, -7], [12.6, -7], [12.6, -1.5], [6.9, -1.5]]), 3.24, '#b8ac92'), masonry([[6.9, -7], [12.6, -7], [12.6, -5.4], [6.9, -5.4]], 3.24, 7.9, PAL, { seed: 22 }), lid(ccw([[6.9, -7], [12.6, -7], [12.6, -5.4], [6.9, -5.4]]), 7.9, S2), slab(1.2, 4.66, 1.3, PAL[1], 12, 3.24, -4.95));
  p.push(...shields([12.6, -6.8], [8.1, -6.8], 7.9, { cut: 0.2 }), slab(0.35, 1, 1.0, S1, 12.4, 3.24, -1.95), slab(1.9, 0.18, 4.7, '#7a6248', 9.9, 3.1, 0.75), at(win(1.7, 2.9, { glass: '#2f2a25', frame: S1, t: 0.35, d: 0.35, sill: false }), 9.9, 3.2, 3, PI));
  for (const s of [-1, 1]) p.push(tube([9.9 + s * 0.95, 3.3, -1.3], [9.9 + s * 0.95, 6.2, 2.9], 0.035, '#3b3833', 4));
  const W1 = '#8d7356', W2 = '#6f5a43', way = [[48.1, 2.5, -31.5], [26.3, 2.75, -4.4], [12.4, 3.15, -3.4]];
  for (let i = 0; i < 2; i++) { const a = way[i], b = way[i + 1], L = hypot(b[0] - a[0], b[2] - a[2]), dx = (b[0] - a[0]) / L, dz = (b[2] - a[2]) / L, n = round(L / 0.42), ry = atan2(-dz, dx); const P = (k, s, y) => [a[0] + dx * L * k - dz * s, a[1] + (b[1] - a[1]) * k + y, a[2] + dz * L * k + dx * s];
    for (let k = 0; k < n; k++) { const q = P((k + 0.5) / n, 0, 0); p.push(slab(0.36, 0.08, 2.1, k % 3 ? W1 : '#80694e', q[0], q[1], q[2], ry)); }
    for (const s of [-0.95, 0.95]) { p.push(beam(P(0, s, -0.16), P(1, s, -0.16), 0.2, 0.3, W2), beam(P(0, s, 1.05), P(1, s, 1.05), 0.12, 0.1, W2), beam(P(0, s, 0.6), P(1, s, 0.6), 0.07, 0.07, W2)); const m = round(L / 2.6); for (let k = 0; k <= m; k++) { const q = P(k / m, s, 0); p.push(slab(0.12, k % 2 ? 1.05 : 4.9, 0.12, W2, q[0], k % 2 ? q[1] : q[1] - 3.85, q[2], ry)); } } }
  // boulders around the foot, widest on the west side of the bastion; the bridge side stays free
  { const r = rng(77), col = ['#68645a', '#59554c', '#777266', '#4c4a43'], O = offset(ccw(BAST), 2.4), rocks = [], put = (x, z, k) => { const q = 0.35 + r() * 0.6; rocks.push(place(sphere(1, col[(r() * 4) | 0], 0, 0, 0, [1, 1, 1], 5, 4), x, -0.15 + r() * 0.35 - k * 0.12, z, [r() * 3, r() * 6, r() * 3], [q * (1 + r() * 0.5), q * 0.62, q])); };
    for (let i = 0; i < O.length; i++) { const a = O[i], b = O[(i + 1) % O.length], L = hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L; if (nz < -0.9) continue; const w = nx < -0.5 ? 9 : 3, n = round(L * w * 0.55); for (let k = 0; k < n; k++) { const u = r(), d = r() * r() * w; put(a[0] + (b[0] - a[0]) * u + nx * d, a[1] + (b[1] - a[1]) * u + nz * d, d); } }
    for (let k = 0; k < 26; k++) { const d = r() * 3.4; put(-K - 2.2 - d, -K + r() * 9, d); } p.push(...rocks); }
  return stain(bake(A, place(merge(p), 0, DROP, 0)));
}
/** Weathering: rain streaks down the walls, ochre patches low on the shaft, green-black stone at the tide mark. y = 0 is the ground beside the river. */
function stain(g) {
  weather(g, 0.05, 0, 1); const p = g.attributes.position.array, c = g.attributes.color.array, n = g.attributes.normal.array, h = (v) => { const q = sin(v * 127.1) * 43758.5453; return q - Math.floor(q); };
  for (let i = 0; i < p.length; i += 9) { const x = (p[i] + p[i + 3] + p[i + 6]) / 3, y = (p[i + 1] + p[i + 4] + p[i + 7]) / 3, z = (p[i + 2] + p[i + 5] + p[i + 8]) / 3, up = Math.abs(n[i + 1]) > 0.6, k = Math.floor((x * cos(A) - z * sin(A)) * 0.9) * 3.1 + Math.floor((x * sin(A) + z * cos(A)) * 0.9) * 7.7; const streak = up ? 0 : Math.max(0, h(k) - 0.55) * 0.5 * (0.6 + 0.4 * sin(y * 0.8 + k)), low = Math.max(0, 1 - Math.max(0, y + 0.5) / 7) * (0.35 + 0.65 * h(k + Math.floor(y * 1.2) * 1.7)), f = (1 - streak) * (1 - low * 0.24);
    for (let v = 0; v < 9; v += 3) { c[i + v] *= f; c[i + v + 1] *= f * (1 - low * 0.05); c[i + v + 2] *= f * (1 - low * 0.22); } }
  return g;
}
export const TORRE_COL = solid(A, [0, 0, 7.5, 7.5, 26], [0, 15.4, 13, 12.4, 6.3], [0, 30.4, 8.6, 3.7, 6.3], [9.8, -6.2, 2.9, 0.8, 5.5], [9.8, -3.6, 2.9, 1.9, 0.8]);
