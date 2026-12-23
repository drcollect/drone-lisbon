// Mosteiro dos Jerónimos. Plan frame: x along the south front (east), z towards the river, zero at (-6100, 1090), turned by A.
// All plan numbers come from the OSM outlines r11318401, r11318402 and r11317880; heights and carving are from general knowledge.
import { merge, place, sphere } from '../kit.js';
import { mesh, lid, rings, quad, prism, turned, slab, block, post, decal, rect, arch, basket, wall, band, side, roof, weather, bake, boxes, spot, saint, pinnacle, crest, balustrade, ccw } from './townkit.js';

const PI = Math.PI, A = 0.31, O = [90, 47]; // the point of the plan that lies on `at`: the pavement in front of the south portal
const S = '#ddd0b6', S2 = '#c6b89b', S3 = '#9c8e72', GL = '#3d352a', PANE = '#322b22', RED = '#8f5a4a', TILE = '#b0603f', WOOD = '#4d3123', PL = '#dacdb4';
export const JER_AT = spot(-6100, 1090, A, O);
const put = (g, x, z, ry = 0) => place(g, x, 0, z, [0, ry, 0]);

/** Carved round-arched window: hw = half width of the opening, y0..s the straight part. */
function window_(hw, y0, s, { n = 8, w = 0.9, rich = false } = {}) {
  const p = [band(arch(hw + w, s, y0 - 0.2, n), arch(hw + w * 0.45, s, y0 - 0.2, n), 0, 0.3, S2), band(arch(hw + w * 0.45, s, y0, n), arch(hw, s, y0, n), 0, 0.14, S), slab(2 * (hw + w) + 0.5, 0.35, 0.6, S2, 0, y0 - 0.55, 0.2)];
  p.push(post(0.16, s + hw * 0.9 - y0, S2, 0, y0, -0.32), slab(2 * hw, 0.14, 0.14, S2, 0, s, -0.32));
  if (rich) {
    const m = 9; for (const k of [1, -1]) for (let i = 0; i < m; i++) p.push(slab(0.34, 0.42, 0.24, i % 2 ? S : S3, k * (hw + w * 0.73), y0 + 0.3 + (i * (s - y0)) / m, 0.3));
    for (let i = 1; i < 8; i++) { const t = (i / 8) * PI, r = hw + w * 0.73; p.push(place(slab(0.34, 0.4, 0.24, i % 2 ? S : S3, 0, -0.2, 0), r * Math.cos(t), s + r * Math.sin(t), 0.3, [0, 0, t])); }
    for (const k of [1, -1]) p.push(place(turned([[0.26, y0 - 0.5], [0.26, s + hw + 0.6], [0.4, s + hw + 0.9], [0.18, s + hw + 1.3], [0.02, s + hw + 3]], 6, S2), k * (hw + w + 0.3), 0, 0.12));
    p.push(place(turned([[0.5, 0], [0.62, 0.35], [0.24, 0.8], [0.34, 1.05], [0.02, 1.9]], 6, S), 0, s + hw + w - 0.1, 0.15));
  }
  return merge(p);
}
const BUT = '#ad9f84'; // weathered stone
/** Buttress with a sloped cap that carries a pinnacle through the cresting. */
const buttress = (x, H, z = 0, w = 0.95) => merge(slab(w, H * 0.52 + 3, 0.9, BUT, x, -3, z + 0.35), slab(w * 0.8, H * 0.48, 0.72, S2, x, H * 0.52, z + 0.28), slab(w * 1.2, 0.34, 1.05, S3, x, H * 0.52, z + 0.38), slab(w * 1.05, 0.4, 0.95, S3, x, H - 1.2, z + 0.3), pinnacle(0.74, 5, S2, x, H, z + 0.25));

/** One of the slim twin towers at the ends of the long wing: octagonal shaft, belfry with tall slits, a crown of pinnacles and a crocketed stone spire, tip at 38 m. */
function spireTower(x, z, r = 1.9) {
  const p = [turned([[r, -3], [r, 7.2], [r + 0.2, 7.3], [r + 0.2, 7.8], [r * 0.97, 8], [r * 0.97, 14], [r + 0.2, 14.2], [r + 0.2, 14.8], [r * 0.95, 15], [r * 0.95, 19], [r + 0.15, 19.2], [r + 0.15, 19.6], [r * 0.9, 19.8], [r * 0.9, 24.6], [r + 0.15, 25], [r + 0.45, 25.6], [r + 0.45, 26.1], [r * 0.98, 26.2], [r * 0.98, 27.4], [r + 0.12, 27.6], [r + 0.12, 27.9], [r * 0.7, 28]], 8, S, x, z)], n = 8, k = Math.cos(PI / 8);
  for (let i = 0; i < n; i++) { const t = (i / n) * 2 * PI, R = r * 0.9 * k, u = t + PI / 8;
    p.push(place(merge(decal(arch(0.36, 23.6, 20.2, 4), PANE, 0, 0, 0.05), band(arch(0.52, 23.6, 20.1, 4), arch(0.36, 23.6, 20.1, 4), 0, 0.14, S2, false), decal(rect(0.5, 0.7, 26.45), S3, 0, 0, R * 0.1)), x + R * Math.sin(t), 0, z + R * Math.cos(t), [0, t, 0]), pinnacle(0.34, 3.7, S2, x + (r + 0.2) * Math.sin(u), 26, z + (r + 0.2) * Math.cos(u))); }
  const q = [[r * 0.72, 27.9]]; for (let i = 0; i < 7; i++) { const t = (i + 0.35) / 7, R = (r * 0.72) * (1 - t) ** 1.12 + 0.07, y = 27.9 + t * 8.6; q.push([R, y], [R + 0.22 - t * 0.08, y + 0.32], [R * 0.93, y + 0.5]); } q.push([0.09, 36.6], [0.26, 36.9], [0.26, 37.1], [0.03, 38.1]);
  p.push(turned(q, 8, S, x, z)); return merge(p);
}

