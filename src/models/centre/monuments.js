// Monuments of the centre: triumphal arch, statues, columns, the lift. Frames and colliders as described in ../landmarks.js.
// Heights and proportions were measured on photographs (2012 to 2022) against the widths of the OSM footprints.
import { box, cyl, cone, sphere, tube, lathe, extrude, merge, place } from '../kit.js';
import { LIME2, LIME3, VOID, mesh, offset, rings, prism, moulded, limb, sheet, mirrorX, at, slab, decal, rect, round_, pointed, gateWall, archBand, circle, weather, bake, solid, figure, seated, reclining, horse, rider, lion, ox } from './lib.js';
const PI = Math.PI, { sin, cos, abs, round, max, min } = Math;
// ---------------------------------------------------------------- helpers of this file
/** Capital letters as strokes on a 0.6 x 1 field, for the carved inscriptions. */
const O_ = [[0, 0.25, 0, 0.75], [0, 0.75, 0.2, 1], [0.2, 1, 0.45, 1], [0.45, 1, 0.65, 0.75], [0.65, 0.75, 0.65, 0.25], [0.65, 0.25, 0.45, 0], [0.45, 0, 0.2, 0], [0.2, 0, 0, 0.25]], C_ = [[0.6, 1, 0.2, 1], [0.2, 1, 0, 0.75], [0, 0.75, 0, 0.25], [0, 0.25, 0.2, 0], [0.2, 0, 0.6, 0]];
const GLYPH = { V: [[0, 1, 0.3, 0], [0.3, 0, 0.6, 1]], I: [[0, 0, 0, 1]], 1: [[0, 0, 0, 1]], R: [[0, 0, 0, 1], [0, 1, 0.55, 1], [0.55, 1, 0.55, 0.5], [0, 0.5, 0.55, 0.5], [0.25, 0.5, 0.6, 0]], T: [[0, 1, 0.6, 1], [0.3, 0, 0.3, 1]], B: [[0, 0, 0, 1], [0, 1, 0.5, 1], [0, 0.5, 0.55, 0.5], [0, 0, 0.55, 0], [0.5, 1, 0.5, 0.5], [0.55, 0.5, 0.55, 0]],
  S: [[0.55, 1, 0, 1], [0, 1, 0, 0.5], [0, 0.5, 0.55, 0.5], [0.55, 0.5, 0.55, 0], [0.55, 0, 0, 0]], M: [[0, 0, 0.08, 1], [0.08, 1, 0.4, 0.2], [0.4, 0.2, 0.72, 1], [0.72, 1, 0.8, 0]], A: [[0, 0, 0.3, 1], [0.3, 1, 0.6, 0], [0.12, 0.35, 0.48, 0.35]], O: O_, 0: O_, N: [[0, 0, 0, 1], [0, 1, 0.6, 0], [0.6, 0, 0.6, 1]], D: [[0, 0, 0, 1], [0, 1, 0.35, 1], [0.35, 1, 0.6, 0.7], [0.6, 0.7, 0.6, 0.3], [0.6, 0.3, 0.35, 0], [0.35, 0, 0, 0]], C: C_, G: [...C_, [0.6, 0, 0.6, 0.45]],
  E: [[0, 0, 0, 1], [0, 1, 0.5, 1], [0, 0.5, 0.42, 0.5], [0, 0, 0.5, 0]], P: [[0, 0, 0, 1], [0, 1, 0.55, 1], [0.55, 1, 0.55, 0.5], [0.55, 0.5, 0, 0.5]], Z: [[0, 1, 0.6, 1], [0.6, 1, 0, 0], [0, 0, 0.6, 0]], 6: [[0.5, 1, 0, 0.5], [0, 0.5, 0, 0], [0, 0, 0.5, 0], [0.5, 0, 0.5, 0.5], [0.5, 0.5, 0, 0.5]], 4: [[0.4, 0, 0.4, 1], [0.4, 1, 0, 0.35], [0, 0.35, 0.6, 0.35]], L: [[0, 0, 0, 1], [0, 0, 0.5, 0]], X: [[0, 0, 0.6, 1], [0, 1, 0.6, 0]], H: [[0, 0, 0, 1], [0, 0.5, 0.6, 0.5], [0.6, 0, 0.6, 1]], J: [[0.4, 1, 0.4, 0], [0.4, 0, 0, 0], [0, 0, 0, 0.3]], U: [[0, 1, 0, 0], [0, 0, 0.6, 0], [0.6, 0, 0.6, 1]],
  3: [[0, 1, 0.5, 1], [0.5, 1, 0.5, 0], [0.1, 0.5, 0.5, 0.5], [0, 0, 0.5, 0]], 5: [[0.5, 1, 0, 1], [0, 1, 0, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0], [0.5, 0, 0, 0]], 7: [[0, 1, 0.55, 1], [0.55, 1, 0.2, 0]], 8: [[0, 0, 0, 1], [0.5, 0, 0.5, 1], [0, 0, 0.5, 0], [0, 0.5, 0.5, 0.5], [0, 1, 0.5, 1]], 9: [[0.5, 0, 0.5, 1], [0.5, 1, 0, 1], [0, 1, 0, 0.5], [0, 0.5, 0.5, 0.5]], '.': [[0, 0, 0, 0.12]], ' ': [] };
/** A line of carved letters of height h, centred on x, foot at y, facing +z before the turn ry. */
function words(str, h, color, x, y, z, ry = 0, gap = 0.26, t = 0.075) {
  const q = []; let u = 0;
  for (const c of str) { const g = GLYPH[c], w = c === ' ' ? 0.3 : max(0.02, ...g.flatMap((s) => [s[0], s[2]]));
    for (const [a, b, d, e] of g) { const l = Math.hypot(d - a, e - b) || 1, nx = (-(e - b) / l) * t, ny = ((d - a) / l) * t, A = [u + a + nx, b + ny, 0], B = [u + a - nx, b - ny, 0], C = [u + d - nx, e - ny, 0], D = [u + d + nx, e + ny, 0]; q.push(...B, ...C, ...D, ...B, ...D, ...A); }
    u += w + gap; }
  for (let i = 0; i < q.length; i += 3) q[i] -= (u - gap) / 2;
  return place(mesh(q, color), x, y, z, [0, ry, 0], h);
}
/** Raised frame of a wall panel, foot of the panel at the origin, facing +z. */
const frame = (w, h, t, d, color) => merge(slab(w, t, d, color), slab(w, t, d, color, 0, h - t), slab(t, h, d, color, -w / 2 + t / 2), slab(t, h, d, color, w / 2 - t / 2));
const ellipse = (a, b, n = 20) => circle(1, n).map(([x, y]) => [x * a, y * b]);
/** Square of half size h with corners cut by c, counter-clockwise like the outlines in lib.js. */
const sq = (h, c, k = h) => [[-h, -k + c], [-h, k - c], [-h + c, k], [h - c, k], [h, k - c], [h, -k + c], [h - c, -k], [-h + c, -k]];
const rc = (a, b) => [[-a, -b], [a, -b], [a, b], [-a, b]];
/** Little leaf or ball for carved foliage (12 to 20 triangles). */
const bud = (r, color, x, y, z, sx = 1, sy = 1) => sphere(r, color, x, y, z, [sx, sy, 0.7], 5, 3);
/** Corinthian capital: bell, two rows of leaves, four corner scrolls, top slab. r = radius of the shaft, h = height. */
function corinth(r, h, color, dark = color, n = 8, v = 0.15) {
  const p = [lathe([[r * 1.02, 0], [r * 1.14, h * 0.05], [r * 0.98, h * 0.1], [r, h * 0.5], [r * 1.34, h * 0.87]], dark, 10), box(r * 3.1, h * 0.14, r * 3.1, color, 0, h * 0.86, 0)];
  const leaf = (w, l, R) => mesh([-w, 0, R, w, 0, R, w * 1.15, l * 0.6, R * 1.1, -w, 0, R, w * 1.15, l * 0.6, R * 1.1, -w * 1.15, l * 0.6, R * 1.1, -w * 1.15, l * 0.6, R * 1.1, w * 1.15, l * 0.6, R * 1.1, 0, l, R * 1.5], color);
  for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) p.push(at(leaf(r * 0.4, h * (k ? 0.44 : 0.38), r * 1.02), 0, h * (k ? 0.36 : 0.08), 0, ((i + k / 2) * 2 * PI) / n));
  for (let i = 0; i < 4; i++) { const a = PI / 4 + (i * PI) / 2; p.push(place(sphere(h * v, color, 0, 0, 0, [0.5, 1, 1], v > 0.15 ? 8 : 5, v > 0.15 ? 5 : 3), r * (1.3 + 2 * v) * sin(a), h * 0.74, r * (1.3 + 2 * v) * cos(a), [0, a, 0])); }
  return merge(p);
}
/** Free column with moulded foot and Corinthian head; h = total height, r = radius at the foot. */
const giant = (h, r, color, dark, seg = 14) => merge(slab(r * 2.9, 0.25, r * 2.9, color), lathe([[r * 1.42, 0.22], [r * 1.44, 0.45], [r * 1.18, 0.55], [r * 1.22, 0.72], [r, 0.88], [r * 0.86, h - r * 2.5]], color, seg), at(corinth(r * 0.86, r * 2.5, color, dark), 0, h - r * 2.5, 0));
/** Heap of armour: cuirass, plumed helmet, spears, banners, shield, drum; height about h, faces +z. */
const trophy = (h, color, dark) => place(merge(
  limb([[0, 0.0, 0, 0.12, 0.09, 0.12], [0, 0.2, 0, 0.085, 0.07, 0.08], [0, 0.23, 0, 0.1, 0.085, 0], [0, 0.43, 0, 0.125, 0.09, 0], [0, 0.53, 0, 0.09, 0.07, 0], [0, 0.57, 0, 0.045, 0.045, 0]], color, 8), limb([[0, 0.2, 0, 0.105, 0.09], [0, 0.24, 0, 0.105, 0.09]], dark, 7), sphere(0.075, color, 0, 0.65, 0.01, [0.95, 1.1, 1.2], 6, 4), limb([[0, 0.7, 0.08, 0.015], [0, 0.8, 0.02, 0.03, 0.045], [0, 0.77, -0.08, 0.03, 0.045], [0, 0.62, -0.12, 0.015]], dark, 4),
  ...[-1, 1].flatMap((s) => [limb([[s * 0.06, 0.1, -0.1, 0.014], [s * 0.34, 0.98, -0.1, 0.012]], dark, 3), limb([[s * 0.06, 0.1, -0.09, 0.014], [s * 0.46, 0.74, -0.09, 0.012]], dark, 3), limb([[s * 0.32, 0.93, -0.09, 0.02], [s * 0.37, 0.76, -0.07, 0.11, 0.03], [s * 0.3, 0.58, -0.08, 0.07, 0.05], [s * 0.35, 0.42, -0.07, 0.1, 0.03], [s * 0.26, 0.3, -0.08, 0.02]], color, 4), limb([[s * 0.13, 0.46, 0.02, 0.05], [s * 0.21, 0.36, 0.05, 0.045], [s * 0.2, 0.24, 0.07, 0.05]], color, 5)]),
  limb([[0.16, 0.0, 0.16, 0.1, 0.03], [0.17, 0.16, 0.15, 0.13, 0.04], [0.18, 0.32, 0.1, 0.08, 0.03]], dark, 7), place(cyl(0.085, 0.085, 0.13, color, 0, -0.065, 0, 8), -0.17, 0.09, 0.13, [PI / 2, 0, 0.3])), 0, 0, 0, [0, 0, 0], h);
/** Royal arms of Portugal: shield with castles and quinas, crown, side scrolls; faces +z, height about h. */
const crest = (h, color, dark) => place(merge(
  extrude([[0, 0], [0.2, 0.08], [0.3, 0.26], [0.3, 0.56], [0.24, 0.64], [-0.24, 0.64], [-0.3, 0.56], [-0.3, 0.26], [-0.2, 0.08]], 0.16, color), extrude([[0, 0.13], [0.13, 0.22], [0.15, 0.5], [-0.15, 0.5], [-0.13, 0.22]], 0.2, dark),
  ...[[0, 0.36], [-0.08, 0.36], [0.08, 0.36], [0, 0.45], [0, 0.26]].map(([x, y]) => slab(0.05, 0.065, 0.03, color, x, y - 0.03, 0.1)), ...[[-0.21, 0.56], [0, 0.57], [0.21, 0.56], [-0.22, 0.36], [0.22, 0.36], [-0.15, 0.14], [0.15, 0.14]].map(([x, y]) => decal(rect(0.07, 0.06), dark, x, y - 0.03, 0.085)),
  place(lathe([[0.2, 0.65], [0.2, 0.7], [0.25, 0.77], [0.17, 0.81], [0.05, 0.83], [0, 0.91]], color, 8), 0, 0, 0.02, [0, 0, 0], [1, 1, 0.5]), ...[1, -1].map((s) => limb([[s * 0.22, 0.7, 0.0, 0.03, 0.04], [s * 0.38, 0.6, 0.02, 0.05, 0.09], [s * 0.36, 0.42, 0.0, 0.04, 0.06], [s * 0.38, 0.24, 0.02, 0.05, 0.08], [s * 0.16, 0.04, 0.0, 0.03, 0.04]], dark, 4, { ref: [0, 0, 1] }))), 0, 0, 0, [0, 0, 0], h);
