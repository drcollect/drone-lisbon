// The large old buildings of the centre, and the bridge and the Christ statue on the horizon. Frames and colliders as described in ../landmarks.js.
import * as THREE from 'three';
import { box, cyl, cone, sphere, tube, lathe, extrude, merge, place } from '../kit.js';
import { rng, lerp } from '../../util.js';
import { LIME, LIME2, LIME3, VOID, TILE, mesh, ccw, offset, lid, rings, prism, moulded, limb, flip, at, slab, decal, UNIT, rect, round_, pointed, gateWall, archBand, circle, merlons, hip, quad, weather, bake, solid, column, arms, balustrade } from './lib.js';
const PI = Math.PI, { sin, cos, tan, atan2, abs, hypot, floor, round, max, min } = Math;
const DARK = '#433d35', DARK2 = '#332e29', BAR = '#7d766a'; // inside of openings, glazing bars
/** Drop the triangles that look into the wall (-z), for parts that sit on one. */
function front(g) { const N = g.attributes.normal.array, keep = []; for (let i = 0; i < N.length; i += 9) if (N[i + 2] > -0.95) keep.push(i); for (const a of Object.values(g.attributes)) { const o = new Float32Array(keep.length * 9); keep.forEach((k, j) => o.set(a.array.subarray(k, k + 9), j * 9)); a.array = o; a.count = o.length / 3; } return g; }
const relief = (...a) => front(extrude(...a));
/** Opening in a wall: dark field with a moulding that stands proud of the wall, so that it throws a shadow. in_ and out are outlines from round_/pointed. */
const opening = (in_, out, x, y, z, ry, { c = DARK, frame = LIME2, d = 0.3 } = {}) => [decal(in_, c, x + 0.04 * sin(ry), y, z + 0.04 * cos(ry), ry), at(relief(archBand(out, in_), d, frame), x + 0.05 * sin(ry), y, z + 0.05 * cos(ry), ry)];
/** Square window with frame, and on request a pediment (1 = triangle, 2 = curved, 3 = only a cornice) and a sill. */
function sash(w, h, { f = 0.3, ped = 0, sill = 0, c = DARK, frame = LIME2, trim = LIME, d = 0.3, bars = 0, flat = false } = {}) { // flat = the frame is only a paler field
  const g = [decal(rect(w, h), c, 0, 0, flat ? 0.07 : 0.04), flat ? decal(rect(w + 2 * f, h + 2 * f, -f), frame, 0, 0, 0.04) : relief(rect(w + 2 * f, h + 2 * f, -f), d, frame, [rect(w, h)])], b = w / 2 + f + 0.22, y = h + f + 0.12;
  if (bars) { for (let i = 1; i < 3; i++) g.push(decal(rect(0.08, h), BAR, -w / 2 + (w * i) / 3, 0, 0.06)); for (let i = 1; i < bars; i++) g.push(decal(rect(w, 0.08), BAR, 0, (h * i) / bars, 0.06)); }
  if (ped) g.push(slab(2 * b, 0.2, 0.62, trim, 0, y, 0.05)); if (ped === 1) g.push(relief([[-b, 0], [b, 0], [0, b * 0.5]], 0.5, trim, [], 0, y + 0.2, 0.05)); if (ped === 2) g.push(relief(Array.from({ length: 7 }, (_, i) => [b * cos((i / 6) * PI), b * 0.48 * sin((i / 6) * PI)]), 0.5, trim, [], 0, y + 0.2, 0.05));
  if (sill) g.push(slab(w + 2 * f + 0.5, 0.2, 0.7, trim, 0, -f - 0.2, 0.05));
  return merge(g);
}
/** Slab without top and bottom, for the many posts of a balustrade (8 triangles). */
const post = (w, h, d, c, x, y, z, ry = 0) => { const a = w / 2, b = d / 2, o = [[-a, b], [a, b], [a, -b], [-a, -b]], q = []; for (let i = 0; i < 4; i++) { const [s, t] = [o[i], o[(i + 1) % 4]]; q.push(s[0], 0, s[1], t[0], 0, t[1], t[0], h, t[1], s[0], 0, s[1], t[0], h, t[1], s[0], h, s[1]); } return place(mesh(q, c), x, y, z, [0, ry, 0]); };
/** Draped figure seen from the street far below (about 100 triangles). */
const stoneSaint = (h, c) => place(merge(limb([[0, 0, 0, 0.17, 0.14], [0.01, 0.32, 0, 0.125, 0.1], [0.01, 0.6, 0, 0.09, 0.075], [0, 0.77, 0, 0.125, 0.075], [0, 0.85, 0, 0.045, 0.045]], c, 6), limb([[0.1, 0.77, 0.02, 0.05], [0.17, 0.58, 0.05, 0.04], [0.05, 0.52, 0.15, 0.035]], c, 4), sphere(0.065, c, 0, 0.93, 0.01, [0.9, 1.15, 1], 6, 4)), 0, 0, 0, [0, 0, 0], h);
/** Statue in a round-headed niche, h high over all, facing +z. */
const niche = (h, { ped = 1, frame = LIME2, trim = LIME, back = LIME3, saint = true } = {}) => { const w = h * 0.26, s = h - w; return merge(...opening(round_(w, s, 0, 6), round_(w + 0.24, s, -0.1, 6), 0, 0, 0, 0, { c: back, frame, d: 0.36 }), slab(2 * w + 0.8, 0.24, 0.8, trim, 0, -0.3, 0.1), saint && at(stoneSaint(h * 0.76, trim), 0, 0, 0.2),
  ped && slab(2 * w + 1.2, 0.2, 0.7, trim, 0, h + 0.3, 0.05), ped === 1 && relief([[-w - 0.6, 0], [w + 0.6, 0], [0, w * 0.75 + 0.2]], 0.55, trim, [], 0, h + 0.5, 0.05), ped === 2 && relief(Array.from({ length: 7 }, (_, i) => [(w + 0.6) * cos((i / 6) * PI), (w * 0.75 + 0.2) * sin((i / 6) * PI)]), 0.55, trim, [], 0, h + 0.5, 0.05)); };