// ---------------------------------------------------------------- west wing: regular bays, two floors
function bay(w, seed = 1) {
  const low = arch(2.15, 3.9, 0.7, 8), up = arch(1.12, 11, 8.7, 6);
  return merge(wall([[-w / 2, -3], [w / 2, -3], [w / 2, 14], [-w / 2, 14]], [low, up], S, { d: 0.6, jamb: S3, glass: PANE, blocks: [4.4, 2.45, 0.075, seed] }), ...[-1, 1].map((x) => band(arch(1.02, 3.95, 3.8, 5, x * 1.07), arch(0.84, 3.95, 3.8, 5, x * 1.07), 0, -0.3, S2, false)),
    band(arch(2.62, 3.9, 0.7, 8), arch(2.38, 3.9, 0.7, 8), 0, 0.28, S2), band(arch(2.38, 3.9, 0.7, 8), low, 0, 0.12, S3, false), post(0.2, 4.6, S2, 0, 0.7, -0.35), slab(4.3, 0.18, 0.18, S2, 0, 3.8, -0.35), slab(5.2, 0.3, 0.5, S2, 0, 0.4, 0.12),
    // upper window: twin lights in a red frame, carved surround with a finial
    band(arch(1.62, 11, 8.5, 6), arch(1.4, 11, 8.5, 6), 0, 0.3, S2), band(arch(1.4, 11, 8.7, 6), up, 0, 0.14, S3, false), band(up, arch(0.96, 11, 8.7, 6), 0, -0.25, RED, false), post(0.16, 3.2, S, 0, 8.7, -0.3), slab(2.2, 0.12, 0.12, RED, 0, 10.7, -0.28),
    slab(3.7, 0.3, 0.55, S2, 0, 8.2, 0.12), place(turned([[0.26, 0], [0.42, 0.28], [0.18, 0.55], [0.02, 1.25]], 4, S2), 0, 12.55, 0.15), ...[-1.55, 1.55].map((x) => place(turned([[0.02, -0.7], [0.24, 0], [0.24, 0.25], [0.02, 0.8]], 4, S2), x, 8.2, 0.2)));
}
const rows = (x0, x1, H, n, ys) => { const out = [], s = (x1 - x0) / n; for (let i = 0; i < n; i++) for (const [y, h] of ys) { const x = x0 + (i + 0.5) * s; out.push(slab(1.7, h + 0.5, 0.12, S2, x, y - 0.25, 0), decal(rect(1.15, h, y, x), GL, 0, 0, 0.075)); } return out; };
const trims = (L, x, H, z = 0) => [slab(L, 3.8, 0.35, S2, x, -3, z + 0.1), slab(L, 0.38, 0.5, S2, x, 7.2, z + 0.12), slab(L, 0.3, 0.42, S3, x, H - 1.1, z + 0.1), slab(L, 0.55, 0.8, S2, x, H - 0.35, z + 0.1)];

