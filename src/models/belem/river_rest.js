// The smaller river sights: two light towers, the memorial of the overseas wars, the rope factory, and the two museums further west.
import { THREE, box, cyl, cone, sphere, tube, lathe, extrude, merge, place, mesh, ccw, offset, lid, rings, prism, moulded, limb, at, slab, decal, rect, round_, archBand, circle, weather, bake, solid, masonry, quads, win, beam, frame, floorH, rng, lerp, clamp, balustrade } from './river_lib.js';
const PI = Math.PI, { sin, cos, max, min, abs, sqrt, hypot, atan2, round } = Math;
const S1 = '#e9e2d2', S2 = '#d5cbb7', S3 = '#b9ae98', WHITE = '#f1ede2', DARK = '#3c4246';

// ---------------------------------------------------------------- helpers of this file
/** Capital letters from straight strokes, in a box 1 wide and 1 high. */
const LET = { A: [[0, 0, 0.5, 1], [1, 0, 0.5, 1], [0.2, 0.38, 0.8, 0.38]], B: [[0, 0, 0, 1], [0, 1, 0.82, 1], [0, 0.52, 0.9, 0.52], [0, 0, 0.95, 0], [0.82, 0.52, 0.82, 1], [0.95, 0, 0.95, 0.52]], D: [[0, 0, 0, 1], [0, 1, 0.65, 1], [0, 0, 0.65, 0], [0.65, 1, 1, 0.7], [1, 0.7, 1, 0.3], [1, 0.3, 0.65, 0]], E: [[0, 0, 0, 1], [0, 1, 0.95, 1], [0, 0.52, 0.8, 0.52], [0, 0, 0.95, 0]], L: [[0, 0, 0, 1], [0, 0, 0.95, 0]], M: [[0, 0, 0, 1], [1, 0, 1, 1], [0, 1, 0.5, 0.35], [1, 1, 0.5, 0.35]],
  O: [[0, 0, 0, 1], [1, 0, 1, 1], [0, 1, 1, 1], [0, 0, 1, 0]], P: [[0, 0, 0, 1], [0, 1, 0.9, 1], [0, 0.48, 0.9, 0.48], [0.9, 0.48, 0.9, 1]], R: [[0, 0, 0, 1], [0, 1, 0.9, 1], [0, 0.48, 0.9, 0.48], [0.9, 0.48, 0.9, 1], [0.4, 0.48, 0.95, 0]], S: [[0, 0, 0.9, 0], [0.9, 0, 0.9, 0.5], [0, 0.5, 0.9, 0.5], [0, 0.5, 0, 1], [0, 1, 0.9, 1]], T: [[0.5, 0, 0.5, 1], [0, 1, 1, 1]], U: [[0, 0, 0, 1], [1, 0, 1, 1], [0, 0, 1, 0]] };
LET.É = [...LET.E, [0.35, 1.24, 0.62, 1.38]];
/** One letter, lower left corner at x, y, w wide, h high, strokes t thick, d deep (0 = flat); faces +z. */
export function letter(ch, x, y, w, h, t, color, d = 0) { return (LET[ch] ?? []).map(([a, b, c, e]) => { const X0 = x + a * w, Y0 = y + b * h, X1 = x + c * w, Y1 = y + e * h, L = hypot(X1 - X0, Y1 - Y0), ux = ((X1 - X0) / L) * t * 0.5, uy = ((Y1 - Y0) / L) * t * 0.5, o = [[X0 - ux + uy, Y0 - uy - ux], [X1 + ux + uy, Y1 + uy - ux], [X1 + ux - uy, Y1 + uy + ux], [X0 - ux - uy, Y0 - uy + ux]]; return d ? extrude(o, d, color, [], 0, 0, d / 2) : decal(o, color, 0, 0, 0); }); }
/** Round wall with bricks: every stone gets its own shade, the light runs around it smoothly. */
function drum(r0, r1, y0, y1, seg, rows, pal, seed) {
  const r = rng(seed), Q = [], C = []; for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const P = (u, v) => { const q = ((u + (j % 2) * 0.5) / seg) * 2 * PI, R = lerp(r0, r1, v / rows); return [cos(q) * R, lerp(y0, y1, v / rows), sin(q) * R]; }; Q.push([P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)]); C.push(pal[(r() * pal.length) | 0]); }
  const g = quads(Q, C), p = g.attributes.position.array, n = g.attributes.normal.array; for (let i = 0; i < p.length; i += 3) { const l = hypot(p[i], p[i + 2]); n[i] = p[i] / l; n[i + 1] = 0; n[i + 2] = p[i + 2] / l; } return g;
}