/** Feathered wing that rises from (0,0) to the outside (+x) and up: one body with a scalloped edge, thick front edge, quills. */
const plumes = (h, color, dark = color) => place(merge(
  sheet([[0, -0.05], [0.1, 0.22], [0.22, 0.5], [0.36, 0.8], [0.52, 1.04], [0.58, 0.85], [0.53, 0.77], [0.61, 0.62], [0.55, 0.53], [0.6, 0.38], [0.5, 0.31], [0.51, 0.17], [0.4, 0.13], [0.36, 0], [0.25, -0.02], [0.18, -0.12], [0.07, -0.14]], [], color).scale(1, 1, 0.3),
  limb([[0, -0.05, 0, 0.035, 0.06], [0.13, 0.26, 0, 0.045, 0.07], [0.25, 0.55, 0, 0.035, 0.05], [0.5, 1.0, 0, 0.012]], color, 4, { ref: [0, 0, 1] }), ...[[0.2, 0.4, 0.56, 0.82], [0.15, 0.27, 0.58, 0.58], [0.1, 0.15, 0.55, 0.34], [0.06, 0.03, 0.46, 0.12]].map(([a, b, c, d]) => limb([[a, b, 0, 0.045, 0.02], [c, d, 0, 0.04, 0.012]], dark, 3, { ref: [0, 0, 1] }))), 0, 0, 0, [0, 0, 0], [h, h, h]);
/** River god leaning on his urn, head at +x, looking to +z; length about l. */
const rivergod = (l, color, dark) => place(merge(
  limb([[-0.02, 0.1, 0, 0.13], [0.08, 0.26, 0, 0.125, 0.11], [0.2, 0.42, 0.01, 0.155, 0.11], [0.27, 0.53, 0.01, 0.11, 0.08], [0.29, 0.61, 0.01, 0.045]], color, 8), sphere(0.072, color, 0.31, 0.68, 0.02, [0.95, 1.15, 1], 7, 5), sphere(0.055, dark, 0.31, 0.62, 0.07, [1, 1.3, 0.8], 5, 3), sphere(0.08, dark, 0.31, 0.71, -0.01, [1.05, 0.9, 1], 6, 3),
  limb([[0, 0.15, 0.07, 0.11], [-0.2, 0.37, 0.11, 0.08], [-0.36, 0.12, 0.12, 0.06], [-0.42, 0.03, 0.18, 0.035]], color, 6), limb([[0, 0.1, -0.02, 0.11], [-0.28, 0.13, -0.03, 0.08], [-0.54, 0.06, 0, 0.05], [-0.64, 0.05, 0.03, 0.03]], color, 6), limb([[0.12, 0.16, 0.08, 0.06], [-0.05, 0.2, 0.14, 0.08], [-0.22, 0.12, 0.14, 0.07], [-0.3, 0.02, 0.1, 0.03]], dark, 5),
  limb([[0.26, 0.5, 0.1, 0.05], [0.42, 0.34, 0.14, 0.045], [0.4, 0.22, 0.2, 0.03]], color, 5), limb([[0.18, 0.5, -0.09, 0.05], [0.0, 0.46, 0.06, 0.042], [-0.14, 0.44, 0.12, 0.03]], color, 5), limb([[-0.3, 0.7, 0.08, 0.02], [0.05, 0.34, 0.16, 0.02]], dark, 3), sphere(0.13, dark, 0.46, 0.12, 0.14, [1.25, 1, 1], 7, 5)), 0, 0, 0, [0, 0, 0], l);