function westWing() {
  const p = [], Z = 34.1, H = 14, line = (x0, x1, n) => { const w = (x1 - x0) / n, b = [1, 2, 3, 4].map((q) => bay(w, q)); for (let i = 0; i < n; i++) { p.push(put(b[(i * 3 + (i >> 2)) % 4].clone(), x0 + (i + 0.5) * w, Z)); if (i) p.push(buttress(x0 + i * w, H, Z)); }
    p.push(trims(x1 - x0, (x0 + x1) / 2, H, Z), crest(x0, x1, H + 0.2, S, { z: Z + 0.1, h: 1.5, step: 1.95 })); };
  line(-130.8, -56, 12); line(-34.6, 38.3, 12);
  // the long roof, the plain back of the front range
  p.push(roof(-130.8, -52, 23.4, 33.6, H, 3.4, TILE, 0, S), roof(-38, 38.3, 23.4, 33.6, H, 3.4, TILE, 0, S), block(-131, 38.3, -3, H, 23.4, 33.25, PL));
  // middle pavilion with the museum door
  const w = 21.4, xc = -45.3, hp = 19.5, door = arch(2.5, 5.2, 0, 10), s1 = arch(1.1, 5, 1.2, 6, -7), s2 = arch(1.1, 5, 1.2, 6, 7), up = [-7, 7].map((x) => arch(1.15, 13.6, 10.6, 6, x)); up.splice(1, 0, basket(2.75, 13.4, 1.9, 10.4, 10));
  p.push(put(merge(wall([[-w / 2, -3], [w / 2, -3], [w / 2, hp], [-w / 2, hp]], [s1, door, s2, ...up], S, { d: 0.8, jamb: S3, glass: GL, blocks: [3.6, 2.45, 0.075, 5] }), decal(arch(2.45, 5.2, 0, 10), WOOD, 0, 0, -0.7),
    band(arch(3.5, 5.2, 0, 10), arch(3.0, 5.2, 0, 10), 0, 0.75, S2), band(arch(3.0, 5.2, 0, 10), door, 0, 0.35, S), ...[0.4].map((x) => post(0.4, 5.6, S2, 0, 0, -0.5)), slab(5, 0.3, 0.3, S2, 0, 5.1, -0.45),
    ...[-7, 7].map((x) => place(band(arch(1.6, 5, 1, 6), arch(1.1, 5, 1.2, 6), 0, 0.2, S2), x, 0, 0)), ...[-7, 7].map((x) => place(merge(band(arch(1.7, 13.6, 10.3, 6), arch(1.15, 13.6, 10.6, 6), 0, 0.3, S2), post(0.15, 4.0, S2, 0, 10.6, -0.4), slab(2.3, 0.14, 0.14, RED, 0, 13.2, -0.4), slab(3.8, 0.3, 0.5, S2, 0, 10.1, 0.12)), x, 0, 0)),
    band(basket(3.35, 13.4, 2.5, 10.2, 10), basket(2.75, 13.4, 1.9, 10.4, 10), 0, 0.4, S2), ...[-1.0, 1.0].map((x) => post(0.26, 4.6, S2, x, 10.4, -0.35)), ...[-1.9, 0, 1.9].map((x) => place(band(arch(0.85, 13.2, 12.9, 5), arch(0.62, 13.2, 12.9, 5), 0, -0.3, S, false), x, 0, 0)), slab(7.4, 0.35, 0.7, S2, 0, 9.9, 0.15), balustrade(-3.4, 3.4, 9.0, S2, { h: 0.9, step: 0.7, w: 0.22, z: 0.25 }), slab(w, 0.4, 0.5, S2, 0, 16.6, 0.1),
    ...[-4.6, 4.6].flatMap((x) => [saint(2.2, S3, x, 5.2, 0.55), turned([[0.2, 4.4], [0.55, 5.2]], 6, S2, x, 0.5), turned([[0.6, 7.7], [0.7, 8.2], [0.3, 8.6], [0.02, 10.2]], 6, S2, x, 0.5)]), trims(w, 0, hp), crest(-w / 2, w / 2, hp + 0.2, S, { z: 0.1 })), xc, 38.3));
  p.push(block(-56, -34.6, -3, hp, 24, 37.4, S), roof(-55.4, -35.2, 24, 37.9, hp, 4, TILE, 1));
  for (const x of [-55.7, -49.9, -40.7, -34.9]) { const r = x === -55.7 || x === -34.9 ? 1.1 : 0.75; p.push(turned([[r, -3], [r, 7], [r + 0.2, 7.2], [r + 0.2, 7.6], [r * 0.92, 7.9], [r * 0.92, 14], [r + 0.12, 14.2], [r + 0.12, 14.6], [r * 0.85, 14.9], [r * 0.85, 20.6], [r + 0.25, 21], [r + 0.25, 21.7], [r * 0.75, 22], [r * 0.5, 24], [r * 0.72, 24.3], [r * 0.3, 25.6], [r * 0.45, 25.9], [0.03, 28]], 8, S, x, 38.4), pinnacle(0.3, 2.6, S2, x - r * 0.8, 21.4, 38.4 + r * 0.8), pinnacle(0.3, 2.6, S2, x + r * 0.8, 21.4, 38.4 + r * 0.8)); }
  // corner blocks with round turrets
  const turret = (x, z, r, h) => p.push(turned([[r, -3], [r, 7.2], [r + 0.2, 7.3], [r + 0.2, 7.7], [r * 0.96, 7.9], [r * 0.96, h - 0.8], [r + 0.35, h - 0.3], [r + 0.35, h + 0.3], [r * 0.8, h + 0.7], [r * 0.5, h + 2.6], [r * 0.62, h + 2.9], [0.05, h + 6]], 10, S, x, z));
  const corner = (x0, x1, z0, z1, h, sides, gate) => { p.push(block(x0, x1, -3, h, z0, z1, S), roof(x0 + 0.4, x1 - 0.4, z0 + 0.4, z1 - 0.4, h, 3.2, TILE, 1)); const wd = x1 - x0;
    for (const s of sides) { const L = s === 's' ? wd : z1 - z0, G = s === gate; p.push(side(merge(place(window_(1.0, 9, 12, { n: 6, w: 0.55 }), 0, G ? 1.2 : 0, 0.02), decal(arch(1.0, 12, 9, 6), GL, 0, G ? 1.2 : 0, 0.03), trims(L, 0, h), crest(-L / 2, L / 2, h + 0.2, S, { z: 0.1 }),
      // the ends of the wing have a wide portal under a small terrace between their two towers
      ...(G ? [decal(arch(2.9, 3.4, 0, 10), S3, 0, 0, 0.05), band(arch(3.5, 3.4, 0, 10), arch(2.9, 3.4, 0, 10), 0, 0.4, S2), band(arch(2.55, 3.4, 0, 10), arch(2.2, 3.4, 0, 10), 0.05, 0.22, S), decal(arch(2.2, 3.4, 0, 10), PANE, 0, 0, 0.09), post(0.36, 4.7, S2, 0, 0, 0.14), slab(8.2, 0.4, 1, S2, 0, 7.2, 0.35), balustrade(-4, 4, 7.6, S, { h: 1.1, step: 0.8, w: 0.22, z: 0.7 })] : [place(window_(1.2, 1.6, 4.2, { n: 6, w: 0.6 }), 0, 0, 0.02), decal(arch(1.2, 4.2, 1.6, 6), GL, 0, 0, 0.03)])), s, x0, x1, z0, z1)); } };
  corner(-141, -130.8, 22.8, 35.2, 17, ['s', 'w', 'n'], 'w'); p.push(spireTower(-138.7, 34.9), spireTower(-138.7, 22.7)); turret(-131, 35, 0.9, 15.4);
  corner(38.3, 49.4, 22.7, 35, 17, ['s', 'e'], 'e'); p.push(spireTower(47.2, 34.6), spireTower(47, 22.6)); turret(38.4, 34.9, 0.9, 15.4);
  // ranges around the big courtyard: plain, tiled
  const range = (x0, x1, z0, z1, h, r = 3) => p.push(block(x0, x1, -4, h, z0, z1, PL), roof(x0 - 0.3, x1 + 0.3, z0 - 0.3, z1 + 0.3, h, r, TILE, 1));
  range(-123.6, -110, -71.8, 23, 11.5); range(-123.6, 31.5, -72, -60, 11.5); range(19.6, 34, -60.2, 0.8, 10.5); range(-111, -96.8, 7.8, 23.6, 11); range(-68.3, -56.6, 8.4, 23.6, 11); range(-56.6, -35.2, 5.1, 23.6, 12.5); range(-35.2, -21.7, 8.3, 23.6, 11); range(6, 20.3, 7.7, 23.6, 11); range(20.3, 31.6, 0.8, 23.4, 11);
  p.push(side(merge(rows(-46, 46, 11.5, 15, [[1.6, 2.2], [7, 2]])), 'w', -123.65, 0, -71.8, 23), side(merge(rows(-77, 77, 11.5, 22, [[3, 2.2], [7.4, 2]])), 'n', -123.6, 31.5, -72.05, 0), side(merge(rows(-30, 30, 10.5, 9, [[1.6, 2.2], [6.4, 2]])), 'e', 0, 34.05, -60.2, 0.8));
  return p;
}