// ================================================================ Farol de Belém: drums of red-brown brick between lighter, recessed rings (w1143951922)
export const FAROL_AT = { x: -6300.43, z: 1610.02 };
export function farol() {
  const p = [], BRK = ['#a2694d', '#986046', '#ac7356', '#8f5a40', '#a56c50', '#b07a5c'], BUFF = ['#cdb68e', '#c6ae86', '#d3bd97'], IRN = '#3f4040', IR2 = '#57564f', N = 9, y0 = 0.55, hb = 0.94, hg = 0.44, R = (y) => 1.44 - y * 0.0155, yt = y0 + N * hb + (N - 1) * hg;
  p.push(lathe([[1.62, -3], [1.62, 0.42], [1.5, 0.55], [1.3, 0.55]], '#d8d1c0', 20));
  for (let i = 0; i < N; i++) { const a = y0 + i * (hb + hg), b = a + hb, c = b + hg; p.push(drum(R(a), R(b), a, b, 22, 4, BRK, 11 + i), lathe([[R(a) - 0.11, a], [R(a), a]], '#6d3a2a', 22), lathe([[R(b), b], [R(b) - 0.11, b]], '#b98a68', 22)); if (i < N - 1) p.push(drum(R(b) - 0.1, R(c) - 0.1, b, c, 22, 1, BUFF, 40 + i));
    const q = i % 2 ? PI * 0.16 : PI * 0.84; for (const k of [0, PI]) p.push(at(merge(decal(rect(0.36, 0.42), '#221c1a', 0, 0, 0.012), slab(0.44, 0.05, 0.08, '#7b4634', 0, 0.42, 0)), sin(q + k) * R(a + 0.4), a + 0.28, cos(q + k) * R(a + 0.4), q + k)); }
  // iron gallery on a flared collar, rail with three rings
  p.push(lathe([[R(yt) - 0.08, yt], [1.24, yt + 0.12], [1.5, yt + 0.42], [1.86, yt + 0.62], [1.9, yt + 0.8], [1.9, yt + 0.86]], IR2, 22), lathe([[1.9, yt + 0.86], [0.5, yt + 0.87]], '#6b6a62', 22));
  const g = yt + 0.86; for (let i = 0; i < 16; i++) { const f = (k) => [cos((k / 16) * 2 * PI) * 1.82, sin((k / 16) * 2 * PI) * 1.82], [a, b] = f(i), [c, d] = f(i + 1); p.push(slab(0.05, 1.05, 0.05, IRN, a, g, b)); for (const y of [1.05, 0.7, 0.36]) p.push(beam([a, g + y, b], [c, g + y, d], 0.045, 0.045, IRN)); }
  // open lantern: eight dark posts, dark inside, a pale dome with a bird on the vane
  p.push(cyl(0.98, 1.02, 0.5, IRN, 0, g, 0, 16), cyl(0.42, 0.42, 1.5, '#2c2e2e', 0, g + 0.4, 0, 10)); for (let i = 0; i < 8; i++) p.push(slab(0.1, 1.55, 0.1, IRN, cos((i / 8) * 2 * PI) * 0.94, g + 0.45, sin((i / 8) * 2 * PI) * 0.94, -(i / 8) * 2 * PI));
  p.push(cyl(1.0, 1.0, 0.07, IRN, 0, g + 1.05, 0, 16), lathe([[0.4, g + 1.92], [1.16, g + 1.94], [1.17, g + 2.06], [1.08, g + 2.1]], IRN, 20), lathe([[1.12, g + 2.1], [1.08, g + 2.5], [0.8, g + 2.95], [0.34, g + 3.2], [0.14, g + 3.24], [0.14, g + 3.36], [0, g + 3.4]], '#cdbf9e', 20), cyl(0.025, 0.035, 1.1, '#2c2e2e', 0, g + 3.15, 0, 5), extrude([[-0.3, 0], [0.02, 0.05], [0.3, 0.2], [0.34, 0.32], [0.16, 0.26], [-0.34, 0.1]], 0.05, '#1f2121', [], 0, g + 4.2, 0));
  return weather(merge(p), 0.05);
}
export const FAROL_COL = [{ x: 0, z: 0, hx: 1.45, hz: 1.45, yaw: 0, h: 12 }];

