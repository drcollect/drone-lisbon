// Padrão dos Descobrimentos (w152327819 with the slab w259346570). Local frame: +z runs to the river (the bow), -z is the land side with the stairs.
import { THREE, box, cyl, sphere, tube, lathe, extrude, merge, place, mesh, ccw, offset, lid, rings, prism, limb, at, slab, decal, rect, weather, bake, solid, figure, HANG, masonry, quads, rng, lerp, clamp, flip, mirrorX } from './river_lib.js';
const PI = Math.PI, { sin, cos, max, min, abs } = Math;
export const PADRAO_AT = { x: -6014.6, z: 1547.9 }; const A = 0.2405;
const PAL = ['#cdb693', '#c8b08c', '#d2bc9b', '#c4aa86', '#ccb594'], S1 = '#d8c3a2', S2 = '#bfa886', S3 = '#937d5d', DARK = '#38312a', FIG = ['#cfb891', '#c4ab83', '#d7c29f', '#b99f78'];
const HW = (z) => (z < 0 ? 10 : z < 14 ? lerp(10, 6.7, z / 14) : lerp(6.7, 1.7, clamp((z - 14) / 10.4, 0, 1))); // half width of the ship at height of the ramp
const D0 = 3.2, DECK = (z) => (z < -6 ? D0 : lerp(D0, 11.7, (z + 6) / 30.4)); // the rising line the figures stand on: flat at the land side, then straight up to the bow

/**
 * The billowing sails on the flanks. Seen from the side each one is a quarter round (centre [cz, cy], radius R) that comes down plumb on the river side; the three lie on
 * top of each other like fish scales, the innermost reaches furthest to the river. x = outer face (half thickness of the monument) at the top and at the foot.
 */
const SAIL = [{ cz: 1.6, cy: 21.8, R: 15.6, x: [2.75, 3.1], back: 1.9, f: 0.82 }, { cz: -1, cy: 22, R: 14, x: [3.9, 4.6], back: 2.5, f: 0.91 }, { cz: -5, cy: 22.6, R: 11.7, x: [5.5, 7.6], back: 1.9, f: 1, lip: true }];
// land edge of the outermost sail [y, z]: a lip that hangs over at the top, a deep curl under it, then the long sweep out to the stairs
const CURL = [[2.4, -17.4], [4, -16.6], [6, -15.3], [9, -13.2], [12, -11.2], [15, -9.5], [18, -8.1], [21, -7], [23.6, -6.5], [26, -6.5], [27.8, -7], [29.2, -8.1], [30, -9.5], [30.4, -11.2], [33.4, -11.4], [34.4, -10.4]];
const along = (T, y) => { let i = 0; while (i < T.length - 2 && y > T[i + 1][0]) i++; const [a, u] = T[i], [b, v] = T[i + 1]; return lerp(u, v, clamp((y - a) / (b - a), 0, 1)); };
/** Smooth skin through a grid of points (rows bottom to top, each left to right seen from outside); every stone has its own shade. */
const RIM = (z) => DECK(z) + 0.6 * clamp((z + 6) / 5, 0, 1); // the ship's wall ends a little above the feet of the crowd
function skin(rows, r, s, f = 1) {
  const n = rows[0].length, ix = [], col = [], c = new THREE.Color(); for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < n; i++) { const a = j * n + i, q = [a, a + 1, a + n + 1, a, a + n + 1, a + n]; if (s < 0) q.reverse(); ix.push(...q); c.set(PAL[(r() * 5) | 0]).multiplyScalar(f); for (let k = 0; k < 6; k++) col.push(c.r, c.g, c.b); }
  const g = mesh(rows.flat(2), S1, ix); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
