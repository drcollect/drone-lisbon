// Centro Cultural de Belém. Plan frame: x east along the avenue, z towards the river, zero at (-6260, 1346), turned by A. Blocks and heights follow the OSM parts.
// Every lane, stair and footpath of the map that crosses the site stays open; what spans it in the building hangs at 5 m or more.
import * as THREE from 'three';
import { merge, place } from '../kit.js';
import { slab, block, under, lid, quad, decal, rect, side, mesh, weather, bake, boxes, spot } from './townkit.js';

const A = 0.31, O = [112, -3.4]; // `at` lies on Praça do Império in front of the main entrance
export const CCB_AT = spot(-6260, 1346, A, O);
const ST = '#d3b9a0', ST2 = '#c5ab92', TER = '#c0af9a', DARK = '#3a3631', JAMB = '#b0967d', WHITE = '#efece5', GLASS = '#46545a';
const TONES = ['#d3b9a0', '#cfb59d', '#d8c0a6', '#cbb09a', '#d3b799', '#d6bda6'].map((c) => new THREE.Color(c)); // pinkish, sandy and greyish limestone
let seed = 1;
/** Rows of equal cuts along a wall of length L: [pitch, width, y0, y1, margin]. */
const row = (L, pitch, w, y0, y1, m = 2) => { const n = Math.max(1, Math.floor((L - 2 * m) / pitch)), s = (L - 2 * m) / n; return Array.from({ length: n }, (_, i) => { const x = -L / 2 + m + (i + 0.5) * s; return [x - w / 2, y0, x + w / 2, y1]; }); };
/** Rough limestone in courses, every block with its own hue, small square holes in rows; lean = how much the wall leans back per metre of height (above y = 0). */
function stone(w, y0, y1, holes, { cw = 4.8, ch = 1.2, d = 1, lean = 0, tone = 1, dots = [] } = {}) {
  const near = (l, v, t) => l.some((k) => Math.abs(k - v) < t), cut = (a, b, step, fix) => { const l = [a, b]; for (const v of fix) if (v > a && v < b && !near(l, v, 0.02)) l.push(v); const n = Math.max(1, Math.round((b - a) / step)); for (let i = 1; i < n; i++) { const v = a + ((b - a) * i) / n; if (!near(l, v, step * 0.36)) l.push(v); } return l.sort((p, q) => p - q); };
  const X = cut(-w / 2, w / 2, cw, holes.flatMap((h) => [h[0], h[2]])), Y = cut(y0, y1, ch, holes.flatMap((h) => [h[1], h[3]])), pos = [], col = []; let k = seed++ * 7919 + 5; const rnd = () => (k = (k * 16807 + 11) % 2147483647) / 2147483647;
  const P = (x, y) => { const i = lean * Math.max(0, y); return [x * (1 - (2 * i) / w), y, -i]; };
  for (let j = 0; j + 1 < Y.length; j++) { const rf = tone * (0.955 + 0.09 * rnd()); for (let i = 0; i + 1 < X.length; i++) { const cx = (X[i] + X[i + 1]) / 2, cy = (Y[j] + Y[j + 1]) / 2, c = TONES[(rnd() * 6) | 0], f = rf * (0.955 + 0.09 * rnd());
    if (holes.some((h) => cx > h[0] && cx < h[2] && cy > h[1] && cy < h[3])) continue; const A = P(X[i], Y[j]), B = P(X[i + 1], Y[j]), C = P(X[i + 1], Y[j + 1]), D = P(X[i], Y[j + 1]); pos.push(...A, ...B, ...C, ...A, ...C, ...D); for (let q = 0; q < 6; q++) col.push(c.r * f, c.g * f, c.b * f); } }
  const g = mesh(pos, ST); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); const out = [g];
  for (const h of holes) { const o = [[h[2], h[1]], [h[2], h[3]], [h[0], h[3]], [h[0], h[1]]], q = []; for (let i = 0; i < 4; i++) { const p = P(...o[i]), r = P(...o[(i + 1) % 4]), pd = [p[0], p[1], p[2] - d], rd = [r[0], r[1], r[2] - d]; q.push(...p, ...r, ...rd, ...p, ...rd, ...pd); } out.push(mesh(q, JAMB)); const [e, f, g_, h_] = o.map((v) => { const p = P(...v); return [p[0], p[1], p[2] - d]; }); out.push(mesh([...e, ...f, ...g_, ...e, ...g_, ...h_], DARK)); }
  const n = Math.floor((w - 3) / 6.5); for (const y of dots) for (let i = 0; i <= n; i++) { const x = (i - n / 2) * 6.5; if (y > y1 - 1 || y < y0 + 0.5 || holes.some((h) => x > h[0] - 0.4 && x < h[2] + 0.4 && y > h[1] - 0.5 && y < h[3] + 0.4)) continue; const p = P(x, y); out.push(decal(rect(0.42, 0.42), '#4c4137', p[0], y, p[2] + 0.03)); }
  return merge(out);
}
/** Long strip of square windows in white frames, x0..x1 along the wall, foot at y, n rows of height h. */
function grid(x0, x1, y, h = 3, n = 1) {
  const L = x1 - x0, m = Math.max(1, Math.round(L / h)), s = L / m, p = [slab(L, h * n, 0.24, WHITE, (x0 + x1) / 2, y, 0.06)], e = 0.24, b = 0.07;
  for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const x = x0 + i * s, v = y + j * h, w = s / 2 - e - b, k = h / 2 - e - b; for (const u of [x + e, x + s / 2 + b]) for (const t of [v + e, v + h / 2 + b]) p.push(decal([[u, t], [u + w, t], [u + w, t + k], [u, t + k]], GLASS, 0, 0, 0.2)); }
  return merge(p);
}
/** Stone block; cuts = { s: [[x0,y0,x1,y1], ...], ... }; grids = { e: [[x0, x1, y, h, rows], ...] }; skip = sides that nobody sees; lean = batter per metre. */
function vol(x0, x1, z0, z1, y0, y1, cuts = {}, { skip = '', d = 1.1, soffit = false, coping = true, grids = {}, lean = 0, dots = [3.4, 6.4, 9.4, 12.4], tone = 0.95 + ((seed * 37) % 11) / 100 } = {}) {
  const i = lean * Math.max(0, y1), a0 = x0 + i, a1 = x1 - i, b0 = z0 + i, b1 = z1 - i, p = [lid(quad(a0, a1, b0, b1), y1 - (coping ? 0.7 : 0), TER)];
  for (const s of 'snew') { if (skip.includes(s)) continue; const L = s === 's' || s === 'n' ? x1 - x0 : z1 - z0, g = grids[s] ?? []; p.push(side(merge(stone(L, y0, y1, cuts[s] ?? [], { d, lean, tone, dots: dots.filter((y) => !g.some((q) => y > q[2] - 0.7 && y < q[2] + (q[3] ?? 3) * (q[4] ?? 1) + 0.3)) }), ...g.map((q) => grid(...q))), s, x0, x1, z0, z1)); }
  if (coping) { const t = 0.55; for (const [a, b, c, e] of [[a0, a1, b0, b0 + t], [a0, a1, b1 - t, b1], [a0, a0 + t, b0, b1], [a1 - t, a1, b0, b1]]) p.push(block(a + 0.02, b - 0.02, y1 - 0.75, y1 + 0.06, c + 0.02, e - 0.02, ST2)); }
  if (soffit) p.push(under(x0, x1, z0, z1, y0, '#a8937b'));
  return merge(p);
}
function pavilion(x0, x1, z0, z1, h, y0 = -3) { // open stone canopy with a pyramid roof
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0, p = [slab(w, 1.0, d, ST, cx, h - 2.6, cz), under(x0, x1, z0, z1, h - 2.6, '#a8937b')], t = h - 1.6, e = 0.3;
  p.push(mesh([[x0, z1, x1, z1], [x1, z1, x1, z0], [x1, z0, x0, z0], [x0, z0, x0, z1]].flatMap(([a, b, c, f]) => [a, t, b, c, t, f, cx, h + 1.2, cz]), ST2));
  for (const a of [1, -1]) for (const b of [1, -1]) p.push(slab(1.1, h - 2.6 - y0, 1.1, ST, cx + a * (w / 2 - 0.55), y0, cz + b * (d / 2 - 0.55))); return merge(p);
}
export function ccb() {
  // The ground is not flat: 0 at the square, +3 along the east lane, -1 in the middle lane, +4.4 on the lane west of the theatres, +5 on the north garden, up to +8 on the olive garden.
  // Doors, windows and what spans a lane are set to the ground in front of each wall. The walls are nearly blank; the daylight comes through white window grids along the tops.
  seed = 1; const p = [], sq = (L, y, pitch = 9, w = 1.2) => row(L, pitch, w, y, y + w), D = -4, sh = (d) => ([a, b, c, e]) => [a + d, b, c + d, e];
  // --- module 1, conference centre: north part, the grid runs round the corner to the square
  p.push(vol(39.7, 89.5, -85.4, -60, D, 13.7, { n: [[0, 6.2, 2.4, 8.6], [6, 1.4, 11, 4], [13, 1.4, 21, 4]], e: [[-9, 2.4, 9, 4.4]], w: sq(25.4, 5.6) }, { skip: 's', grids: { e: [[-12.6, 12.6, 10.2, 3.1]], n: [[-24.8, -15.6, 10.2, 3.1], [8, 20.6, 5.5, 2.5]] } }));
  p.push(vol(39.7, 89.5, -60, -10.3, D, 14, { e: row(34, 5.6, 3, 3.8, 6.2, 1).map(sh(7)), s: [[-22, 1.4, -12, 4.4], [-6, 1.4, -2, 4.4], [2, 1.4, 12, 4.4]], w: sq(49, 6.2) }, { d: 1.4, skip: 'n', grids: { e: [[-12.2, 24.7, 10.2, 3.1], [-4, 14, 6.9, 2.3]], s: [[-24.4, 1.4, 9.8, 3]] } }));
  p.push(vol(89.5, 96.8, -22.7, -10.3, 7.6, 14, {}, { skip: 'w', soffit: true, dots: [], grids: { e: [[-6.1, 6.1, 8, 2.75, 2]], n: [[-3.5, 3.5, 8, 2.75, 2]], s: [[-3.5, 3.5, 8, 2.75, 2]] } }), slab(1.1, 11.7, 1.6, ST, 96.2, D, -21.9), slab(1.1, 11.7, 1.6, ST, 96.2, D, -11.1));
  // the gate over the walk from the square
  p.push(vol(66.6, 96.8, -10.3, 3.6, 6.4, 12.6, {}, { skip: 'ns', soffit: true, dots: [], grids: { e: [[-6.8, 6.8, 6.9, 2.6, 2]], w: [[-6.8, 6.8, 6.9, 2.6, 2]] } }));
  // south part, stepping down to the avenue
  p.push(vol(39.8, 89.8, 3.6, 45.8, D, 11.4, { e: row(28, 5.4, 3, 3.5, 5.9, 1).map(sh(-5.5)), n: [[-20, 1.4, -8, 4.4], [-2, 1.4, 2, 4.4]], w: sq(42, 5.2) }, { d: 1.4, grids: { e: [[-20.9, 8.7, 7.9, 3]], s: [[-24.7, 24.7, 7.9, 3]], w: [[-20.6, 6, 7.9, 3]] } }));
  p.push(vol(89.8, 96.8, 3.6, 15.8, 7.2, 11.4, {}, { skip: 'w', soffit: true, dots: [], grids: { e: [[-6, 6, 7.9, 3]], s: [[-3.4, 3.4, 7.9, 3]], n: [[-3.4, 3.4, 7.9, 3]] } }), slab(1.1, 11.3, 1.6, ST, 96.2, D, 4.4), slab(1.1, 11.3, 1.6, ST, 96.2, D, 15));
  p.push(vol(39.9, 87.7, 45.8, 78.6, D, 7.2, { s: row(47.8, 7.8, 3, 0.8, 4.4), e: row(32, 5.4, 3, 2.7, 5.4), w: sq(32, 3) }, { skip: 'n', d: 1.6 }), pavilion(87.7, 96.9, 69.1, 78.6, 7));
  // --- bridges over the lane between modules 1 and 2
  p.push(vol(34.4, 39.7, -22.6, -14.3, 5.6, 12, { n: [[-1.4, 7, 1.4, 10]], s: [[-1.4, 7, 1.4, 10]] }, { skip: 'ew', soffit: true }), vol(34.5, 39.8, 7.4, 15.9, 5.6, 11, { n: [[-1.4, 7, 1.4, 9.4]], s: [[-1.4, 7, 1.4, 9.4]] }, { skip: 'ew', soffit: true }));
  // --- module 2, the theatres: the stage tower stands like a keep over a base with deep upright slots
  p.push(vol(-0.7, 34.4, -85.4, -10.4, D, 14, { w: [...row(48, 6.4, 3, 5.4, 12, 8), ...sq(75, 9.6).filter((h) => h[2] < -17 || h[0] > 17)], e: row(48, 6.4, 3, 0.8, 11, 8), n: [[-14, 1.4, -4, 5], [8, 7, 10, 9]], s: [[-14, 5.4, -6, 8], [3, 3.2, 8, 6.2]] }, { d: 2.4, grids: { s: [[-17, 17, 10.2, 3]] } }));
  { const top = [16.4, 19.4, 22.4, 25.2], up = (x0, x1, z0, z1, h, cuts, o = {}) => p.push(vol(x0, x1, z0, z1, 13, h, cuts, { dots: top, d: 1.8, ...o })); // walls that lean back, a deep cut in the middle, battlements
    up(4.2, 29.4, -79.6, -60.4, 28, { n: [[-9.4, 14, -7.4, 21]] }, { lean: 0.035 }); up(5.6, 28, -60.6, -57.4, 23.6, {}, { skip: 'ns' }); up(4.2, 29.4, -57.6, -33.6, 26.6, { e: [[-6, 15, -4.4, 22]], w: [[4.4, 15, 6, 22]] }, { lean: 0.035 });
    up(28.4, 33.2, -73, -44, 21.6, { e: [[-9, 14.6, -7.6, 19], [-1, 14.6, 0.4, 19]] }, { skip: 'w', lean: 0.02 }); up(0.6, 5.2, -70, -48, 18.4, { w: [[2, 14.4, 3.4, 17]] }, { skip: 'e', lean: 0.02 });
    for (const [x0, x1, z0, z1, y] of [[5.3, 28.3, -78.5, -61.5, 28], [5.3, 28.3, -56.5, -34.7, 26.6]]) for (let i = 0; i < 8; i++) { const x = x0 + 0.8 + (i * (x1 - x0 - 1.6)) / 7, z = z0 + 0.8 + (i * (z1 - z0 - 1.6)) / 7; p.push(slab(1, 0.55, 0.4, ST, x, y, z0 + 0.1), slab(1, 0.55, 0.4, ST, x, y, z1 - 0.1), slab(0.4, 0.55, 1, ST, x0 + 0.1, y, z), slab(0.4, 0.55, 1, ST, x1 - 0.1, y, z)); } }
  p.push(vol(5.2, 28.6, -33.6, -14.4, 13.2, 17, { s: [[-9, 14.4, 9, 15.9]] }, { skip: 'n' }));
  p.push(vol(-0.6, 34.5, 3.6, 45.9, D, 12.6, { w: row(42, 8, 3, 5.2, 8), e: row(26, 6, 3, 0.8, 3.8).map(sh(-8)), n: [[-12, 3, -3, 6]] }, { d: 1.6, grids: { w: [[-20.6, 20.6, 9.1, 3]], e: [[-20.6, 8, 9.1, 3]], s: [[-17, 17, 9.1, 3]], n: [[-17, 6, 9.1, 3]] } }));
  p.push(vol(-0.6, 34.6, 45.9, 78.6, D, 7.4, { s: row(35.2, 7.8, 3, 0.8, 4.4), w: sq(32, 4.2), e: sq(32, 3) }, { skip: 'n', d: 1.6 }), vol(23.4, 28.6, -10.4, 3.6, 6.9, 12, { e: [[-4.5, 8.2, 4.5, 10.4]], w: [[-4.5, 8.2, 4.5, 10.4]] }, { skip: 'ns', soffit: true }));
  // --- module 3, the museum: four wings round a deep court
  p.push(vol(-92.5, -6.1, -60, -45, D, 11.6, { n: row(86, 14, 3.4, 4.6, 7), e: [[-4, 3, 4, 6.6]], w: sq(15, 6) }, { skip: 's', grids: { n: [[-42.6, 42.6, 8.1, 3]], e: [[-7, 7, 8.1, 3]] } }), vol(-92.4, -23.7, -45, -29, D, 16, { s: [...row(68, 8.4, 5, 1.8, 5.6), ...sq(68, 8.6)] }, { skip: 'ew', grids: { n: [[-33, 33, 12.5, 3]] } }));
  p.push(vol(-108.3, -92.3, -45, -12.5, D, 16, { w: sq(32, 8.2), n: [[-5, 5, 5, 6.6]], e: [[-8, 2.6, -2, 6.4], [0, 2.6, 6, 6.4]], s: [[-5, 9, 5, 11]] }, { grids: { w: [[-15.6, 15.6, 12.5, 3]], n: [[-7.6, 7.6, 12.5, 3]] } }), vol(-108.2, -92.3, -12.5, -2.5, 7.4, 16, { w: [[-3.6, 9.2, 3.6, 13]], e: [[-3.6, 9.2, 3.6, 13]] }, { skip: 'ns', soffit: true }), vol(-108.2, -92.3, -2.5, 31.2, D, 16, { w: sq(33, 8.2), e: [[-15, 5.4, -9, 8.8], [-6, 5.4, 0, 8.8]] }, { grids: { w: [[-16.4, 16.4, 12.5, 3]], s: [[-7.6, 7.6, 12.6, 2.9]] } }));
  p.push(vol(-92.3, -23.7, 15, 31.2, D, 16, { n: row(68, 8.4, 5, 7, 10), s: [] }, { skip: 'ew', grids: { s: [[-33, 33, 12.7, 2.8]] } }), vol(-100.9, -6, 31.2, 46, D, 12.6, { e: [[-4, 4, 4, 7.4]], w: sq(15, 5), s: row(94, 15, 3, 4, 6.4, 6) }, { skip: 'n', d: 1.6, grids: { s: [[-47, 47, 9.1, 3]], e: [[-7, 7, 9.1, 3]], w: [[-7, 7, 9.1, 3]] } }));
  p.push(vol(-23.7, -6.1, -45, -14.5, D, 17, { e: sq(30, 8), s: [[-6, 5, -1, 8.4]] }, { grids: { e: [[-15, 15, 13.4, 3]], n: [[-8.4, 8.4, 13.4, 3]] } }), vol(-23.7, -6.1, -14.5, 7.6, 9.2, 17, { e: [[-8.5, 10.8, 8.5, 14.8]], w: [[-8.5, 10.8, 8.5, 14.8]] }, { skip: 'ns', soffit: true, d: 2 }), vol(-23.7, -6.1, 7.6, 31.2, D, 17, { e: sq(23, 8), n: [[1, 5.4, 6, 8.6]] }, { grids: { e: [[-11.4, 11.4, 13.4, 3]], s: [[-8.4, 8.4, 13.4, 3]] } }));
  p.push(vol(-20.5, -10, -30, 20, 16.3, 19.8, {}, { grids: { e: [[-24.6, 24.6, 16.8, 2.4]], w: [[-24.6, 24.6, 16.8, 2.4]] }, dots: [] })); for (const z of [-13.6, 6.7]) for (const x of [-21, -8.8]) p.push(slab(1.3, 13.2, 1.3, ST, x, D, z));
  // rooflights
  for (let i = 0; i < 9; i++) { p.push(slab(4.6, 1.1, 5.5, '#bfc4c2', -88 + i * 7.4, 15.3, -37), slab(4.6, 1.1, 5.5, '#bfc4c2', -88 + i * 7.4, 15.3, 23)); } for (let i = 0; i < 6; i++) p.push(slab(4.8, 1.2, 14, '#bfc4c2', 46 + i * 7.6, 13.3, -36), slab(4.4, 1, 10, '#bfc4c2', 46 + i * 7.6, 10.7, 26));
  // pavilion to the north street, the long basins of the garden to the south
  p.push(pavilion(-15.5, -6.1, -100.9, -91.4, 11));
  for (const [a, b, y] of [[-103.3, -74.8, 1.35], [-70.7, -45, 2.5], [-40.7, -12.6, 2.1]]) p.push(block(a, b, -1.5, y, 70.7, 71, ST2), block(a, b, -1.5, y, 72.8, 73.1, ST2), block(a, a + 0.3, -1.5, y, 70.7, 73.1, ST2), block(b - 0.3, b, -1.5, y, 70.7, 73.1, ST2), lid(quad(a, b, 70.8, 73), y - 0.15, '#5d8f95'));
  return weather(bake(A, O, p), 0.08, 0.14, 3);
}
export const CCB_COL = boxes(A, O, [[39.7, 89.5, -85.4, -10.3, 14], [39.8, 89.8, 3.6, 45.8, 11], [39.9, 87.7, 45.8, 78.6, 7], [95.7, 96.8, -22.7, -21.1, 7.6], [95.7, 96.8, -11.9, -10.3, 7.6], [95.7, 96.8, 3.6, 5.2, 7.2], [95.7, 96.8, 14.2, 15.8, 7.2],
  [-0.7, 34.4, -85.4, -10.4, 14], [-0.6, 34.5, 3.6, 78.6, 12], [-92.5, -6.1, -60, -29, 16], [-108.3, -92.3, -45, -12.5, 16], [-108.3, -92.3, -2.5, 31.2, 16], [-100.9, -6, 15, 46, 16], [-23.7, -6.1, -29, -14.5, 17], [-23.7, -6.1, 7.6, 15, 17],
  ...[[87.7, 69.1], [95.8, 69.1], [87.7, 77.5], [95.8, 77.5], [-15.5, -100.9], [-7.2, -100.9], [-15.5, -92.5], [-7.2, -92.5]].map(([x, z]) => [x, x + 1.1, z, z + 1.1, z < -50 ? 8 : 5])]);