// ================================================================ white tower with clock and letters beside the river station (w1454137072)
export const LUZ_AT = { x: -5413.7, z: 1401.81 }; const AL = -0.2273;
export function luz() {
  const p = [], W = '#f4f3ee', W2 = '#e6e5df', RD = '#b8322a', GR = '#c9cfd0', H = 12.6, q = (k) => [[-k, -k], [k, -k], [k, k], [-k, k]], K = (y) => 1.55 - (y / H) * 0.32;
  p.push(moulded(q(1.6), [[0.12, -3], [0.12, 0.45], [0, 0.5]], '#cfcdc6'), moulded(q(1), [[K(0) - 1, 0.4], [K(H) - 1, H]], W, { top: null }), moulded(q(K(H)), [[0, H - 0.05], [0.3, H + 0.28], [0.52, H + 0.32], [0.52, H + 0.62]], W));
  const side = (ry, y, g) => { const k = K(y); p.push(at(g, sin(ry) * k, 0, cos(ry) * k, ry)); };
  // clock and the five letters, each with a small window behind it, towards the river and towards the town
  for (const ry of [0, PI]) { const c = 10.9, L = 'BELÉM', hh = 1; for (let i = 0; i < 5; i++) { const y = 8.35 - i * 1.62; side(ry, y + 0.5, merge(decal(rect(0.42, 0.86, y + 0.12), '#59646a', 0, 0, 0.02), letter(L[i], -0.36, y, 0.72, hh, 0.17, RD, 0.12))); }
    side(ry, c, merge(...Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * 2 * PI; return extrude(rect(0.1, i % 3 ? 0.17 : 0.26, -0.1).map(([u, v]) => [sin(a) * (0.72 + v) + cos(a) * u, c + cos(a) * (0.72 + v) - sin(a) * u]), 0.08, RD, [], 0, 0, 0.05); }).map((g) => g), extrude([[-0.05, c - 0.1], [0.05, c - 0.1], [0.05, c + 0.55], [-0.05, c + 0.55]], 0.06, RD, [], 0, 0, 0.07), extrude([[-0.08, c - 0.05], [0.4, c - 0.22], [0.42, c - 0.13], [-0.05, c + 0.05]], 0.06, RD, [], 0, 0, 0.07))); }
  // the stair windows sit in one shallow strip, on the west side; a plain one to the east above the station
  for (const ry of [-PI / 2, PI / 2]) { for (let i = 0; i < 6; i++) { const y = 2.6 + i * 1.55; if (ry > 0 && i < 4) continue; side(ry, y + 0.5, merge(decal(rect(0.5, 0.92, y), '#4f5b62', 0, 0, 0.03), decal(rect(0.5, 0.05, y + 0.45), W, 0, 0, 0.045), decal(rect(0.05, 0.92, y), W, 0, 0, 0.045), slab(0.72, 0.09, 0.14, W2, 0, y - 0.1, 0.05), slab(0.09, 1.05, 0.08, W2, -0.3, y - 0.02, 0.03), slab(0.09, 1.05, 0.08, W2, 0.3, y - 0.02, 0.03))); } }
  p.push(at(win(0.9, 2.05, { glass: '#7f8a8c', frame: W2, head: 0, t: 0.1, d: 0.1, sill: false }), -K(1) - 0.02, 0.45, 0.35, -PI / 2));
  // gallery with its thin rail
  const g = H + 0.62, e = K(H) + 0.46; for (const ry of [0, PI / 2, PI, -PI / 2]) { for (const y of [0.95, 0.62, 0.3]) p.push(at(beam([-e, g + y, e], [e, g + y, e], 0.045, 0.045, GR), 0, 0, 0, ry)); for (let i = 0; i < 6; i++) p.push(at(slab(0.05, 0.97, 0.05, GR, -e + (i * 2 * e) / 6, g, e), 0, 0, 0, ry)); }
  // open lantern: a cage of ribs, two little drums and a spire
  p.push(cyl(0.72, 0.78, 0.3, W, 0, g, 0, 12), cyl(0.2, 0.2, 1.3, '#8b9494', 0, g + 0.2, 0, 8)); const D = [[0.72, 0.3], [0.74, 1.0], [0.68, 1.5], [0.5, 1.95], [0.26, 2.2]];
  for (let i = 0; i < 10; i++) { const a = (i / 10) * 2 * PI; for (let k = 0; k < 4; k++) p.push(tube([cos(a) * D[k][0], g + D[k][1], sin(a) * D[k][0]], [cos(a) * D[k + 1][0], g + D[k + 1][1], sin(a) * D[k + 1][0]], 0.03, W2, 3)); }
  for (const [r, y] of [[0.75, 0.62], [0.75, 1.0], [0.69, 1.5], [0.51, 1.95]]) p.push(lathe([[r, y - 0.03], [r + 0.04, y], [r, y + 0.03]].map(([a, b]) => [a, g + b]), W2, 12));
  p.push(lathe([[0.3, 2.15], [0.36, 2.25], [0.2, 2.35], [0.2, 2.7], [0.32, 2.78], [0.3, 2.92], [0.12, 3.1], [0.12, 3.4], [0.2, 3.5], [0.12, 3.66], [0.04, 3.8], [0.025, 4.7], [0, 4.72]].map(([a, b]) => [a, g + b]), W, 10));
  return weather(bake(AL, p), 0.03, 0.06, 1.5);
}
export const LUZ_COL = solid(AL, [0, 0, 1.6, 1.6, 13]);