/** Loose stones along a broken wall top: pts = [[u, y], …] along the shape's x axis, put into the world by fn(u, y, size). */
function rubble(pts, r, n, fn) { const out = []; for (let i = 0; i < n; i++) { const k = r() * (pts.length - 1), j = floor(k), t = k - j; out.push(fn(lerp(pts[j][0], pts[j + 1][0], t), lerp(pts[j][1], pts[j + 1][1], t), 0.35 + r() * 0.45, r)); } return out; }
// ================================================================ 4. Sé de Lisboa (r19372558)
// Frame: origin at the west door, +x runs east along the nave.
const A_SE = 0.1, SE1 = '#b0a591', SE2 = '#958a78', SE3 = '#807666';
const windowR = (w, h, x, y, z, ry, c = DARK, frame = SE2) => [decal(round_(w / 2 + 0.22, h - w / 2, -0.2, 6), frame, x, y, z, ry), decal(round_(w / 2, h - w / 2, 0, 6), c, x + 0.03 * sin(ry), y, z + 0.03 * cos(ry), ry)];
export function se() {
  const p = [], N = -PI / 1, W = -PI / 2, m = { w: 1.05, gap: 0.8, h: 1.2, t: 0.6 }, big = { w: 1.3, gap: 1.15, h: 1.15, t: 0.5 }, deep = -9;
  const ring = (x0, x1, z0, z1, y, o) => [merlons(x0, z0, x1, z0, y, SE1, o), merlons(x1, z0, x1, z1, y, SE1, o), merlons(x1, z1, x0, z1, y, SE1, o), merlons(x0, z1, x0, z0, y, SE1, o)];
  // two bell towers
  for (const [z0, z1, zc, out] of [[-13, -4.6, -8.8, -1], [4.6, 13, 8.8, 1]]) {
    const x0 = 0.2, x1 = 9, xc = 4.6, w = z1 - z0, d = x1 - x0, side_ = out < 0 ? PI : 0, zf = out < 0 ? z0 : z1;
    p.push(slab(d, 19.5 - deep, w, SE1, xc, deep, zc), box(d + 0.45, 0.35, w + 0.45, SE2, xc, 19.3, zc));
    // belfry: on every side one big arch that steps back, in it a pair of small arches under a round hole
    const side = (l) => merge(extrude(gateWall(-l / 2, l / 2, 0, 7.6, round_(1.95, 3.7, 0.5, 10)), 1.1, SE1), slab(4.6, 0.5, 1.1, SE1), extrude(archBand(round_(2.2, 3.7, 3.7, 10), round_(1.93, 3.7, 3.7, 10)), 0.3, SE2, [], 0, 0, 0.5),
      ...[0, 1].map((i) => extrude(archBand(round_(1.98 - i * 0.36, 3.7, 0.4, 10), round_(1.6 - i * 0.36, 3.7, 0.4, 10)), 0.5, i ? SE1 : SE2, [], 0, 0, -0.25 - i * 0.4)), extrude(round_(1.3, 3.7, 0.4, 8), 0.3, SE1, [round_(0.5, 2.6, 0.55, 6, -0.6), round_(0.5, 2.6, 0.55, 6, 0.6), circle(0.42, 8, 0, 4.0)], 0, 0, -1.0));
    p.push(at(side(w), x0 + 0.55, 19.6, zc, W), at(side(w), x1 - 0.55, 19.6, zc, PI / 2), at(side(d), xc, 19.6, z0 + 0.55, PI), at(side(d), xc, 19.6, z1 - 0.55), slab(5.6, 6.6, 5.2, DARK2, xc, 19.6, zc), slab(d - 1, 0.6, w - 1, SE1, xc, 27.0, zc));
    p.push(box(d + 0.35, 0.3, w + 0.35, SE2, xc, 27.2, zc), ...ring(x0 + 0.25, x1 - 0.25, z0 + 0.25, z1 - 0.25, 27.3, m));
    // clasping buttresses that run up to the battlements and end in higher corner blocks
    for (const x of [x0, x1]) for (const z of [z0, z1]) { const s = x < 1 ? -1 : 1, t = z < zc ? -1 : 1, outer = abs(z) > 5;
      if (outer || s < 0) { const a = outer ? 2.3 : 1.5; // on the front and on the flank, each in two stages
        p.push(slab(a, 19.0 - deep, 1.6, SE1, x - s * (a / 2 - 0.75), deep, z - t * 0.02), slab(1.6, 19.0 - deep, a, SE1, x - s * 0.02, deep, z - t * (a / 2 - (outer ? 0.75 : 0.1))), slab(a - 0.4, 8.2, 1.0, SE1, x - s * (a / 2 - 0.5), 19.0, z - t * 0.1), slab(1.0, 8.2, a - 0.4, SE1, x - s * 0.1, 19.0, z - t * (a / 2 - (outer ? 0.5 : 0.1)))); }
      p.push(slab(1.55, 2.0, 1.55, SE1, x - s * 0.5, 27.2, z - t * 0.5)); }
    // twin slits, single slits; the pale dial under the southern belfry
    for (const [y, h, k] of [[12.6, 2.1, 0.46], [5.2, 1.4, 0]]) for (const s of k ? [1, -1] : [0]) p.push(...windowR(k ? 0.62 : 0.3, h, x0 - 0.02, y, zc + s * k, W, DARK2), ...windowR(k ? 0.62 : 0.3, h, xc + s * k, y, zf + out * 0.02, side_, DARK2));
    p.push(cyl(0.1, 0.1, 1.8, SE1, x0 - 0.12, 12.6, zc, 6, true)); if (out > 0) p.push(decal(circle(1.15, 14), '#d6cdb8', x0 - 0.03, 17.6, zc, W));
  }
  // west front between the towers: deep porch, gallery on corbels, second arch that shelters the rose, battlements
  const front = [[-4.7, deep], [-3.3, deep], ...[...round_(3.3, 5.5, deep, 14)].reverse().slice(1, -1), [3.3, deep], [4.7, deep], [4.7, 19.2], [-4.7, 19.2]], band = (r0, r1, s, x, d, c) => extrude(archBand(round_(r0, s, s, 12), round_(r1, s, s, 12)), d, c, [], x, 0, 0, [0, W, 0]);
  p.push(extrude(front, 2.4, SE1, [round_(3.05, 13.6, 11.2, 14)], 1.4, 0, 0, [0, W, 0]), slab(6.2, 19.2 - deep, 9.4, SE1, 7.4, deep, 0), slab(1.5, 0.45, 9.4, SE2, 0.8, 19.0, 0), slab(2.2, 1.2, 9.2, SE1, 1.4, 19.2, 0), ...merlons(0.5, -4.2, 0.5, 4.2, 20.4, SE1, m));
  p.push(band(3.75, 3.3, 5.5, 0.1, 0.35, SE2), band(3.55, 3.05, 13.6, 0.1, 0.35, SE2));
  p.push(slab(1.0, 0.3, 8.6, SE2, -0.1, 10.1, 0), box(0.35, 0.22, 8.4, SE1, -0.4, 11.15, 0), slab(0.2, 0.8, 8.3, DARK, -0.2, 10.4, 0)); for (let i = 0; i <= 14; i++) p.push(slab(0.3, 0.8, 0.22, SE1, -0.42, 10.4, -4.06 + i * 0.58)); for (let i = 0; i < 11; i++) p.push(extrude([[0, 0], [0.6, 0.55], [0, 0.55]], 0.3, SE3, [], 0.2, 9.55, -3.9 + i * 0.78, [0, PI, 0]));
  for (let i = 0; i < 5; i++) { const r = 3.3 - i * 0.36, s = 5.5 - i * 0.32; p.push(extrude(archBand(round_(r + 0.1, s, deep, 10), round_(r - 0.38, s, deep, 10)), 0.46, i % 2 ? SE1 : SE2, [], 2.4 + i * 0.42, 0, 0, [0, W, 0])); for (const q of [1, -1]) p.push(cyl(0.13, 0.13, s - 0.5, SE1, 2.3 + i * 0.42, 0.3, q * (r - 0.12), 6, true), slab(0.36, 0.26, 0.36, SE1, 2.3 + i * 0.42, s - 0.25, q * (r - 0.12))); }
  p.push(decal(round_(1.52, 3.9, 0, 8), '#3b3029', 4.27, 0.3, 0, W), slab(0.05, 5.0, 0.1, '#2a2320', 4.24, 0.3, 0), slab(3.6, 0.3 + 1, 6.4, SE2, 2.4, -0.98, 0));
  const rose = [extrude(circle(2.3, 20), 0.35, SE1, [circle(1.95, 20)]), extrude(circle(0.55, 10), 0.35, SE1, [circle(0.3, 8)]), decal(circle(2.2, 16), '#3f464d', 0, 0, -0.1)]; for (let i = 0; i < 12; i++) rose.push(place(slab(0.14, 1.5, 0.24, SE1, 0, 0.5, 0), 0, 0, 0, [0, 0, (i * PI) / 6])); for (let i = 0; i < 12; i++) { const a = ((i + 0.5) * PI) / 6; rose.push(extrude(circle(0.36, 6), 0.2, SE1, [circle(0.22, 5)], 1.62 * cos(a), 1.62 * sin(a), 0)); }
  p.push(place(merge(rose), 2.25, 13.75, 0, [0, W, 0]), decal(round_(3.05, 13.6, 11.2, 12), SE2, 2.5, 0, 0, W)); for (let i = 0; i < 2; i++) p.push(band(3.08 - i * 0.32, 2.72 - i * 0.32, 13.6, 1.0 + i * 0.6, 0.6, i ? SE1 : SE2));
  for (let i = 0; i < 4; i++) p.push(slab(1.1 + i * 0.5, 0.17 + (i ? 0 : 1), 7.4 + i * 0.7, SE2, -0.2 - i * 0.25, 0.5 - i * 0.17 - (i ? 0 : 1), 0)); // steps
  // nave and aisles
  p.push(slab(30, 16.5 - deep, 11.8, SE1, 24.1, deep, 0), hip(quad(9.1, 39.1, -5.6, 5.6), 16.5, 2.6, TILE, 0.02, 0.1), slab(30, 11 - deep, 6.4, SE1, 24.1, deep, -9), slab(30, 11 - deep, 6.8, SE1, 24.1, deep, 9.4), mesh([9.1, 11.1, -11.6, 9.1, 13.6, -5.9, 39.1, 13.6, -5.9, 9.1, 11.1, -11.6, 39.1, 13.6, -5.9, 39.1, 11.1, -11.6, 9.1, 11.1, 12.2, 39.1, 13.6, 5.9, 9.1, 13.6, 5.9, 9.1, 11.1, 12.2, 39.1, 11.1, 12.2, 39.1, 13.6, 5.9], TILE), slab(31.4, 8.4 - deep, 7.4, SE1, 23.4, deep, -15.6), slab(22.4, 8.5 - deep, 9.2, SE1, 28.8, deep, 17.4));
  p.push(...merlons(9.4, -5.8, 38.8, -5.8, 16.5, SE1, big), ...merlons(9.4, 5.8, 38.8, 5.8, 16.5, SE1, big), ...merlons(9.6, -12, 38.8, -12, 11, SE1, big), ...merlons(9.6, 12.6, 38.8, 12.6, 11, SE1, big), hip(quad(8.6, 38.6, -18.6, -12.4), 8.4, 1.2, TILE), ...merlons(18, 21.7, 40, 21.7, 8.5, SE1, big), ...merlons(8, -19.05, 38.8, -19.05, 8.4, SE1, m), ...merlons(7.95, -18.8, 7.95, -13.6, 8.4, SE1, m), box(31.8, 0.3, 7.8, SE2, 23.4, 8.2, -15.6));
  // the chapel on the north flank: tall pointed windows between buttresses, small rose in its west wall
  const lancet = (w, h, x, y, z, ry) => opening(pointed(w / 2, h * 0.7, h * 0.3, 0, 4), pointed(w / 2 + 0.25, h * 0.7, h * 0.3 + 0.25, -0.15, 4), x, y, z, ry, { frame: SE2 });
  for (let i = 0; i < 5; i++) { const x = 12.4 + i * 5.9; p.push(...windowR(1.0, 2.2, x, 13.8, -5.93, PI), ...windowR(1.0, 2.2, x, 13.8, 5.93, 0), ...lancet(1.5, 5.0, x, 2.0, -19.33, PI), slab(0.12, 4.2, 0.12, SE2, x, 2.0, -19.4)); if (i > 1) p.push(...windowR(0.9, 2.4, x, 4, 22.03, 0), slab(1.1, 7.5 - deep, 0.9, SE1, x - 2.9, deep, 22.2)); p.push(slab(1.1, 7.2 - deep, 0.9, SE2, x - 2.9, deep, -19.5)); }
  { const q = [extrude(circle(1.35, 16), 0.3, SE2, [circle(1.05, 16)]), decal(circle(1.2, 14), DARK, 0, 0, -0.02)]; for (let i = 0; i < 8; i++) q.push(place(slab(0.1, 1.1, 0.16, SE1), 0, 0, 0.04, [0, 0, (i * PI) / 4])); p.push(place(merge(q), 7.68, 5.2, -16.6, [0, W, 0])); }
  // transept, lantern
  p.push(slab(11.6, 17 - deep, 39, SE1, 44.9, deep, -0.2), hip(quad(39.4, 50.4, -19.4, 19), 17, 2.8, TILE, 0.02, 0.05)); for (const x of [39.3, 50.5]) for (const [a, b] of [[-19.4, -6.4], [6.4, 19]]) p.push(...merlons(x, a, x, b, 17, SE1, big));
  for (const [z, r] of [[-19.72, PI], [19.32, 0]]) { p.push(...merlons(39.8, z + (r ? 0.3 : -0.3), 50, z + (r ? 0.3 : -0.3), 17.4, SE1, big), ...windowR(2.6, 5.4, 44.9, 8.6, z, r), ...windowR(1.7, 3.4, 44.9, 0.4, z, r, '#4d3a2c')); for (const x of [39.8, 50]) p.push(slab(1.5, 17.5 - deep, 1.3, SE1, x, deep, z)); }
  p.push(slab(11, 24 - 16, 11.6, SE1, 44.9, 16, 0), box(11.4, 0.45, 12, SE2, 44.9, 23.6, 0), hip(quad(40.2, 49.6, -5, 5), 24, 2.2, TILE, 1, 0), ...ring(39.7, 50.1, -5.5, 5.5, 24, big)); for (const s of [1, -1]) { p.push(...windowR(1.3, 3, 42.6, 19.6, s * 5.83, s > 0 ? 0 : PI), ...windowR(1.3, 3, 47.2, 19.6, s * 5.83, s > 0 ? 0 : PI), ...windowR(1.3, 3, 44.9 + s * 5.53, 19.8, -2.3, s * PI / 2), ...windowR(1.3, 3, 44.9 + s * 5.53, 19.8, 2.3, s * PI / 2)); }
  // choir with round end, ambulatory with buttresses and pointed windows
  const apse = (r, c, n) => [[50.6, -r], ...Array.from({ length: n + 1 }, (_, i) => { const a = -PI / 2 + (i / n) * PI; return [c + r * cos(a), r * sin(a)]; }), [50.6, r]];
  p.push(prism(apse(7.3, 63.7, 8), deep, 15.5, SE1, { top: TILE }), rings([ccw(apse(7.5, 63.7, 8)).map(([x, z]) => [x, 15.5, z]), ccw(apse(7.5, 63.7, 8)).map(([x, z]) => [lerp(x, min(x, 63), 0.9), 17.8, 0])], TILE, { smooth: false }));
  p.push(prism(apse(16.4, 65, 9).map(([x, z]) => [x, z * (x < 60 ? 1.17 : 1.05)]), deep, 9.4, SE1, { top: TILE }));
  for (let i = 0; i < 9; i++) { const a = -PI / 2 + ((i + 0.5) / 9) * PI, x = 65 + 16.25 * cos(a), z = 17.1 * sin(a); p.push(...[decal(pointed(0.95, 4.6, 2.0, 1.6, 4), SE2, x, 0, z, PI / 2 - a), decal(pointed(0.7, 4.6, 1.6, 1.9, 4), DARK, x + 0.04 * cos(a), 0, z + 0.04 * sin(a), PI / 2 - a)]); const b = -PI / 2 + (i / 9) * PI; if (i) p.push(slab(1.6, 9 - deep, 0.9, SE2, 65 + 16.9 * cos(b), deep, 17.6 * sin(b), -b), slab(0.9, 1, 0.9, SE2, 65 + 16.7 * cos(b), 9, 17.4 * sin(b), -b)); }
  for (let i = 0; i < 5; i++) { const a = -PI / 2 + ((i + 1.5) / 8) * PI; p.push(...windowR(1.1, 3.2, 63.7 + 7.2 * cos(a), 11, 7.2 * sin(a), PI / 2 - a)); }
  // cloister wings round the dig in the middle
  const wing_ = (q, h) => p.push(prism(q, deep, h, SE1), hip(q, h, 1.8, TILE));
  wing_([[84, -20], [103, -15], [101.4, -7.4], [82.3, -10.6]], 6.6); wing_([[103.4, -15], [121, -7], [114.4, 35.5], [103.6, 33.8]], 6.6); wing_([[78, 24], [102.6, 34.4], [101, 38], [76.8, 27.6]], 6.2);
  return weather(bake(A_SE, p), 0.13, 0.1, 5);
}
export const SE_COL = solid(A_SE, [4.6, -8.8, 5.6, 5.2, 28], [4.6, 8.8, 5.6, 5.2, 28], [6.5, 0, 4, 5, 20], [24, -0, 16, 12.9, 17], [23.4, -15.8, 15.8, 3.9, 9], [29.2, 17.4, 11.4, 5, 9.5], [44.9, 0, 6.2, 20.6, 24], [58, 0, 9, 19.4, 16], [72, 0, 9, 13.5, 12], [93, -13.6, 10, 5.4, 8, -0.2], [110.6, 11.5, 6.6, 23, 8, -0.15]);

// ================================================================ 5. Castelo de São Jorge (w1382432568; towers r19072289..r19072299)
// Written in world axes relative to (266,-708). Every outline is the real one.
export const CX = 266, CZ = -708, rel = (o) => o.map(([x, z]) => [x - CX, z - CZ]);
const CASTLE = ['#cdbb9b', '#c3b090', '#d4c5a7', '#b9a686', '#c9b89b']; // warm beige rubble
/** Rough masonry face from a to b, y0..y1, mottled softly on a grid of about `cell` metres; visible from the right-hand side of a->b seen from above. */
function masonry(a, b, y0, y1, r, cell = 2.1) {
  const L = hypot(b[0] - a[0], b[1] - a[1]), n = max(1, round(L / cell)), rows = [y0, 0.2]; const m = max(1, round((y1 - 0.2) / 2.3)); for (let i = 1; i <= m; i++) rows.push(0.2 + ((y1 - 0.2) * i) / m);
  const pos = [], col = [], c = new THREE.Color(), node = rows.map(() => Array.from({ length: n + 1 }, () => { c.set(CASTLE[floor(r() * CASTLE.length)]).multiplyScalar(0.9 + 0.16 * r()); return [c.r, c.g, c.b]; }));
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < n; i++) for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
    const t = (i + u) / n; pos.push(lerp(a[0], b[0], t), rows[j + v], lerp(a[1], b[1], t)); col.push(...node[j + v][i + u]);
  }
  const g = mesh(pos, '#fff'); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