function sail(s, { cz, cy, R, x: [xt, xb], back, lip, f }, r, over) { // over = the sail that lies on top of this one
  const edge = (q, y) => (y > q.cy ? q.cz + sqrt_(q.R * q.R - (y - q.cy) ** 2) : q.cz + q.R);
  const ys = lip ? [2.4, 4, 6, 7.5, 9, 10.5, 12, 13.5, 15, 16.5, 18, 19.5, 21, 22.3, 23.6, 24.8, 26, 27, 27.8, 28.6, 29.2, 29.7, 30, 30.4, 31.2, 32, 32.7, 33.3, 33.7, 34, 34.2, 34.3] : [3, 6, 9, 12, 14, 16, 18, 20, 22, ...[8, 16, 24, 31, 38, 45, 52, 59, 66, 73, 80, 86, 90].map((d) => cy + R * sin((d * PI) / 180))];
  const face = [], river = [], land = [], N = lip ? 13 : 7;
  for (const y of ys) {
    const zr = y > cy ? cz + sqrt_(R * R - (y - cy) ** 2) : cz + R + 0.35 * ((cy - y) / cy) ** 2, zl = lip ? along(CURL, y) : edge(over, y) - 0.4, v = clamp(y / 34, 0, 1), row = [];
    const X = (z) => { let x = lerp(xb, xt, 1 - (1 - v) ** 2.2); const d = y > cy ? R - Math.hypot(max(0, z - cz), y - cy) : zr - z; // rounded shoulder: the face turns in towards the edge
      if (lip) { x += 0.5 * sin(clamp((y - 20) / 14, 0, 1) * PI); const f = clamp((15 - y) / 13, 0, 1) * clamp(1 - (z - zl) / 7, 0, 1); x += f * (0.7 + 0.34 * sin((z - zl) * 2.6)); }
      x = back + (x - back) * (0.52 + 0.48 * Math.sqrt(1 - (1 - clamp(d / 1.9, 0, 1)) ** 2)); return lip ? min(x, HW(z) - 2.35) : x; };
    for (let i = 0; i <= N; i++) { const k = i / N, z = lerp(zl, zr, i === N ? 1 : i === N - 1 ? max(1 - 0.35 / (zr - zl), k) : k * (1 + 0.6 / (zr - zl)) * (1 - 0.4 / N)); row.push([s * X(z), y, z]); }
    face.push(row); river.push([row[N], [s * back, y, zr]]); if (lip) land.push([[s * (zl < -10 ? 2.72 : 1.9), y, zl], row[0]]);
  }
  const fc = skin(face.map((q) => [...q].reverse()), r, s, f);
  if (over) { const P = fc.attributes.position.array, c = fc.attributes.color.array; for (let i = 0; i < P.length; i += 3) { const y = P[i + 1], z = P[i + 2], d = y > over.cy ? Math.hypot(max(0, z - over.cz), y - over.cy) - over.R : z - over.cz - over.R, k = lerp(0.6, 1, clamp(d / 2.4, 0, 1) ** 0.7); c[i] *= k; c[i + 1] *= k * 0.99; c[i + 2] *= k * 0.96; } } // shade where the next sail lies on it
  const out = [fc, skin(river.map((q) => [q[1], q[0]]), r, s, f * 0.78)];
  if (lip) { out.push(skin(land.map((q) => [q[1], q[0]]), r, s, 0.8)); const Q = [], C = []; for (let j = 0; j + 1 < land.length; j++) { const a = land[j][0], b = land[j + 1][0]; if (min(a[2], b[2]) > -10) continue; const q = [a, b, [b[0], b[1], -9.9], [a[0], a[1], -9.9]], e = [[a[0], a[1], -9.9], [b[0], b[1], -9.9], [s * 1.9, b[1], -9.9], [s * 1.9, a[1], -9.9]]; Q.push(s > 0 ? q.reverse() : q, s > 0 ? e.reverse() : e); C.push(PAL[j % 5], S3); } out.push(quads(Q, C)); }
  return merge(out);
}
const sqrt_ = (v) => Math.sqrt(max(0, v));
// arms in units of the height (see figure() in river_lib.js); front of the figure is +z
const UP = [[0.15, 0.74, 0.05, 0.034], [0.17, 0.86, 0.1, 0.028], [0.15, 0.98, 0.12, 0.02]], FWD = [[0.14, 0.68, 0.06, 0.034], [0.13, 0.62, 0.16, 0.028], [0.08, 0.66, 0.25, 0.022]], CHEST = [[0.15, 0.66, 0.03, 0.036], [0.13, 0.56, 0.1, 0.03], [0.02, 0.6, 0.13, 0.022]], PRAY = [[0.14, 0.66, 0.05, 0.036], [0.1, 0.62, 0.14, 0.03], [0.015, 0.74, 0.17, 0.022]], HIP = [[0.16, 0.66, 0, 0.036], [0.2, 0.58, 0.02, 0.03], [0.12, 0.5, 0.05, 0.022]];
const neg = (a) => a.map(([x, ...r]) => [-x, ...r]);
/** One of the people on the ramp, h metres tall, facing +z. */
function person(k, h, c) {
  const x = [], K = k % 16, o = { seg: 8, head: 6, hair: false, folds: 0.13 };
  const hat = (w) => x.push(lathe([[0.045, 0.972], [w, 0.965], [w * 1.02, 0.98], [0.056, 0.985], [0.05, 1.03], [0, 1.045]], c, 8)), cap = () => x.push(sphere(0.066, c, 0, 0.965, -0.008, [1, 0.8, 1.05], 7, 4)), beard = () => x.push(sphere(0.04, c, 0, 0.895, 0.035, [0.8, 1.4, 0.8], 5, 4));
  const A_ = [[FWD, neg(HANG)], [CHEST, neg(CHEST)], [UP, neg(HIP)], [PRAY, neg(PRAY)], [HANG, neg(FWD)], [CHEST, neg(UP)], [HIP, neg(FWD)], [FWD, neg(FWD)]][K % 8]; o.armL = A_[0]; o.armR = A_[1];
  o.cloak = K % 3 !== 1; o.legs = [2, 6, 7, 10, 13].includes(K);
  if (K % 4 === 0) hat(0.074); else if (K % 4 === 1) cap(); else if (K % 4 === 2) { cap(); beard(); } else beard();
  if (K === 0 || K === 9) x.push(tube([0.08, 0, 0.27], [0.08, 1.22, 0.25], 0.02, c, 5), slab(0.26, 0.05, 0.05, c, 0.08, 1.08, 0.255)); // stone cross of the navigators
  if (K === 2) x.push(tube([0.15, 0.1, 0.13], [0.15, 1.3, 0.13], 0.012, c, 5), extrude([[0.15, 0.95], [0.4, 0.9], [0.42, 1.22], [0.15, 1.27]], 0.02, c, [], 0, 0, 0.13)); // banner
  if (K === 7 || K === 12) x.push(sphere(0.075, c, 0, 0.68, 0.25, [1, 1, 1], 8, 6)); // globe
  if (K === 5) x.push(tube([-0.15, 0.25, 0.14], [-0.15, 1.12, 0.12], 0.012, c, 5), slab(0.14, 0.03, 0.03, c, -0.15, 0.93, 0.12)); // sword held up
  if (K === 14 || K === 4) x.push(place(slab(0.17, 0.22, 0.03, c), -0.04, 0.58, 0.22, [-0.5, 0, 0])); // open book or chart
  o.extra = x; const g = figure(1, c, o);
  if ([3, 11].includes(K)) { place(g, 0, 0, 0, [0, 0, 0], [1.12, 0.84, 1.12]); g.translate(0, 0, 0); } // kneeling, broader at the foot
  return place(g, 0, 0, 0, [0, 0, 0], [h * 1.45, h, h * 1.45]); // heavy, block-like people that touch each other
}
function henry() { // the prince at the bow with a small caravel in his hands
  const c = FIG[2], g = figure(9.2, c, { seg: 14, head: 10, hair: false, folds: 0.13, cloak: true, armL: FWD, armR: neg(CHEST), extra: [lathe([[0.05, 0.99], [0.13, 0.985], [0.135, 1.0], [0.062, 0.995], [0.06, 1.045], [0.03, 1.06], [0, 1.062]], c, 10), limb([[-0.09, 1.02, -0.02, 0.03], [-0.13, 0.93, -0.03, 0.028], [-0.12, 0.82, -0.03, 0.02]], c, 5)] });
  const ship = merge(limb([[0, 0.35, -0.95, 0.16, 0.2], [0, 0.18, -0.6, 0.3, 0.28], [0, 0.12, 0.1, 0.33, 0.27], [0, 0.22, 0.7, 0.2, 0.22], [0, 0.42, 1.1, 0.04, 0.06]], c, 8), slab(0.5, 0.28, 0.5, c, 0, 0.35, -0.7), ...[[-0.45, 1.5], [0.25, 1.9]].map(([z, h]) => tube([0, 0.2, z], [0, 0.2 + h, z], 0.035, c, 5)), ...[[-0.45, 1.3, 0.75], [0.25, 1.6, 0.95]].map(([z, h, w]) => limb([[0, 0.55, z + 0.05, w * 0.5, 0.05], [0, 0.55 + (h - 0.4) * 0.5, z + 0.26, w * 0.52, 0.06], [0, h + 0.2, z + 0.08, w * 0.4, 0.05]], c, 6)));
  return merge(place(g, 0, 0, 0, [0, 0, 0], [1.25, 1, 1.25]), place(ship, 0.35, 5.6, 2.3, [0, 0, 0], 1.15));
}
/** Bends a person forward (they press on to the bow) and darkens the folds near the feet, so that the crowd reads as one mass with deep shade. */
function lean(g, h, i) {
  const p = g.attributes.position.array, c = g.attributes.color.array, k = [0.1, 0.2, 0.04, 0.26, 0.13][i % 5];
  for (let j = 0; j < p.length; j += 3) { const t = clamp(p[j + 1] / h, 0, 1), f = 0.62 + 0.42 * t; if (t > 0.865 && Math.abs(p[j]) < 0.13 * h) { p[j] *= 0.76; p[j + 2] *= 0.8; } // heads keep their shape
    p[j + 2] += k * h * t * t; c[j] *= f; c[j + 1] *= f; c[j + 2] *= f; } return g;
}
/** Carved arms high on the flank, face +z: two big panels in steps, one with five shields, one with towers. */
function relief() {
  const sh = (x, y, k, z, c = S1) => extrude([[0, -0.62 * k], [0.42 * k, -0.3 * k], [0.46 * k, 0.5 * k], [-0.46 * k, 0.5 * k], [-0.42 * k, -0.3 * k]], 0.26, c, [], x, y, z), P = (x, y, w, h, d, c) => slab(w, h, d, c, x, y, d / 2), p = [];
  p.push(P(-2.3, 1.2, 4.3, 4.1, 0.3, '#b09a78'), P(-2.3, 0.75, 4.7, 0.42, 0.62, S1), P(-3.1, 5.3, 2.7, 0.7, 0.34, '#b09a78'), P(2.5, -1.3, 4.6, 4.4, 0.3, '#b09a78'), P(2.5, -1.8, 5, 0.46, 0.62, S1), P(3.3, 3.1, 3, 0.7, 0.34, '#b09a78'), P(0.2, 2.2, 1.6, 1.1, 0.5, S1));
  for (const [x, y] of [[0, 1.15], [0, 0], [0, -1.15], [-1.25, 0], [1.25, 0]]) p.push(sh(-2.3 + x, 3.2 + y, 1.05, 0.44)); for (const [x, y] of [[-1.35, -0.6], [0.1, -0.6], [1.5, -0.6], [-0.7, 1.1], [1, 1.1]]) p.push(P(2.5 + x, y, 0.85, 1.05, 0.6, S1), P(2.5 + x, y + 1.05, 0.36, 0.42, 0.6, S1));
  for (const x of [-4.2, -0.4]) p.push(P(x, 1.4, 0.3, 3.7, 0.55, S1)); for (const x of [0.5, 4.6]) p.push(P(x, -1.1, 0.3, 4, 0.55, S1)); return merge(p);
}