// ================================================================ Aos Combatentes do Ultramar (w664143166)
export const COMB_AT = { x: -7081.5, z: 1652.5 };
const LAKE = [[-3, -2.1], [-11.8, -0.7], [-21, -9.5], [-26.2, -18.6], [-10, -33.9], [8.9, -9.1], [35.4, 9.6], [18.5, 25.6], [10.4, 20.7], [1.7, 12.4], [-0.9, 2.2]]; // basin; the last point closes it under the slabs
const NAMES = [[-38, -18.5], [-28.2, -4.7], [5.6, 27.5], [13.1, 32.8]]; // wall with the names of the fallen, on the pool side of the fort
const ARM_A = [12.9, 8.75], ARM_B = [-7.95, -12.35], FOOT = 4.8, TW0 = 3.3, TW1 = 1.5, CTOP = 17.6, CMID = 7.9, GAP = 0.3;
export function combatentes() {
  const p = [], C = ['#dedbd1', '#d9d6cc', '#e2dfd6', '#d6d3c9'], RUST = ['#694638', '#604034', '#714d3e'], RUST2 = '#35231c';
  // one half: outside a straight slope from the top to the far foot; inside upright along the gap, then out to the foot. Below stone slabs, above ribs of dark metal.
  const arm = ([ax, az], seed) => { const L = hypot(ax, az), ux = ax / L, uz = az / L, vx = -uz, vz = ux, r = rng(seed), P = (s, y, k) => [ux * s + vx * k, y, uz * s + vz * k], out = (y) => lerp(L, GAP + 0.35, y / CTOP), inn = (y) => (y >= CMID ? GAP : lerp(L - FOOT, GAP, max(0, y) / CMID)), hw = (y) => lerp(TW0, TW1, y / CTOP) / 2, Q = [], K = [];
    const band = (y0, y1, cuts, col, e = 0) => { const F = (y, i) => { const s = [inn(y) - e, out(y) + e], h = hw(y) + e; return [[s[0], -h], [s[1], -h], [s[1], h], [s[0], h]][i]; }; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, n = i % 2 ? 1 : cuts; for (let k = 0; k < n; k++) { const T = (y, u) => { const a = F(y, i), b = F(y, j); return P(lerp(a[0], b[0], u), y, lerp(a[1], b[1], u)); }; Q.push([T(y0, k / n), T(y1, k / n), T(y1, (k + 1) / n), T(y0, (k + 1) / n)]); K.push(col()); } } };
    const ys = [-2, 0, 1.6, 3.2, 4.8, 6.4, CMID]; for (let i = 0; i + 1 < ys.length; i++) band(ys[i], ys[i + 1], 3, () => C[(r() * 4) | 0]);
    band(CMID, CTOP, 1, () => RUST2, -0.04); const n = 26, st = (CTOP - CMID) / n; for (let i = 0; i < n; i++) { const y = CMID + i * st, c = RUST[i % 3], y1 = y + st * 0.68; band(y, y1, 1, () => c, 0.03); const F = [[inn(y1) - 0.03, -hw(y1) - 0.03], [out(y1) + 0.03, -hw(y1) - 0.03], [out(y1) + 0.03, hw(y1) + 0.03], [inn(y1) - 0.03, hw(y1) + 0.03]].map(([s, k]) => P(s, y1, k)); Q.push([F[0], F[3], F[2], F[1]]); K.push(c); const G = [[inn(y) - 0.03, -hw(y) - 0.03], [out(y) + 0.03, -hw(y) - 0.03], [out(y) + 0.03, hw(y) + 0.03], [inn(y) - 0.03, hw(y) + 0.03]].map(([s, k]) => P(s, y, k)); Q.push(G); K.push(RUST2); }
    return quads(Q, K); };
  p.push(arm(ARM_A, 3), arm(ARM_B, 5));
  // basin with its rim, the flame on a low block
  const o = ccw(LAKE); p.push(lid(o, 0.16, '#4fbfbf')); { const q = offset(o, 0.45); p.push(prism(q, -2, 0.34, S2, { top: null }), floorH(q, [o], 0.34, '#eee9dd')); const pos = []; for (let i = 0; i < o.length; i++) { const c = o[i], d = o[(i + 1) % o.length]; pos.push(c[0], 0.05, c[1], d[0], 0.05, d[1], d[0], 0.34, d[1], c[0], 0.05, c[1], d[0], 0.34, d[1], c[0], 0.34, c[1]); } p.push(mesh(pos, '#a9d8d2')); }
  p.push(slab(2.6, 0.5, 2.6, C[1], -1, 0.05, 3.4, 0.6), lathe([[0.3, 0.5], [0.55, 0.85], [0.6, 1.0], [0.4, 1.0]], '#5a5148', 10, -1, 0, 3.4), limb([[-1, 0.95, 3.4, 0.24], [-0.98, 1.3, 3.42, 0.2], [-1.05, 1.65, 3.4, 0.09], [-1.0, 1.95, 3.38, 0.01]], '#f0a040', 6));
  // the long wall of names: pale panels with upright joints under a plain coping
  for (let i = 0; i + 1 < NAMES.length; i++) { const a = NAMES[i], b = NAMES[i + 1], L = hypot(b[0] - a[0], b[1] - a[1]), ry = -atan2(b[1] - a[1], b[0] - a[0]), g = [slab(L + 0.3, 7.4, 0.4, '#cfcabd', 0, -2, -0.02), slab(L + 0.4, 0.9, 0.52, '#dcd8cc', 0, 4.6, -0.02), slab(L + 0.3, 2.5, 0.16, '#e2ded3', 0, 0, -0.28)], n = round(L / 1.25); for (let k = 1; k < n; k++) g.push(decal(rect(0.07, 4.5, 0.1), '#a29d90', L / 2 - (k * L) / n, 0, -0.37, PI)); p.push(at(merge(g), (a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, ry)); }
  return weather(merge(p), 0.05);
}
export const COMB_COL = (() => { const o = ccw(LAKE), q = offset(o, 0.05), r = [], add = (a, b, w, h) => { const L = hypot(b[0] - a[0], b[1] - a[1]); r.push({ x: +((a[0] + b[0]) / 2).toFixed(2), z: +((a[1] + b[1]) / 2).toFixed(2), hx: +(L / 2).toFixed(2), hz: w, yaw: +(-atan2(b[1] - a[1], b[0] - a[0])).toFixed(4), h }); }; q.forEach((a, i) => add(a, q[(i + 1) % q.length], 0.3, 0.7)); for (const [x, z] of [ARM_A, ARM_B]) { const L = hypot(x, z), k = (L - FOOT) / L; add([x * k, z * k], [x, z], TW0 / 2, 6); } for (let i = 0; i + 1 < NAMES.length; i++) add(NAMES[i], NAMES[i + 1], 0.3, 5.5); return r; })();