const C_TOWERS = [ // outline, height
  [[[291, -682.6], [291.5, -678], [299.9, -678.9], [299, -686.9]], 18.5], // Torre de Menagem
  [[[258.7, -671.8], [268.9, -672], [268.7, -680.1], [258.8, -679.9]], 17], // Torre de Ulisses
  [[[225.5, -674], [233.5, -672.5], [235.2, -681.6], [227.1, -683]], 15.5], // Torre do Paço
  [[[229.1, -693.4], [232.6, -693.1], [233, -698.2], [229.6, -698.4]], 12.5], [[[228.7, -708.1], [233.8, -707.5], [234.4, -711.8], [229.2, -712.4]], 14],
  [[[232.8, -727.4], [237.2, -726.2], [238.6, -730.3], [234.1, -731.5]], 12.5], [[[246.5, -745.2], [248.8, -740.4], [254.3, -742.6], [251.8, -747.3]], 13.5],
  [[[268.5, -746.4], [267, -739.2], [273.4, -738.3], [274.9, -745]], 15.5], [[[293, -715.4], [293.1, -706.4], [299.5, -706.5], [299.3, -715.5]], 13],
  [[[294.9, -740.2], [294.8, -731], [302.4, -731], [302.3, -740.1]], 16], [[[263, -718.4], [267.6, -717.2], [268.7, -721.3], [264.1, -722.6]], 17],
];
// curtain walls along the outer face: from, to, height
const C_WALLS = [
  [[234.2, -676.0], [258.7, -670], 8.6], [[258.4, -668.8], [268.6, -668.8], 9.2], [[268.6, -670], [270.4, -670.4], 9.2], [[274.2, -671], [288.2, -673.2], 9], [[288.2, -672.4], [305.8, -674.6], 9.2],
  [[305.8, -674.6], [302.9, -697.4], 9.2], [[302.9, -697.4], [302.3, -731.5], 9], [[294.9, -735.4], [281, -739.2], 9], [[281, -739.2], [273.6, -740.6], 9], [[267.6, -741.5], [253.7, -743], 9],
  [[248.2, -741.6], [241.8, -734.6], 9], [[241.8, -734.6], [237.9, -730.3], 9], [[236.6, -726.4], [233.6, -711.6], 9], [[233.1, -707.7], [232.4, -698], 9], [[232, -693.3], [230.3, -682.3], 9],
];
const C_T = 1.9;
export function castelo() {
  const p = [], r = rng(11), Y0 = -8, stone = () => CASTLE[floor(r() * CASTLE.length)];
  const crown = (a, b, y, o) => p.push(...merlons(a[0], a[1], b[0], b[1], y, CASTLE, o));
  for (const [A, B, h] of C_WALLS) {
    const [a, b] = rel([A, B]), L = hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; let n = [-t[1], t[0]]; // inward normal points to the yard
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], inw = n[0] * -mid[0] + n[1] * -mid[1] > 0; if (!inw) n = [-n[0], -n[1]];
    const ai = [a[0] + n[0] * C_T, a[1] + n[1] * C_T], bi = [b[0] + n[0] * C_T, b[1] + n[1] * C_T], [o1, o2, i1, i2] = inw ? [b, a, ai, bi] : [a, b, bi, ai];
    p.push(masonry(o1, o2, Y0, h, r), masonry(i1, i2, Y0, h - 1.1, r), masonry(o2, i1, Y0, h - 1.1, r, 9), masonry(i2, o1, Y0, h - 1.1, r, 9)); // outside with parapet, inside to the wall walk
    const pa = [a[0] + n[0] * 0.55, a[1] + n[1] * 0.55], pb = [b[0] + n[0] * 0.55, b[1] + n[1] * 0.55];
    p.push(prism([pa, pb, bi, ai], h - 1.3, h - 1.1, CASTLE[2]), prism([a, b, pb, pa], h - 1.2, h, CASTLE[1]));
    const m = [n[0] * 0.28, n[1] * 0.28]; crown([a[0] + m[0] + t[0] * 0.2, a[1] + m[1] + t[1] * 0.2], [b[0] + m[0] - t[0] * 0.2, b[1] + m[1] - t[1] * 0.2], h, { w: 1.15, gap: 0.95, h: 1.05, t: 0.55 });
  }
  C_TOWERS.forEach(([o, h], i) => {
    o = ccw(rel(o)); for (let k = 0; k < 4; k++) p.push(masonry(o[(k + 1) % 4], o[k], Y0, h, r, 2)); // counter-clockwise outline: outside is on the right
    p.push(lid(o, h - 0.02, CASTLE[2])); const q = offset(o, -0.3); for (let k = 0; k < 4; k++) crown(q[k], q[(k + 1) % 4], h, { w: 1.1, gap: 0.85, h: 1.15, t: 0.6 });
    for (let k = 0; k < 4; k++) { const a = o[k], b = o[(k + 1) % 4], ry = atan2(b[1] - a[1], -(b[0] - a[0])) + 0; const nx = b[1] - a[1], nz = -(b[0] - a[0]), l = hypot(nx, nz), mx = (a[0] + b[0]) / 2 + (nx / l) * 0.03, mz = (a[1] + b[1]) / 2 + (nz / l) * 0.03; p.push(decal(rect(0.28, 1.7), VOID, mx, h - 4.6, mz, atan2(nx, nz))); if (l > 6) p.push(decal(round_(0.55, 1.5, 0, 5), VOID, mx, 6.2, mz, atan2(nx, nz))); }
    if (i === 8) p.push(hip(offset(o, -1.1), h - 0.4, 2.6, TILE, 1, 0)); // the east tower has a low tiled roof behind its battlements
    if (i < 2) { // the national flag on the keep, the black and white one of the city on the next tower
      const [fx, fz] = [o.reduce((s, q) => s + q[0], 0) / 4, o.reduce((s, q) => s + q[1], 0) / 4], H = i ? 9.5 : 12; p.push(cyl(0.07, 0.13, H, '#d8d8d4', fx, h - 0.1, fz, 6), sphere(0.2, '#c9a94a', fx, h + H, fz, [1, 1, 1], 6, 4));
      const F = (u, v) => [fx + 0.1 + u * 4.4, h + H - 0.4 - v * 2.9 - u * 0.3, fz + 0.35 * sin(u * 5)], both = (q, c) => { const g = mesh(q, c); return [g, flip(g.clone())]; }, strip = (u0, u1, c) => { const q = []; for (let k = 0; k < 3; k++) { const a = lerp(u0, u1, k / 3), b = lerp(u0, u1, (k + 1) / 3); q.push(...F(a, 1), ...F(b, 1), ...F(b, 0), ...F(a, 1), ...F(b, 0), ...F(a, 0)); } return both(q, c); };
      if (!i) { p.push(...strip(0, 0.4, '#1f7a3f'), ...strip(0.4, 1, '#c8332b')); const [cx, cy, cz] = F(0.4, 0.5); p.push(sphere(0.5, '#e8c84a', cx, cy, cz, [1, 1, 0.25], 8, 5)); }
      else { const e = [[1, 0.5], [1, 0], [0.5, 0], [0, 0], [0, 0.5], [0, 1], [0.5, 1], [1, 1]]; e.forEach((a, k) => { const b = e[(k + 1) % 8]; p.push(...both([...F(0.5, 0.5), ...F(...a), ...F(...b)], k % 2 ? '#26272a' : '#eceae4')); }); }
    }
  });
  // main gate in the south wall: arch over the gap at (272.3,-671)
  p.push(extrude(gateWall(-2.2, 2.2, 0, 9.2, pointed(1.65, 3.0, 1.7, 0, 5)), 2.1, CASTLE[1], [], 272.3 - CX, 0, -671.6 - CZ, [0, -0.17, 0]), ...merlons(270.4 - CX, -670.6 - CZ, 274.2 - CX, -671.2 - CZ, 9.2, CASTLE, { w: 1, gap: 0.7, h: 1.05, t: 0.55 }));
  for (const s of [1, -1]) p.push(box(0.6, 8, 2.1, CASTLE[3], 272.3 - CX + s * 1.95, -8, -671.6 - CZ + s * 0.33, [0, -0.17, 0]));
  // the stone bridge to the gate: two parapets with low arches under them; the way between stays free
  for (const s of [1, -1]) { const L = 13.5, y0 = -0.35, y1 = -1.85, t = 0.17, bx = 272.3 - CX + s * 2.55 * cos(t), bz = -671 - CZ + 1.3 + s * 2.55 * sin(t), ax = [0.17 * 1, 0.985], mx = bx + ax[0] * L / 2, mz = bz + ax[1] * L / 2, ry = -atan2(ax[1], ax[0]);
    const arcs = [3.4, 9.4].map((x) => round_(1.9, -4.2 - x * 0.05, -9, 8, x - L / 2)); p.push(place(extrude([[-L / 2, -9], ...arcs.flatMap((o) => [...o].reverse()), [L / 2, -9], [L / 2, y1], [-L / 2, y0]], 0.7, CASTLE[1]), mx, 0, mz, [0, ry, 0]), place(extrude([[-L / 2 - 0.05, y0 - 0.02], [L / 2 + 0.05, y1 - 0.02], [L / 2 + 0.05, y1 + 0.16], [-L / 2 - 0.05, y0 + 0.16]], 0.86, CASTLE[3]), mx, 0, mz, [0, ry, 0]));
    for (const o of [3.4, 9.4]) p.push(place(extrude(archBand(round_(2.3, -4.2 - o * 0.05, -9, 8), round_(1.9, -4.2 - o * 0.05, -9, 8)), 0.86, CASTLE[3]), bx + ax[0] * o, 0, bz + ax[1] * o, [0, ry, 0])); }
  // a stair up to the wall walk (east side) and low inner cross-wall (w1382432544)
  for (let i = 0; i < 10; i++) p.push(slab(1.6, 0.8 * (i + 1) + 1, 1.05, stone(), 300.2 - CX, -1, -728 - CZ + i * 1.05));
  const iw = rel([[236.9, -683.6], [238, -691.8], [252.4, -690.4]]); for (const [a, b] of [[iw[0], iw[1]], [iw[1], iw[2]]]) { const ry = -atan2(b[1] - a[1], b[0] - a[0]), l = hypot(b[0] - a[0], b[1] - a[1]); p.push(slab(l + 0.6, 11, 0.7, CASTLE[1], (a[0] + b[0]) / 2, -8, (a[1] + b[1]) / 2, ry)); }
  return weather(merge(p), 0.08, 0.1, 3);
}
export const CASTELO_COL = [
  ...C_WALLS.map(([A, B, h]) => { const [a, b] = rel([A, B]), L = hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], s = (n[0] * -m[0] + n[1] * -m[1] > 0 ? 1 : -1) * C_T / 2; return { x: +(m[0] + n[0] * s).toFixed(2), z: +(m[1] + n[1] * s).toFixed(2), hx: +(L / 2).toFixed(2), hz: C_T / 2, yaw: -atan2(b[1] - a[1], b[0] - a[0]), h }; }),
  ...C_TOWERS.map(([o, h]) => { o = rel(o); const a = o[0], b = o[1], c = o[2]; const L1 = hypot(b[0] - a[0], b[1] - a[1]), L2 = hypot(c[0] - b[0], c[1] - b[1]); return { x: +((a[0] + c[0]) / 2).toFixed(2), z: +((a[1] + c[1]) / 2).toFixed(2), hx: +(L1 / 2).toFixed(2), hz: +(L2 / 2).toFixed(2), yaw: -atan2(b[1] - a[1], b[0] - a[0]), h }; }),
  ...[1, -1].map((s) => ({ x: +(272.3 - CX + s * 2.51 + 1.15).toFixed(2), z: +(-669.7 - CZ + s * 0.43 + 6.65).toFixed(2), hx: 6.75, hz: 0.35, yaw: -atan2(0.985, 0.17), h: 1 })), // bridge
  { x: 300.2 - CX, z: -723.3 - CZ, hx: 0.8, hz: 5.3, yaw: 0, h: 8 }, { x: 237.45 - CX, z: -687.7 - CZ, hx: 0.4, hz: 4.2, yaw: 0.13, h: 3 }, { x: 245.2 - CX, z: -691.1 - CZ, hx: 7.3, hz: 0.4, yaw: -0.097, h: 3 },
];