export function padrao() {
  const p = [], r = rng(12);
  // ---- slab: slightly tapering, with a set-back crown
  p.push(masonry([[-1.95, -10], [1.95, -10], [1.95, 9.6], [-1.95, 9.6]], 0, 32.5, PAL, { batter: [0.1, 0.03], w: 4.9, h: 1.63, seed: 8 }), masonry([[-1.95, -10], [1.95, -10], [1.95, 9.6], [-1.95, 9.6]], 32.5, 52, PAL, { batter: [0.03, 0], w: 2.2, h: 1.22, seed: 9 }), lid([[-1.95, -10], [1.95, -10], [1.95, 9.6], [-1.95, 9.6]], 52, S2));
  // ---- sails, three on each side, and the carved arms above them
  for (const s of [1, -1]) { SAIL.forEach((q, i) => p.push(sail(s, q, r, SAIL[i + 1]))); p.push(at(s > 0 ? relief() : mirrorX(relief()), s * 1.9, 39.2, -0.9, (s * PI) / 2)); for (const y of [36.6, 48.6]) p.push(slab(0.12, 0.16, 19.4, S3, s * 1.93, y, -0.2)); }
  // ---- body of the ship: walls lean out towards the bow
  const zs = [-18, -9, -6, 0, 5, 10, 14, 17, 20, 22.4, 24.4], foot = (z) => (z <= 10 ? z : lerp(10, 17, (z - 10) / 14.4)), side = []; const cols = [];
  for (const s of [1, -1]) for (let i = 0; i + 1 < zs.length; i++) { const a = zs[i], b = zs[i + 1], n = 5; for (let j = 0; j < n; j++) { const P = (z, v) => { const y1 = RIM(z), y0 = -4, y = lerp(y0, y1, v), k = clamp((y + 0) / y1, 0, 1) ** 0.8; return [s * lerp(HW(z) - (z > 8 ? 1.1 * clamp((z - 8) / 6, 0, 1) : 0), HW(z), k), y, lerp(foot(z), z, k)]; }; const q = [P(a, j / n), P(a, (j + 1) / n), P(b, (j + 1) / n), P(b, j / n)]; side.push(s < 0 ? q.reverse() : q); cols.push(PAL[(r() * 4) | 0]); } }
  p.push(quads(side, cols));
  { const zt = 24.4, f = 17, y1 = RIM(zt), w0 = 0.65, w1 = 1.7, n = 6, Q = [], C = []; for (let j = 0; j < n; j++) { const P = (s, v) => { const y = lerp(-4, y1, v), k = clamp(y / y1, 0, 1) ** 0.8; return [s * lerp(w0, w1, k), y, lerp(f, zt, k)]; }; Q.push([P(-1, j / n), P(1, j / n), P(1, (j + 1) / n), P(-1, (j + 1) / n)]); C.push(PAL[j % 4]); } p.push(quads(Q, C)); }
  p.push(masonry([[-10, -18], [-2.7, -18], [-2.7, -10], [-10, -10]], -4, D0, PAL, { seed: 31, w: 2, h: 0.9 }), masonry([[2.7, -18], [10, -18], [10, -10], [2.7, -10]], -4, D0, PAL, { seed: 32, w: 2, h: 0.9 }));
  // deck strips and the ramp: a raised rim on each side on which the people stand
  { const Q = [], C = []; for (let i = 0; i + 1 < zs.length; i++) { const a = zs[i], b = zs[i + 1]; if (b <= -9) { for (const s of [1, -1]) { const q = [[s * 2.7, D0, a], [s * 10, D0, a], [s * 10, D0, b], [s * 2.7, D0, b]]; Q.push(s > 0 ? q.reverse() : q); C.push(S2); } continue; } Q.push([[-HW(a), DECK(a), a], [-HW(b), DECK(b), b], [HW(b), DECK(b), b], [HW(a), DECK(a), a]]); C.push(S2); } p.push(quads(Q, C)); }
  p.push(prism([[-9.9, -10.02], [9.9, -10.02], [9.9, -8.6], [-9.9, -8.6]], -4, D0 - 0.01, PAL[1], { top: S2 }));
  { const Q = []; for (let i = 2; i + 1 < zs.length; i++) for (const s of [1, -1]) { const a = zs[i], b = zs[i + 1], w = 0.45, q = [[s * (HW(a) - w), RIM(a), a], [s * HW(a), RIM(a), a], [s * HW(b), RIM(b), b], [s * (HW(b) - w), RIM(b), b]]; Q.push(s > 0 ? q.reverse() : q); } p.push(quads(Q, Q.map(() => S1)), slab(3, 0.05, 0.6, S1, 0, RIM(24.4) - 0.05, 24.1)); } // coping
  // ---- stairs between two blocks, door and the great sword on the land side
  for (let i = 0; i < 12; i++) p.push(slab(5.1, 0.17 * (i + 1) + 0.4, 0.42, i % 2 ? S1 : S2, 0, -0.4, -20.2 + i * 0.42)); p.push(slab(5.4, 2.44, 5.4, S2, 0, -0.4, -12.6));
  for (const s of [1, -1]) p.push(slab(0.5, 2.6, 3.2, S1, s * 2.95, -0.4, -19.2));
  p.push(place(merge(decal([[-1.15, 2.04], [1.15, 2.04], [1.15, 5.4], [-1.15, 5.4]], DARK, 0, 0, 0.12), slab(0.35, 3.8, 0.7, S1, -1.35, 2.04, 0.3), slab(0.35, 3.8, 0.7, S1, 1.35, 2.04, 0.3), slab(3.05, 0.5, 0.75, S1, 0, 5.5, 0.32),
    // blade points down to the door, the guard is a cross high on the wall
    extrude([[0, 7.2], [0.62, 9.5], [0.7, 34], [-0.7, 34], [-0.62, 9.5]], 0.45, S1, [], 0, 0, 0.3), extrude([[0, 8.2], [0.16, 10], [0.16, 33.6], [-0.16, 33.6], [-0.16, 10]], 0.25, S2, [], 0, 0, 0.6),
    limb([[-1.75, 33.4, 0.35, 0.34, 0.3], [-1.1, 34.2, 0.4, 0.42, 0.32], [0, 34.5, 0.42, 0.5, 0.36], [1.1, 34.2, 0.4, 0.42, 0.32], [1.75, 33.4, 0.35, 0.34, 0.3]], S1, 8), cyl(0.34, 0.38, 3.9, S2, 0, 34.8, 0.4, 8), sphere(0.72, S1, 0, 39.2, 0.42, [1, 1, 0.65], 10, 7)), 0, 0, -10.05, [0, PI, 0]));
  for (const s of [1, -1]) p.push(at(merge(...[0, 1, 2, 3].map((i) => decal(rect(4.6 - (i === 3 ? 1.6 : 0), 0.24, 2.9 - i * 0.5), S3, 0, 0, 0.03))), s * 6.35, 0, -18, PI)); // inscriptions as lines
  // ---- the people: a dense crowd in two rows on each side that climbs the ramp, the prince alone at the tip
  for (const s of [1, -1]) {
    const yaw = (z) => Math.atan2(HW(z + 1) - HW(z - 1), 2) * s, N = 16;
    for (let i = 0; i < N; i++) { const z = -11.2 + (i * 30.8) / (N - 1) + (r() - 0.5) * 0.5, k = s > 0 ? i : (i * 5 + 9) % 16, h = (5.7 + r() * 1.2) * (i % 5 === 2 ? 0.84 : 1), x = s * max(0.75, HW(z) - 1.05), nar = z > 14;
      p.push(slab(nar ? 1.1 : 1.5, nar ? 1.1 : 1.3, 1.95, i % 2 ? S1 : S2, x - s * 0.25, DECK(z) - 0.75, z, yaw(z)), at(lean(person(k, h, FIG[(i * 3 + (s > 0 ? 0 : 1)) % 4]), h, i), x, DECK(z) + (nar ? 0.35 : 0.5), z, yaw(z) + s * (0.25 + 0.55 * ((i * 7) % 5) / 5))); }
    for (let i = 0; i < 12; i++) { const z = -10.2 + i * 2.2 + (r() - 0.5) * 0.6, x = s * (HW(z) - 2.15), h = 6.2 + r() * 0.9, c = FIG[(i * 5 + 2) % 4], up = [[UP, HANG], [CHEST, FWD], [FWD, CHEST]][i % 3];
      p.push(at(lean(place(figure(1, c, { low: true, armL: up[0], armR: neg(up[1]), extra: [i % 6 ? sphere(0.066, c, 0, 0.965, -0.008, [1, 0.8, 1.05], 6, 3) : lathe([[0.045, 0.972], [0.074, 0.965], [0.056, 0.985], [0, 1.045]], c, 6)] }), 0, 0, 0, [0, 0, 0], [h * 1.35, h, h * 1.35]), h, i + 1), x, DECK(z) + 1.35, z, yaw(z) + s * (0.5 - (i % 4) * 0.22))); }
    p.push(at(merge(tube([0, 0, 0], [0, 9.4, 0], 0.09, FIG[1], 5), extrude([[0.05, 5.9], [2.1, 5.6], [2.2, 8.4], [0.05, 9]], 0.12, FIG[3])), s * (HW(5) - 2.2), DECK(5), 5, s > 0 ? -1.3 : -1.8)); // standard over the heads
  }
  p.push(slab(2.6, 1, 2.6, S1, 0, DECK(23) - 0.3, 23), at(henry(), 0, DECK(23) + 0.65, 23));
  return weather(bake(A, p), 0.06);
}
export const PADRAO_COL = solid(A, [0, -9, 10, 9, 4.6], [0, 3.5, 9.4, 3.5, 7], [0, 10.4, 7.4, 3.4, 9], [0, 15.4, 4.3, 1.7, 10], [0, -19.2, 3.1, 1.2, 1]);