/** Ring standing upright and facing +z. */
const wreath = (R, r, color, x = 0, y = 0, z = 0, ry = 0) => place(lathe([[R - r, 0], [R, r], [R + r, 0], [R, -r], [R - r, 0]], color, 12), x, y, z, [PI / 2, 0, ry]);
// ================================================================ 1. Arco da Rua Augusta (w41683195)
// Frame: +z is the river front. Block 20.4 x 14.4 m, arch 8.8 m wide and 19.7 m high, terrace at 29.5 m, group to 37.6 m; arcade passage through both piers.
const A_ARCO = 0.282, S1 = '#cfc4b3', S2 = '#c1b5a3', S3 = '#9f9484', S4 = '#d8cebe', WREATH = '#46513c';
/** Carving around the arms and the clock: feathers, festoons, tassels, branches over the arch (rc = height of the arch centre seen from the middle of the shield). */
function festoon(rc_) {
  const h = [];
  for (const [a, l] of [[1.32, 2.5], [1.08, 2.75], [0.84, 2.75], [0.52, 2.55]]) h.push(limb([[2.35, -0.6, 0.05, 0.1], [2.4 + cos(a) * l * 0.42, -0.5 + sin(a) * l * 0.55, 0.22, 0.14, 0.3], [2.4 + cos(a * 0.92) * l * 0.78, -0.5 + sin(a * 0.92) * l * 0.92, 0.3, 0.12, 0.26], [2.4 + cos(a * 0.75) * l * 1.06, -0.5 + sin(a * 0.8) * l * 1.05, 0.36, 0.03]], S4, 4, { ref: [0, 0, 1] }));
  h.push(limb([[2.35, 0.9, 0.25, 0.1], [2.55, -0.4, 0.3, 0.15], [3.1, -1.25, 0.3, 0.17], [3.8, -0.9, 0.3, 0.15], [4.45, 0.5, 0.25, 0.1]], S1, 4), limb([[4.6, 0.9, 0.2, 0.1], [4.6, -2.2, 0.2, 0.08]], S1, 4)); // festoon and tassel as chains of leaves
  for (const [x, y, r] of [[2.58, -0.4, 0.28], [3.0, -1.1, 0.31], [3.5, -1.2, 0.29], [3.95, -0.65, 0.26], [4.6, 0.6, 0.27], [4.6, 0.1, 0.3], [4.6, -0.45, 0.31], [4.6, -1.0, 0.3], [4.6, -1.6, 0.27]]) h.push(bud(r, S4, x, y, 0.36));
  for (const [x, y, r] of [[2.9, 2.0, 0.26]]) h.push(bud(r, S4, x, y, 0.4));
  for (const [a0, a1, r0, r1] of [[1.42, 1.02, 5.95, 6.5], [1.3, 0.82, 6.15, 7.0], [1.12, 0.7, 5.95, 6.9], [1.25, 0.6, 5.72, 6.05]]) h.push(limb([0, 1, 2, 3].map((i) => { const k = i / 3, a = a0 + (a1 - a0) * k, q = r0 + (r1 - r0) * k * k; return [min(5.0, q * cos(a)), rc_ + q * sin(a), 0.2, 0.12, [0.16, 0.36, 0.34, 0.06][i]]; }), S4, 4, { ref: [0, 0, 1] }));
  for (const [a, q, r] of [[1.3, 6.75, 0.34], [1.12, 6.85, 0.32], [0.9, 6.5, 0.32], [0.8, 7.05, 0.3]]) h.push(bud(r, S1, q * cos(a), rc_ + q * sin(a), 0.32, 1.2, 0.9));
  const g = merge(h); return merge(g, mirrorX(g));
}
export function arco() {
  const p = [], W = 10.2, hw = 4.4, sp = 15.3, top = 26.5, seg = 14, open = round_(hw, sp, -3, seg), cy = 23.75;
  p.push(extrude(gateWall(-W, W, -3, top, open), 3.7, S1, [], 0, 0, 5.35), extrude(gateWall(-W, W, -3, top, open), 3.6, S1, [], 0, 0, -5.4));
  p.push(extrude(gateWall(-W, W, 7.4, top, round_(hw, sp, 7.4, seg)), 7.2, S2, [], 0, 0, -0.05));
  for (const s of [1, -1]) { // arched mouths of the side passages
    p.push(extrude(gateWall(-3.6, 3.6, -3, 7.5, round_(2.9, 4.1, -3, 8)), 0.8, S1, [], s * 4.82, 0, -0.05, [0, PI / 2, 0]), extrude(gateWall(-3.6, 3.6, -3, 7.5, round_(2.3, 4.4, -3, 8)), 0.8, S2, [], s * 9.78, 0, -0.05, [0, PI / 2, 0]));
    for (const z of [-6.3, -4.3, 4.3, 6.3]) p.push(slab(0.5, 12.6, 0.95, S2, s * 4.3, 0, z)); // pilasters inside the arch
  }
  // coffered vault, archivolts, keystones
  for (const z of [6.0, 3.0, 0, -3.0, -6.1]) p.push(extrude(archBand(round_(hw + 0.05, sp, sp, 10), round_(hw - 0.26, sp, sp, 10)), 0.55, S2, [], 0, 0, z));
  for (let i = 1; i < 8; i++) { const a = (i / 8) * PI; p.push(place(box(0.42, 0.24, 13, S2), (hw - 0.05) * cos(a), sp + (hw - 0.05) * sin(a), 0, [0, 0, a + PI / 2])); }
  for (const f of [1, -1]) {
    p.push(extrude(archBand(round_(5.2, sp, sp, seg), round_(hw, sp, sp, seg)), 0.5, S4, [], 0, 0, f * 7.3), extrude(archBand(round_(5.45, sp, sp, seg), round_(5.15, sp, sp, seg)), 0.8, S1, [], 0, 0, f * 7.3));
    p.push(extrude([[-0.42, 19.2], [0.42, 19.2], [0.75, 21.4], [-0.75, 21.4]], 1.1, S4, [], 0, 0, f * 7.6), bud(0.55, S1, 0, 20.9, f * 8.15), bud(0.4, S4, 0, 19.7, f * 8.1));
  }
  // piers: moulded plinth, entablature broken forward over the columns; it also runs through the arch
  const pier = (s, z1, z2) => [[4.4, -7.2], [4.4, 7.2], [5.0, 7.2], [5.0, z1], [9.1, z1], [9.1, z2], [W, z2], [W, -7.2], [9.35, -7.2], [9.35, -7.6], [4.9, -7.6], [4.9, -7.2]].map(([x, z]) => [s * x, z]);
  for (const s of [1, -1]) {
    p.push(moulded(pier(s, 9.15, 8.35), [[0, 12.5], [0, 13.0], [0.08, 13.05], [0.08, 13.35], [0, 13.4], [0, 14.05], [0.2, 14.3], [0.6, 14.6], [0.75, 15.15], [0.1, 15.32]], [S2, S1, S1, S1, S1, S2, S2, S4, S3]));
    p.push(slab(4.15, 5.5, 2.1, S1, s * 7.05, -3, 8.2), slab(4.35, 0.6, 2.3, S2, s * 7.05, 0, 8.25), slab(4.35, 0.32, 2.3, S4, s * 7.05, 2.2, 8.25), slab(1.15, 5.5, 1.2, S1, s * 9.65, -3, 7.75), slab(1.3, 0.32, 1.35, S4, s * 9.65, 2.2, 7.8), slab(1.3, 0.6, 1.35, S2, s * 9.65, 0, 7.8));
    p.push(at(frame(3.7, 1.3, 0.14, 0.1, S4), s * 7.05, 0.75, 9.24)); for (const x of [6.05, 8.0]) p.push(at(giant(10, 0.66, S4, S2, 11), s * x, 2.5, 8.4), slab(1.05, 10, 0.3, S2, s * x, 2.5, 7.3));
    p.push(at(giant(10, 0.55, S1, S2, 10), s * 9.7, 2.5, 7.8), slab(0.7, 10, 0.35, S1, s * 4.95, 2.5, 7.3));
    // street side: three flat pilasters on a plinth, small windows between them
    p.push(slab(4.6, 4.9, 0.5, S2, s * 7.15, -3, -7.5), slab(4.8, 0.3, 0.7, S1, s * 7.15, 1.9, -7.5), slab(W - 9.35, 12.5, 0.12, S2, s * 9.8, 0, -7.25));
    for (const x of [5.55, 7.15, 8.75]) p.push(slab(1.35, 0.55, 0.6, S1, s * x, 2.2, -7.5), slab(1.05, 10.3, 0.36, S4, s * x, 2.2, -7.5), box(1.4, 1.2, 0.5, S2, s * x, 11.0, -7.55), box(1.65, 0.26, 0.7, S4, s * x, 12.2, -7.55));
    for (const y of [5, 7.6, 10]) p.push(decal(rect(0.42, 1.1), VOID, s * 9.78, y, -7.32, PI));
    // attic: broad flat piers with tall framed panels, standing figures before them on the river side
    for (const f of [1, -1]) p.push(slab(3.9, 11.2, 0.55, S1, s * 7.15, 15.3, f * 7.42), slab(4.05, 0.5, 0.75, S2, s * 7.15, 16.9, f * 7.42), at(frame(2.3, 8.2, 0.24, 0.14, S4), s * 7.15, 17.5, f * 7.74, f > 0 ? 0 : PI), decal(rect(1.7, 7.6), S2, s * 7.15, 17.8, f * 7.72, f > 0 ? 0 : PI));
    p.push(slab(3.1, 4.2, 1.7, S1, s * 7.05, 15.3, 8.3), box(3.4, 0.3, 2.0, S4, s * 7.05, 18.5, 8.3), slab(2.6, 0.5, 1.4, S1, s * 7.05, 19.4, 8.3), at(frame(2.2, 1.9, 0.18, 0.1, S4), s * 7.05, 16.2, 9.18));
    p.push(slab(1.35, 4, 1.2, S1, s * 9.6, 15.3, 7.75), box(1.6, 0.3, 1.45, S4, s * 9.6, 18.5, 7.75), at(frame(1.0, 6.4, 0.16, 0.1, S4), s * 9.7, 19.2, 7.22));
    // river god on the wing beside the arch
    const god = rivergod(4.5, S4, S1); p.push(box(4.5, 1.4, 1.6, S1, s * 12.4, 16.2, 6.5), box(4.8, 0.32, 1.9, S4, s * 12.4, 17.4, 6.5), slab(4.3, 0.7, 1.5, S2, s * 12.3, 17.7, 6.5), at(s > 0 ? mirrorX(god) : god, s * 12.5, 18.3, 6.7));
  }
  // figures over the columns: Viriatus, Vasco da Gama, Pombal, Nuno Alvares
  const F = (x, y, z, h, o) => p.push(at(figure(h, S4, { low: true, legs: true, cloak: true, folds: 0.15, ...o }), x, y, z));
  F(-7.05, 19.9, 8.35, 4.2, { armR: [[-0.115, 0.775, 0, 0.036], [-0.2, 0.63, 0.02, 0.03], [-0.17, 0.5, 0.1, 0.022]] }); F(7.05, 19.9, 8.35, 4.2, { armL: [[0.115, 0.775, 0, 0.036], [0.19, 0.64, 0.02, 0.03], [0.1, 0.55, 0.11, 0.022]] });
  F(-9.6, 18.8, 7.8, 3.9, { armR: [[-0.115, 0.775, 0, 0.036], [-0.2, 0.66, 0.05, 0.03], [-0.16, 0.78, 0.14, 0.022]] }); F(9.6, 18.8, 7.8, 3.9, { armL: [[0.115, 0.775, 0, 0.036], [0.2, 0.66, 0.05, 0.03], [0.14, 0.6, 0.15, 0.022]] });
  // main cornice and parapet around the terrace
  const plan = (d) => { const h = [[W, -7.15], [W, 7.15], [9.1, 7.15], [9.1, 7.75], [5.2, 7.75], [5.2, 7.3]]; const r = [[W, -7.15], [9.1, -7.15], [9.1, -7.75], [5.2, -7.75], [5.2, -7.3]]; return offset([...h, ...h.map(([x, z]) => [-x, z]).reverse(), ...r.map(([x, z]) => [-x, z]).slice(1), ...[...r].reverse().slice(0, -1)], d); };
  p.push(moulded(plan(0), [[0.02, 25.9], [0.1, 26], [0.12, 26.35], [0.35, 26.55], [0.4, 26.75], [0.85, 27.0], [1.0, 27.3], [1.05, 27.6], [0.2, 27.8]], [S2, S1, S2, S1, S2, S4, S4, S3]), moulded(plan(-0.12), [[0.12, 27.7], [0.12, 28.0], [0, 28.05], [0, 29.1], [0.14, 29.2], [0.14, 29.5]], [S1, S1, S1, S2, S4], { top: S3 }));
  for (const f of [1, -1]) for (const s of [1, -1]) p.push(at(frame(3.2, 0.85, 0.12, 0.08, S4), s * 7.15, 28.13, f * 7.66, f > 0 ? 0 : PI));
  p.push(slab(10.4, 1.5, 0.75, S4, 0, 27.8, 7.4), slab(10.7, 0.2, 0.95, S1, 0, 29.3, 7.4), words('VT SIT OMNIBVS DOCVMENTO. P.P.D.', 0.46, '#4f493f', 0, 28.55, 7.8));
  // river: royal arms in an oval shell frame; street: the clock
  const fest = festoon(sp - cy), shell = [-1.3, 0, 1.3].map((i) => limb([[i * 0.15, 1.85, 0.1, 0.14], [i * 0.3, 2.3, 0.25, 0.26, 0.14], [i * 0.5, 2.75 - abs(i) * 0.12, 0.35, 0.08]], S4, 4));
  const field = [...Array.from({ length: 13 }, (_, i) => { const a = 0.34 + (i / 12) * (PI - 0.68); return [5.45 * cos(a), sp + 5.45 * sin(a)]; }), [-5.18, 25.9], [5.18, 25.9]]; for (const f of [1, -1]) p.push(decal(field, S3, 0, 0, f * 7.24, f > 0 ? 0 : PI)); // ground of the carving, darker than the relief
  p.push(at(merge(fest, extrude(ellipse(2.35, 2.0, 18), 0.5, S4, [ellipse(1.85, 1.55, 14)], 0, 0, 0.2), extrude(ellipse(1.9, 1.6, 14), 0.24, S2, [], 0, 0, 0.1), at(crest(3.4, S4, S2), 0, -1.6, 0.3), shell), 0, cy, 7.2));
  const mark = [...Array(12).keys()].map((i) => place(slab(i % 3 ? 0.09 : 0.2, 0.36, 0.03, '#4a443b', 0, 1.12, 0.38), 0, 0, 0, [0, 0, (i * PI) / 6]));
  p.push(at(merge(fest, extrude(ellipse(2.4, 2.25, 18), 0.55, S4, [circle(1.75, 16)], 0, 0, 0.2), extrude(circle(1.8, 16), 0.3, '#ddd6c8', [], 0, 0, 0.2), mark, slab(0.1, 1.05, 0.04, '#25231f', 0, 0, 0.4), place(slab(0.13, 0.75, 0.04, '#25231f'), 0, 0, 0.42, [0, 0, -2.0]), extrude(circle(0.2, 10), 0.1, '#25231f', [], 0, 0, 0.42), shell, ...[1, -1].map((s) => sphere(0.42, S1, s * 1.5, 1.9, 0.35, [1, 1, 0.6], 7, 5))), 0, cy, -7.2, PI));
  // the group on top: Glory crowns Genius and Valour
  const z = 6.0, arm = (s) => [[s * 0.11, 0.775, 0, 0.036], [s * 0.24, 0.755, 0.05, 0.03], [s * 0.36, 0.745, 0.08, 0.021]], crown = lathe([[0.42, 0], [0.55, 0.11], [0.68, 0], [0.55, -0.11], [0.42, 0]], WREATH, 10);
  p.push(slab(10.2, 0.45, 3.4, S1, 0, 29.4, z), slab(9.4, 0.4, 3.0, S4, 0, 29.85, z), slab(4.4, 2.1, 3.0, S1, 0, 29.8, z), slab(4.7, 0.25, 3.3, S4, 0, 31.75, z), slab(3.2, 0.4, 2.6, S1, 0, 31.95, z), words('VIRTVTIBVS', 0.46, '#4f493f', 0, 31.15, z + 1.53), words('MAIORVM', 0.46, '#4f493f', 0, 30.5, z + 1.53));
  p.push(at(figure(6.4, S4, { armL: arm(1), armR: arm(-1), cloak: true, folds: 0.14, seg: 10, head: 7 }), 0, 32.2, z), at(crown, 2.45, 36.95, z + 0.55), at(crown, -2.45, 36.95, z + 0.55));
  const helm = [limb([[0, 0.7, 0.04, 0.02], [0, 0.77, 0, 0.045], [0, 0.78, -0.06, 0.035], [0, 0.66, -0.1, 0.015]], S4, 6)], W1 = plumes(2.6, S1, S4);
  p.push(at(seated(6.2, S4, { extra: helm, seg: 8, head: 5 }), -3.05, 30.2, z - 0.2, -0.45), at(seated(6.2, S4, { seg: 8, head: 5 }), 3.05, 30.2, z - 0.2, 0.45), slab(2.4, 1.5, 2.0, S1, -3.0, 30.2, z - 1), slab(2.4, 1.5, 2.0, S1, 3.0, 30.2, z - 1), at(W1, 3.0, 33.2, z - 0.6, 0.35), at(mirrorX(W1), 2.9, 33.2, z - 0.6, 0.2), limb([[-4.9, 30.2, z + 0.2, 0.5], [-4.8, 31.2, z + 0.1, 0.75], [-4.4, 31.9, z, 0.35]], S1, 7), limb([[-4.0, 31.5, z - 0.6, 0.07], [-4.2, 34.4, z - 0.6, 0.06]], S1, 4), sphere(0.6, S1, 4.7, 30.8, z, [1.1, 0.9, 1], 7, 5), limb([[-1.9, 31, z + 0.2, 0.3], [-1.8, 32.6, z + 0.1, 0.36], [-1.7, 33.9, z, 0.12]], S1, 6));
  return weather(bake(A_ARCO, p), 0.05, 0.12, 5);
}
export const ARCO_COL = solid(A_ARCO, [7.3, 5.1, 2.95, 2.15, 30], [-7.3, 5.1, 2.95, 2.15, 30], [7.3, -5.2, 2.95, 2.3, 30], [-7.3, -5.2, 2.95, 2.3, 30], [7.05, 8.2, 2.1, 1.15, 18], [-7.05, 8.2, 2.1, 1.15, 18], [9.65, 7.75, 0.65, 0.72, 18], [-9.65, 7.75, 0.65, 0.72, 18]);

// ================================================================ 2. King José I (w663318739), rides toward the river (+z)
// Eight-sided platform with posts and railings, steps on four sides; pedestal top at 9.1 m, plume at 14.4 m.
const A_JOSE = 0.27, J1 = '#e2dac9', J2 = '#d3c9b6', PATINA = '#43605d', PATINA2 = '#2f4644', RAIL = '#3c4743';
/** Parade horse facing +z, neck arched, left foreleg lifted; metres (withers 1.62). */
const steed = (c, d) => { const leg = (pts) => limb(pts, c, 6); return merge(
  limb([[0, 1.3, -0.98, 0.1, 0.12], [0, 1.34, -0.84, 0.27, 0.3], [0, 1.3, -0.52, 0.34, 0.37], [0, 1.22, -0.1, 0.33, 0.35], [0, 1.24, 0.28, 0.32, 0.38], [0, 1.33, 0.6, 0.26, 0.36], [0, 1.4, 0.8, 0.13, 0.2]], c, 10),
  limb([[0, 1.34, 0.4, 0.22, 0.36], [0, 1.64, 0.68, 0.17, 0.31], [0, 1.88, 0.84, 0.135, 0.24], [0, 2.03, 0.98, 0.11, 0.17], [0, 2.02, 1.12, 0.08, 0.1]], c, 9), limb([[0, 2.07, 0.98, 0.07, 0.08], [0, 1.96, 1.14, 0.105, 0.14], [0, 1.76, 1.26, 0.088, 0.115], [0, 1.57, 1.33, 0.06, 0.075], [0, 1.49, 1.33, 0.055, 0.06]], c, 8),
  ...[1, -1].map((s) => cone(0.035, 0.16, c, s * 0.06, 2.06, 0.98, 4)), limb([[0, 2.12, 1.08, 0.03, 0.05], [0, 2.14, 0.88, 0.06, 0.11], [0, 1.96, 0.66, 0.075, 0.15], [0, 1.7, 0.46, 0.08, 0.15], [0, 1.5, 0.3, 0.05, 0.08]], d, 6), limb([[0, 1.46, -0.88, 0.05], [0, 1.5, -1.05, 0.075], [0, 1.28, -1.17, 0.1], [0, 0.85, -1.17, 0.1], [0, 0.42, -1.1, 0.075], [0, 0.2, -1.12, 0.02]], d, 7),
  leg([[0.17, 1.22, 0.54, 0.14, 0.19], [0.18, 1.04, 0.84, 0.095, 0.12], [0.18, 1.0, 1.12, 0.07], [0.18, 0.74, 1.12, 0.05], [0.18, 0.56, 1.0, 0.055], [0.18, 0.47, 0.92, 0.065]]), leg([[-0.17, 1.22, 0.5, 0.14, 0.19], [-0.17, 0.85, 0.54, 0.085, 0.1], [-0.17, 0.5, 0.56, 0.06], [-0.17, 0.16, 0.56, 0.05], [-0.17, 0.08, 0.6, 0.07], [-0.17, 0, 0.62, 0.08]]),
  leg([[0.18, 1.25, -0.66, 0.16, 0.28], [0.19, 0.88, -0.76, 0.1, 0.16], [0.19, 0.58, -1.0, 0.065, 0.08], [0.19, 0.18, -0.96, 0.05], [0.19, 0.08, -0.92, 0.07], [0.19, 0, -0.9, 0.08]]), leg([[-0.18, 1.25, -0.6, 0.16, 0.28], [-0.19, 0.88, -0.44, 0.1, 0.16], [-0.19, 0.56, -0.56, 0.065, 0.08], [-0.19, 0.18, -0.42, 0.05], [-0.19, 0.08, -0.38, 0.07], [-0.19, 0, -0.36, 0.08]])); };