// ================================================================ 6. Panteão Nacional, Santa Engrácia (w9253917)
// Frame: -x is the entrance front on Campo de Santa Clara. The plan is one quadrant of the real outline, mirrored.
const A_PANT = 0.55, PAN = '#dcd5c7', PAN2 = '#c6beae', PAN3 = '#aea594';
export function panteao() {
  const p = [], Q = [[27.3, 0], [26.7, 3.6], [25.2, 6.7], [23.4, 8.8], [21.4, 8.7], [20, 9.5], [20, 11.2], [21.4, 12.05], [23.4, 12.05], [23.4, 23.4], [12.05, 23.4], [12.05, 21.3], [11.4, 19.9], [10, 19.2], [8.4, 19.6], [7.5, 20.5], [4.1, 22.6], [0, 23.25]];
  const H = [...Q, ...Q.slice(0, -1).reverse().map(([x, z]) => [-x, z])], plan = ccw([...H, ...H.slice(1, -1).reverse().map(([x, z]) => [x, -z])]), top = 26;
  // two storeys, each with architrave, frieze and a cornice that follows every curve of the plan
  const prof = [[0.75, -4, PAN2], [0.75, 1.4, PAN], [0.35, 1.8, PAN2], [0, 2.1, PAN], [0, 11.6, PAN2], [0.28, 11.7, PAN2], [0.12, 13.0, PAN2], [1.15, 13.6, PAN], [1.2, 14.0, PAN2], [0, 14.4, PAN], [0, 21.7, PAN2], [0.22, 21.8, PAN2], [1.15, 23.6, PAN], [1.2, 24.0, PAN2], [0, 24.2, PAN], [0, top, PAN]];
  p.push(moulded(plan, prof.map(([d, y]) => [d, y]), prof.slice(0, -1).map((q) => q[2]), { top: PAN3 }));
  // balustrade along the whole edge; no pinnacles on the corners
  const rail = (a, b, y, h, step) => { const L = hypot(b[0] - a[0], b[1] - a[1]), ry = -atan2(b[1] - a[1], b[0] - a[0]), n = max(1, round(L / step)), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; p.push(slab(L + 0.35, 0.22, 0.55, PAN2, mx, y + h - 0.22, mz, ry), L > 3 && post(L + 0.3, 0.22, 0.5, PAN2, mx, y, mz, ry)); for (let i = 0; i <= n; i++) { const big = i === 0 || i === n || i % 5 === 0; if (i === n && L < 4) break; p.push(post(big ? 0.6 : 0.3, h - 0.3, big ? 0.5 : 0.3, PAN, lerp(a[0], b[0], i / n), y + 0.15, lerp(a[1], b[1], i / n), ry)); } };
  { const o = offset(plan, -0.35); for (let i = 0; i < o.length; i++) rail(o[i], o[(i + 1) % o.length], top, 1.4, o[i][0] < -11 ? 1.4 : 4); }
  // the four sides: tower windows in three rows, a bulging middle with giant orders. (g, u along the wall, d out from the centre, y, turn)
  const V = [1, 0].map((k) => { const flat = !k, b = (n) => (k ? n : 0); return { winA: sash(1.45, 1.0, { f: 0.22, frame: PAN2, flat }), winB: sash(1.9, 3.5, { f: 0.34, ped: 1, sill: 1, frame: PAN2, trim: PAN, bars: b(5), flat }), winC: sash(1.7, 2.7, { f: 0.32, ped: 2, frame: PAN2, trim: PAN, bars: b(4), flat }), winL: sash(0.95, 1.15, { f: 0.18, frame: PAN2, flat: true }), tall: sash(2.2, 4.3, { f: 0.36, ped: 3, sill: 1, frame: PAN2, trim: PAN, bars: b(6), flat }), low: sash(1.8, 1.25, { f: 0.26, frame: PAN2, bars: b(2), flat }) }; }), saint = niche(2.45, { frame: PAN2, trim: PAN, back: PAN3 }), blind = sash(1.5, 1.7, { ped: 3, frame: PAN2, trim: PAN, flat: true });
  const volute = extrude([[0, 0], [1.25, 0], [1.3, 0.5], [0.95, 0.85], [0.6, 1.2], [0.45, 2.2], [0.4, 3.2], [0, 3.6]], 1.05, PAN);
  for (const [ry, front, X] of [[-PI / 2, 1, 1], [PI / 2, 0, 1], [0, 0, 0], [PI, 0, 0]]) {
    const { winA, winB, winC, winL, tall, low } = V[front ? 0 : 1], on = (g, u, d, y = 0, t = 0) => p.push(at(g, d * sin(ry) + u * cos(ry), y, d * cos(ry) - u * sin(ry), ry + t));
    for (const s of [1, -1]) {
      on(winA, s * 17.7, 23.42, 3.3); on(winB, s * 17.7, 23.42, 6.1); on(winC, s * 17.7, 23.42, 16.0); on(slab(3.1, 0.8, 0.12, DARK), s * 17.7, 24.0, 5.75);
      for (const u of [12.95, 22.5]) { on(post(1.5, 9.4, 0.35, PAN), s * u, 23.5, 2.1); front && on(post(1.05, 9.4, 0.3, PAN2), s * u, 23.62, 2.1); on(post(1.8, 0.55, 0.62, PAN2), s * u, 23.5, 11.0); on(post(1.5, 7.1, 0.35, PAN), s * u, 23.5, 14.5); front && on(post(1.05, 7.1, 0.3, PAN2), s * u, 23.62, 14.5); on(post(1.8, 0.55, 0.62, PAN2), s * u, 23.5, 21.1); }
      const [lu, ld, lt] = X ? [10.35, 20.05, 0] : [9.3, 19.42, 0.12]; for (const y of front ? [3.3, 6.8, 9.6, 15.2, 18.6] : [3.3, 8.2, 16.4]) on(winL, s * lu, ld, y, s * lt);
    }
    // giant orders between the bays: free columns on the entrance front, broad pilasters on the others; volutes and pilasters above
    for (const s of [1, -1]) for (const [u, d, t] of X ? [[2.6, 26.87, 0.17], [7.7, 24.35, 0.86]] : [[2.5, 22.86, 0.17], [7.95, 20.05, 0.76]]) {
      const out = (k) => [s * (u + k * sin(t)), d + k * cos(t)], T = s * t, [a, b] = out(front ? 0.85 : 0.2), [e, f] = out(0.35);
      if (front) { on(slab(2.0, 2.4 + 0.4, 2.0, PAN), a, b, -0.4, T); on(column(9.3, 0.72, PAN, 9), a, b, 2.4, T); on(slab(2.0, 2.5, 1.9, PAN), a, b, 11.5, T); on(slab(2.5, 0.5, 2.5, PAN2), a, b, 13.5, T); }
      else { on(post(1.6, 9.4, 0.7, PAN), a, b, 2.1, T); on(post(1.95, 0.7, 1.0, PAN2), a, b, 10.9, T); on(post(1.9, 2.0, 1.0, PAN), a, b, 11.6, T); on(slab(2.3, 0.45, 1.9, PAN2), a, b, 13.55, T); }
      front && on(at(volute, 0, 0, 0, -PI / 2), s * u, d, 14.3, T); on(post(1.25, 7.0, 0.7, PAN), e, f, 14.5, T); on(post(1.6, 2.3, 0.95, PAN), e, f, 21.05, T); on(slab(1.9, 0.5, 1.7, PAN2), e, f, 23.55, T);
    }
    for (const [u, d, t] of X ? [[0, 27.34, 0], [5.1, 25.98, 0.45], [-5.1, 25.98, -0.45]] : [[0, 23.29, 0], [5.55, 21.75, 0.554], [-5.55, 21.75, -0.554]]) {
      if (front) { const w = u ? 1.4 : 1.55; on(merge(...opening(round_(w, 5.6 - w, 0, 10), round_(w + 0.42, 5.6 - w, 0, 10), 0, 0, 0, 0, { c: DARK, frame: PAN2, d: 0.7 }), decal(rect(w * 1.25, 3.2), DARK2, 0, 0, 0.08), decal(round_(w * 0.62, 3.2, 3.2, 6), PAN3, 0, 0, 0.07), ...[1, -1].map((s) => slab(0.62, 0.3, 0.95, PAN, s * (w + 0.2), 5.6 - w - 0.1, 0.1))), u, d, 1.85, t); on(slab(3.5, 0.26, 0.6, PAN2), u, d, 7.6, t); on(saint, u, d + 0.03, 8.1, t); }
      else { on(winB, u, d, 3.4, t); on(blind, u, d, 8.6, t); }
      on(tall, u, d, 15.1, t); on(low, u, d, 20.2, t);
    }
  }
  for (let i = 0; i < 7; i++) p.push(slab(9.5 - i * 0.95 + 1, 0.26 + (i ? 0 : 3), 15 - i * 0.9, PAN2, -28.4 - (3 - i * 0.5), i * 0.26 - (i ? 0 : 3), 0));
  // ring with its own balustrade, then the drum: eight deep round arches with a window and columns inside, paired pilasters between them
  p.push(lathe([[12.6, 25.5], [12.6, 27.2], [11.7, 27.5], [11.7, 30.6], [12.3, 31.1], [12.3, 31.5], [10, 31.6]], PAN, 24), lathe([[12.1, 32.6], [12.1, 32.85], [11.85, 32.85]], PAN2, 24)); for (let i = 0; i < 36; i++) { const a = (i / 36) * 2 * PI; p.push(post(i % 6 ? 0.26 : 0.7, 1.1, 0.24, PAN, 11.97 * sin(a), 31.5, 11.97 * cos(a), a)); }
  const R = 10.2, wd = 2 * R * tan(PI / 16) + 0.02, Y = 31.5; p.push(lathe([[8.7, Y], [8.7, Y + 9.6]], PAN3, 20));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 2 * PI, b = a + PI / 8, on = (g, u, d, y, t = a) => p.push(at(g, d * sin(t) + u * cos(t), y, d * cos(t) - u * sin(t), t));
    on(relief(gateWall(-wd / 2, wd / 2, 0, 9.7, round_(1.6, 6.9, 0, 8)), 1.5, PAN), 0, R - 0.75, Y); on(relief(archBand(round_(1.95, 6.9, 6.7, 8), round_(1.6, 6.9, 6.7, 8)), 0.3, PAN2), 0, R + 0.05, Y); for (const s of [1, -1]) on(slab(0.55, 0.3, 1.9, PAN2), s * 1.72, R - 0.75, Y + 6.5);
    on(sash(1.5, 3.6, { ped: 1, frame: PAN2, trim: PAN, bars: 3, flat: true }), 0, 8.66, Y + 1.5); for (const s of [1, -1]) on(cyl(0.2, 0.22, 6.4, PAN, 0, 0, 0, 5, true), s * 1.3, R - 0.45, Y + 0.1); on(V[1].winA, 0, 11.72, 28.4);
    on(decal(rect(wd, 9.7), PAN), 0, R, Y, b); for (const s of [1, -1]) { on(post(0.95, 8.7, 0.45, PAN), s * 1.08, R + 0.1, Y, b); on(post(1.15, 0.8, 0.7, PAN2), s * 1.08, R + 0.1, Y + 8.6, b); on(lathe([[0.3, 0], [0.3, 0.5], [0.22, 0.6], [0, 2.15]], PAN2, 4), s * 1.0, R + 0.85, 43.4, b); }
  }
  p.push(lathe([[10.55, 40.9], [10.6, 41.7], [10.9, 42.2], [11.5, 42.8], [11.6, 43.3], [10.4, 43.5], [10.4, 44.6], [10.1, 44.8]], PAN2, 24));
  const dome = Array.from({ length: 10 }, (_, i) => { const t = (i / 9) * (PI / 2 - 0.25); return [10.0 * cos(t), 44.7 + 10.2 * sin(t)]; }); p.push(lathe(dome, PAN, 24));
  for (let i = 0; i < 16; i++) { const a = (floor(i / 2) + 0.5) * (PI / 4) + (i % 2 ? 0.1 : -0.1), q = []; // pairs of flat ribs, a hand's breadth proud of the shell
    for (let k = 0; k + 1 < dome.length; k++) { const P = (n, s) => { const [r, y] = dome[n], U = r + 0.18, w = s * (0.14 + 0.025 * r); return [U * sin(a) + w * cos(a), y + 0.1, U * cos(a) - w * sin(a)]; }; q.push(...P(k, -1), ...P(k, 1), ...P(k + 1, 1), ...P(k, -1), ...P(k + 1, 1), ...P(k + 1, -1)); }
    p.push(mesh(q, PAN2)); }
  // tall lantern with columns, urns and cross
  p.push(lathe([[3.2, 54.1], [3.2, 54.7], [2.7, 54.8]], PAN2, 12), lathe([[2.8, 55.5], [2.85, 55.62], [2.75, 55.62]], '#5b5852', 12), lathe([[1.35, 54.7], [1.35, 59]], PAN, 8), lathe([[1.7, 58.6], [2.0, 58.7], [2.0, 59.2], [2.4, 59.5], [2.4, 59.8], [1.5, 59.9], [1.4, 60.6], [1.0, 61.3], [0.45, 61.8], [0.3, 62.3]], PAN, 12));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * PI, s = sin(a), c = cos(a); p.push(cyl(0.2, 0.22, 3.9, PAN, 1.9 * s, 54.7, 1.9 * c, 5, true), decal(round_(0.34, 2.6, 0, 4), DARK, 1.36 * sin(a + PI / 8), 55, 1.36 * cos(a + PI / 8), a + PI / 8), lathe([[0.18, 59.8], [0.2, 60.2], [0.1, 60.4], [0, 61.3]], PAN2, 4, 2.1 * s, 0, 2.1 * c)); }
  p.push(sphere(0.42, '#a08a52', 0, 62.6, 0, [1, 1, 1], 8, 5), slab(0.14, 1.5, 0.14, '#6b6250', 0, 62.8, 0), slab(0.9, 0.14, 0.14, '#6b6250', 0, 63.6, 0));
  return weather(bake(A_PANT, p), 0.06, 0.08, 5);
}
export const PANT_COL = solid(A_PANT, [0, 0, 23.5, 23.5, 28], [24.5, 0, 3, 7.5, 28], [-25.5, 0, 3.6, 6.6, 28]);