// ---------------------------------------------------------------- cloister: two storeys of wide arches round a garden with cut corners
function cloister() {
  const G = ccw([[72.8, -34.8], [66.5, -28.9], [67.6, 0.2], [73.4, 5.7], [102.6, 4.7], [108.1, -1.9], [107.2, -30.3], [101.3, -36.1]]), p = [], c = [87.4, -15.1], H = 13.6;
  const bayC = (w, one) => { const lo = arch(w * 0.4, 3.4, 0.7, 8), up = arch(w * 0.38, 9.9, 7.9, 8), hw = w * 0.4, uw = w * 0.38;
    return merge(wall([[-w / 2, -3], [w / 2, -3], [w / 2, H], [-w / 2, H]], [lo, up], S, { d: 1.1, jamb: S2, glass: '#6f6552' }), band(arch(hw + 0.35, 3.4, 0.7, 8), lo, 0, 0.18, S2), band(arch(uw + 0.3, 9.9, 7.9, 8), up, 0, 0.18, S2),
      ...(one ? [0] : [-hw / 3, hw / 3]).flatMap((x) => [post(0.2, 3.4, S, x, 0.7, -0.4), post(0.18, 2.4, S, x * 0.95, 7.9, -0.4)]), ...(one ? [] : [-hw * 0.66, 0, hw * 0.66].map((x) => place(band(arch(hw * 0.33, 3.3, 3, 4), arch(hw * 0.25, 3.3, 3, 4), 0, 0, S, false), x, 0, -0.38))),
      slab(2 * hw, 0.2, 0.2, S, 0, 3.05, -0.4), slab(2 * uw, 0.2, 0.2, S, 0, 9.7, -0.4), slab(w, 0.4, 0.5, S2, 0, 7, 0.1), slab(w, 0.5, 0.6, S2, 0, H - 0.4, 0.1)); };
  G.forEach((a, i) => { const b = G[(i + 1) % 8], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = L > 15 ? 4 : 1, w = L / n; let ex = (b[0] - a[0]) / L, ez = (b[1] - a[1]) / L;
    let nx = -ez, nz = ex; const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; if (nx * (c[0] - mx) + nz * (c[1] - mz) < 0) { nx = -nx; nz = -nz; } const ry = Math.atan2(nx, nz), one = bayC(w, n === 1);
    for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; p.push(put(one.clone(), a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, ry)); }
    for (let k = 0; k < n; k++) { const t = k / n; p.push(put(merge(slab(1.0, 10, 1.0, S2, 0, -3, 0.35), slab(0.75, 6.6, 0.7, S, 0, 7, 0.25), pinnacle(0.55, 4, S, 0, H, 0.2)), a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, ry)); }
    p.push(put(crest(-L / 2, L / 2, H, S, { h: 1.2, step: 2 }), mx, mz, ry)); });
  // gallery terraces, then the higher ranges behind them
  p.push(ringLid(G, H + 0.05, '#cdbf9f'));
  const range = (x0, x1, z0, z1, h, k = 1, r = 2.8) => p.push(block(x0, x1, -4, h, z0, z1, PL), roof(x0, x1, z0, z1, h, r, TILE, k));
  range(46, 61, -43.2, 17, 14.8); range(61, 131.5, -45, -41, 14.8, 1, 1.4); range(113.5, 132.6, -41, 2, 15.4); range(113.5, 127.4, 2, 10, 14.5, 1, 2);
  p.push(side(merge(rows(-22, 22, 15, 6, [[5.4, 2.6], [10.4, 2.6]])), 'e', 0, 132.65, -44, 1.5), side(merge(rows(-28, 28, 15, 9, [[2.4, 2.4], [8.4, 2.4]])), 'w', 45.95, 0, -43, 16));
  // stone fountain bowl in the garden
  p.push(turned([[2.2, -1], [2.2, 0.5], [2.0, 0.5], [2.0, 0.3], [0.3, 0.3], [0.3, 1.2], [0.9, 1.5], [0.02, 1.5]], 12, S2, 87.4, -15.1));
  // low entrance between wing and church
  p.push(put(merge(wall([[-4.9, -3], [4.9, -3], [4.9, 11.5], [-4.9, 11.5]], [basket(2.6, 4.4, 1.6, 0, 8)], S, { d: 1.4, jamb: S3, glass: '#4a3a2e', blocks: [2.6, 1.55, 0.075, 13] }), band(basket(3.3, 4.4, 2.2, 0, 8), basket(2.6, 4.4, 1.6, 0, 8), 0, 0.35, S2), slab(9.8, 0.4, 0.5, S2, 0, 7.6, 0.1), ...[-2.6, 0, 2.6].map((x) => merge(band(arch(0.95, 9.4, 8.4, 5), arch(0.65, 9.4, 8.4, 5), 0, 0.14, S2), decal(arch(0.65, 9.4, 8.4, 5), GL, 0, 0, 0.03)).translate(x, 0, 0)), slab(9.8, 0.5, 0.7, S2, 0, 11.1, 0.1), crest(-4.9, 4.9, 11.6, S, { z: 0.1 })), 54.3, 33.9), block(49.4, 59.4, -3, 11.5, 17, 32.4, S));
  return p;
}
/** Terrace between the garden outline and the ranges: a flat ring. */
function ringLid(G, y, color) { const c = [87.4, -15.1], q = []; // fan from each garden edge to the matching point on the rectangle
  const pr = (p) => { const dx = p[0] - c[0], dz = p[1] - c[1], k = Math.min(dx > 0 ? 26.1 / dx : -26.4 / dx, dz > 0 ? 28.1 / dz : -25.9 / dz); return [c[0] + dx * k, c[1] + dz * k]; };
  const n = G.length; for (let i = 0; i < n; i++) { const a = G[i], b = G[(i + 1) % n], m = 6; for (let k = 0; k < m; k++) { const P = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], u = P(k / m), v = P((k + 1) / m), U = pr(u), V = pr(v); q.push(u[0], y, u[1], v[0], y, v[1], V[0], y, V[1], u[0], y, u[1], V[0], y, V[1], U[0], y, U[1]); } }
  const g = mesh(q, color); if (g.attributes.normal.array[1] < 0) { const a = g.attributes.position.array; for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) { const t = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = t; } g.computeVertexNormals(); }
  return g; }