/** Elephant kneeling behind the fallen captive, facing +z, in metres (back 2.0). */
const elephant = (c, d) => merge(
  limb([[0, 0.9, -1.45, 0.2], [0, 1.0, -1.25, 0.62, 0.66], [0, 1.12, -0.6, 0.78, 0.86], [0, 1.12, 0.1, 0.74, 0.84], [0, 1.2, 0.6, 0.5, 0.6], [0, 1.35, 0.9, 0.4, 0.46]], c, 10),
  sphere(0.52, c, 0, 1.45, 1.0, [0.85, 1, 0.95], 8, 6), limb([[0, 1.35, 1.35, 0.24], [0, 1.0, 1.65, 0.19], [0, 0.6, 1.75, 0.15], [0, 0.3, 1.95, 0.12], [0, 0.45, 2.2, 0.08]], c, 7),
  ...[1, -1].flatMap((s) => [place(sphere(0.5, d, 0, 0, 0, [0.16, 1.05, 0.75], 8, 6), s * 0.55, 1.35, 0.72, [0, s * -0.45, 0]), limb([[s * 0.22, 1.15, 1.35, 0.08], [s * 0.28, 0.95, 1.7, 0.06], [s * 0.26, 1.02, 1.95, 0.015]], c, 4), limb([[s * 0.45, 0.9, 0.35, 0.28], [s * 0.5, 0.35, 0.7, 0.2], [s * 0.5, 0, 0.75, 0.2]], c, 6), limb([[s * 0.5, 0.9, -1.0, 0.34], [s * 0.6, 0.35, -0.8, 0.25], [s * 0.6, 0, -0.85, 0.22]], c, 6)]));
export function jose() {
  const p = [], R = 5.7, c = 2.75, oct = [[-c, R], [c, R], [R, c], [R, -c], [c, -R], [-c, -R], [-R, -c], [-R, c]].map(([x, z]) => [x, z]), L = 1.15;
  p.push(prism(circle(8, 28), -3, 0.16, J2, { smooth: true, top: J1 }));
  p.push(moulded(oct, [[0.1, 0.1], [0.1, 0.32], [0, 0.4], [0, L - 0.2], [0.1, L - 0.14], [0.1, L]], [J2, J2, J1, J2, J2], { top: J1 }));
  for (let i = 0; i < 4; i++) for (let k = 0; k < 5; k++) p.push(at(slab(2 * c - 0.7, 0.16 + (k + 1) * 0.166, 0.34 * (5 - k), k % 2 ? J1 : J2, 0, 0, R + 0.17 * (5 - k)), 0, 0, 0, (i * PI) / 2)); // flights of steps
  const post = merge(slab(0.86, 0.5, 0.86, J2, 0, L - 0.2), slab(0.66, 1.75, 0.66, J1, 0, L), slab(0.88, 0.16, 0.88, J2, 0, L + 1.72), slab(0.7, 0.14, 0.7, J1, 0, L + 1.88), lathe([[0.2, L + 2], [0.1, L + 2.12], [0.13, L + 2.18], [0.29, L + 2.36], [0.31, L + 2.5], [0.2, L + 2.62], [0.24, L + 2.68], [0.12, L + 2.84], [0, L + 2.92]], J1, 8));
  for (let i = 0; i < 8; i++) { const [ax, az] = oct[i], [bx, bz] = oct[(i + 1) % 8], k = (R - 0.32) / R, X = (ax + bx) / 2 * k, Z = (az + bz) / 2 * k, l = Math.hypot(bx - ax, bz - az) * k, ry = -Math.atan2(bz - az, bx - ax), n = 13, g = [];
    p.push(at(post, ax * k, 0, az * k)); // iron railing between the stone posts
    for (const y of [L + 0.12, L + 1.18, L + 1.5]) g.push(slab(l - 0.6, 0.07, 0.07, RAIL, 0, y, 0)); for (let j = 0; j < n; j++) g.push(slab(0.055, 1.42, 0.055, RAIL, -(l - 0.9) / 2 + (j * (l - 0.9)) / (n - 1), L + 0.12, 0)); p.push(at(merge(g), X, 0, Z, ry)); }
  // pedestal: round to the river and the city, flat at the sides
  const oval = (hx, hz, n = 24, e = 0.62) => Array.from({ length: n }, (_, i) => { const t = (i / n) * 2 * PI, a = cos(t), b = sin(t); return [hx * Math.sign(a) * abs(a) ** e, hz * Math.sign(b) * abs(b) ** e]; });
  p.push(slab(5.4, 0.35, 6.6, J2, 0, L, 0), slab(5.0, 0.75, 6.2, J1, 0, L + 0.3, 0));
  p.push(moulded(oval(1.85, 2.3), [[0.5, 2.1], [0.5, 2.9], [0.36, 3.05], [0.3, 3.2], [0.12, 3.35], [0, 3.6], [0, 7.75], [0.08, 7.8], [0.1, 7.95], [0.02, 8.0], [0.04, 8.25], [0.24, 8.45], [0.42, 8.6], [0.46, 8.85], [0.1, 8.98]], [J1, J2, J2, J1, J1, J1, J2, J2, J1, J2, J2, J1, J1, PATINA], { smooth: true, top: PATINA }));
  for (const s of [1, -1]) for (const z of [-1.6, 1.6]) p.push(slab(0.5, 5.3, 0.45, J1, s * 1.75, 2.9, z), slab(0.62, 0.3, 0.6, J2, s * 1.75, 7.75, z)); // corner strips
  for (const s of [1, -1]) p.push(at(frame(2.5, 3.7, 0.2, 0.12, J2), s * 1.86, 3.8, 0, (s * PI) / 2));
  // front: arms with scrolls and shells over the bronze medallion of Pombal, wreath on the foot; back: relief
  p.push(...[merge(at(crest(2.5, J1, J2), 0, 5.55, 2.5), ...[1, -1].flatMap((s) => [limb([[s * 0.35, 5.55, 2.55, 0.08, 0.1], [s * 0.85, 5.8, 2.5, 0.12, 0.26], [s * 1.12, 6.4, 2.42, 0.12, 0.3], [s * 1.15, 6.95, 2.4, 0.1, 0.24], [s * 0.95, 7.4, 2.45, 0.05, 0.08]], J1, 6, { ref: [0, 0, 1] }), limb([[s * 0.7, 6.6, 2.55, 0.06, 0.08], [s * 0.95, 7.0, 2.55, 0.08, 0.16], [s * 0.7, 7.5, 2.52, 0.04, 0.05]], J2, 5, { ref: [0, 0, 1] }), limb([[s * 0.15, 5.4, 2.6, 0.06, 0.1], [s * 0.6, 5.25, 2.55, 0.08, 0.2], [s * 1.0, 5.45, 2.45, 0.04, 0.06]], J1, 5, { ref: [0, 0, 1] }), bud(0.2, J2, s * 0.4, 5.2, 2.7), bud(0.18, J1, s * 1.05, 6.35, 2.55)]), bud(0.32, J1, 0, 5.3, 2.7, 1, 0.8)).translate(0, 0, -0.22)]);
  p.push(...[merge(at(extrude(ellipse(0.95, 1.05), 0.24, J2, [ellipse(0.72, 0.82)]), 0, 4.2, 2.6), at(extrude(ellipse(0.74, 0.84, 16), 0.14, PATINA2), 0, 4.2, 2.58), sphere(0.26, PATINA2, 0, 4.35, 2.68, [0.8, 1.1, 0.7], 7, 5), limb([[0, 3.6, 2.66, 0.42, 0.1], [0, 3.95, 2.68, 0.36, 0.12], [0, 4.15, 2.68, 0.14, 0.1]], PATINA2, 7), wreath(0.36, 0.09, PATINA2, 0, 2.5, 3.1)).translate(0, 0, -0.22)]);
  p.push(slab(2.7, 2.6, 0.3, J2, 0, 4.0, -2.26), ...[-0.9, -0.3, 0.35, 0.95].map((x, i) => { const u = (i % 2) * 0.2; return limb([[x, 4.1, -2.66, 0.24, 0.12], [x, 5.1, -2.66, 0.17, 0.12], [x, 5.6 + u, -2.66, 0.2, 0.12], [x, 5.86 + u, -2.66, 0.08], [x, 5.98 + u, -2.68, 0.13], [x, 6.2 + u, -2.68, 0.06]], J1, 5).translate(0, 0, 0.22); }));
  // side groups on their own ledges: Triumph with a rearing horse (west), Fame with an elephant (east), captives before them
  for (const s of [1, -1]) {
    p.push(slab(2.9, 1.2, 4.7, J1, s * 3.15, L, 0), slab(3.05, 0.22, 4.85, J2, s * 3.15, 2.2, 0), limb([[s * 3.2, 2.35, -2.2, 0.5, 0.3], [s * 3.3, 2.45, 0, 1.2, 0.35], [s * 3.2, 2.35, 2.2, 0.5, 0.3]], J2, 7));
    const w = plumes(2.5, J1, J2), X = s * 2.75, up = [[-s * 0.11, 0.775, 0, 0.036], [-s * 0.2, 0.86, 0.09, 0.03], [-s * 0.08, 0.93, 0.17, 0.022]], out = [[s * 0.115, 0.775, 0, 0.036], [s * 0.22, 0.68, 0.03, 0.03], [s * 0.32, 0.72, 0.1, 0.022]];
    p.push(at(figure(3.6, J1, { [s > 0 ? 'armR' : 'armL']: up, [s > 0 ? 'armL' : 'armR']: out, seg: 10, head: 6, folds: 0.15 }), X, 2.5, 1.55, s * 0.2), at(w, X + 0.1, 4.7, 1.15, 0.35), at(mirrorX(w), X - 0.1, 4.7, 1.15, -0.35), limb([[X - s * 0.45, 5.75, 2.05, 0.03], [X - s * 0.25, 6.25, 2.2, 0.05], [X - s * 0.1, 6.65, 2.3, 0.15]], J1, 5));
    p.push(at(reclining(1.7, J2), s * 3.9, 2.5, 1.7, s > 0 ? -0.9 : -2.3), limb([[s * 4.2, 2.5, 0.5, 0.3], [s * 4.3, 3.1, 0.9, 0.36], [s * 4.2, 3.5, 1.25, 0.2]], J1, 6), sphere(0.24, J1, s * 4.2, 3.65, 1.45, [1, 1.1, 1], 6, 4));
  }
  p.push(at(elephant(J1, J2), 3.15, 2.45, -0.75, 0.12, 1.0), place(steed(J1, J2), -3.45, 2.95, -0.55, [-0.62, 0.12, 0], 1.2), limb([[-3.4, 2.4, -1.6, 0.7, 0.5], [-3.4, 3.1, -1.1, 0.5, 0.45], [-3.4, 3.7, -0.7, 0.3, 0.3]], J2, 7));
  // king and horse, snakes under the hooves, plume of the helmet
  const king = merge(rider(PATINA, PATINA2), limb([[0, 2.42, 0.06, 0.03, 0.04], [0, 2.58, 0.09, 0.05, 0.06], [0, 2.7, 0.0, 0.055, 0.07], [0, 2.69, -0.16, 0.055, 0.07], [0, 2.55, -0.27, 0.045, 0.06], [0, 2.42, -0.24, 0.02]], PATINA2, 6));
  const mount = merge(at(steed(PATINA, PATINA2), 0, 0, 0, 0, 2.0), at(king, 0, -0.42, 0, 0, [2.75, 2.2, 2.45]));
  p.push(place(mount, 0, 9.0, -0.1, [0, 0, 0], 1), limb([[-0.9, 9.05, -1.6, 0.05], [-0.45, 9.12, -0.6, 0.12], [0.5, 9.1, 0.1, 0.13], [-0.4, 9.12, 0.9, 0.13], [0.6, 9.15, 1.7, 0.11], [0.95, 9.4, 1.95, 0.08]], PATINA2, 6, { ref: [0, 1, 0] }), limb([[1.2, 9.05, -0.9, 0.08], [1.3, 9.2, -0.2, 0.12], [1.6, 9.35, 0.3, 0.05]], PATINA2, 5));
  return weather(bake(A_JOSE, p).translate(0, -1, 0), 0.05, 0.1, 3); // the ground falls away from the middle by a metre
}
export const JOSE_COL = solid(A_JOSE, [0, 0, 7.5, 3.0, 2], [0, 0, 3.0, 7.5, 2], [0, 0, 7.5, 3.0, 2, PI / 4], [0, 0, 3.0, 7.5, 2, PI / 4], [0, 0, 5, 5, 14]);

