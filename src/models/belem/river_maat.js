// MAAT (r11381632) and the power station Central Tejo (w522306708).
import { THREE, box, cyl, sphere, tube, lathe, extrude, merge, place, mesh, ccw, offset, lid, prism, moulded, limb, at, slab, decal, rect, round_, archBand, circle, weather, bake, solid, masonry, quads, win, beam, rng, lerp, clamp, wallBoxes } from './river_lib.js';
const PI = Math.PI, { sin, cos, max, min, abs, sqrt, hypot, atan2, round } = Math;
export const MAAT_AT = { x: -4963, z: 1288 };
const NE = [[-5067.16, 1261.02], [-5017.82, 1256.08], [-4987.03, 1253], [-4972.29, 1251.4], [-4958.06, 1250.66], [-4946.98, 1250.82], [-4936.4, 1251.69], [-4921.55, 1253.92], [-4905.1, 1258.25], [-4890.4, 1263.28], [-4878.74, 1266.25], [-4868.76, 1267.7], [-4860.6, 1268.3]];
const SO = [[-5067.16, 1327], [-5040.81, 1325.85], [-5031.31, 1322.25], [-5019.33, 1318.1], [-5005.92, 1313.97], [-4994.19, 1311.42], [-4984.42, 1310.23], [-4979.35, 1310.05], [-4971.12, 1310.34], [-4961.65, 1311], [-4950, 1311.62], [-4944.79, 1311.47], [-4938.44, 1310.77], [-4932.1, 1308.86], [-4926.82, 1305.67], [-4919.33, 1298.8], [-4915.02, 1294.71], [-4910.71, 1291.39], [-4906.01, 1288.64], [-4899.7, 1286.06], [-4888.83, 1283.21], [-4871.33, 1279.9], [-4860.59, 1278.53]];
const CU = [[-5067.16, 1268.44], [-5061.65, 1268.67], [-5055.92, 1269.33], [-5051.94, 1270.11], [-5046.86, 1271.62], [-5041.57, 1273.68], [-5035.23, 1276.99], [-5029.14, 1281.08], [-5023.36, 1286.36], [-5020.68, 1290.41], [-5018.87, 1295.39], [-5018.27, 1300.85]]; // the yard of the substation, north side
const CL = [[-5043.44, 1324.53], [-5035, 1321.43], [-5028.29, 1317.81], [-5023.83, 1313.86], [-5020.15, 1308.78], [-5018.63, 1303.92], [-5018.27, 1300.85]]; // and its south side
const HS = [[-5067, 0.2], [-5043, 0.2], [-5019, 1.9], [-5000, 3.9], [-4980, 6.3], [-4960, 8.7], [-4943, 10.6], [-4931, 11.2], [-4922, 10.4], [-4912, 6.4], [-4902, 3.6], [-4888, 2], [-4861, 0.3]], HN = [[-5067, 0.2], [-5045, 2.4], [-5018, 5], [-4987, 6.2], [-4952, 6.4], [-4920, 5.4], [-4890, 2.6], [-4861, 0.3]];
const OV = [[-5067, 0.1], [-5030, 0.3], [-5010, 0.9], [-4998, 1.7], [-4984, 4], [-4966, 7.8], [-4948, 10.6], [-4934, 10.8], [-4925, 8.4], [-4915, 4.6], [-4905, 2], [-4892, 0.7], [-4861, 0.1]]; // how far the lip leans out over the foot of the wall
const lin = (T, x) => { let i = 0; while (i < T.length - 2 && x > T[i + 1][0]) i++; return lerp(T[i][1], T[i + 1][1], clamp((x - T[i][0]) / (T[i + 1][0] - T[i][0]), 0, 1)); };
const soft = (T, x) => { let s = 0, w = 0; for (let k = -4; k <= 4; k++) { const q = 5 - abs(k); s += lin(T, x + k * 2.6) * q; w += q; } return s / w; };
const zN = (x) => lin(NE, x), zS = (x) => lin(SO, x), H = (x, z) => { const t = clamp((z - zN(x)) / (zS(x) - zN(x)), 0, 1); return lerp(soft(HN, x), soft(HS, x), t * t * (3 - 2 * t)); };
const XV = -5018.27, FY = -0.5; // corner of the yard; lowest point of the front wall
const lip = (x) => H(x, zS(x)), over = (x) => soft(OV, x), foot = (x) => zS(x) - over(x);
// the front in section: a quarter of an ellipse, flat under the lip and upright at the foot, like a wave about to break
const wallZ = (x, y) => { const c = clamp((y - FY) / (lip(x) - FY), 0, 1); return zS(x) - over(x) * sqrt(1 - c * c); };
// the mouth: a slit that begins as a point in the west, opens to the ground and closes in a round end below the beak
const MW = -4972, ME = -4918.5, mu = (x) => (x - MW) / (ME - MW), sm = (t) => t * t * (3 - 2 * t);
const mouthUp = (x) => { const u = mu(x); return u <= 0 || u >= 1 ? null : lerp(1.9, 4.9, sm(min(1, u / 0.62))) * (1 - max(0, (u - 0.7) / 0.3) ** 2.4); }, mouthLow = (x) => { const u = mu(x); return u < 0.42 ? 1.9 * (1 - u / 0.42) ** 1.15 : FY; };
const X = (x) => x - MAAT_AT.x, Z = (z) => z - MAAT_AT.z;
/** Glazed tiles: quads with small random tilts, so that they catch the sun one by one. */
function tiles(Q, seed, pal = ['#f6f7f4', '#f1f4f3', '#fcfcfa', '#e9eeef', '#f6f3ec']) { const r = rng(seed), g = quads(Q, Q.map(() => pal[(r() * pal.length) | 0])), n = g.attributes.normal.array; for (let q = 0; q < Q.length; q++) { const t = [r() - 0.5, r() - 0.5, r() - 0.5]; for (let v = 0; v < 6; v++) { const i = (q * 6 + v) * 3, a = n[i] + t[0] * 0.07, b = n[i + 1] + t[1] * 0.07, c = n[i + 2] + t[2] * 0.07, l = hypot(a, b, c); n[i] = a / l; n[i + 1] = b / l; n[i + 2] = c / l; } } return g; }
const steps = (a, b, d) => { const n = max(1, round((b - a) / d)); return Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n)); };
function roofPatch(xs, z0, z1, m) { const pos = [], ix = []; xs.forEach((x) => { for (let j = 0; j <= m; j++) { const z = lerp(z0(x), z1(x), j / m); pos.push(X(x), H(x, z), Z(z)); } }); for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } return mesh(pos, '#dedad0', ix); }
function wallAlong(pts, dir, seed, d = 1.8) { const Q = []; for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], L = hypot(b[0] - a[0], b[1] - a[1]), n = max(1, round(L / d)); for (let k = 0; k < n; k++) { const P = (u, v) => { const x = lerp(a[0], b[0], u), z = lerp(a[1], b[1], u), t = H(x, z) + 0.02; return [X(x), lerp(-3, t, v), Z(z)]; }; const u = k / n, w = (k + 1) / n, h = max(1, round((H(...a) + 3) / 1.5)); for (let j = 0; j < h; j++) { const q = [P(u, j / h), P(w, j / h), P(w, (j + 1) / h), P(u, (j + 1) / h)]; Q.push(dir > 0 ? q : q.reverse()); } } } return tiles(Q, seed); }
export function maat() {
  const p = [], main = steps(XV, -4860.6, 3.1);
  p.push(roofPatch(main, zN, zS, 12), roofPatch(steps(-5067.16, XV, 3.5), zN, (x) => lin(CU, x), 5), roofPatch(steps(-5043.44, XV, 3), (x) => lin(CL, x), zS, 3));
  p.push(wallAlong(NE, -1, 3), wallAlong(CU, 1, 4), wallAlong(CL, -1, 5), wallAlong([[-5067.16, 1261.02], [-5067.16, 1268.44]], 1, 6), wallAlong([[-4860.6, 1268.3], [-4860.59, 1278.53]], -1, 7), wallAlong([[-5043.44, 1324.53], [-5040.81, 1325.85]], 1, 8));
  // the river front: a smooth dark ground for the joints, and on it six-sided glazed tiles that each lie at a slightly different angle
  const S = (x, y, o = 0) => { const c = clamp((y - FY) / (lip(x) - FY), 0, 1), z = wallZ(x, y); return [X(x), y - o * c, Z(z + o * sqrt(1 - c * c))]; };
  const xs = [...new Set([...steps(-5040.8, MW, 3), ...steps(MW, ME, 1.55), ...steps(ME, -4860.6, 2.6)])];
  { const Q = [], ang = (x, y) => Math.acos(clamp((y - FY) / (lip(x) - FY), 0, 1)), patch = (a, b, lo, hi, n) => { for (let j = 0; j < n; j++) { const Y = (x, k) => { const l = lip(x), A = ang(x, lo(x)), B = ang(x, hi(x)); return FY + (l - FY) * cos(lerp(A, B, k / n)); }; Q.push([S(a, Y(a, j)), S(b, Y(b, j)), S(b, Y(b, j + 1)), S(a, Y(a, j + 1))]); } };
    for (let i = 0; i + 1 < xs.length; i++) { const a = xs[i], b = xs[i + 1], m = (a + b) / 2, u = mouthUp(m); if (u === null) patch(a, b, () => FY, lip, 9); else { const U = (x) => mouthUp(clamp(x, MW + 0.01, ME - 0.01)); patch(a, b, U, lip, 8); if (mouthLow(a) > FY) patch(a, b, () => FY, (x) => (mu(x) < 0.419 ? mouthLow(x) : FY), 2); } }
    p.push(quads(Q, Q.map(() => '#c3c6c2'))); }
  { const r = rng(9), pos = [], nor = [], col = [], pal = ['#f7f7f3', '#f1f2ef', '#fcfbf7', '#e8eae8', '#f4f0e8'].map((c) => new THREE.Color(c)), pw = 0.98, ph = 0.62, hw = 0.6, hb = 0.36, k = 0.955;
    const T = new Map(), table = (x) => { const q = Math.round(x * 20); if (!T.has(q)) { const l = lip(x) - FY, D = over(x), A = [[0, FY]]; let s = 0, y0 = FY, z0 = D; for (let i = 1; i <= 26; i++) { const c = sin((i / 26) * (PI / 2)), y = FY + l * c, z = D * sqrt(1 - c * c); s += hypot(y - y0, z - z0); A.push([s, y]); y0 = y; z0 = z; } T.set(q, A); } return T.get(q); }, yAt = (x, s) => { const A = table(x); if (s >= A[26][0]) return null; return lin(A, s); };
    for (let i = 0; ; i++) { const cx = -5030 + i * pw; if (cx > -4884) break; for (let j = 0; ; j++) { const cs = 0.55 + (j + (i % 2) * 0.5) * ph, cy = yAt(cx, cs); if (cy === null) break;
      const V = [[hw, 0], [hb, ph / 2], [-hb, ph / 2], [-hw, 0], [-hb, -ph / 2], [hb, -ph / 2]].map(([dx, ds]) => { const x = cx + dx * k, y = yAt(x, cs + ds * k) ?? lip(x) - 0.03; return [x, y]; });
      if (V.some(([x, y]) => { const u = mouthUp(x); return u !== null && y < u && y > mouthLow(x); })) continue; const W = V.map(([x, y]) => S(x, y, 0.05)), e1 = [0, 1, 2].map((q) => W[1][q] - W[4][q]), e2 = [0, 1, 2].map((q) => W[0][q] - W[3][q]); let n = [e2[1] * e1[2] - e2[2] * e1[1], e2[2] * e1[0] - e2[0] * e1[2], e2[0] * e1[1] - e2[1] * e1[0]]; if (n[2] - n[1] * 0.5 < 0) n = n.map((v) => -v); const l = hypot(...n), c = pal[(r() * 5) | 0], t = [r() - 0.5, r() - 0.5, r() - 0.5];
      for (const s of [1, -1]) { const m = n.map((v, q) => v / l + t[q] * 0.1 + (q === 1 ? s * 0.07 : 0)), L = hypot(...m), put = (q) => { pos.push(...W[q]); nor.push(m[0] / L, m[1] / L, m[2] / L); col.push(c.r, c.g, c.b); }; for (const q of s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 3, 4, 0, 4, 5]) put(q); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); p.push(g); }
  // inside the mouth: pale ceiling, dark glass far back, four long steps up to it, a steel edge around the slit
  { const Q = [], C = [], M = steps(MW + 0.02, ME - 0.02, 1.6), B = (x) => foot(x) - 5.2 * min(1, mu(x) * 5, (1 - mu(x)) * 7); for (let i = 0; i + 1 < M.length; i++) { const a = M[i], b = M[i + 1], ua = mouthUp(a), ub = mouthUp(b), la = max(0, mouthLow(a)), lb = max(0, mouthLow(b)), q = (x, y, z) => [X(x), y, Z(z)];
      Q.push([q(a, ua - 0.1, B(a)), q(b, ub - 0.1, B(b)), S(b, ub), S(a, ua)]); C.push('#b9b8b2'); Q.push([q(a, 0, B(a)), q(b, 0, B(b)), q(b, max(0.02, ub - 0.1), B(b)), q(a, max(0.02, ua - 0.1), B(a))]); C.push(i % 3 ? '#262d30' : '#323b3f');
      if (la > 0 || lb > 0) { Q.push([S(a, la), S(b, lb), q(b, lb, B(b)), q(a, la, B(a))]); C.push('#8f908b'); }
      for (let k = 0; k < 4; k++) { const y = 0.15 * (k + 1), za = foot(a) - 0.12 - k * 0.55, zb = foot(b) - 0.12 - k * 0.55, wa = max(B(a), k < 3 ? za - 0.55 : B(a)), wb = max(B(b), k < 3 ? zb - 0.55 : B(b)); if (la > y || za < B(a) + 0.3 || zb < B(b) + 0.3 || min(ua, ub) < 0.9) continue; Q.push([q(a, y - 0.15, za), q(b, y - 0.15, zb), q(b, y, zb), q(a, y, za)], [q(a, y, za), q(b, y, zb), q(b, y, wb), q(a, y, wa)]); C.push('#a9a294', '#cfc8b9'); }
      if (i % 2 === 0 && ua > 2.2) p.push(slab(0.1, ua - 0.1, 0.14, '#7d8587', X(a), 0, Z(B(a)) + 0.08));
      p.push(beam(S(a, ua, 0.06), S(b, ub, 0.06), 0.2, 0.16, '#d5d6d2')); if (mouthLow(a) > 0.05) p.push(beam(S(a, la, 0.06), S(b, max(0, mouthLow(b)), 0.06), 0.2, 0.16, '#d5d6d2')); } p.push(quads(Q, C)); }
  // rim of the lip, glass rail along the walk on the roof, the opening in the roof
  { const xs = steps(-5040.8, -4860.6, 3); for (let i = 0; i + 1 < xs.length; i++) p.push(beam([X(xs[i]), H(xs[i], zS(xs[i])) + 0.12, Z(zS(xs[i])) - 0.24], [X(xs[i + 1]), H(xs[i + 1], zS(xs[i + 1])) + 0.12, Z(zS(xs[i + 1])) - 0.24], 0.5, 0.24, '#f4f4f0')); }
  const F = [[-4865.5, 1276], [-4879.3, 1277.1], [-4888.7, 1277.6], [-4898.8, 1278.4], [-4904.8, 1279.5], [-4907.7, 1281.4], [-4915.6, 1290.1], [-4922.6, 1297.7], [-4927.7, 1302.3], [-4931.6, 1304.8], [-4936.8, 1306.9], [-4942.2, 1307.9], [-4948.8, 1308.2], [-4953.5, 1307.5], [-4957.9, 1305.9], [-4969.1, 1299.9], [-4972.8, 1299.2], [-4981.5, 1299.7], [-4995.5, 1299.1]];
  for (let i = 0; i + 1 < F.length; i++) { const a = F[i], b = F[i + 1], L = hypot(b[0] - a[0], b[1] - a[1]), n = max(1, round(L / 2.2)), P = (u, y) => { const x = lerp(a[0], b[0], u), z = lerp(a[1], b[1], u); return [X(x), H(x, z) + y, Z(z)]; }; for (const y of [1.05, 0.55]) p.push(beam(P(0, y), P(1, y), 0.07, 0.07, '#8d9294')); for (let k = 0; k < n; k++) { const q = P(k / n, 0); p.push(slab(0.07, 1.05, 0.07, '#8d9294', ...q)); } }
  { const O = [[-4995.4, 1299.6], [-4988.7, 1300], [-4980, 1300.1], [-4972.6, 1299.5], [-4970.6, 1307.5], [-4978, 1307.5], [-4987.3, 1308.4], [-4992.4, 1309.1]], pos = []; for (const t of THREE.ShapeUtils.triangulateShape(O.map((q) => new THREE.Vector2(...q)), [])) { const v = t.map((i) => [X(O[i][0]), H(...O[i]) + 0.14, Z(O[i][1])]); const s = (v[1][0] - v[0][0]) * (v[2][2] - v[0][2]) - (v[2][0] - v[0][0]) * (v[1][2] - v[0][2]); pos.push(...(s > 0 ? [v[0], v[2], v[1]] : v).flat()); } p.push(mesh(pos, '#4a5356')); O.forEach((a, i) => { const b = O[(i + 1) % O.length]; p.push(beam([X(a[0]), H(...a) + 0.25, Z(a[1])], [X(b[0]), H(...b) + 0.25, Z(b[1])], 0.3, 0.45, '#eef0ed')); }); }
  return merge(p);
}
/** Height of the roof above the ground at a world point, or null outside (for whoever wants to make the roof rideable later). */
export const maatRoof = (x, z) => (x < -5067.16 || x > -4860.6 || z < zN(x) || z > zS(x) || (x < XV && z > lin(CU, x) && (x < -5043.44 || z < lin(CL, x))) ? null : H(x, z));
export const MAAT_COL = (() => { // walls only: nobody gets inside; towards the river the boxes follow the foot of the wall, so the ground under the lip stays free
  const cut = (T, a, b) => [[a, lin(T, a)], ...T.filter(([x]) => x > a && x < b), [b, lin(T, b)]], hh = (x, z) => max(1, min(6, H(x, clamp(z, zN(x), zS(x))))), xw = -5061, xs = -5038, xe = -4867, FT = steps(xs, xe, 5.2).map((x) => [x, foot(x)]);
  const o = [...wallBoxes(cut(NE, xw, xe), 1, 0.6, hh), ...wallBoxes(cut(CU, xw, XV), -1, 0.6, hh), ...wallBoxes(cut(CL, xs, XV), 1, 0.5, hh), ...wallBoxes(FT, -1, 0.6, hh), ...wallBoxes([[xw, zN(xw)], [xw, lin(CU, xw)]], -1, 0.6, 1), ...wallBoxes([[xs, lin(CL, xs)], [xs, zS(xs)]], -1, 0.6, 1), ...wallBoxes([[xe, zN(xe)], [xe, zS(xe)]], 1, 0.6, 1)];
  return o.map((b) => ({ ...b, x: +X(b.x).toFixed(2), z: +Z(b.z).toFixed(2) })); })();

// ================================================================ Central Tejo
export const TEJO_AT = { x: -5110, z: 1307 }; const AT = 0.0527;
const BR = ['#a46c4c', '#9d6647', '#ab7453', '#a16949'], ST = '#e2d8c3', ST2 = '#cbbfa8', IR = '#39413f', GLS = '#54646a', ZN = '#878b8a';
/** Brick front of length L, facing +z: base, piers, cornice and one tall window per bay. */
function front(L, h, n, { w = 3.2, y0 = 2.6, wh = h - 6.5, top = true, small = true, seed = 1, cols = 4, rows = 7 } = {}) {
  const p = [], bay = L / n; p.push(slab(L + 0.1, 1.6, 0.3, ST2, 0, -0.1, 0.1));
  for (let i = 0; i <= n; i++) { const x = -L / 2 + bay * i, k = i === 0 ? 0.45 : i === n ? -0.45 : 0; p.push(slab(0.9, h - 1.4, 0.36, BR[i % 4], x + k, 1.5, 0.14), slab(1, 0.3, 0.44, ST, x + k, 1.5, 0.16), slab(1, 0.4, 0.46, ST, x + k, h - 1.7, 0.16)); }
  for (let i = 0; i < n; i++) { const x = -L / 2 + bay * (i + 0.5); p.push(at(win(w, wh, { glass: i % 3 === 1 ? '#5c6c71' : GLS, frame: ST, t: 0.2, d: 0.26, bars: IR, cols, rows, bt: 0.055, n: 8 }), x, y0, 0)); if (small) for (const k of [-1, 0, 1]) p.push(at(win(0.75, 1.5, { glass: '#4c5a5f', frame: null, bars: IR, cols: 2, rows: 2, bt: 0.03, head: 0 }), x + k * w * 0.36, h - 3.1, 0)); }
  if (top) p.push(slab(L + 0.4, 0.22, 0.5, ST, 0, h - 1.1, 0.2), slab(L + 0.7, 0.22, 0.7, ST, 0, h - 0.34, 0.28));
  return merge(p);
}
/** Stepped gable, facing +z, width w, eaves e, top r. */
function gable(w, e, r, seed, { n = 4, big = true } = {}) {
  const a = w / 2, o = [[-a, -3], [a, -3], [a, e + 0.7]], st = (a - 1.6) / n, sh = (r + 1 - e - 0.7) / n, p = [], cap = [];
  for (let i = 0; i < n; i++) { const x = a - st * (i + 1), y = e + 0.7 + sh * i; o.push([x, y], [x, y + sh]); for (const s of [-1, 1]) cap.push(slab(st + 0.35, 0.3, 0.95, ST, s * (x + st / 2 + 0.08), y - 0.02, -0.2)); } cap.push(slab(3.5, 0.34, 1, ST, 0, r + 1, -0.2));
  for (let i = o.length - 1; i > 2; i--) o.push([-o[i][0], o[i][1]]); o.push([-a, e + 0.7]);
  p.push(extrude(o, 0.6, BR[seed % 4], [], 0, 0, -0.3), ...cap, slab(w + 0.1, 1.6, 0.3, ST2, 0, -0.1, 0.1), slab(w + 0.3, 0.4, 0.5, ST, 0, e - 0.3, 0.15));
  for (const s of [-1, 1]) p.push(slab(1, e - 1.6, 0.36, BR[(seed + 1) % 4], s * (a - 0.5), 1.5, 0.14), slab(1.1, 0.35, 0.46, ST, s * (a - 0.5), e - 0.9, 0.16));
  const W = min(5.4, w * 0.36); p.push(at(win(W, e - 3.4 + (big ? 2 : 0), { glass: GLS, frame: ST, t: 0.28, d: 0.32, bars: IR, cols: 5, rows: 7, bt: 0.07, n: 10 }), 0, 2, 0));
  for (const s of [-1, 1]) p.push(at(win(W * 0.46, e - 5.2, { glass: '#5c6c71', frame: ST, t: 0.2, d: 0.26, bars: IR, cols: 3, rows: 5, bt: 0.05, n: 8 }), s * (W * 0.5 + (a - W * 0.5) * 0.44), 2.4, 0));
  if (r - e > 3) p.push(extrude(archBand(circle(1.05, 14, 0, r - 1.3), circle(0.75, 14, 0, r - 1.3)).slice(0, 0).concat(circle(1.0, 14, 0, r - 1.3)), 0.2, ST, [], 0, 0, 0.08), decal(circle(0.72, 14, 0, r - 1.3), GLS, 0, 0, 0.2));
  return merge(p);
}
/** Hall with its ridge along z and a stepped gable at both ends. */
function hall(x0, x1, z0, z1, e, r, seed, sides = []) {
  const w = x1 - x0, cx = (x0 + x1) / 2, p = [masonry([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], -3, e, BR, { w: 3, h: 1.4, seed })];
  p.push(at(gable(w, e, r, seed), cx, 0, z1), at(gable(w, e, r, seed + 1), cx, 0, z0, PI));
  p.push(quads([[[x0 - 0.2, e, z1 - 0.5], [x1 + 0.2, e, z1 - 0.5], [x1 + 0.2, e, z0 + 0.5], [x0 - 0.2, e, z0 + 0.5]], [[x0 - 0.2, e, z0 + 0.5], [x0 - 0.2, e, z1 - 0.5], [cx, r, z1 - 0.5], [cx, r, z0 + 0.5]], [[x1 + 0.2, e, z1 - 0.5], [x1 + 0.2, e, z0 + 0.5], [cx, r, z0 + 0.5], [cx, r, z1 - 0.5]]], [ZN, ZN, '#7d8180']));
  p.push(slab(2.4, 1.5, z1 - z0 - 8, GLS, cx, r - 0.5, (z0 + z1) / 2), slab(3, 0.2, z1 - z0 - 7.4, ZN, cx, r + 1, (z0 + z1) / 2)); // glazed ridge
  for (const [s, a, b, n] of sides) p.push(at(front(b - a, e, n, { w: 2.6, small: false, wh: e - 5, cols: 3, rows: 5 }), s > 0 ? x1 : x0, 0, (a + b) / 2, (s * PI) / 2));
  return merge(p);
}
export function tejo() {
  const p = [], B = [-59.2, -10.9, -27.2, -3.8], hb = 27; // high-pressure boiler house
  p.push(masonry([[B[0], B[2]], [B[1], B[2]], [B[1], B[3]], [B[0], B[3]]], -3, hb, BR, { w: 3.4, h: 1.6, seed: 2 }), lid(ccw([[B[0], B[2]], [B[1], B[2]], [B[1], B[3]], [B[0], B[3]]]), hb, ZN));
  const cx = (B[0] + B[1]) / 2, cz = (B[2] + B[3]) / 2, L = B[1] - B[0], D = B[3] - B[2];
  p.push(at(front(L, hb, 7, { w: 3.9, wh: 18.2, cols: 5, rows: 11 }), cx, 0, B[3]), at(front(L, hb, 7, { w: 3.9, wh: 18.2, cols: 4, rows: 8 }), cx, 0, B[2], PI), at(front(D, hb, 3, { w: 4.2, wh: 18.2, cols: 4, rows: 8 }), B[0], 0, cz, -PI / 2), at(front(D, hb, 3, { w: 4, y0: 19, wh: 4.6, small: false, cols: 4, rows: 3 }), B[1], 0, cz, PI / 2));
  for (const [z, ry] of [[B[3], 0], [B[2], PI]]) for (const [w, y] of [[L * 0.5, 0], [L * 0.32, 1.5]]) p.push(slab(w, 1.6, 0.8, BR[1], cx, hb + y - 0.1, z - 0.3 * cos(ry)), slab(w + 0.3, 0.28, 1, ST, cx, hb + y + 1.4, z - 0.3 * cos(ry))); // stepped attic
  p.push(slab(L - 6, 3, 9, '#6f7675', cx, hb, cz), slab(L - 5, 0.35, 10, ZN, cx, hb + 3, cz)); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) p.push(at(win(3.4, 1.9, { glass: GLS, frame: null, bars: IR, cols: 4, rows: 2, bt: 0.05, head: 0 }), cx - 18.4 + i * 4.6, hb + 0.6, cz + s * 4.5, s > 0 ? 0 : PI));
  for (let i = 0; i < 4; i++) p.push(lathe([[1.6, 0], [1.6, 1.2], [1.22, 1.5], [1.14, 15.4], [1.26, 15.5], [1.26, 15.9], [1.0, 15.9], [0.95, 14]], '#9aa1a1', 14, cx - 16.5 + i * 11, hb + 3, cz), ...[5, 10].map((y) => cyl(1.27, 1.27, 0.16, '#7d8484', cx - 16.5 + i * 11, hb + 3 + y, cz, 14))); // steel chimneys
  // low-pressure boilers and engine halls, gables to the river
  p.push(hall(-10.9, 5.2, -27.2, 27.6, 14, 19.5, 5, [[-1, -3.4, 27, 5]]), hall(5.2, 21.3, -27.2, 27.6, 14, 19.5, 7, []));
  p.push(masonry([[21.3, -27.2], [28.6, -27.2], [28.6, 20.2], [21.3, 20.2]], -3, 11, BR, { w: 3, h: 1.4, seed: 41 }), lid(ccw([[21.3, -27.2], [28.6, -27.2], [28.6, 20.2], [21.3, 20.2]]), 11, ZN), at(front(7.3, 11, 1, { w: 3.4, small: false }), 24.95, 0, 20.2), at(front(7.3, 11, 1, { w: 3.4, small: false }), 24.95, 0, -27.2, PI));
  p.push(hall(28.6, 43.7, -23.2, 22.6, 12.5, 17, 6, []), hall(43.9, 57.9, -22.4, 17.3, 10, 14.6, 8, [[1, -21.9, 16.8, 6]]), slab(5, 9, 4, BR[2], 59.6, -1, -6.9), slab(5.4, 0.3, 4.4, ST, 59.6, 8, -6.9));
  p.push(at(win(2.2, 4.4, { glass: '#3b3b36', frame: ST, t: 0.3, d: 0.3, bars: IR, cols: 2, rows: 3 }), 62.1, 0, -6.9, PI / 2));
  return weather(bake(AT, p), 0.05);
}
export const TEJO_COL = solid(AT, [-35.05, -15.5, 24.4, 12, 28], [5.2, 0.2, 16.3, 27.6, 15], [24.95, -3.5, 3.7, 23.9, 11], [36.15, -0.3, 7.6, 23.1, 13], [50.9, -2.5, 7.1, 20, 11], [60, -6.9, 2.3, 2.2, 9]);