// ---------------------------------------------------------------- south portal: 12 m wide, 32 m high, a stone lace of piers, saints and canopies
function portal() {
  const p = [], canopy = (x, y, z, r = 0.55, h = 1.9) => (spikes(x, y + h * 0.28, z, r), turned)([[r * 0.7, y], [r, y + h * 0.12], [r * 0.95, y + h * 0.3], [r * 0.45, y + h * 0.42], [r * 0.6, y + h * 0.52], [r * 0.25, y + h * 0.62], [0.02, y + h]], 6, S2, x, z);
  function spikes(x, y, z, r) { const q = [], n = 6; for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI, b = ((i + 1) / n) * 2 * PI, m = (a + b) / 2; q.push(x + r * 1.04 * Math.cos(b), y, z + r * 1.04 * Math.sin(b), x + r * 1.04 * Math.cos(a), y, z + r * 1.04 * Math.sin(a), x + r * 1.15 * Math.cos(m), y + r * 0.95, z + r * 1.15 * Math.sin(m)); } p.push(mesh(q, S)); }
  const bracket = (x, y, z, r = 0.5) => turned([[r * 0.25, y - 0.9], [r * 0.7, y - 0.35], [r, y - 0.2], [r, y]], 6, S2, x, z);
  const niche = (x, y, z, h, r = 0.55) => p.push(bracket(x, y, z, r), saint(h, S3, x, y, z), canopy(x, y + h + 0.12, z, r));
  const HW = 3.55, SP = 7.4, big = arch(HW, SP, 0, 12);
  // back plate with the great arch cut out of it, stepping in towards the top
  p.push(wall([[-6.2, -3], [6.2, -3], [6.2, 22.4], [4.4, 22.4], [4.4, 25.4], [2.6, 25.4], [2.6, 27.6], [-2.6, 27.6], [-2.6, 25.4], [-4.4, 25.4], [-4.4, 22.4], [-6.2, 22.4]], [big, arch(1.55, 18.4, 13.4, 8)], S, { d: 1.6, jamb: S2, glass: null }).translate(0, 0, 1.5));
  for (const s of [1, -1]) p.push(slab(1.6, 25.4, 1.4, S, s * 5.4, -3, 0.75), slab(1.6, 3, 1.4, S, s * 3.6, 22.4, 0.75)); p.push(slab(5.6, 2.2, 1.4, S, 0, 25.4, 0.75), slab(8.8, 0.4, 1.3, S, 0, 22, 0.75));
  // archivolts, each a step further out, with carved bosses
  [[HW + 0.5, HW, 1.75], [HW + 0.95, HW + 0.5, 2.05]].forEach(([a, b, z], k) => p.push(band(arch(a, SP, 0, 12), arch(b, SP, 0, 12), 1.4, z, k ? S2 : S)));
  p.push(band(arch(HW, SP, 0, 12), arch(HW - 0.4, SP, 0, 12), 0.2, 1.1, S2));
  for (let i = 1; i < 12; i++) { const t = (i / 12) * PI, r = HW + 0.72; p.push(place(slab(0.42, 0.42, 0.3, S3, 0, -0.2, 0), r * Math.cos(t), SP + r * Math.sin(t), 2.1, [0, 0, t])); }
  // two doors, the prince on the middle post, tympanum with two reliefs
  p.push(wall([[-HW, -0.5], [HW, -0.5], [HW, 11.2], [-HW, 11.2]], [-1.55, 1.55].map((x) => basket(1.15, 4.5, 0.7, 0, 6, x)), S2, { d: 0.35, jamb: S3, glass: WOOD }).translate(0, 0, 0.85));
  for (const x of [-1.55, 1.55]) p.push(place(band(basket(1.42, 4.5, 0.98, 0, 6), basket(1.15, 4.5, 0.7, 0, 6), 0.85, 1.05, S), x, 0, 0), post(0.06, 5, '#3f281d', x, 0, 0.52), slab(2.5, 1.9, 0.12, S3, x * 0.98, 6.2, 0.92), ...[-0.75, 0, 0.75].map((d) => saint(1.4, S, x + d, 6.4, 1.08)), saint(1.2, S, x - Math.sign(x) * 0.7, 8.3, 1.05));
  p.push(slab(0.55, 3.2, 0.7, S, 0, 0, 1.15), slab(0.8, 0.3, 1, S2, 0, 3.1, 1.2), saint(2.3, S3, 0, 3.4, 1.35), canopy(0, 5.8, 1.3, 0.55, 2), slab(6.6, 0.28, 0.4, S, 0, 5.75, 0.95));
  for (const s of [1, -1]) for (let k = 0; k < 3; k++) { const x = s * (HW - 0.3 + k * 0.42), z = 1.0 + k * 0.45; p.push(turned([[0.2, 0], [0.3, 0.5], [0.16, 0.7], [0.16, 2.2], [0.26, 2.4]], 6, S2, x, z)); if (k !== 1) { p.push(saint(1.75, S3, x, 2.45, z), canopy(x, 4.3, z, 0.36, 1.6)); } }
  // window over the door
  p.push(decal(arch(1.55, 18.4, 13.4, 8), GL, 0, 0, 0.75), band(arch(2.15, 18.4, 13.2, 8), arch(1.85, 18.4, 13.2, 8), 1.5, 2.0, S2), band(arch(1.85, 18.4, 13.4, 8), arch(1.55, 18.4, 13.4, 8), 1.5, 1.72, S), post(0.16, 6.4, S, 0, 13.4, 1.0), slab(3, 0.14, 0.16, S, 0, 16, 1.0), slab(3, 0.14, 0.16, S, 0, 18.3, 1.0), slab(5, 0.4, 0.8, S2, 0, 12.75, 1.8));
  for (let i = 0; i < 8; i++) for (const s of [1, -1]) p.push(slab(0.2, 0.36, 0.2, S3, s * 2.0, 13.7 + i * 0.6, 2.05));
  for (const s of [1, -1]) { for (let i = 0; i < 7; i++) p.push(slab(0.32, 0.32, 0.22, S3, s * 4.28, 2.6 + i * 1.25, 2.1), slab(0.3, 0.3, 0.2, S3, s * 2.5, 13.6 + i * 1.05, 1.55)); }
  // the piers: slim shafts in steps, saints under canopies in four tiers
  for (const s of [1, -1]) {
    p.push(slab(1.5, 14.5, 1.5, S, s * 5.35, -3, 2.0), slab(1.3, 8.5, 1.2, S, s * 5.35, 11.5, 1.8), slab(1.75, 0.4, 1.8, S2, s * 5.35, 2.4, 2.0), slab(1.75, 0.35, 1.8, S2, s * 5.35, 11.3, 2.0), slab(1.6, 0.35, 1.5, S2, s * 5.35, 19.8, 1.85));
    for (const [y, h] of [[3.6, 2], [8, 1.9], [12.9, 1.9], [16.7, 1.7]]) niche(s * 5.35, y, y > 11 ? 2.6 : 2.95, h, 0.55);
    for (const d of [-0.78, 0.78]) p.push(turned([[0.2, -2], [0.2, 6], [0.3, 6.2], [0.18, 6.5], [0.18, 13.5], [0.3, 13.8], [0.15, 14.1], [0.13, 20.6], [0.28, 20.9], [0.02, 23.6]], 6, S2, s * 5.35 + d, 2.5));
    p.push(pinnacle(0.85, 8.6, S, s * 5.35, 20, 1.8, 6)); for (const [y, h] of [[13.9, 1.8], [18.2, 1.6]]) niche(s * 3.15, y, 1.95, h, 0.45);
    p.push(turned([[0.22, 11.6], [0.22, 21.4], [0.42, 21.8], [0.2, 22.2], [0.02, 26.6]], 6, S2, s * 4.2, 1.9), pinnacle(0.62, 6.4, S, s * 3.4, 23.6, 1.6, 6), pinnacle(0.55, 5.4, S, s * 6.35, 20.4, 1.3, 6));
  }
  // Our Lady of Belém over the window, the archangel on top
  p.push(slab(2.4, 0.4, 1, S2, 0, 20.4, 1.8), bracket(0, 21.4, 2.1, 0.8), saint(2.7, '#cfc1a1', 0, 21.4, 2.1), canopy(0, 24.3, 2.0, 0.95, 4.2), turned([[0.5, 26.4], [0.5, 28.6], [0.75, 28.9], [0.3, 29.4], [0.42, 30]], 6, S2, 0, 1.3), saint(1.9, S, 0, 30, 1.3), place(slab(1.5, 0.7, 0.08, S), 0, 31.1, 1.15));
  for (const s of [1, -1]) p.push(pinnacle(0.55, 5, S, s * 1.9, 27, 1.4, 6), crest(s > 0 ? 2.6 : -4.4, s > 0 ? 4.4 : -2.6, 25.4, S, { z: 1.4, h: 1.1 }), turned([[0.16, 20.8], [0.16, 24.4], [0.3, 24.7], [0.02, 26.8]], 6, S2, s * 1.35, 2.0));
  // shade in the depth: what lies behind the front plane of the piers gets darker
  const g = merge(p), v = g.attributes.position.array, c = g.attributes.color.array; for (let i = 0; i < v.length; i += 3) { const f = 0.56 + 0.4 * Math.min(1, Math.max(0, (v[i + 2] - 0.7) / 2)); c[i] *= f; c[i + 1] *= f * 0.985; c[i + 2] *= f * 0.96; } return g;
}