// ================================================================ 3. Elevador de Santa Justa (w115238861)
// Frame: +x is Rua do Ouro, -x is Largo do Carmo. Shaft 9 x 5.4 m with six storeys, gallery 15 x 9.8 m at 30 m, engine house at 35.6 m, terrace at 40.4 m, footbridge to x = -28.5.
const A_JUSTA = 0.288, I1 = '#6c7278', I2 = '#7f868b', I3 = '#4b5156', I4 = '#a3a9ad', SOFFIT = '#d2cec6', CORE = '#30343a';
/** One storey of a shaft wall: n pointed lights over a panelled parapet, pierced round flowers between their heads. */
function storey(w, h, n, color, sill) {
  const c = w / n, holes = [], y1 = h * 0.8, r = c * 0.24;
  for (let i = 0; i < n; i++) { const x = -w / 2 + c * (i + 0.5), a = c / 2 - 0.09; holes.push(pointed(a, y1 - a * 2.1, a * 1.9, sill, 2, x)); if (i) holes.push([0, 1, 2, 3, 4, 5].map((k) => [x - c / 2 + r * cos((k * PI) / 3), h * 0.84 + r * sin((k * PI) / 3)])); }
  return sheet(rect(w, h), holes, color);
}
/** Lattice sheet: a strip of diamonds, for parapets and truss sides. */
function lattice(w, h, step, color, edge = 0.1) {
  const n = max(1, round(w / step)), c = w / n, holes = [];
  for (let i = 0; i < n; i++) { const x = -w / 2 + c * (i + 0.5); holes.push([[x - c * 0.38, h / 2], [x, edge], [x + c * 0.38, h / 2], [x, h - edge]]); }
  return sheet(rect(w, h), holes, color);
}
/** The same sheet on four sides of a rectangle (half sizes a, b). */
const four = (gx, gz, a, b, y) => [at(gx, 0, y, b), at(gx, 0, y, -b), at(gz, a, y, 0, PI / 2), at(gz, -a, y, 0, PI / 2)];
export function justa() {
  const p = [], W = 4.5, D = 2.7, Y = [0.3, 5.6, 10.5, 15.4, 20.3, 25.2, 30], PW = 0.95;
  p.push(slab(10.4, 5.3, 6.8, LIME3, 0, -5, 0), slab(9.8, 0.25, 6.2, LIME2, 0, 0.3, 0));
  // riveted corner piers and the middle post of the long sides run the full height
  for (const sx of [1, -1]) for (const sz of [1, -1]) p.push(slab(PW, 29.5, PW, I1, sx * (W - PW / 2 + 0.12), 0.3, sz * (D - PW / 2 + 0.12)), slab(0.5, 29.5, 0.1, I2, sx * (W - PW / 2 + 0.12), 0.3, sz * (D + 0.14)), slab(0.1, 29.5, 0.5, I2, sx * (W + 0.14), 0.3, sz * (D - PW / 2 + 0.12)));
  for (const s of [1, -1]) p.push(slab(0.6, 29.5, 0.3, I1, 0, 0.3, s * (D - 0.02)));
  const fx = 2 * W - 2 * PW + 0.3, fz = 2 * D - 2 * PW + 0.3;
  for (let i = 0; i < 6; i++) {
    const h = Y[i + 1] - Y[i], sill = i ? 1.0 : 0.15, long = storey(fx / 2 - 0.25, h, 4, I2, sill), end = storey(fz, h, 4, I2, sill);
    for (const s of [1, -1]) { p.push(at(end, s * (W - 0.12), Y[i], 0, PI / 2)); for (const x of [1, -1]) p.push(at(long, (x * (fx + 0.45)) / 4, Y[i], s * (D - 0.12))); }
    if (i) for (const s of [1, -1]) p.push(box(2 * W + 0.9, 0.2, 0.55, I2, 0, Y[i] - 0.1, s * (D + 0.12)), box(2 * W + 0.55, 0.3, 0.4, I1, 0, Y[i] - 0.4, s * (D + 0.05)), box(0.55, 0.2, 2 * D + 0.9, I2, s * (W + 0.12), Y[i] - 0.1, 0), box(0.4, 0.3, 2 * D + 0.55, I1, s * (W + 0.05), Y[i] - 0.4, 0), slab(fx, 0.55, 0.1, I1, 0, Y[i] + 0.2, s * D), slab(0.1, 0.55, fz, I1, s * W, Y[i] + 0.2, 0));
    if (i) p.push(slab(2 * W - 0.4, 0.12, 0.5, I3, 0, Y[i], 0));
  }
  // dark shaft wall between the two lifts, guides, the two timber cabins
  p.push(slab(0.3, 29.4, 4.6, CORE, 0, 0.4, 0)); for (const x of [-3.4, -0.45, 0.45, 3.4]) for (const s of [1, -1]) p.push(slab(0.16, 29.5, 0.16, I3, x, 0.3, s * 1.75));
  for (const [x, y] of [[1.95, 0.6], [-1.95, 23.4]]) p.push(slab(2.7, 3.1, 3.1, '#8a5a35', x, y, 0), slab(2.76, 1.1, 2.6, '#e6d3a0', x, y + 1.35, 0), slab(2.3, 1.1, 3.16, '#e6d3a0', x, y + 1.35, 0), slab(2.8, 0.3, 3.2, '#6a4226', x, y + 3.1, 0));
  // filigree brackets under the gallery, its pale boarded soffit with iron ribs
  const fan = (r, h) => sheet([[0, 0], [r * 0.16, h * 0.1], [r * 0.14, h * 0.36], [r * 0.4, h * 0.56], [r * 0.42, h * 0.72], [r * 0.95, h * 0.9], [r, h], [0, h]], [[[r * 0.08, h * 0.72], [r * 0.08, h * 0.46], [r * 0.3, h * 0.66]], [[r * 0.1, h * 0.94], [r * 0.1, h * 0.78], [r * 0.36, h * 0.8], [r * 0.7, h * 0.92]]], I1);
  const A = 7.3, B = 4.9, box4 = (a, b, y) => rc(a, b).map(([x, z]) => [x, y, z]);
  p.push(rings([box4(W + 0.1, D + 0.1, 28.3), box4(A - 0.1, B - 0.1, 29.5)], SOFFIT, { smooth: false }));
  for (const x of [-W, -1.5, 1.5, W]) for (const s of [1, -1]) p.push(at(fan(B - D - 0.1, 5), x, 24.5, s * D, -s * PI / 2));
  for (const z of [-D, D]) for (const s of [1, -1]) p.push(at(fan(A - W - 0.1, 6), s * W, 23.5, z, s > 0 ? 0 : PI));
  for (const s of [1, -1]) p.push(at(fan(A - W - 0.1, 3), s * W, 26.5, 0, s > 0 ? 0 : PI));
  // gallery at 30 m: open lookout with a dense parapet, posts, mesh above, lean-to roof up to the engine house
  const deck = (a, b, y) => [box(2 * a + 0.3, 0.45, 2 * b + 0.3, I1, 0, y - 0.45, 0), box(2 * a + 0.55, 0.14, 2 * b + 0.55, I2, 0, y - 0.1, 0)], rail = (a, b, y, st = 0.72) => [...four(lattice(2 * a, 1.05, st, I2, 0.08), lattice(2 * b, 1.05, st, I2, 0.08), a, b, y), ...[1, -1].flatMap((s) => [slab(2 * a + 0.16, 0.1, 0.16, I1, 0, y + 1.05, s * b), slab(0.16, 0.1, 2 * b + 0.16, I1, s * a, y + 1.05, 0)])];
  p.push(...deck(A, B, 29.95), ...rail(A, B, 30, 0.52), slab(8.6, 5.4, 4.6, CORE, -0.2, 30, 0));
  for (const s of [1, -1]) { for (let i = 0; i <= 6; i++) p.push(slab(0.13, 4.2, 0.13, I1, -A + (i * 2 * A) / 6, 30, s * B)); for (const z of [-1.65, 1.65]) p.push(slab(0.13, 4.2, 0.13, I1, s * A, 30, z));
    p.push(box(2 * A + 0.2, 0.09, 0.09, I2, 0, 32.7, s * B), slab(0.09, 0.09, 2 * B, I2, s * A, 32.7, 0), slab(2 * A + 0.5, 0.5, 0.12, I2, 0, 33.75, s * (B + 0.1)), slab(0.12, 0.5, 2 * B + 0.4, I2, s * (A + 0.1), 33.75, 0));
    for (let i = 0; i < 4; i++) p.push(slab(1.5, 4.2, 0.08, I2, -3.7 + i * 2.35, 30.1, s * 2.33)); }
  p.push(rings([box4(A + 0.45, B + 0.45, 34.2), box4(5.9, 3.5, 35.5)], I4, { smooth: false }));
  // second level: balcony, panelled engine house that flares out into the terrace, open corners with spiral stairs at the street end
  const a2 = 6.2, b2 = 4.05, hx0 = -5.3, hx1 = 3.2, hm = (hx0 + hx1) / 2, hw = (hx1 - hx0) / 2, hd = 2.75;
  p.push(...deck(a2, b2, 35.6), ...rail(a2, b2, 35.65), slab(2 * hw, 3.6, 2 * hd, I4, hm, 35.6, 0), slab(2 * hw + 0.2, 0.5, 2 * hd + 0.2, I2, hm, 35.6, 0));
  p.push(rings([[[hx0, 39.1, -hd], [hx1, 39.1, -hd], [hx1, 39.1, hd], [hx0, 39.1, hd]], box4(a2 - 0.1, b2 - 0.1, 40.0)], I4, { smooth: false }));
  for (const s of [1, -1]) { for (let i = 0; i <= 9; i++) p.push(slab(0.16, 3.4, 0.14, I2, hx0 + 0.1 + (i * (2 * hw - 0.2)) / 9, 35.9, s * (hd + 0.04))); for (let i = 0; i <= 5; i++) p.push(slab(0.14, 3.4, 0.16, I2, hx0 - 0.04, 35.9, -hd + 0.1 + (i * (2 * hd - 0.2)) / 5)); for (const x of [3.4, 6.1]) p.push(slab(0.16, 4.4, 0.16, I1, x, 35.6, s * (b2 - 0.05))); p.push(slab(0.16, 4.4, 0.16, I1, 6.1, 35.6, s * 1.55)); }
  p.push(at(storey(3.0, 4.3, 3, I2, 1.3), 6.05, 35.65, 0, PI / 2), slab(0.1, 3.9, 2.8, I4, 5.7, 35.7, 0), decal(rect(1.5, 1.2), CORE, 5.78, 37.1, 0, PI / 2));
  p.push(...deck(a2, b2, 40.4), ...rail(a2, b2, 40.45));
  for (const s of [1, -1]) { // round bays over the spiral stairs
    const x = 5.35, z = s * 3.25, r = 1.5; for (const y of [35.6, 40.4]) { p.push(cyl(r + 0.1, r + 0.1, 0.4, I2, x, y - 0.42, z, 14)); for (const k of [0.1, 0.55, 1.08]) p.push(lathe([[r - 0.05, y + k], [r + 0.05, y + k], [r + 0.05, y + k + 0.09], [r - 0.05, y + k + 0.09]], I1, 14, x, 0, z)); for (let i = 0; i < 16; i++) { const a = (i / 16) * 2 * PI + 0.1; p.push(limb([[x + r * cos(a), y, z + r * sin(a), 0.05], [x + r * cos(a + 0.35), y + 1.1, z + r * sin(a + 0.35), 0.05]], I2, 3)); } }
    p.push(cyl(0.09, 0.09, 10.2, I1, x, 30.2, z * 0.97, 5));
    for (let i = 0; i < 16; i++) { const a = i * 0.6, b = a + 0.6, y = 35.65 + i * 0.295, X = (t) => x + 1.15 * cos(t), Z = (t) => z * 0.97 - 1.15 * sin(t), c = [x, z * 0.97]; // winding flight
      p.push(mesh([c[0], y, c[1], X(a), y, Z(a), X(b), y + 0.29, Z(b), c[0], y, c[1], X(b), y + 0.29, Z(b), X(a), y, Z(a), X(a), y, Z(a), X(a), y + 0.95, Z(a), X(b), y + 1.24, Z(b), X(b), y + 1.24, Z(b), X(a), y + 0.95, Z(a), X(a), y, Z(a)], I2)); }
  }
  // footbridge to Largo do Carmo: lattice girder below, lattice sides up to a flat canopy, on one pale concrete pylon
  const x0 = -7.4, x1 = -28.6, L_ = x0 - x1, xm = (x0 + x1) / 2, zb = 0.25;
  p.push(box(L_, 0.3, 2.6, I1, xm, 29.75, zb), box(L_ + 0.3, 0.16, 3.3, I4, xm, 33.0, zb), slab(L_ + 0.3, 0.12, 2.0, I4, xm, 33.15, zb));
  for (const s of [1, -1]) { const z = zb + s * 1.3; p.push(at(lattice(L_, 1.5, 1.3, I1, 0.12), xm, 28.35, z), at(lattice(L_, 1.2, 0.8, I2, 0.08), xm, 30.05, z), at(lattice(L_, 1.75, 1.3, I1, 0.12), xm, 31.3, z), slab(L_, 0.14, 0.24, I2, xm, 31.2, z), slab(L_, 0.2, 0.28, I2, xm, 28.2, z)); for (let i = 0; i <= 8; i++) p.push(slab(0.15, 4.8, 0.2, I2, x0 - (i * L_) / 8, 28.3, z)); }
  const py = -17.6, C1 = '#c9c6bf', C2 = '#b6b3ac', q = (a, b, y) => rc(a, b).map(([x, z]) => [py + x, y, zb + z]); p.push(slab(3.2, 7, 3.4, LIME3, py, -6, zb), rings([q(1.25, 1.45, 0.9), q(0.95, 1.2, 25.5), q(1.5, 1.45, 28.1)], C1, { smooth: false }));
  for (const y of [9, 17.5, 25.3]) p.push(slab(2.6, 0.35, 3.0, C2, py, y, zb)); for (const s of [1, -1]) for (const y of [2.5, 11, 19.5]) p.push(decal(pointed(0.42, 4.2, 0.9, 0, 3), I3, py, y, zb + s * (1.47 - y * 0.0095), s > 0 ? 0 : PI), decal(pointed(0.42, 4.2, 0.9, 0, 3), I3, py + s * (1.27 - y * 0.0113), y, zb, (s * PI) / 2));
  return weather(bake(A_JUSTA, p), 0.06);
}
export const JUSTA_COL = solid(A_JUSTA, [0, 0, 5, 3.2, 45], [-17.6, 0.25, 1.6, 1.7, 30]);