// ================================================================ 7. São Vicente de Fora (r3310877)
// Frame: x = 0.4 is the west front, 30 m wide and centred on z = 0.5; the monastery with its two cloisters lies to the south (+z).
const A_SVF = 0.112, VI = '#d6d2c8', VW = '#cbc7bc', VI2 = '#b9b4a8', VI3 = '#a19b8f', LIMEWASH = '#dfdcd3';
export function svf() {
  const p = [], z0 = 0.5, X = 0.35, W = -PI / 2, deep = -7, tw = 7.8;
  const urn = (x, y, z, h = 2.6) => p.push(lathe([[0.38, 0], [0.38, 0.14], [0.18, 0.2], [0.34, 0.38], [0.08, 0.88], [0, 1]].map(([r, k]) => [r * h * 0.4, k * h]), VI2, 5, x, y, z));
  // body of the church: nave and transept under a paved terrace with balustrade and pinnacles, low octagon where the dome fell in 1755
  p.push(slab(76.4, 23 - deep, 17.2, VI, 46.4, deep, 0.45), box(76.4, 0.8, 18, VI2, 46.4, 22.2, 0.45), slab(19, 23 - deep, 29.6, VI, 48, deep, 0.4), box(19.6, 0.8, 30.2, VI2, 48, 22.2, 0.4), slab(76, 0.12, 17.6, VI3, 46.4, 23, 0.45), slab(19.2, 0.12, 29.8, VI3, 48, 23, 0.4));
  p.push(prism(circle(9.4, 8, 48.2, 0.4), 23, 27.2, VI), prism(circle(9.9, 8, 48.2, 0.4), 26.8, 27.4, VI2), cone(9.8, 4.2, TILE, 48.2, 27.4, 0.4, 8));
  for (const [a, b, c, d] of [[8.4, -8.3, 38.6, -8.3], [57.6, -8.3, 84.4, -8.3], [8.4, 9.2, 38.6, 9.2], [57.6, 9.2, 84.4, 9.2], [38.4, -14.4, 57.6, -14.4], [38.4, 15.2, 57.6, 15.2]]) { p.push(balustrade(a, b, c, d, 23, VI, { h: 1.3, step: 1.5, t: 0.4, w: 0.42 })); const n = round((c - a) / 6.2); for (let i = 0; i <= n; i++) urn(lerp(a, c, i / n), 24.3, b, 2.5); }
  for (let i = 0; i < 5; i++) for (const [z, r] of [[-8.17, PI], [9.07, 0]]) p.push(at(sash(1.8, 3.4, { frame: VI2, ped: 3, trim: VI, bars: 4 }), 12 + i * 5.4 + (i > 4 ? 22 : 0), 15.4, z, r)); for (let i = 0; i < 4; i++) p.push(at(sash(1.8, 3.4, { frame: VI2, ped: 3, trim: VI, bars: 4 }), 62 + i * 5.6, 15.4, -8.17, PI)); for (let i = 0; i < 13; i++) p.push(slab(1.1, 20 - deep, 0.5, VI, 9.2 + i * 6.1, deep, abs(9.2 + i * 6.1 - 48) < 10 ? -14.5 : -8.2));
  // west front: two storeys of flat pilasters. Below three gated arches with saints over them, above three large windows; the tower bays have niches and small windows
  p.push(slab(7.8, 25.4 - deep, 29.8, VW, X + 3.9, deep, z0), slab(8.3, 1.6 - deep, 30.3, VI2, X + 3.9, deep, z0));
  const at_ = (z) => z0 + z, pil = [-14.2, -12.9, -7.8, -6.5, -2.2, 2.2, 6.5, 7.8, 12.9, 14.2], on = (g, z, y, x = X) => p.push(at(g, x, y, at_(z), W));
  for (const z of pil) { const w = abs(z) === 12.9 || abs(z) === 6.5 ? 0.8 : 1.2; for (const [y, h] of [[1.6, 10.6], [14.7, 8.9]]) p.push(slab(0.5, h, w, VI, X - 0.1, y, at_(z)), slab(0.62, 0.5, w + 0.2, VI2, X - 0.1, y, at_(z)), slab(0.75, 0.55, w + 0.3, VI2, X - 0.1, y + h - 0.6, at_(z)), slab(0.95, 0.2, w + 0.5, VI, X - 0.1, y + h - 0.2, at_(z)), slab(0.7, 1.4, w + 0.05, VI, X - 0.25, y > 9 ? 23.7 : 12.3, at_(z))); }
  for (const z of [-14.2, -7.8, 7.8, 14.2]) for (const s of [z0 - 14.9 - 0.05, z0 + 14.9 + 0.05]) if (z > 0) p.push(slab(1.2, 10.6, 0.5, VI, X + (z > 10 ? 6.9 : 0.9), 1.6, s), slab(1.2, 8.9, 0.5, VI, X + (z > 10 ? 6.9 : 0.9), 14.7, s));
  for (const [y, h, o, c] of [[12.2, 0.35, 0.3, VI2], [12.55, 0.9, 0.15, VI], [13.45, 0.3, 0.55, VI2], [13.75, 0.35, 0.95, VI2], [14.1, 0.45, 0.3, VI], [23.6, 0.35, 0.3, VI2], [23.95, 0.8, 0.15, VI], [24.75, 0.3, 0.55, VI2], [25.05, 0.4, 1.0, VI2]]) p.push(box(7.8 + o * 2, h, 29.8 + o * 2, c, X + 3.9, y, z0));
  const gate = merge(...opening(round_(1.3, 4.9, 0, 10), round_(1.62, 4.9, 0, 10), 0, 0, 0, 0, { c: DARK2, frame: VI2, d: 0.5 }), ...[-0.95, -0.55, -0.15, 0.15, 0.55, 0.95].map((x) => slab(0.06, 5.0, 0.05, '#1f2422', x, 0, 0.1)), ...[1.1, 3.0, 4.9].map((y) => slab(2.5, 0.09, 0.06, '#1f2422', 0, y, 0.12)), ...[1, -1].map((s) => slab(0.6, 0.28, 0.8, VI, s * 1.48, 4.7, 0.05)), slab(0.5, 0.7, 0.8, VI, 0, 6.1, 0.05));
  for (const z of [-4.35, 0, 4.35]) {
    on(gate, z, 1.4, X - 0.02); on(slab(3.4, 0.24, 0.7, VI2), z, 8.15); on(niche(2.4, { ped: z ? 1 : 2, frame: VI2, trim: VI, back: VI3 }), z, 8.7);
    on(sash(2.1, 4.5, { f: 0.42, ped: z ? 1 : 2, frame: VI2, trim: VI, bars: 6, c: '#5b6063' }), z, 16.1); p.push(balustrade(X - 0.55, at_(z) - 1.5, X - 0.55, at_(z) + 1.5, 14.6, VI, { h: 1.15, step: 0.42, t: 0.22 }));
  }
  for (const s of [1, -1]) { const z = s * 10.35; on(niche(3.1, { ped: 2, frame: VI2, trim: VI, back: VI3 }), z, 5.4); on(niche(3.2, { ped: 1, frame: VI2, trim: VI, back: VI3 }), z, 16.2); for (const y of [2.7, 10.4]) on(sash(1.7, 1.0, { f: 0.2, frame: VI2, bars: 2 }), z, y); }
  // balustrade between the towers with four tall pinnacles
  p.push(balustrade(X + 0.3, at_(-6.6), X + 0.3, at_(6.6), 25.45, VI, { h: 1.6, step: 0.6, t: 0.4, w: 0.42 }), slab(7.4, 0.3, 13.6, VI3, X + 4, 25.4, z0)); for (const z of [-6.3, -2.2, 2.2, 6.3]) urn(X + 0.3, 27, at_(z), 3.0);
  // belfries: open arches between pilasters, strong cornice, pinnacles, small dome with lantern
  for (const s of [1, -1]) { const zc = at_(s * 11), xc = X + 3.9, half = tw / 2 - 0.45;
    const side = merge(extrude(gateWall(-half, half, 0, 6.9, round_(1.2, 4.0, 1.3, 8)), 0.9, VI), slab(2 * half, 1.3, 0.9, VI), extrude(archBand(round_(1.5, 4.0, 1.3, 8), round_(1.2, 4.0, 1.3, 8)), 0.2, VI2, [], 0, 0, 0.5), slab(3.6, 0.22, 0.4, VI2, 0, 1.2, 0.45), ...[1, -1].flatMap((k) => [slab(0.9, 6.9, 0.3, VI, k * (half - 0.5), 0, 0.5), slab(1.1, 0.4, 0.5, VI2, k * (half - 0.5), 6.4, 0.5), slab(0.5, 0.22, 0.5, VI2, k * 1.45, 3.9, 0.45)]));
    for (const [dx, dz, ry] of [[half - 0.45, 0, PI / 2], [-half + 0.45, 0, W], [0, half - 0.45, 0], [0, -half + 0.45, PI]]) p.push(at(side, xc + dx, 25.45, zc + dz, ry));
    p.push(slab(5.0, 6.6, 0.3, DARK2, xc, 25.5, zc), slab(0.3, 6.6, 5.0, DARK2, xc, 25.5, zc), lathe([[0.95, 27.4], [0.8, 27.8], [0.6, 28.6], [0.3, 29.1], [0, 29.2]], '#4c5648', 8, xc - 1.6, 0, zc), box(7.4, 0.3, 7.4, VI2, xc, 32.3, zc), box(8.1, 0.35, 8.1, VI2, xc, 32.6, zc), box(8.7, 0.35, 8.7, VI, xc, 32.95, zc), slab(6.2, 1.0, 6.2, VI, xc, 33.3, zc));
    for (const a of [1, 0, -1]) for (const b of [1, 0, -1]) if (a || b) urn(xc + a * 3.6, 33.3, zc + b * 3.6, a && b ? 2.7 : 1.7);
    p.push(lathe([[2.75, 34.2], [2.8, 34.7], [2.5, 34.8], [2.45, 35.3], [2.2, 36.3], [1.6, 37.1], [0.95, 37.6], [1.05, 37.7]], VI, 12, xc, 0, zc), lathe([[0.72, 37.6], [0.72, 39.4], [1.05, 39.6], [1.05, 39.8], [0.7, 40.0], [0.4, 40.6], [0.14, 40.9], [0.2, 41.2], [0, 41.5]], VI, 8, xc, 0, zc), slab(0.1, 1.2, 0.1, VI3, xc, 41.4, zc), slab(0.1, 0.1, 0.65, VI3, xc, 42.1, zc)); for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * PI + W; p.push(decal(round_(0.24, 1.2, 0, 4), DARK2, xc + 0.74 * sin(a), 37.9, zc + 0.74 * cos(a), a)); } }
  for (let i = 0; i < 6; i++) p.push(slab(3.4, 0.24 + (i ? 0 : 3), 16.4 - i * 0.5, VI2, X - 3.4 + i * 0.5, i * 0.24 - (i ? 0 : 3), z0)); // steps
  // monastery wings around the cloisters: white walls with regular rows of windows, stone corners
  const H = 14.5, wingB = (x0, x1, a, b, h = H) => { p.push(slab(x1 - x0, h - deep, b - a, LIMEWASH, (x0 + x1) / 2, deep, (a + b) / 2), hip(quad(x0, x1, a, b), h, 2.2, TILE, 1, 0.5)); if (h === H) for (const x of [x0, x1]) for (const z of [a, b]) p.push(slab(0.9, h - deep, 0.9, VI2, x + (x === x0 ? 0.38 : -0.38), deep, z + (z === a ? 0.38 : -0.38))); };
  wingB(0.6, 8.1, 15.4, 44.4, 9); wingB(8.1, 16.2, 15.5, 44.4); wingB(0.6, 106.6, 44.2, 56.9); wingB(100, 112.4, -14.4, 56.9); wingB(45.4, 55.9, 15.3, 44.2); wingB(84.5, 100, 9.2, 44.2, 11);
  p.push(slab(29.2, 6.5 - deep, 4.8, VI, 30.8, deep, 17.7), slab(28.6, 6.5 - deep, 4.9, VI, 70.2, deep, 17.6), box(7.7, 0.35, 29.4, VI2, 4.3, 8.7, 29.9), box(106.4, 0.4, 13.1, VI2, 53.6, 14.1, 50.55)); for (const [x0, x1] of [[16.2, 45.4], [55.9, 84.5]]) for (let i = 0; i < 6; i++) p.push(decal(round_(1.3, 3.2, 0, 5), DARK, lerp(x0, x1, (i + 0.5) / 6), 0.6, 20.13, 0));
  const row = (n, f) => { for (let i = 0; i < n; i++) for (const y of [2.6, 6.6, 10.4]) { const [x, z, ry] = f((i + 0.5) / n); const h = y > 9 ? 2.2 : y > 5 ? 2.3 : 1.7; p.push(decal(rect(1.75, h + 0.5, -0.25), VI2, x + 0.03 * sin(ry), y, z + 0.03 * cos(ry), ry), decal(rect(1.2, h), DARK, x + 0.06 * sin(ry), y, z + 0.06 * cos(ry), ry)); } };
  row(24, (t) => [lerp(2, 111, t), 56.9, 0]); row(14, (t) => [112.4, lerp(-13, 56, t), PI / 2]); row(3, (t) => [0.6, lerp(45, 56, t), W]);
  for (let i = 0; i < 6; i++) { const z = 22 + i * 4; p.push(at(sash(1.2, 2.3, { f: 0.24, frame: VI2, ped: 3, trim: VI, bars: 3 }), 0.57, 4.7, z, W)); } // the low wing beside the front, with the baroque gate
  p.push(...opening(round_(1.15, 3.0, 0, 8), round_(1.5, 3.0, 0, 8), 0.57, 0.2, 17.6, W, { c: DARK2, frame: VI2, d: 0.5 }), at(sash(1.3, 1.6, { ped: 2, frame: VI2, trim: VI }), 0.55, 5.4, 17.6, W)); for (const s of [1, -1]) p.push(slab(0.5, 4.6, 0.5, VI2, 0.45, 0.2, 17.6 + s * 1.9)); p.push(slab(0.8, 0.3, 4.7, VI2, 0.45, 4.8, 17.6));
  return weather(bake(A_SVF, p), 0.06, 0.1, 5);
}
export const SVF_COL = solid(A_SVF, [4.2, 0.5, 4.6, 15.3, 33], [46.5, 0.5, 38.5, 9, 26], [48, 0.4, 9.7, 15, 26], [8.4, 30, 7.9, 14.6, 15], [53.6, 50.6, 53.2, 6.5, 16], [106.2, 21.2, 6.4, 35.8, 16], [50.6, 30, 5.3, 14.5, 16], [92.2, 26.7, 7.8, 17.6, 12], [30.8, 17.6, 14.8, 2.6, 7], [70.2, 17.6, 14.5, 2.6, 7], [-1.6, 0.5, 2, 8, 1.2]);