// ================================================================ Cordoaria Nacional (r3258277)
export const CORD_AT = { x: -4669, z: 1096 }; const AC = 0.2031;
const YEL = ['#f3dfae', '#f1dba6', '#f5e3b7', '#efd8a1'], TILE = '#8f6552', TILE2 = '#835c4b', ST1 = '#f1ede3', GATE = '#26392f';
/** Plain wing with a pitched tile roof; the ridge runs along the longer side. */
export function wing(x0, x1, z0, z1, e, r, seed, wall = YEL[seed % 4], S1 = '#f1ede3') { const o = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], p = [prism(o, -4, e, wall, { top: null }), prism(offset(o, 0.3), e, e + 0.3, S1, { top: null })], k = offset(o, 0.42), [a, , c] = k, lx = c[0] - a[0], lz = c[1] - a[1], y = e + 0.28; const A = [a[0], y, a[1]], B = [c[0], y, a[1]], D = [c[0], y, c[1]], E = [a[0], y, c[1]], n = min(lx, lz) / 2, F = lx > lz ? [a[0] + n, y + r, (a[1] + c[1]) / 2] : [(a[0] + c[0]) / 2, y + r, a[1] + n], G = lx > lz ? [c[0] - n, y + r, F[2]] : [F[0], y + r, c[1] - n];
  p.push(lx > lz ? merge(mesh([...A, ...G, ...B, ...A, ...F, ...G], TILE2), mesh([...D, ...F, ...E, ...D, ...G, ...F], TILE), mesh([...E, ...F, ...A, ...B, ...G, ...D], TILE2)) : merge(mesh([...E, ...F, ...A, ...E, ...G, ...F], TILE2), mesh([...B, ...G, ...D, ...B, ...F, ...G], TILE), mesh([...A, ...F, ...B, ...D, ...G, ...E], TILE)));
  p.push(limb([[...F, 0.16], [...G, 0.16]], TILE2, 4)); return merge(p); }