// ================================================================ 9. Column of Pedro IV, Rossio (w663311597)
// Star-shaped steps, pedestal to 8 m with four seated virtues, carved drum to 13 m, fluted shaft, capital at 20.4 to 22.4 m, statue to 27.9 m.
const A_PEDRO = 0.325, P1 = '#e4ddce', P2 = '#d3cab8', BROWN = '#5b463a', BROWN2 = '#47362d';
export function pedro() {
  const p = [], O = [[-7.1, -2.3], [-7.1, 2.3], [-5.6, 2.3], [-4, 2.8], [-2.7, 4.1], [-2.2, 5.4], [-2.1, 7.1], [2.1, 7.1], [2.3, 5.6], [2.9, 4.3], [3.9, 3.4], [5.3, 2.6], [7.1, 2.3], [7.1, -2.3], [5.5, -2.4], [3.8, -3.1], [2.7, -4.3], [2.2, -5.8], [2.1, -7.1], [-2.2, -7.1], [-2.3, -5.3], [-3.2, -3.6], [-4.6, -2.7]]; // real star-shaped kerb
  const turn = ([x, z]) => [(x + z) * Math.SQRT1_2, (z - x) * Math.SQRT1_2], K = O.map(turn), sc = (k) => K.map(([x, z]) => [x * k, z * k]);
  p.push(prism(K, -3, 0.3, P2, { top: P1 }), prism(sc(0.88), 0.25, 0.6, P2, { top: P1 }), moulded(sc(0.74), [[0.12, 0.55], [0.12, 0.85], [0, 0.95], [0, 1.7], [0.1, 1.8], [0.14, 2.1]], [P2, P2, P1, P2, P1], { top: P1 }));
  p.push(moulded(sq(1.95, 0.3), [[1.0, 2.05], [1.0, 2.9], [0.8, 3.05], [0.72, 3.9], [0.5, 4.05], [0.42, 4.7], [0.18, 4.95], [0.12, 5.25], [0, 5.4], [0, 7.1], [0.1, 7.2], [0.14, 7.45], [0.5, 7.65], [0.62, 7.75], [0.66, 8.0], [0.1, 8.15], [-0.25, 8.4]], [P2, P1, P1, P2, P1, P1, P2, P1, P1, P2, P2, P2, P1, P1, P2, P2], { top: P1 }));
  for (let i = 0; i < 4; i++) { const f = (i * PI) / 2, a = PI / 4 + f, c = cos(a), s = sin(a); // Justice, Prudence, Fortitude, Temperance
    p.push(slab(1.9, 1.7, 1.7, P1, 3.55 * s, 2.0, 3.55 * c, a), slab(2.1, 0.2, 1.9, P2, 3.55 * s, 3.5, 3.55 * c, a), at(seated(3.7, P1, { seg: 9, head: 6, folds: 0.14, armR: i % 2 ? [[-0.115, 0.5, 0, 0.034], [-0.19, 0.42, 0.08, 0.028], [-0.2, 0.55, 0.16, 0.02]] : undefined }), 3.35 * s, 3.2, 3.35 * c, a), limb([[3.0 * s + 0.75 * c, 3.7, 3.0 * c - 0.75 * s, 0.32], [3.1 * s + 0.8 * c, 4.4, 3.1 * c - 0.8 * s, 0.26], [3.1 * s + 0.75 * c, 4.9, 3.1 * c - 0.75 * s, 0.1]], P2, 5));
    const m = [at(frame(2.5, 1.35, 0.14, 0.1, P2), 0, 5.6, 1.96), slab(0.42, 1.65, 0.12, P2, -1.62, 5.45, 1.95), slab(0.42, 1.65, 0.12, P2, 1.62, 5.45, 1.95), at(crest(1.6, P2, P1), 0, 2.95, 2.72), wreath(0.5, 0.12, P1, 0, 8.55, 1.75), limb([[-1.0, 8.35, 1.6, 0.1], [-0.5, 8.75, 1.62, 0.16], [0, 8.95, 1.5, 0.12], [0.5, 8.75, 1.62, 0.16], [1.0, 8.35, 1.6, 0.1]], P2, 5)];
    if (i % 2 === 0) m.push(words('D. PEDRO IV', 0.26, '#6a6152', 0, 6.35, 1.99)); p.push(at(merge(m), 0, 0, 0, f));
    p.push(at(figure(2.75, P1, { low: true }), 1.02 * sin(f), 9.75, 1.02 * cos(f), f)); // relief figures on the drum
  }
  // round foot, carved drum with festoons, fluted shaft with entasis
  const fl = (r, y) => Array.from({ length: 40 }, (_, i) => { const a = (-i / 40) * 2 * PI, q = i % 2 ? r * 0.93 : r; return [q * sin(a), y, q * cos(a)]; });
  p.push(lathe([[1.9, 8.35], [1.95, 8.6], [1.6, 8.75], [1.62, 8.95], [1.32, 9.1], [1.38, 9.35], [1.2, 9.5], [1.12, 9.65], [1.12, 12.6], [1.22, 12.7], [1.24, 12.95], [1.05, 13.05]], P1, 18), rings([fl(1.0, 13), fl(0.98, 15.5), fl(0.86, 20.3)], P1, { smooth: false }), lathe([[0.86, 20.2], [0.97, 20.28], [0.97, 20.4], [0.86, 20.48]], P2, 16));
  for (let i = 0; i < 6; i++) { const a = (i * PI) / 3 + 0.5, X = (d, r) => r * sin(a + d), Z = (d, r) => r * cos(a + d); p.push(limb([[X(-0.5, 1.2), 12.65, Z(-0.5, 1.2), 0.06], [X(-0.2, 1.24), 12.3, Z(-0.2, 1.24), 0.12], [X(0.2, 1.24), 12.3, Z(0.2, 1.24), 0.12], [X(0.5, 1.2), 12.65, Z(0.5, 1.2), 0.06]], P2, 4, { ref: [0, 1, 0] })); }
  p.push(at(corinth(0.9, 2.05, P1, P2, 8, 0.18), 0, 20.42, 0), ...[0, 1, 2, 3].map((i) => at(crest(1.0, P1, P2), 1.2 * sin((i * PI) / 2), 21.4, 1.2 * cos((i * PI) / 2), (i * PI) / 2)));
  p.push(lathe([[1.0, 22.4], [1.02, 22.65], [0.86, 22.8], [0.86, 23.45], [1.02, 23.6], [1.04, 23.8], [0.9, 23.86]], P1, 16), lathe([[0.92, 23.84], [0.86, 24.1], [0.65, 24.4], [0.3, 24.52], [0, 24.54]], BROWN, 12));
  // the king in a general's uniform with cloak: hat on, constitution in his right hand
  p.push(at(figure(3.45, BROWN, { legs: true, cloak: true, seg: 10, hair: false, armR: [[-0.115, 0.775, 0, 0.036], [-0.18, 0.64, 0.03, 0.03], [-0.12, 0.55, 0.13, 0.022], [-0.1, 0.62, 0.16, 0.024]], armL: [[0.115, 0.775, 0, 0.036], [0.17, 0.62, 0, 0.03], [0.14, 0.48, 0.05, 0.022]], extra: [limb([[0, 0.955, 0, 0.066], [0, 0.985, 0, 0.06], [0, 1.0, 0, 0.03]], BROWN2, 7), limb([[0.13, 0.05, -0.1, 0.05, 0.09], [0.15, 0.4, -0.07, 0.045, 0.08], [0.12, 0.76, -0.03, 0.04, 0.05]], BROWN2, 6), sphere(0.045, BROWN2, 0.13, 0.79, 0, [1.2, 0.5, 1], 6, 3), sphere(0.045, BROWN2, -0.13, 0.79, 0, [1.2, 0.5, 1], 6, 3)] }), 0, 24.45, 0));
  return weather(bake(A_PEDRO, p).translate(0, -0.4, 0), 0.05, 0.1, 3);
}
export const PEDRO_COL = solid(A_PEDRO, [0, 0, 3.1, 3.1, 27], [0, 0, 6.95, 2.25, 2, PI / 4], [0, 0, 2.2, 6.95, 2, PI / 4], [0, 0, 3.5, 3.4, 5, PI / 4]);