// ================================================================ 8. Convento do Carmo, roofless since 1755 (w96301719)
// Frame: origin at the west door on Largo do Carmo, +x runs east to the apse, which stands high over the Baixa.
const A_CARMO = 0.455, GREY = '#cbc5b6', GREY2 = '#b1a998', GREY3 = '#7d7668';
export function carmo() {
  const p = [], W = -PI / 2, deep = -6, cz = 0.4, r = rng(23), tone = [GREY, GREY2, '#bdb5a4', '#d3cdbf'];
  const pw = (w, h, x, y, z, ry, mull = true) => [...opening(pointed(w / 2, h * 0.72, h * 0.28, 0, 4), pointed(w / 2 + 0.24, h * 0.72, h * 0.28 + 0.24, -0.12, 4), x, y, z, ry, { c: DARK2, frame: GREY2, d: 0.34 }), mull && slab(0.12, h * 0.86, 0.12, GREY2, x + 0.06 * sin(ry), y, z + 0.06 * cos(ry), ry)];
  // west front: a high wall of worn blocks. The middle keeps the lower half of the great round window, between the stumps of the gable; the aisles end in steep gables
  const arc = (rad, a0 = 0, a1 = -PI, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n); return [0.3 + rad * cos(a), 15.3 + rad * sin(a)]; });
  const topS = [[12.7, 11.3], [12.4, 12.3], [11.5, 13.3], [10.6, 15.1], [9.9, 15.9], [9.2, 17.2], [8.6, 16.4], [7.8, 14.7], [6.7, 13.4], [6.0, 12.8]], topM = [[5.95, 16.6], [5.3, 17.3], [4.6, 16.5], [4.1, 16.3], [3.75, 15.3]], topN = [[-3.15, 15.3], [-3.5, 15.9], [-4.5, 15.5], [-5.5, 15.8], [-5.7, 11.7], [-6.4, 11.8], [-7.5, 13.2], [-8.7, 14.9], [-9.6, 13.9], [-10.8, 12.0], [-11.9, 10.9]];
  const F = [[-11.9, deep], [-3.95, deep], ...[...pointed(3.95, 4.0, 4.3, deep, 6)].reverse().slice(1, -1), [3.95, deep], [12.7, deep], ...topS, ...topM, ...arc(3.45), ...topN];
  p.push(extrude(F, 1.6, GREY, [[[7.4, 7.6], [10.8, 7.6], [10.8, 11.6], [7.4, 11.6]]], 0.7, 0, 0, [0, W, 0]));
  for (const [a, b, x, d] of [[3.95, 3.4, -0.2, 0.6], [4.3, 3.95, -0.1, 0.3]]) p.push(extrude([...arc(a), ...arc(b, -PI, 0)], d, GREY2, [], x, 0, 0, [0, W, 0])); // rim of the round window
  p.push(extrude(rect(4.0, 4.6, -0.3), 0.3, GREY2, [rect(3.4, 4.0)], -0.15, 7.6, 9.1, [0, W, 0]), decal(rect(1.9, 2.4), DARK2, -0.13, 8.0, -8.7, W), slab(0.3, 0.3, 2.6, GREY2, -0.15, 10.5, -8.7)); for (const s of [1, -1]) p.push(slab(0.14, 3.2, 0.14, GREY2, 0.7, 7.6, 9.1 + s * 0.02)); p.push(slab(0.25, 0.3, 23.6, GREY2, -0.1, 7.0, 0.4), slab(0.35, 0.35, 9.4, GREY2, -0.15, 11.1, 0.3));
  for (const [z, y] of [[9.2, 17.1], [-8.7, 14.8]]) p.push(slab(0.14, 1.3, 0.14, GREY3, 0.5, y, z), slab(0.14, 0.14, 0.75, GREY3, 0.5, y + 0.8, z));
  p.push(...rubble([...topS, ...topM], r, 26, (z, y, s, r) => slab(1.0 + r() * 0.5, s, s * 1.5, tone[floor(r() * 4)], 0.7, y - s * 0.55, z)), ...rubble(topN, r, 20, (z, y, s, r) => slab(1.0 + r() * 0.5, s, s * 1.5, tone[floor(r() * 4)], 0.7, y - s * 0.55, z)));
  // single blocks of another shade, a little proud or worn back
  for (let i = 0; i < 90; i++) { const z = (r() < 0.45 ? -1 : 1) * (4.9 + r() * 6.4) + 0.4, y = 0.4 + floor(r() * 18) * 0.55; if (z > 6.8 && y > 6.2 && y < 12.4) continue; if (z < -11.7 || y > (z < 0 ? 6.4 : 10.2)) continue; p.push(slab(0.1, 0.5, 0.7 + r() * 0.8, tone[floor(r() * 4)], -0.1, y, z)); }
  // deep pointed portal: seven orders on colonnettes that step back to a dark red door, hood mould with a finial
  p.push(extrude([...gateWall(-4.65, 4.65, deep, 11.1, pointed(3.95, 4.0, 4.3, deep, 6))], 1.2, GREY, [], -0.7, 0, 0, [0, W, 0]), extrude(archBand(pointed(4.3, 4.0, 4.75, 3.6, 6), pointed(3.95, 4.0, 4.3, 3.6, 6)), 0.4, GREY2, [], -1.35, 0, 0, [0, W, 0]), lathe([[0.42, 8.5], [0.2, 9.2], [0.14, 10.0], [0.34, 10.25], [0.12, 10.45], [0.2, 10.75], [0, 11.3]], GREY2, 6, -1.35, 0, 0));
  for (let i = 0; i < 7; i++) { const w = 3.97 - i * 0.29, h = 4.3 - i * 0.26, x = -1.05 + i * 0.42, c = [GREY, GREY2, '#bdb5a4'][i % 3];
    p.push(extrude(archBand(pointed(w, 4.0, h, 0, 5), pointed(w - 0.3, 4.0, h - 0.3, 0, 5)), 0.44, c, [], x, 0, 0, [0, W, 0]));
    for (const s of [1, -1]) p.push(cyl(0.11, 0.11, 3.3, GREY, x - 0.18, 0.5, s * (w - 0.34), 6, true), slab(0.34, 0.24, 0.34, GREY2, x - 0.18, 3.78, s * (w - 0.34)), slab(0.36, 0.5, 0.36, GREY2, x - 0.18, 0.1, s * (w - 0.34))); }
  p.push(decal(pointed(2.0, 4.0, 2.6, 0, 6), '#6e2822', 1.86, 0.1, 0, W), slab(0.1, 6.0, 0.12, '#4a1a16', 1.8, 0.1, 0), slab(3.0, 0.6, 7.7, LIME3, 0.3, -0.1, 0)); for (const y of [2.5, 3.7, 4.9]) p.push(slab(0.1, 0.12, 3.6 - (y > 4 ? 0.5 : 0), '#561e1a', 1.8, y, 0)); for (const s of [1, -1]) p.push(slab(0.08, 1.9, 1.35, '#35302c', 1.82, 0.55, s * 0.85)); // glass doors in the foot of the gate
  for (const [z, h, w] of [[-5.2, 11.4, 1.1], [5.4, 11.4, 1.1], [-11.5, 8.6, 1.0], [12.3, 8.6, 1.0]]) { const d = h > 9 ? 1.5 : 1.0; p.push(slab(d, h - deep, w, GREY, -d / 2, deep, z), extrude([[0, 0], [d, 0], [0, 1.1]], w, GREY2, [], 0, h, z, [0, PI, 0]), slab(d + 0.16, 0.3, w + 0.2, GREY2, -d / 2, 6.6, z)); }
  for (let i = 0; i < 3; i++) p.push(slab(1.2, 0.2 + (i ? 0 : 2), 7.6 - i, LIME3, -2.4 + i * 0.45, i * 0.17 - (i ? 0 : 2), 0));
  // lawn and path inside, outer aisle walls with pointed windows and buttresses
  const bays = [1.4, 10.8, 20.1, 29.4, 38.7, 48]; p.push(prism(quad(1.6, 48.5, -11.2, 12.6), -0.3, 0.05, '#7f8c5c'), prism(quad(1.6, 57, -1.6, 1.6), -0.2, 0.1, LIME3));
  for (const [z, s] of [[-11.6, -1], [12.4, 1]]) { const top = [[48, 11.6], [42, 11.2], [38, 11.9], [30, 11.3], [22, 11.8], [14, 11.2], [6, 11.7], [1, 11.1]];
    p.push(extrude([[1, deep - 4], [48, deep - 4], ...top], 1.2, GREY, bays.slice(0, 5).map((b, i) => pointed(0.85, 7.0, 2.2, 3.8, 4, (b + bays[i + 1]) / 2)), 0, 0, z), ...rubble(top, r, 16, (x, y, q, r) => slab(q * 1.6, q, 1.0, tone[floor(r() * 4)], x, y - q * 0.5, z)));
    for (let i = 1; i < 5; i++) p.push(slab(1.4, 9.6 - deep + 4, 1.5, GREY, bays[i], deep - 4, z + s * 1.2), slab(1.4, 1.3, 0.8, GREY2, bays[i], 9.6, z + s * 0.8));
  }
  // nave arcades with what is left of the wall over them
  for (const s of [1, -1]) { const z = cz + s * 5.3, top = [[48, 14.6], [44, 14.2], [39.5, 15], [36, 14.1], [30.5, 14.8], [26, 13.9], [21, 14.8], [16, 13.7], [11.5, 14.7], [6, 14.1], [1.4, 14.9]];
    p.push(extrude([[1.4, -0.5], ...bays.slice(0, 5).flatMap((b, i) => [...pointed((bays[i + 1] - b) / 2 - 0.75, 7.4, 4.2, -0.5, 4, (b + bays[i + 1]) / 2)].reverse()), [48, -0.5], ...top], 0.95, GREY, [], 0, 0, z), ...rubble(top, r, 26, (x, y, q, r) => slab(q * 1.7, q, 0.8, tone[floor(r() * 4)], x, y - q * 0.5, z)));
    for (const b of bays.slice(1, 5)) { p.push(cyl(0.72, 0.72, 7.2, GREY2, b, 0, z, 7, true), slab(1.9, 0.6, 1.9, GREY, b, 0, z), cyl(1.0, 0.72, 0.6, GREY, b, 6.9, z, 7)); for (const q of [-0.22, 0.22]) p.push(cyl(0.17, 0.17, 5, GREY2, b + q, 7.4, z - s * 0.55, 5, true)); p.push(slab(1.2, 0.35, 0.6, GREY2, b, 12.2, z - s * 0.6)); } }
  // the bare transverse ribs, free against the sky: two mouldings each, with stubs of the vault still sitting on the haunches
  const rib = (w, sp, h, t, d, c = GREY) => extrude(archBand(pointed(w, sp, h, sp - 0.4, 6), pointed(w - t, sp, h - t * 1.1, sp - 0.4, 6)), d, c);
  bays.slice(1).forEach((b, k) => { p.push(place(rib(5.35, 12.4, 8.6, 0.6, b > 45 ? 1.5 : 1.05), b, 0, cz, [0, W, 0]), place(rib(4.8, 12.4, 7.94, 0.42, 0.6, GREY2), b, 0, cz, [0, W, 0]));
    for (const s of [1, -1]) for (let i = 0; i < 5; i++) { const y = 13.2 + i * 0.62; p.push(slab(1.2 + r() * 0.7, 0.62, 1.0 - i * 0.12 + r() * 0.3, tone[floor(r() * 4)], b + (r() - 0.5) * 0.3, y, cz + s * (5.4 - i * 0.16))); }
    if (b < 45) for (const s of [1, -1]) p.push(place(rib(3.35, 7.6, 4.2, 0.6, 0.7), b, 0, cz + s * 8.7, [0, W, 0])); });
  // transept stubs with an arch left at each end, crossing arch
  for (const [z, s] of [[-19, -1], [17.7, 1]]) { p.push(extrude([[48, deep - 6], [57.4, deep - 6], [57.4, 14.4], [55, 15.0], [53, 14.1], [51, 14.6], [48, 13.9]], 1.2, GREY, [pointed(1.3, 9.0, 2.6, 4.2, 4, 52.7)], 0, 0, z), place(rib(4.7, 11.4, 6.6, 0.7, 1.0), 52.7, 0, z - s * 7.2)); for (const x of [48.4, 57]) p.push(slab(1.2, 14 - deep + 6, abs(z) - 11, GREY, x, deep - 6, z - s * (abs(z) - 11.5) / 2)); }
  p.push(extrude([...gateWall(-11.5, 11.5, -0.5, 14.6, pointed(4.3, 9, 5, -0.5, 6)).slice(0, -2), [11.5, 14.4], [7, 15.2], [2, 14.8], [-3, 15.3], [-8, 14.5], [-11.5, 15]], 1.3, GREY, [], 57.4, 0, cz, [0, W, 0]));
  // the tall apse with two rows of windows, a chapel with long lancets on each side of it and a lower one beyond; flat tops, string courses, footings that spread
  const fd = -20, ap = (rad, c, z = 0, n = 5) => [[57.6, -rad], ...Array.from({ length: n + 1 }, (_, i) => { const a = -PI / 2 + (i / n) * PI; return [c + rad * cos(a), rad * sin(a)]; }), [57.6, rad]].map(([x, q]) => [x, q + z]);
  const body = (o, top, belts, cap = GREY2) => p.push(moulded(o, [[0.7, fd], [0.6, -4.5], [0, -2.6], [0, -0.7], [0.2, -0.55], [0.2, -0.2], [0, -0.05], ...belts.flatMap((y) => [[0, y], [0.2, y + 0.15], [0.2, y + 0.4], [0, y + 0.55]]), [0, top - 0.9], [0.3, top - 0.6], [0.3, top - 0.05], [0.1, top]], GREY, { top: cap }));
  body(ap(5.4, 71), 15.4, [8.3]);
  for (let i = 0; i < 5; i++) { const a = -PI / 2 + ((i + 0.5) / 5) * PI, R = 5.4 * cos(PI / 10); p.push(...pw(1.5, 6.6, 71 + R * cos(a), 0.7, R * sin(a), PI / 2 - a), ...pw(1.1, 3.0, 71 + R * cos(a), 9.9, R * sin(a), PI / 2 - a, false)); }
  for (let i = 0; i < 6; i++) { const a = -PI / 2 + (i / 5) * PI, c = cos(a), s = sin(a); p.push(slab(1.2, 8.6 - fd, 0.85, GREY, 71 + 5.65 * c, fd, 5.65 * s, -a), slab(1.35, 0.25, 1.05, GREY2, 71 + 5.6 * c, 8.6, 5.6 * s, -a), slab(0.7, 5.4, 0.65, GREY, 71 + 5.45 * c, 8.8, 5.45 * s, -a)); }
  for (const z of [-8.3, 8.5]) { body(ap(2.75, 66.6, z, 4), 11.9, []); for (const a of [-0.39, 0.39]) p.push(...pw(0.85, 9.0, 66.6 + 2.54 * cos(a), 1.0, z + 2.54 * sin(a), PI / 2 - a)); for (const a of [-PI / 4, 0, PI / 4]) p.push(slab(0.7, 10.6 - fd, 0.55, GREY, 66.6 + 2.8 * cos(a), fd, z + 2.8 * sin(a), -a)); }
  for (const [z, rad] of [[-15.4, 4.2], [14.9, 3.4]]) { const c = 69.6 - rad; body(ap(rad, c, z, 4), 8.6, [], GREY3); for (const a of [-1.178, -0.39, 0.39, 1.178]) p.push(...pw(1.15, 5.6, c + rad * 0.924 * cos(a), 0.6, z + rad * 0.924 * sin(a), PI / 2 - a)); for (const a of [-PI / 4, 0, PI / 4]) p.push(slab(0.8, 7.4 - fd, 0.7, GREY, c + (rad + 0.05) * cos(a), fd, z + (rad + 0.05) * sin(a), -a)); }
  return weather(bake(A_CARMO, p), 0.13, 0.1, 4);
}
export const CARMO_COL = solid(A_CARMO, [23.5, 0.4, 25, 13.2, 17], [53, -0.5, 5, 19.2, 16], [67, 0, 10.5, 6.6, 18], [63.6, 0, 6.2, 19.2, 11]);