/** Flat window with a stone surround, 24 triangles: the rope factory has several hundred of them. */
const flatWin = (w, h, { glass = '#3f4a4e', bars = '#e9e5d9', cols = 2, rows = 3, t = 0.2, sill = true } = {}) => { const o = [slab(w + t * 2, h + t * 2, 0.1, ST1, 0, -t, 0.03), decal(rect(w, h), glass, 0, 0, 0.09)]; for (let i = 1; i < cols; i++) o.push(decal(rect(0.06, h), bars, -w / 2 + (i * w) / cols, 0, 0.1)); for (let j = 1; j < rows; j++) o.push(decal(rect(w, 0.06), bars, 0, (j * h) / rows, 0.105)); if (sill) o.push(slab(w + t * 2.6, 0.12, 0.2, ST1, 0, -t, 0.08)); return merge(o); };
export function cordoaria() {
  const p = [], W1 = flatWin(1.2, 1.7), W2 = flatWin(1.15, 1.9), DB = flatWin(1.3, 2.5, { sill: false });
  // arched gate: dark green leaves with iron bars, heavy stone surround
  const DO = merge(extrude(archBand(round_(1.85, 2.75, 0, 8), round_(1.35, 2.75, 0, 8)), 0.26, ST1, [], 0, 0, 0.1), decal(round_(1.35, 2.75, 0, 8), GATE, 0, 0, 0.05), ...[-0.9, -0.45, 0, 0.45, 0.9].map((x) => decal(rect(x ? 0.05 : 0.1, 2.75 + (x ? 0.9 : 1.3), 0), '#58705f', x, 0, 0.08)), ...[0.9, 1.8, 2.7].map((y) => decal(rect(2.7, 0.08, y), '#58705f', 0, 0, 0.09)), slab(0.7, 0.75, 0.42, ST1, 0, 4, 0.1));
  // corner stones, long and short
  const quoin = (e, s) => { const g = [], n = round(e / 0.75); for (let i = 0; i < n; i++) { const w = i % 2 ? 0.75 : 1.15; g.push(slab(w, e / n - 0.04, 0.16, ST1, (-s * w) / 2, (i * e) / n, 0.03)); } return merge(g); };
  // front along a line, outside to +z: base course, corner stones and a regular row of windows
  const row = (L, e, { st = 5.2, door = [], up = null, y = 2, q = true } = {}) => { const g = [slab(L, 0.8, 0.12, '#ddd7c8', 0, -0.1, 0.05), slab(L, 0.3, 0.18, ST1, 0, e - 0.42, 0.06)], n = max(1, round(L / st)); for (let i = 0; i < n; i++) { const x = -L / 2 + ((i + 0.5) * L) / n; g.push(at(door.includes(i) ? DO : W1, x, door.includes(i) ? 0 : y, 0)); if (up) g.push(at(W2, x, up, 0)); } if (q) for (const s of [-1, 1]) g.push(at(quoin(e - 0.4, s), (s * L) / 2, 0, 0)); return merge(g); };
  const f = (x0, z0, ry, L, e, o) => p.push(at(row(L, e, o), x0, 0, z0, ry));
  const E = 6.4;
  // south range towards the river, 338 m, with the raised middle and corner blocks
  p.push(wing(-179.2, -9.7, 17.6, 31.7, E, 3.4, 0), wing(8.2, 177.2, 17.5, 31.5, E, 3.4, 1), wing(-9.8, 8.2, 8.4, 33.1, 10.6, 3.4, 2), wing(-200.7, -179.2, -5.7, 33.5, 9.2, 3.8, 3), wing(177.2, 199, -5.7, 33.4, 9.2, 3.8, 3));
  f(-94.4, 31.7, 0, 169, E, { door: [31] }); f(92.7, 31.5, 0, 168.6, E, { door: [0] }); f(-190, 33.5, 0, 21.4, 9.2, { st: 5, up: 5.9 }); f(188, 33.4, 0, 21.6, 9.2, { st: 5, up: 5.9 });
  // middle pavilion: gate, five openings, stone bands, pediment with the arms, urns on the corners
  p.push(at(merge(slab(17.8, 0.8, 0.14, '#ddd7c8', 0, -0.1, 0.05), slab(17.8, 0.3, 0.2, ST1, 0, 5.2, 0.06), slab(18.4, 0.45, 0.7, ST1, 0, 10.2, 0.1), at(quoin(10.2, 1), 8.9, 0, 0), at(quoin(10.2, -1), -8.9, 0, 0), at(quoin(10.2, 1), 3.4, 0, 0), at(quoin(10.2, -1), -3.4, 0, 0), DO, slab(3.2, 0.2, 0.9, ST1, 0, 5.45, 0.4), ...[-1.4, -0.7, 0, 0.7, 1.4].map((x) => slab(0.06, 0.9, 0.06, '#3a4744', x, 5.6, 0.78)), slab(3, 0.06, 0.07, '#3a4744', 0, 6.5, 0.78), at(DB, 0, 5.75, 0), ...[-6, 6].flatMap((x) => [at(W1, x, 1.9, 0), at(W2, x, 6.5, 0)]),
    extrude([[-5.6, 10.6], [5.6, 10.6], [0, 13.5]], 1, ST1, [], 0, 0, -0.1), extrude([[-4.2, 10.95], [4.2, 10.95], [0, 13]], 0.12, YEL[2], [], 0, 0, 0.42), extrude([[0, 11.05], [0.42, 11.35], [0.5, 12.1], [-0.5, 12.1], [-0.42, 11.35]], 0.2, ST1, [], 0, 0, 0.5), slab(0.5, 0.35, 0.3, ST1, 0, 12.1, 0.45), ...[-8.6, 8.6].map((x) => lathe([[0.36, 10.6], [0.36, 11.0], [0.16, 11.15], [0.34, 11.6], [0.12, 12.0], [0.05, 12.5]], ST1, 6, x, 0, 0))), -0.8, 0, 33.1));
  // west and east ends
  f(-200.7, 14, -PI / 2, 39, 9.2, { st: 5.4, door: [3], up: 5.9 }); f(199, 14, PI / 2, 39, 9.2, { st: 5.4, door: [3], up: 5.9 });
  // middle range between the long yards and the street, then the north range on Rua da Junqueira
  p.push(wing(-179.4, -9.8, -5.8, 8.3, E, 3.4, 1), wing(8.2, 177.2, -5.6, 8.3, E, 3.4, 0), wing(-200.3, -15.7, -19.4, -5.7, E, 3.2, 2), wing(-200.2, -15.7, -33.4, -19.6, 7.4, 3.4, 3), wing(13.6, 170.5, -33.3, -20.7, 7.4, 3.2, 0), wing(100.4, 121, -20.6, -5.5, E, 3, 1), wing(13.6, 23.3, -20.6, -5.7, E, 2.4, 2), wing(64, 84, -13.6, -5.5, E, 2.2, 3), wing(177, 198.8, -33.4, -25.3, E, 2.2, 1), wing(185.7, 198.9, -25.3, -5.7, E, 3, 2));
  f(-108, -33.4, PI, 184.6, 7.4, { door: [6, 17, 29], y: 2.4 }); f(92, -33.3, PI, 156.8, 7.4, { door: [6, 15, 24], y: 2.4 }); f(-200.2, -19.6, -PI / 2, 27.6, 7.4, { st: 5.5 }); f(188, -33.4, PI, 21.8, E, { st: 5.5 });
  // yard side
  f(-94, 17.6, PI, 158, E, { st: 9.9, q: false }); f(92.3, 17.5, PI, 158, E, { st: 9.9, q: false });
  return weather(bake(AC, p), 0.05, 0.05, 2);
}
export const CORD_COL = (() => { const o = [], L = [[-200.5, -179.2, -5.7, 33.4, 9], [-179.2, -9.8, 17.6, 31.7, 7], [-9.8, 8.2, 8.4, 33, 9], [8.2, 177.2, 17.5, 31.5, 7], [177.2, 199, -5.7, 33.3, 9], [-179.2, -9.8, -5.8, 8.3, 7], [8.2, 177.2, -5.5, 8.3, 7], [-200, -15.7, -33.3, -5.8, 8], [13.7, 170.4, -33.3, -20.6, 8], [100.4, 121, -20.5, -5.5, 7], [13.7, 23.3, -20.5, -5.7, 7], [64, 84, -13.6, -5.5, 7], [177, 198.8, -33.3, -25.3, 7], [185.7, 198.8, -25.3, -5.7, 7]];
  for (const [x0, x1, z0, z1, h] of L) { const n = max(1, round((x1 - x0) / 34)); for (let i = 0; i < n; i++) { const a = lerp(x0, x1, i / n), b = lerp(x0, x1, (i + 1) / n); o.push([(a + b) / 2, (z0 + z1) / 2, (b - a) / 2, (z1 - z0) / 2, h]); } } return solid(AC, ...o); })();