// ================================================================ 10. Marquês de Pombal (w822816252); looks down the avenue to the river (+z)
// Terraces with stone groups to 11 m, shaft 6 m wide to 25 m, carved head zone to 29.3 m, statue from 31.4 to 39.6 m.
const A_MARQ = 0.57, M1 = '#e3dccd', M2 = '#d2c9b8', DB = '#3b4744', DB2 = '#2c3634';
export function marques() {
  const p = [], cx = 1, cz = -1.6, C = (o) => o.map(([x, z]) => [x + cx, z + cz]);
  p.push(prism([[-5.5, -5.5], [-4.2, -5.5], [-4.2, -7.1], [-2.9, -7.1], [-2.9, -8.5], [-0.5, -8.5], [-0.5, -10.4], [1.8, -10.4], [1.8, -8.6], [3.9, -8.6], [3.9, -7.2], [5.8, -7.2], [5.8, -5.6], [7.5, -5.6], [7.5, 2.1], [6, 2.1], [6, 8], [5.2, 8.5], [4.4, 9.4], [3.8, 10.2], [2, 11.3], [0.4, 11.3], [-1.4, 10.4], [-2.6, 9], [-3.7, 8.3], [-3.7, 2.2], [-5.5, 2.2]], -3, 0.9, M2, { top: LIME3 }));
  // basin in front
  p.push(prism([[-3, 4], [5.4, 4], [5.4, 7.8], [3.6, 9.8], [1.2, 10.7], [-1.2, 9.8], [-3, 7.8]], 0.8, 1.5, M1), prism([[-2.6, 4], [5, 4], [5, 7.6], [3.4, 9.4], [1.2, 10.2], [-1, 9.4], [-2.6, 7.6]], 1.4, 1.54, '#5f8d92'));
  // core of the base, side blocks that carry the teams of farm and fishing, stepped mouldings up to the shaft
  p.push(moulded(C(sq(4.3, 0.6)), [[0.35, 0.8], [0.35, 2.0], [0.15, 2.2], [0, 2.4], [0, 9.2], [0.15, 9.35], [0.2, 9.7], [0.45, 9.9], [0.5, 10.3], [0.05, 10.45], [-0.15, 10.9], [-0.15, 11.4], [-0.45, 11.6], [-0.5, 12.2], [-0.8, 12.4], [-0.82, 13.0], [-1.0, 13.15], [-1.0, 14.0], [-0.92, 14.1], [-0.95, 14.35], [-1.25, 14.5]], [M2, M2, M1, M1, M2, M2, M1, M2, M2, M1, M2, M2, M1, M2, M2, M1, M2, M1, M2, M1], { top: M1 }));
  for (const s of [1, -1]) { p.push(slab(2.6, 5.4, 7.4, M1, cx + s * 5.2, 0.8, cz), slab(2.75, 0.5, 8.0, M2, cx + s * 5.15, 0.8, cz), slab(2.8, 0.35, 7.7, M2, cx + s * 5.15, 5.95, cz)); for (const y of [2.7, 4.3]) p.push(slab(2.68, 0.1, 7.5, M2, cx + s * 5.2, y, cz)); }
  // shaft with fluted corner strips and long inscriptions, carved foot band
  const col = (h, y) => [[-h + 0.75, h], [h - 0.75, h], [h - 0.75, h - 0.14], [h - 0.18, h - 0.14], [h - 0.14, h - 0.18], [h - 0.14, h - 0.75], [h, h - 0.75], [h, -h + 0.75], [h - 0.14, -h + 0.75], [h - 0.14, -h + 0.18], [h - 0.18, -h + 0.14], [h - 0.75, -h + 0.14], [h - 0.75, -h], [-h + 0.75, -h], [-h + 0.75, -h + 0.14], [-h + 0.18, -h + 0.14], [-h + 0.14, -h + 0.18], [-h + 0.14, -h + 0.75], [-h, -h + 0.75], [-h, h - 0.75], [-h + 0.14, h - 0.75], [-h + 0.14, h - 0.18], [-h + 0.18, h - 0.14], [-h + 0.75, h - 0.14]].reverse().map(([x, z]) => [cx + x, y, cz + z]);
  const ccwRing = (r) => { let a = 0; for (let i = 0; i < r.length; i++) { const q = r[(i + 1) % r.length]; a += r[i][0] * q[2] - q[0] * r[i][2]; } return a > 0 ? r : [...r].reverse(); };
  p.push(rings([ccwRing(col(3.05, 14.3)), ccwRing(col(2.72, 25.1))], M1, { smooth: false }));
  const r_ = [3, 1, 4, 1, 5, 2, 6, 5, 3, 5, 2, 4, 6, 3];
  for (let i = 0; i < 4; i++) { const a = (i * PI) / 2, g = [], zf = (y) => 3.07 - ((y - 14.3) / 10.8) * 0.33;
    for (let k = 0; k < 7; k++) g.push(bud(0.26, k % 2 ? M2 : M1, -2.4 + k * 0.8, 13.6, 3.32, 1.4, 1));
    for (let k = 0; k < 12; k++) { const y = 15.6 + k * 0.72, w = 2.2 + r_[k] * 0.22; if (i % 2 === 1 || k < 4 || k > 9) g.push(decal(rect(w * 0.45, 0.24), LIME3, -w * 0.27, y, zf(y) + 0.02), decal(rect(w * 0.42, 0.24), LIME3, w * 0.28, y, zf(y) + 0.02)); }
    if (i % 2 === 0) g.push(at(crest(2.2, M1, M2), 0, 19.4, zf(19.6)));
    // carved head: medallion with portraits in a wreath under an arched hood, eagles on the corners
    g.push(extrude(ellipse(1.25, 1.0, 14), 0.4, M1, [ellipse(0.98, 0.74, 14)], 0, 27.2, 3.15), extrude(ellipse(1.0, 0.78, 14), 0.2, M2, [], 0, 27.2, 3.1), ...[-0.5, 0, 0.5].map((x) => sphere(0.24, M1, x, 27.25, 3.25, [0.8, 1.15, 0.7], 5, 3)), extrude(archBand(round_(1.95, 27.0, 27.0, 8), round_(1.6, 27.0, 27.0, 8)), 0.75, M1, [], 0, 0.1, 3.15));
    for (const s of [1, -1]) g.push(limb([[s * 0.3, 25.9, 3.2, 0.12], [s * 1.0, 26.0, 3.2, 0.2], [s * 1.5, 26.6, 3.15, 0.18], [s * 1.6, 27.3, 3.1, 0.1]], M2, 4), bud(0.26, M1, s * 1.75, 26.2, 3.1), bud(0.22, M2, s * 1.9, 26.8, 3.1));
    const e = [limb([[0, 25.4, 4.0, 0.12], [0, 26.0, 4.15, 0.36, 0.3], [0, 26.9, 4.2, 0.42, 0.34], [0, 27.6, 4.25, 0.24], [0, 28.0, 4.35, 0.22], [0, 28.05, 4.7, 0.05]], M1, 7), ...[1, -1].map((s) => limb([[s * 0.3, 27.5, 4.0, 0.14], [s * 0.75, 27.6, 3.65, 0.16, 0.3], [s * 0.95, 26.9, 3.45, 0.12, 0.26], [s * 0.85, 26.0, 3.5, 0.05]], M2, 5))];
    p.push(place(merge(g), cx, 0, cz, [0, a, 0]), place(at(trophy(3.7, M1, M2), 0, 10.8, 4.95), cx, 0, cz, [0, a + PI / 4, 0]), place(merge(e), cx, 0, cz, [0, a + PI / 4, 0]));
  }
  p.push(moulded(C(sq(2.75, 0.5)), [[0, 25], [0.16, 25.1], [0.16, 25.35], [0.05, 25.5], [0.2, 26.2], [0.22, 28.0], [0.3, 28.3], [0.62, 28.6], [0.7, 28.85], [0.72, 29.15], [0.1, 29.35], [0.02, 29.6], [-0.05, 30.6], [0.05, 30.75], [0.05, 31.0], [-0.12, 31.1], [-0.12, 31.45]], [M2, M2, M1, M1, M1, M2, M2, M1, M1, M2, M1, M1, M2, M1, M2, M1], { top: M2 }));
  // dark bronze Pombal in coat, wig and cloak, the lion at his left hand
  const wig = [sphere(0.066, DB2, 0, 0.945, -0.014, [1.15, 1.05, 1.05], 8, 5), ...[1, -1].map((s) => limb([[s * 0.055, 0.93, -0.01, 0.028], [s * 0.07, 0.86, 0, 0.034], [s * 0.06, 0.8, 0.015, 0.024]], DB2, 5)), limb([[0, 0.62, 0.02, 0.125, 0.1, 0.05], [0, 0.45, 0.01, 0.15, 0.12, 0.08], [0, 0.33, 0, 0.17, 0.13, 0.1]], DB, 10), limb([[-0.1, 0.75, -0.07, 0.08, 0.05], [-0.15, 0.45, -0.13, 0.1, 0.06], [-0.17, 0.15, -0.15, 0.12, 0.06], [-0.18, 0.0, -0.17, 0.09, 0.05]], DB2, 7)];
  p.push(at(figure(8.2, DB, { legs: true, seg: 10, cloak: true, hair: false, extra: wig, armR: [[-0.115, 0.775, 0, 0.038], [-0.18, 0.64, 0.03, 0.034], [-0.1, 0.58, 0.14, 0.024]], armL: [[0.115, 0.775, 0, 0.038], [0.21, 0.67, 0.02, 0.034], [0.25, 0.6, 0.1, 0.024]] }), cx - 0.65, 31.4, cz + 0.2, 0.12), at(lion(DB, DB2), cx + 1.35, 31.4, cz - 0.55, 0.12, 2.6));
  // front: tall pedestal with Lisbon lifting her veil, the ship and the river below; back: temple of Minerva
  p.push(moulded(C(sq(1.35, 0.25)).map(([x, z]) => [x, z + 5.0]), [[0.35, 0.8], [0.35, 5.6], [0.1, 5.8], [0, 6.1], [0, 9.0], [0.12, 9.15], [0.3, 9.6], [0.3, 10.0], [0, 10.15], [-0.2, 10.9]], [M1, M2, M1, M1, M2, M1, M2, M1, M1], { top: M1 }), at(crest(2.4, M2, M1), cx, 6.4, cz + 6.35));
  p.push(at(figure(5.6, M1, { seg: 10, hair: false, folds: 0.15, armR: [[-0.115, 0.775, 0, 0.036], [-0.18, 0.92, 0, 0.03], [-0.1, 1.06, 0.02, 0.022]], armL: [[0.115, 0.775, 0, 0.036], [0.19, 0.9, 0, 0.03], [0.12, 1.05, 0.02, 0.022]], extra: [limb([[-0.2, 0.98, -0.02, 0.05, 0.03], [-0.08, 1.09, 0, 0.06, 0.05], [0.1, 1.09, 0, 0.07, 0.05], [0.22, 0.98, -0.03, 0.08, 0.04], [0.24, 0.8, -0.06, 0.06, 0.03], [0.2, 0.62, -0.08, 0.03, 0.02]], M2, 6, { ref: [0, 0, 1] })] }), cx, 10.8, cz + 5.0));
  p.push(limb([[cx, 3.4, cz + 5.5, 1.5, 1.7], [cx, 3.3, cz + 7.0, 1.6, 1.6], [cx, 3.5, cz + 8.4, 1.25, 1.35], [cx, 3.9, cz + 9.6, 0.7, 0.95], [cx, 4.4, cz + 10.4, 0.2, 0.4]], M1, 9), limb([[cx, 4.9, cz + 5.6, 1.6, 0.2], [cx, 4.8, cz + 7.2, 1.7, 0.2], [cx, 4.9, cz + 8.8, 1.2, 0.2], [cx, 5.3, cz + 10.4, 0.25, 0.2]], M2, 6), at(figure(2.7, M1, { low: true }), cx, 3.0, cz + 10.2, 0));
  for (const s of [1, -1]) { p.push(at(reclining(3.1, M1), cx + s * 2.9, 2.3, cz + 6.6, s > 0 ? 0.5 : PI - 0.5), limb([[cx + s * 1.6, 1.5, cz + 9.6, 0.3], [cx + s * 2.6, 2.2, cz + 8.4, 0.6], [cx + s * 3.4, 2.3, cz + 6.8, 0.7], [cx + s * 3.8, 1.9, cz + 5.0, 0.6]], M2, 6), at(figure(3.4, M1, { low: true, legs: true, armR: [[-0.11, 0.775, 0, 0.034], [-0.2, 0.8, 0.12, 0.03], [-0.2, 0.7, 0.24, 0.022]] }), cx + s * 2.7, 4.2, cz + 4.9, s * 0.5), slab(1.5, 3.5, 1.6, M2, cx + s * 2.8, 0.8, cz + 4.8)); }
  const team = (b, s, y, k) => { p.push(at(b, cx + s * 4.75, 6.3, cz - 0.1, s * 0.05, k), at(b, cx + s * 5.75, 6.3, cz - 1.2, -s * 0.04, k)); p.push(at(figure(3.9, M1, { low: true, legs: true, armR: [[-0.11, 0.775, 0, 0.034], [-0.2, 0.66, -0.06, 0.03], [-0.16, 0.56, -0.16, 0.022]] }), cx + s * 5.6, 6.3, cz + 2.9, s * 0.4), at(figure(4.0, M2, { low: true, legs: true, armL: [[0.11, 0.775, 0, 0.034], [0.2, 0.82, 0.08, 0.03], [0.2, 0.95, 0.12, 0.022]] }), cx + s * 4.8, 6.3, cz - 3.4, -s * 0.2)); };
  team(ox(M1), 1, 0, 2.05); team(place(merge(horse(M1, M2, { low: true }), ...[[0.17, 0.5, 0.55], [-0.17, 0.5, 0.2], [0.18, -0.7, -1.1], [-0.18, -0.6, -0.55]].map(([x, z, f]) => limb([[x, 1.2, z, 0.14, 0.2], [x, 0.6, (z + f) / 2 + 0.06, 0.08], [x, 0, f, 0.08]], M1, 5))), 0, 0, 0), -1, 0, 1.95);
  p.push(slab(5.2, 1.6, 2.6, M2, cx, 0.8, cz - 5.9), slab(4.6, 0.8, 2.2, M1, cx, 2.3, cz - 5.8), ...[-1.8, -0.7, 0.7, 1.8].map((x) => at(lathe([[0.42, 0], [0.42, 0.15], [0.32, 0.3], [0.27, 4.0], [0.38, 4.1], [0.46, 4.6]], M1, 8), cx + x, 3.1, cz - 6.2)), slab(5.0, 0.9, 2.4, M1, cx, 7.7, cz - 5.6), slab(5.4, 0.25, 2.7, M2, cx, 8.6, cz - 5.7), at(seated(3.9, M1, { seg: 8, head: 6 }), cx, 2.4, cz - 7.6, PI), slab(2.0, 1.7, 1.5, M2, cx, 0.8, cz - 7.9));
  return weather(bake(A_MARQ, p), 0.05, 0.1, 4);
}
export const MARQ_COL = solid(A_MARQ, [1, -1.6, 6.5, 4.9, 40], [1, -7, 3, 3, 6], [1.1, 5.4, 4.8, 3.9, 3], [1.1, 9.6, 2.6, 1.6, 3]);