// ================================================================ 9. Chafariz do Carmo, the fountain pavilion on the square (w663319284)
// Frame: the four arches look along the axes, the piers stand on the diagonals.
const A_CHAF = 0.084, CH = '#cdc6b7', CH2 = '#b5ac9b';
export function chafariz() {
  const p = [], q = PI / 4;
  p.push(lathe([[3.5, -1.3], [3.5, 0.14], [3.46, 0.18], [2.98, 0.2]], CH2, 24), lathe([[2.98, 0.1], [2.98, 0.34], [2.94, 0.38], [0, 0.4]], CH, 24)); // two round steps
  // fountain block: eight sides, four basins with spouts, a small obelisk with dolphins
  const oct = (r) => circle(r, 8).map(([x, z]) => [x * cos(PI / 8) - z * sin(PI / 8), x * sin(PI / 8) + z * cos(PI / 8)]);
  p.push(moulded(oct(1.06), [[0.16, 0.38], [0.16, 0.75], [0, 0.85], [0, 2.35], [0.16, 2.48], [0.2, 2.7], [0, 2.82]], CH), lathe([[0.7, 2.8], [0.74, 3.0], [0.56, 3.08], [0.6, 3.25], [0.42, 3.7], [0.33, 4.2], [0.25, 4.62], [0.36, 4.7], [0.36, 4.78], [0.18, 4.86], [0.25, 5.0], [0.17, 5.14], [0, 5.2]], CH2, 8));
  for (let i = 0; i < 4; i++) { const a = i * 2 * q, s = sin(a), c = cos(a); p.push(lathe([[0.5, 0.38], [0.56, 0.5], [0.52, 0.72], [0.62, 0.82], [0.62, 0.95], [0.5, 0.97], [0.48, 0.86], [0, 0.86]], CH2, 10, 1.12 * s, 0, 1.12 * c), decal(circle(0.48, 8), '#5b6d6c', 0, 0, 0).rotateX(-PI / 2).translate(1.12 * s, 0.88, 1.12 * c), tube([1.0 * s, 1.62, 1.0 * c], [1.3 * s, 1.55, 1.3 * c], 0.045, '#7a5a3a', 5), slab(0.36, 0.36, 0.14, CH2, 1.02 * s, 1.44, 1.02 * c, a), limb([[0.62 * s, 3.12, 0.62 * c, 0.1], [0.74 * s, 3.3, 0.74 * c, 0.17], [0.5 * s, 3.65, 0.5 * c, 0.13], [0.36 * s, 4.1, 0.36 * c, 0.06]], CH2, 5)); }
  // four piers: moulded foot, shaft that sweeps out into a scroll, capital and a piece of cornice
  const shaft = [[-0.34, 1.3], [0.28, 1.3], [0.46, 1.38], [0.53, 1.58], [0.46, 1.8], [0.27, 2.1], [0.15, 2.6], [0.1, 3.3], [0.12, 4.7], [-0.34, 4.7]];
  for (let i = 0; i < 4; i++) { const a = q + i * 2 * q, R = 2.2, x = R * sin(a), z = R * cos(a), ry = a - PI / 2, on = (g, u, y, v = 0) => p.push(at(g, x + u * sin(a) + v * cos(a), y, z + u * cos(a) - v * sin(a), ry));
    for (const [w, y, h, c] of [[1.06, 0.34, 0.24, CH2], [0.92, 0.58, 0.5, CH], [1.0, 1.06, 0.1, CH2], [1.08, 1.16, 0.14, CH]]) on(slab(w, h, w, c), 0.03, y);
    on(extrude(shaft, 0.66, CH), 0, 0); on(extrude(shaft.slice(1, -1).concat([[-0.2, 4.7], [-0.2, 1.3]]).map(([u, y]) => [u + 0.05, y]), 0.3, CH2), 0, 0); on(extrude(circle(0.2, 9), 0.8, CH2), 0.3, 1.54);
    on(slab(0.62, 0.3, 0.78, CH2), -0.05, 4.1); on(slab(0.7, 0.14, 0.86, CH), 0, 4.66); on(slab(0.82, 0.2, 0.96, CH2), 0.02, 4.8); on(slab(0.96, 0.12, 1.08, CH), 0.04, 5.0); on(slab(1.1, 0.14, 1.2, CH2), 0.06, 5.12);
    p.push(lathe([[0.2, 5.24], [0.25, 5.34], [0.11, 5.48], [0.2, 5.62], [0.2, 5.76], [0.13, 5.84], [0.05, 6.75], [0.11, 6.82], [0.1, 6.94], [0, 7.02]], CH2, 6, x + 0.12 * sin(a), 0, z + 0.12 * cos(a))); }
  // four round arches with a curved cornice, cartouche with crown on each keystone
  for (let i = 0; i < 4; i++) { const a = i * 2 * q, on = (g, d, y = 0) => p.push(at(g, d * sin(a), y, d * cos(a), a));
    on(extrude(archBand(round_(1.62, 4.85, 4.7, 12), round_(1.2, 4.85, 4.7, 12)), 0.62, CH), 1.52); on(extrude(archBand(round_(1.5, 4.85, 4.7, 12), round_(1.32, 4.85, 4.7, 12)), 0.1, CH2), 1.86); on(extrude(archBand(round_(1.8, 4.95, 5.1, 12), round_(1.6, 4.95, 5.1, 12)), 0.92, CH2), 1.6); on(arms(1.25, CH, CH2), 1.95, 6.0); }
  // the small dome: four lobes that rise from the arches to the middle, stone below as well
  const B = 1.85, cap = (up, y0) => { const o = [], P = (s, t) => { const u = s * B, e = 5.2 + (B > abs(u) ? 0.86 * Math.sqrt(B * B - u * u) : 0), h = lerp(e, 7.42, sin((t * PI) / 2)); return [u * (1 - t), h + y0, B * (1 - t)]; };
    for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { const s0 = -1 + i / 4, s1 = s0 + 0.25, t0 = j / 4, t1 = t0 + 0.25, A = P(s0, t0), C = P(s1, t0), D = P(s1, t1), E = P(s0, t1); up ? o.push(...A, ...C, ...D, ...A, ...D, ...E) : o.push(...A, ...D, ...C, ...A, ...E, ...D); } return mesh(o, up ? CH : CH2); };
  for (let i = 0; i < 4; i++) p.push(at(cap(true, 0), 0, 0, 0, i * 2 * q), at(cap(false, -0.12), 0, 0, 0, i * 2 * q));
  p.push(lathe([[0.66, 7.2], [0.5, 7.4], [0.22, 7.48], [0.15, 7.68], [0.5, 7.96], [0.54, 8.08], [0.2, 8.12], [0.17, 8.2], [0.25, 8.34], [0.2, 8.54], [0.07, 8.72], [0, 8.76]], CH2, 8));
  return weather(bake(A_CHAF, p), 0.1, 0.12, 2.5);
}
export const CHAF_COL = solid(A_CHAF, ...[0, 1, 2, 3].map((i) => [0, 0, 3.1, 1.28, 0.4, (i * PI) / 4]), ...[1, -1].flatMap((a) => [1, -1].map((b) => [a * 1.56, b * 1.56, 0.5, 0.5, 6, PI / 4])));