// ---------------------------------------------------------------- church
function church() {
  const p = [], ZS = 41.2, H = 25, w = 40; // nave x 70..110
  const nave = (up) => put(merge(wall([[-20, -3], [20, -3], [20, H], [-20, H]], up ? [-13, 13].flatMap((x) => [arch(1.75, 19, 11.2, 8, x), arch(1.35, 6.6, 3.2, 8, x)]) : [-13, 0, 13].map((x) => arch(1.5, 21, 16.5, 8, x)), S, { d: 0.9, jamb: S3, glass: GL, blocks: up ? [3, 1.55, 0.075, 6] : [8, 4.65, 0.06, 7] }), slab(40, 4.2, 0.5, S2, 0, -3, 0.12), slab(40, 0.5, 0.55, S2, 0, 9.3, 0.15), slab(40, 0.28, 0.75, S3, 0, 9.8, 0.2), slab(40, 0.4, 0.5, S3, 0, 22.7, 0.14), slab(40, 0.7, 0.9, S2, 0, H - 0.6, 0.2), slab(40, 0.25, 1.2, S, 0, H + 0.1, 0.2),
    crest(-20, 20, H + 0.35, S, { h: 2.1, step: 1.35, z: 0.3 })), 90, up ? ZS : 14.2, up ? 0 : PI);
  p.push(nave(true), nave(false));
  for (const x of [77, 103]) p.push(put(merge(window_(1.75, 11.2, 19, { rich: true, w: 1.15 }), window_(1.35, 3.2, 6.6, { rich: true, w: 0.85 })), x, ZS));
  // clustered wall shafts with tall pinnacles
  for (const x of [70.9, 83, 97, 109.6]) { p.push(slab(1.1, 28.4, 0.9, S2, x, -3, ZS + 0.4), turned([[0.34, -3], [0.34, 9], [0.55, 9.4], [0.3, 9.9], [0.3, 22.4], [0.6, 22.9], [0.42, 23.4], [0.42, 25.4]], 6, S, x, ZS + 0.95), pinnacle(0.8, 7, S, x, 25.4, ZS + 0.5, 6)); }
  for (const x of [73.8, 80.1, 99.9, 106.2]) p.push(pinnacle(0.5, 4.6, S, x, 25.3, ZS + 0.35)); for (const x of [71, 79, 90, 101, 109]) p.push(pinnacle(0.7, 6, S, x, 25.3, 14));
  p.push(put(portal(), 90, ZS - 0.2), roof(59.6, 116, 14.6, 40.6, H - 0.2, 4.6, TILE, 0, S), block(59.4, 70.2, -3, H, 14, 33, S), side(merge(crest(-9.5, 9.5, H, S, { h: 1.9, z: 0.1 }), slab(19, 0.7, 0.8, S2, 0, H - 0.6, 0.1), place(window_(1.9, 14, 18.5, { w: 0.9 }), 0, 0, 0.02), decal(arch(1.9, 18.5, 14, 8), GL, 0, 0, 0.04)), 'w', 59.4, 0, 14, 33));
  // bell tower: square shaft, octagon with arches, ribbed mitre dome
  const x0 = 59.3, x1 = 70.3, z0 = 32.2, z1 = 43.2, cx = 64.8, cz = 37.7, TH = 31, bell = [-2.35, 2.35].map((x) => arch(1.0, 28, 24.6, 6, x));
  for (const s of ['s', 'w', 'n', 'e']) { const hi = s === 'n' || s === 'e', lowH = s === 's' ? [arch(1.3, 16.4, 11.4, 8), arch(1.0, 6.2, 3.4, 6)] : s === 'w' ? [arch(1.3, 16.4, 11.4, 8)] : [];
    p.push(side(merge(wall([[-5.5, -3], [5.5, -3], [5.5, TH], [-5.5, TH]], [...lowH, ...bell], S, { d: 0.9, jamb: S3, glass: PANE, blocks: hi ? [5.5, 4.65, 0.06, 8] : [3.4, 1.9, 0.075, 9] }), slab(11, 4.2, 0.4, S2, 0, -3, 0.1), slab(11.2, 0.5, 0.6, S2, 0, 9.3, 0.15), slab(11.2, 0.55, 0.7, S2, 0, 22.4, 0.15), slab(11.6, 0.8, 1, S2, 0, TH - 0.7, 0.15), crest(-5.6, 5.6, TH + 0.1, S, { h: 1.9, z: 0.3 }),
      ...(lowH.length ? [window_(1.3, 11.4, 16.4, { rich: true, w: 0.9 })] : []), ...(s === 's' ? [window_(1.0, 3.4, 6.2, { w: 0.6, n: 6 })] : []), ...[-2.35, 2.35].map((x) => place(merge(band(arch(1.45, 28, 24.4, 6), arch(1.0, 28, 24.6, 6), 0, 0.3, S2), slab(2, 0.9, 0.2, S2, 0, 24.6, -0.2)), x, 0, 0)), slab(0.5, 5.6, 0.5, S2, 0, 23.4, 0.2)), s, x0, x1, z0, z1)); }
  for (const a of [1, -1]) for (const b of [1, -1]) p.push(turned([[0.95, -3], [0.95, 9.3], [1.1, 9.5], [1.1, 9.9], [0.85, 10.2], [0.85, 22.3], [1.0, 22.6], [1.0, 23], [0.8, 23.3], [0.8, 32.6], [1.15, 33], [1.15, 33.5], [0.6, 34], [0.4, 36], [0.62, 36.4], [0.04, 39.2]], 8, S, cx + a * 5.35, cz + b * 5.35));
  p.push(turned([[5.0, TH], [5.0, 32.6], [4.7, 32.8], [4.7, 37.4], [5.35, 37.8], [5.35, 38.3], [5.05, 38.5]], 8, S, cx, cz));
  for (let i = 0; i < 8; i++) { const t = (i / 8) * 2 * PI, r = 4.7 * Math.cos(PI / 8), u = t + PI / 8; p.push(place(merge(band(arch(1.2, 35.6, 33, 6), arch(0.85, 35.6, 33, 6), 0, 0.26, S2), decal(arch(0.85, 35.6, 33, 6), PANE, 0, 0, 0.04)), cx + r * Math.sin(t), 0, cz + r * Math.cos(t), [0, t, 0]), turned([[0.42, 32.4], [0.42, 38.2], [0.6, 38.5], [0.34, 39], [0.24, 40.2], [0.36, 40.4], [0.02, 42.2]], 5, S2, cx + 5.05 * Math.sin(u), cz + 5.05 * Math.cos(u))); }
  // tall ribbed cupola with a small lantern
  const DR = [[4.75, 38.4], [5.0, 40], [4.98, 41.6], [4.7, 43.3], [4.15, 45], [3.3, 46.6], [2.25, 47.9], [1.25, 48.7]];
  p.push(turned(DR, 16, '#d3c7ae', cx, cz, true)); for (let i = 0; i < 16; i++) { const t = (i / 16) * 2 * PI + PI / 16, q = [], W = i % 2 ? 0.17 : 0.34, U = i % 2 ? 0.16 : 0.42; for (let k = 0; k + 1 < DR.length; k++) { const P = (r, y, d) => [cx + r * Math.cos(t) - d * Math.sin(t), y, cz + r * Math.sin(t) + d * Math.cos(t)], a = DR[k], b = DR[k + 1]; for (const [d0, d1, o0, o1] of [[-W, 0, 0, U], [0, W, U, 0]]) q.push(...P(a[0] + o0, a[1], d0), ...P(b[0] + o1, b[1], d1), ...P(a[0] + o1, a[1], d1), ...P(a[0] + o0, a[1], d0), ...P(b[0] + o0, b[1], d0), ...P(b[0] + o1, b[1], d1)); } p.push(mesh(q, S)); }
  p.push(turned([[1.45, 48.6], [1.55, 49], [0.85, 49.2], [0.85, 50.5], [1.2, 50.7], [0.8, 51.4], [0.22, 52.2], [0.34, 52.5], [0.04, 53]], 8, S, cx, cz), post(0.12, 1.8, '#6a6256', cx, 52.8, cz), slab(0.8, 0.12, 0.12, '#6a6256', cx, 53.8, cz));
  // transept and chancel
  const TX0 = 114.8, TX1 = 129.4, HT = 25.5, tw = TX1 - TX0;
  const face = (L, win, h, o = {}) => merge(wall([[-L / 2, -3], [L / 2, -3], [L / 2, h], [-L / 2, h]], win, S, { d: 0.9, jamb: S3, glass: GL, blocks: L > 20 ? [6, 3.1, 0.06, 11] : [3.4, 1.9, 0.075, 10] }), slab(L, 4.2, 0.4, S2, 0, -3, 0.1), slab(L, 0.5, 0.55, S2, 0, 9.3, 0.13), slab(L, 0.7, 0.9, S2, 0, h - 0.6, 0.15), crest(-L / 2, L / 2, h + 0.1, S, { h: 2, step: 1.35, z: 0.25 }));
  p.push(side(face(tw, [arch(1.6, 19, 11.6, 8)], HT), 's', TX0, TX1, 9.8, 54.9), side(face(45, [arch(1.3, 19, 13, 8, -16)], HT), 'e', TX0, TX1, 9.8, 54.9), side(face(45, [arch(1.3, 19, 13, 8, 16)], HT), 'w', TX0, TX1, 9.8, 54.9), side(face(tw, [], HT), 'n', TX0, TX1, 9.8, 54.9), put(window_(1.6, 11.6, 19, { rich: true, w: 1.1 }), 122.1, 54.9), side(window_(1.3, 13, 19, { w: 0.8 }).translate(-16, 0, 0), 'e', TX0, TX1, 9.8, 54.9), side(window_(1.3, 13, 19, { w: 0.8 }).translate(16, 0, 0), 'w', TX0, TX1, 9.8, 54.9), roof(TX0 + 0.3, TX1 - 0.3, 10.2, 54.4, HT - 0.1, 3.8, TILE, 1));
  for (const [x, z] of [[TX0, 54.9], [TX1, 54.9], [TX0, 10], [TX1, 10]]) p.push(turned([[1.0, -3], [1.0, 9.3], [1.15, 9.5], [1.15, 9.9], [0.9, 10.2], [0.9, 26], [1.25, 26.4], [1.25, 27], [0.65, 27.4], [0.42, 29.6], [0.65, 30], [0.04, 33]], 8, S, x, z));
  p.push(turned([[2.3, -3], [2.3, 9.3], [2.5, 9.5], [2.5, 9.9], [2.25, 10.2], [2.25, 27], [2.6, 27.5], [2.6, 28.2], [2.0, 28.6], [1.3, 30.4], [0.05, 33]], 8, S, 112.4, 42.6), block(109.9, TX0 + 0.2, -3, 24, 14, 42.4, S));
  const CX0 = 129.2, CX1 = 154.1, HC = 22.5, cw = CX1 - CX0, rw = (x, y, h) => merge(slab(2.9, 0.35, 0.5, S2, x, y - 0.35, 0.1), slab(2.9, 0.4, 0.6, S2, x, y + h, 0.12), slab(0.4, h, 0.35, S2, x - 1.2, y, 0.08), slab(0.4, h, 0.35, S2, x + 1.2, y, 0.08));
  const plain = (L, xs) => merge(wall([[-L / 2, -3], [L / 2, -3], [L / 2, HC], [-L / 2, HC]], xs.map((x) => rect(2, 4.6, 13.6, x)), S, { d: 0.8, jamb: S3, glass: GL, blocks: [4.6, 2.6, 0.075, 12] }), ...xs.map((x) => rw(x, 13.6, 4.6)), slab(L, 4.2, 0.4, S2, 0, -3, 0.1), slab(L, 0.5, 0.5, S2, 0, 10, 0.12), slab(L, 0.9, 1.0, S2, 0, HC - 0.8, 0.15), balustrade(-L / 2, L / 2, HC + 0.1, S, { h: 1.3, step: 0.9, w: 0.26, z: 0.2 }));
  p.push(side(plain(cw, [-6, 2, 9]), 's', CX0, CX1, 18.2, 35.1), side(plain(cw, [-9, -2, 6]), 'n', CX0, CX1, 18.2, 35.1), side(plain(16.9, []), 'e', CX0, CX1, 18.2, 35.1), roof(CX0, CX1 - 0.4, 18.6, 34.7, HC, 3.4, TILE, 1));
  for (const [x, z] of [[CX1 - 0.3, 34.8], [CX1 - 0.3, 18.5], [141.6, 35.2], [141.6, 18]]) p.push(turned([[1.25, -3], [1.25, 10], [1.4, 10.1], [1.4, 10.5], [1.15, 10.6], [1.15, 23], [1.5, 23.3], [1.5, 23.8], [1.0, 24.4], [0.5, 25], [0.05, 26.6]], 10, S, x, z));
  p.push(block(129, 134.6, -3, 11, 35, 44.6, S), roof(129, 134.6, 35, 44.6, 11, 1.8, TILE, 1), slab(6.4, 0.5, 10.2, S2, 131.8, 10.6, 39.8), block(127.5, 134.2, -3, 11, 9.6, 18.4, S));
  return p;
}
export const jeronimos = () => weather(bake(A, O, westWing(), cloister(), church()), 0.1, 0.16, 4);
export const jerPortal = () => portal();
export const JER_COL = boxes(A, O, [
  [-141, -130.8, 21, 36, 20], [-130.8, -56, 23.4, 34.8, 16], [-56.8, -33.8, 24, 38.9, 20], [-34.6, 38.3, 23.4, 34.8, 16], [38.3, 49.4, 21, 36, 20], [49.4, 59.4, 17, 34.2, 12], // south front
  [59, 70.6, 14, 43.5, 32], [70.2, 114.8, 14, 41.7, 26], [83.6, 96.4, 41.2, 44, 26], [110, 114.8, 41, 45, 28], [114.2, 130, 9.6, 55.5, 26], [129.2, 154.8, 17.6, 35.8, 23], [129, 134.6, 35, 44.7, 11], [127.4, 134.2, 9.6, 18.4, 11],
  [46, 66.8, -43.6, 17, 15], [66.8, 108, -45, -36, 15], [108, 132.8, -45.6, 2, 15], [66.8, 127.4, 5, 14.2, 15], [108, 127.4, 2, 10.5, 15], // cloister ranges
  [-123.7, -110, -72, 23.4, 12], [-110, 31.5, -72, -60, 12], [19.6, 34, -60.2, 0.8, 11], [-111, -96.8, 7.8, 23.6, 11], [-68.3, -21.7, 5.1, 23.6, 12], [6, 31.6, 0.8, 23.6, 11]]);