// ================================================================ 11. Restauradores obelisk (w663347630)
// Half pedestal, half obelisk: base to 5.2 m, die with the bronzes to 11 m, great cornice, second die with the dedication to 15.3 m, needle to 30 m.
const A_REST = 0.6, R1 = '#e3dccd', R2 = '#d1c8b7', INK = '#5d5547';
export function obelisco() {
  const p = [], oct = [[-6, -7.3], [-7.4, -6], [-7.4, 6], [-6, 7.4], [6, 7.4], [7.4, 6], [7.4, -6], [6, -7.3]], sc = (k) => oct.map(([x, z]) => [x * k, z * k]);
  p.push(prism(oct, -3, 0.18, R2, { top: R1 }), prism(sc(0.84), 0.15, 0.36, R2, { top: R1 }), prism(sc(0.7), 0.3, 0.54, R2, { top: R1 }));
  // plinth, broad base with side wings, ledge
  p.push(moulded(rc(4.0, 3.5), [[0.45, 0.5], [0.45, 1.15], [0.3, 1.3], [0.25, 1.65], [0, 1.85], [-0.15, 2.15]], [R2, R2, R1, R2, R1], { top: R1 }));
  p.push(moulded(rc(2.75, 3.1), [[0.2, 2.05], [0.18, 2.4], [0, 2.6], [0, 4.2], [0.1, 4.3], [0.14, 4.5], [0.32, 4.65], [0.36, 4.95], [0.05, 5.1], [-0.1, 5.3]], [R2, R2, R1, R2, R1, R2, R1, R2, R1], { top: R1 }));
  p.push(moulded(rc(3.65, 2.1), [[0.12, 2.05], [0.1, 2.4], [0, 2.55], [-0.1, 3.6], [0.05, 3.7], [0.08, 3.95], [-0.2, 4.1]], [R2, R2, R1, R2, R1, R2], { top: R1 }));
  for (const s of [1, -1]) { p.push(wreath(0.55, 0.15, R2, s * 3.72, 3.1, 0, (s * PI) / 2), sphere(0.36, R1, s * 3.68, 3.1, 0, [0.6, 1, 1], 7, 5));
    for (const z of [1, -1]) p.push(extrude([[0, 0], [1.05, 0], [1.12, 0.25], [1.0, 0.5], [0.8, 0.62], [0.62, 1.0], [0.52, 1.5], [0.6, 1.75], [0.5, 2.0], [0, 2.1]].map(([x, y]) => [s * x, y]), 0.6, R1, [], s * 2.7, 2.5, z * 2.3), sphere(0.3, R2, s * 3.6, 2.85, z * 2.62, [1, 1, 0.5], 6, 4), sphere(0.24, R2, s * 3.1, 4.25, z * 2.62, [1, 1, 0.5], 6, 4)); }
  // die with the bronzes, great cornice on brackets, second die, foot of the needle
  p.push(moulded(rc(1.85, 1.85), [[0.55, 5.2], [0.5, 5.55], [0.3, 5.7], [0.2, 6.1], [0.05, 6.3], [0, 10.2], [0.1, 10.35], [0.12, 10.65], [0.08, 11.25], [0.2, 11.35], [0.24, 11.5], [0.28, 12.0], [0.62, 12.05], [0.68, 12.35], [0.76, 12.45], [0.78, 12.7], [0.15, 12.85], [0.05, 13.2], [-0.2, 13.5], [-0.28, 13.8]], [R2, R2, R1, R2, R1, R2, R1, R1, R2, R1, R2, R2, R1, R2, R1, R2, R1, R1, R2], { top: R1 }));
  p.push(moulded(rc(1.42, 1.42), [[0.1, 13.6], [0.02, 13.8], [0, 15.0], [0.08, 15.08], [0.1, 15.25], [0.12, 15.45], [0.34, 15.5], [0.4, 15.7], [0.44, 15.95], [0.05, 16.08], [0.02, 16.35], [-0.12, 16.6], [-0.2, 17.1], [-0.27, 17.25]], [R2, R1, R2, R1, R2, R2, R1, R2, R1, R1, R2, R1, R2], { top: R1 }));
  for (let i = 0; i < 4; i++) { const a = (i * PI) / 2; for (let k = 0; k < 7; k++) p.push(at(box(0.26, 0.5, 0.34, R1, -1.98 + k * 0.66, 11.52, 2.24), 0, 0, 0, a)); for (let k = 0; k < 9; k++) p.push(at(box(0.14, 0.18, 0.18, R1, -1.36 + k * 0.34, 15.28, 1.6), 0, 0, 0, a)); }
  const q = (h, y) => rc(h, h).map(([x, z]) => [x, y, z]), H = (y) => 1.15 - ((y - 17.2) / 11.6) * 0.36; p.push(rings([q(H(17.2), 17.2), q(H(28.7), 28.7), q(H(28.7) + 0.07, 28.72), q(H(28.7) + 0.07, 28.9), q(0.02, 30)], R1, { smooth: false }));
  for (const y of [18.4, 20.7, 24.4, 27.1, 27.95]) p.push(slab(2 * H(y) + 0.06, 0.1, 2 * H(y) + 0.06, R2, 0, y, 0)); // bands
  // star with the shield, dates of the battles on all four sides
  const star = []; for (let k = 0; k < 20; k++) { const a = (k / 20) * 2 * PI, l = 1 / Math.hypot(cos(a) / 0.86, sin(a) / 1.75) * (k % 2 ? 0.72 : 1), b = a - 0.09, c = a + 0.09, r = 0.36; star.push(r * cos(b), r * sin(b), 0, l * cos(a), l * sin(a), 0, r * cos(c), r * sin(c), 0); }
  const T = [['LISBOA', '1640', 'EVORA', '1663'], ['ALMEIDA', '1663', 'MONTIJO', '1644'], ['M. CLAROS', '1665', 'PAZ', '1668'], ['ELVAS', '1659', 'AMEIXIAL', '1663']];
  for (let i = 0; i < 4; i++) { const g = [], z = (y, o = 0.02) => H(y) + o; g.push(words(T[i][0], 0.2, INK, 0, 19.7, z(19.7)), words(T[i][1], 0.2, INK, 0, 19.3, z(19.3)), words(T[i][2], 0.18, INK, 0, 26.0, z(26)), words(T[i][3], 0.18, INK, 0, 25.6, z(25.6)));
    if (i % 2 === 0) g.push(place(mesh(star, '#a39a88'), 0, 22.5, z(22.5, 0.03), [-0.031, 0, 0]), at(crest(1.05, R1, R2), 0, 22.0, z(22.0, 0.05))); else g.push(at(frame(1.3, 2.6, 0.12, 0.05, R2), 0, 21.3, z(21.3, 0)));
    for (let k = 0; k < 5; k++) g.push(bud(0.14, R2, -0.52 + k * 0.26, 28.35, z(28.35, 0)));
    g.push(at(frame(2.3, 1.0, 0.09, 0.06, R2), 0, 13.92, 1.42), words(i % 2 ? T[i][2] : 'AOS', 0.2, INK, 0, i % 2 ? 14.35 : 14.6, 1.45)); if (i % 2 === 0) g.push(words('RESTAVRADORES', 0.2, INK, 0, 14.3, 1.45), words('DE 1640', 0.2, INK, 0, 14.03, 1.45));
    g.push(at(frame(2.2, 0.72, 0.08, 0.06, R2), 0, 10.5, 1.95), words(i === 2 ? '17 DE JUNHO' : '1 DE DEZEMBRO', 0.17, INK, 0, 10.88, 1.99), words(i === 2 ? 'DE 1665' : 'DE 1640', 0.17, INK, 0, 10.62, 1.99)); if (i % 2) g.push(at(frame(2.6, 3.4, 0.14, 0.08, R2), 0, 6.5, 1.86));
    p.push(at(merge(g), 0, 0, 0, (i * PI) / 2)); }
  for (const f of [0, PI]) p.push(at(merge(frame(4.9, 1.4, 0.12, 0.08, R2), decal(rect(0.45, 0.7), INK, 0, 0.35, 0.05), at(crest(1.0, R2, R1), -1.45, 0.2, 0), at(crest(1.0, R2, R1), 1.45, 0.2, 0)), 0, 2.7, f ? -3.12 : 3.12, f));
  // dark bronzes: Victory with palm and wreath (river side), Genius of Independence breaking the chain (avenue side)
  const up = [[-0.115, 0.775, 0, 0.034], [-0.17, 0.92, 0.04, 0.028], [-0.15, 1.08, 0.06, 0.02]], out = [[0.115, 0.775, 0, 0.034], [0.23, 0.72, 0.04, 0.028], [0.32, 0.66, 0.1, 0.02]], w = plumes(2.6, DB2), wings = merge(at(w, 0.1, 2.35, -0.3, 0.15), at(mirrorX(w), -0.1, 2.35, -0.3, -0.15));
  const base = limb([[-0.9, 0.05, 0.1, 0.35, 0.18], [0, 0.12, 0.05, 0.6, 0.24], [0.9, 0.05, 0.1, 0.35, 0.18]], DB2, 6);
  p.push(at(merge(figure(3.5, DB, { armR: up, armL: out, seg: 10, head: 6, folds: 0.15 }), wings, base, wreath(0.27, 0.05, DB2, -0.55, 4.05, 0.25), limb([[1.1, 1.6, 0.3, 0.03], [1.25, 2.5, 0.3, 0.16, 0.05], [1.35, 3.5, 0.25, 0.02]], DB2, 5)), 0, 5.3, 2.55));
  p.push(at(merge(figure(3.5, DB, { legs: true, armR: up, armL: out, seg: 10, head: 6 }), wings, base, limb([[0.2, 1.9, -0.1, 0.3, 0.12], [-0.45, 1.2, -0.15, 0.35, 0.14], [-0.6, 0.3, -0.15, 0.3, 0.12]], DB2, 6), tube([1.05, 2.5, 0.35], [1.7, 0.9, 0.5], 0.035, DB2, 4)), 0, 5.3, -2.55, PI));
  for (const s of [1, -1]) p.push(slab(1.2, 1.0, 2.4, R1, s * 2.6, 4.0, 0), slab(1.35, 0.2, 2.6, R2, s * 2.6, 4.9, 0), at(trophy(4.5, R1, R2), s * 2.5, 5.05, 0, (s * PI) / 2));
  return weather(bake(A_REST, p).translate(0, -0.45, 0), 0.05, 0.1, 3);
}
export const REST_COL = solid(A_REST, [0, 0, 7.3, 6, 1.2], [0, 0, 6, 7.3, 1.2], [0, 0, 4.4, 3.95, 30]);