// ================================================================ 12. Ponte 25 de Abril (far). Origin: middle of the main span, y = 0 is the river, +z runs south.
export const PONTE_AT = [-3491, 1983.6]; // between the ends 38.7010,-9.1790 (north) and 38.6790,-9.1745 (south)
const A_PONTE = 0.1588, RED = '#d2502a', RED2 = '#b04124', CONC = '#c9c4b8';
export function ponte() {
  const p = [], HT = 506.5, N = -1272, Z1 = 1201, road = 76, low = 65.5, W = 11.5, TOP = 190, side = 483;
  // cable height: main span, side spans, back stays
  const cable = (z) => { const a = abs(z); if (a <= HT) return 82 + (TOP - 4 - 82) * (a / HT) ** 2; const t = min(1, (a - HT) / side); return lerp(TOP - 4, road + 1, t) - 26 * 4 * t * (1 - t) * 0.5; };
  const bar = (a, b, r, c = RED) => limb([[...a, r], [...b, r]], c, 4);
  for (const s of [1, -1]) {
    const x = s * W, zs = []; for (let i = -10; i <= 10; i++) zs.push((i / 10) * HT);
    for (let i = 0; i < zs.length - 1; i++) p.push(bar([x, cable(zs[i]), zs[i]], [x, cable(zs[i + 1]), zs[i + 1]], 1.35));
    for (const d of [1, -1]) for (let i = 0; i < 4; i++) { const a = d * (HT + (i / 4) * side), b = d * (HT + ((i + 1) / 4) * side); p.push(bar([x, cable(a), a], [x, cable(b), b], 1.35)); }
    // hangers
    const hang = (z) => p.push(mesh(prismBar(x, z, road, cable(z), 0.75), RED));
    for (let i = -17; i <= 17; i++) hang((i / 18) * HT); for (const d of [1, -1]) for (let i = 1; i < 15; i++) hang(d * (HT + (i / 16) * side));
    // stiffening truss: chords and zig-zag web
    const L = Z1 - N, m = (Z1 + N) / 2; p.push(box(1.8, 2.6, L, RED, x, road - 2.2, m), box(1.8, 2.2, L, RED, x, low, m));
    const n = 132, st = (2 * (HT + side)) / n; for (let i = 0; i < n; i++) { const z = -(HT + side) + i * st; p.push(web(x, z, i % 2 ? road - 1 : low + 1, z + st, i % 2 ? low + 1 : road - 1, 0.85)); }
  }
  p.push(box(2 * W + 2, 0.8, Z1 - N, '#7d7a76', 0, road, (Z1 + N) / 2), box(2 * W - 2, 0.8, Z1 - N, RED2, 0, low, (Z1 + N) / 2));
  for (const d of [1, -1]) { // towers: two legs, cross-bracing above and below the deck, on concrete piers
    const z = d * HT, X = (y) => lerp(14.6, 12.2, y / TOP); p.push(slab(44, 16, 26, CONC, 0, -10, z), slab(38, 3, 20, CONC, 0, 6, z));
    for (const s of [1, -1]) p.push(rings([8.5, TOP].map((y) => UNIT.map(([a, b]) => [s * X(y) + a * lerp(2.6, 2.1, y / TOP), y, z + b * lerp(4.4, 3, y / TOP)])), RED, { smooth: false }), lid(quad(s * 12.2 - 2.1, s * 12.2 + 2.1, z - 3, z + 3), TOP, RED), slab(5, 3, 7.4, RED2, s * 12.2, TOP - 1, z));
    for (const y of [36, 62, 92, 124, 156, 184]) p.push(box(2 * X(y), y > 180 ? 5 : 3.2, 3.6, RED, 0, y - 1.6, z));
    for (const [a, b] of [[10, 36], [36, 62], [92, 124], [124, 156], [156, 184]]) for (const s of [1, -1]) p.push(bar([s * X(a), a, z], [-s * X(b), b, z], 1.5));
    // end piers of the side spans and the anchorages
    const e = d * (HT + side); p.push(slab(26, low + 14, 9, CONC, 0, -14, e), slab(30, 58, 40, CONC, 0, -14, e + d * 24));
  }
  // concrete viaduct on both banks
  for (let z = N + 12; z < -(HT + side) - 30; z += 66) for (const s of [1, -1]) p.push(rings([-14, low].map((y) => UNIT.map(([a, b]) => [s * 7.5 + a * (y > 0 ? 1.7 : 2.8), y, z + b * (y > 0 ? 1.7 : 2.8)])), CONC, { smooth: false }), s > 0 && box(24, 3, 4, CONC, 0, low - 3, z));
  for (let z = HT + side + 66; z < Z1; z += 60) p.push(slab(20, low + 14, 4, CONC, 0, -14, z));
  return bake(A_PONTE, p);
}
/** Square upright bar without ends (8 triangles), as a position list. */
function prismBar(x, z, y0, y1, r) { const c = [[-r, -r], [r, -r], [r, r], [-r, r]], o = []; for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4], P = (q, y) => [x + q[0], y, z + q[1]]; o.push(...P(a, y0), ...P(b, y1), ...P(b, y0), ...P(a, y0), ...P(a, y1), ...P(b, y1)); } return o; }
/** Flat diagonal of the truss, seen from both sides (4 triangles). */
function web(x, z0, y0, z1, y1, r) { const q = [x, y0, z0 - r, x, y0, z0 + r, x, y1, z1 + r, x, y0, z0 - r, x, y1, z1 + r, x, y1, z1 - r]; const g = mesh(q, RED); return merge(g, flip(g.clone())); }

// ================================================================ 13. Cristo Rei, Almada (far). y = 0 is the river; the hilltop is at 110 m. Looks north over the river to Lisbon.
export const CRISTO_AT = [-3031.3, 3213.7]; // 38.6786,-9.1714
const A_CRISTO = PI - 0.5, HILL = 110;
export function cristo() {
  const p = [], r = rng(5), n = 20, hill = (k, y, w) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * PI, q = k * (1 + (r() - 0.5) * w); return [q * 1.25 * cos(a), y + (r() - 0.5) * w * 14, q * sin(a)]; });
  p.push(rings([hill(330, -8, 0.16), hill(262, 38, 0.2), hill(190, 78, 0.16), hill(118, 103, 0.08), hill(62, HILL, 0)], '#727f57', { all: true }), lid(ccw(hill(62, 0, 0).map(([x, , z]) => [x, z])), HILL, '#8a9068'));
  const C = '#dcd7cb', C2 = '#c6c0b2', Y = HILL;
  p.push(slab(40, 7, 40, C2, 0, Y - 4, 0), slab(30, 3, 30, C, 0, Y + 3, 0));
  // four legs that lean together into one gate, tied at the top
  for (const sx of [1, -1]) for (const sz of [1, -1]) p.push(rings([[8.6, 3.1, Y + 6], [6.9, 2.7, Y + 40], [5.9, 2.5, Y + 70]].map(([d, h, y]) => UNIT.map(([a, b]) => [sx * d + a * h, y, sz * d + b * h])), C, { smooth: false }));
  for (const ry of [0, PI / 2]) for (const s of [1, -1]) p.push(place(extrude(gateWall(-6.4, 6.4, Y + 52, Y + 72, round_(3.35, Y + 62, Y + 52, 8)), 3.4, C), ry ? s * 6 : 0, 0, ry ? 0 : s * 6, [0, ry, 0]));
  p.push(box(17.6, 2, 17.6, C2, 0, Y + 70.5, 0), box(20, 1.4, 20, C, 0, Y + 72.5, 0), slab(20, 1.6, 0.5, C2, 0, Y + 73.9, 9.7), slab(20, 1.6, 0.5, C2, 0, Y + 73.9, -9.7), slab(0.5, 1.6, 20, C2, 9.7, Y + 73.9, 0), slab(0.5, 1.6, 20, C2, -9.7, Y + 73.9, 0), box(11, 5, 11, C, 0, Y + 73.9, 0), box(8.6, 3.4, 8.6, C2, 0, Y + 78.8, 0));
  // statue, 28 m, arms open
  const T = Y + 82, W = '#e9e5da', H = 28;
  p.push(place(merge(limb([[0, 0, 0, 0.15, 0.13, 0.1], [0, 0.15, 0, 0.132, 0.115, 0.12], [0, 0.4, 0, 0.115, 0.095, 0.1], [0, 0.58, 0, 0.108, 0.082, 0.05], [0, 0.72, 0.005, 0.118, 0.08, 0], [0, 0.79, 0, 0.115, 0.066, 0], [0, 0.83, 0, 0.06, 0.05, 0], [0, 0.88, 0, 0.036, 0.036, 0]], W, 16),
    ...[1, -1].map((s) => limb([[s * 0.05, 0.765, 0, 0.05, 0.05], [s * 0.2, 0.765, 0.01, 0.036, 0.045], [s * 0.36, 0.745, 0.03, 0.034, 0.066], [s * 0.405, 0.735, 0.035, 0.032, 0.076], [s * 0.41, 0.765, 0.035, 0.017, 0.02], [s * 0.49, 0.775, 0.05, 0.011, 0.024], [s * 0.515, 0.775, 0.055, 0.008, 0.012]], W, 8, { ref: [0, 0, 1] })),
    limb([[0, 0.05, -0.11, 0.15, 0.05, 0.12], [0, 0.4, -0.085, 0.13, 0.05, 0.12], [0, 0.78, -0.03, 0.11, 0.05, 0]], W, 12), sphere(0.055, W, 0, 0.935, 0.008, [0.88, 1.15, 1], 10, 7), limb([[0, 0.99, -0.01, 0.035], [0, 0.96, -0.025, 0.06, 0.05], [0, 0.88, -0.035, 0.062, 0.04], [0, 0.82, -0.04, 0.05, 0.03]], W, 8), limb([[0, 0.905, 0.045, 0.03, 0.02], [0, 0.865, 0.045, 0.018, 0.012]], W, 5)), 0, T, 0, [0, 0, 0], H));
  return bake(A_CRISTO, p);
}

