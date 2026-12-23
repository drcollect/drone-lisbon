// Lisbon street trees. Indexed geometries.
//   makeTree(kind, variant 0|1) → { trunk, leaves }   trunk: position/normal/color, leaves: position/normal/color/uv
//   makeTreeLow(kind)           → one geometry with uv (<= 60 triangles), drawn with the leaf material only
//   leafTexture()               → 2×2 atlas (near-white, multiplied by the vertex tint) with coverage-keeping mipmaps
//   leafMaterial(params)        → alpha-tested double-sided material that keeps the spherical crown normals on back faces
import * as THREE from 'three';
import { rng, clamp, lerp, smooth } from '../util.js';

export const TREE_KINDS = ['plane', 'nettle', 'jacaranda', 'palm', 'pine', 'cypress', 'olive', 'orange'];

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const mul3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

// ---------------------------------------------------------------------------------------------- leaf atlas

const S = 1024, H = S / 2;
// Atlas cells in uv [u0, v0, u1, v1]. Canvas y runs down, v runs up.
const CELL = { broad: [0, .5, .5, 1], fine: [.5, .5, 1, 1], frond: [0, 0, 352 / S, .5], needle: [.5, 0, 1, .5] };
const SOLID = [408 / S, .14, 488 / S, .47]; // opaque strip beside the frond, for far-away trunks
const BALL = [392 / S, 8 / S, 504 / S, 120 / S]; // round disc below the strip, for fruit

const grey = (v, warm = 0) => {
  const f = (x) => Math.round(255 * clamp(x, 0, 1));
  return `rgb(${f(v * (1 + warm * .06))},${f(v)},${f(v * (.93 - warm * .1))})`;
};

function drawLeaf(g, x, y, ang, len, wid, v, warm, veins) {
  g.save(); g.translate(x, y); g.rotate(ang);
  const path = () => {
    g.beginPath(); g.moveTo(0, 0);
    g.bezierCurveTo(len * .12, -wid * .72, len * .55, -wid * .62, len, 0);
    g.bezierCurveTo(len * .55, wid * .62, len * .12, wid * .72, 0, 0);
  };
  path(); g.fillStyle = grey(v, warm); g.fill();
  if (veins) { // one half catches less light, plus a pale midrib
    g.save(); path(); g.clip(); g.fillStyle = 'rgba(0,0,0,.13)'; g.fillRect(0, 0, len, wid);
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(0, 0); g.lineTo(len * .95, 0); g.stroke();
    g.strokeStyle = 'rgba(0,0,0,.10)'; g.lineWidth = 1.4;
    for (let i = 1; i < 5; i++) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(len * i * .17, 0); g.lineTo(len * (i * .17 + .17), s * wid * .5); g.stroke(); }
    g.restore();
  }
  g.restore();
}

const backing = (g, r, rad, len, wid, n, v0 = .5) => { for (let i = 0; i < n; i++) { const a = r() * 6.283, d = rad * Math.sqrt(r()), b = r() * 6.283;
  drawLeaf(g, H / 2 + Math.cos(a) * d - Math.cos(b) * len / 2, H / 2 + Math.sin(a) * d - Math.sin(b) * len / 2, b, len, wid, v0 + .16 * r(), r() * 2 - 1, false); } };

function drawBroad(g, r) {
  backing(g, r, 120, 60, 34, 90);
  // Twigs run out from the middle; leaves sit alternately on them, the back layer darker than the front one.
  for (let layer = 0; layer < 3; layer++) {
    const twigs = [9, 8, 6][layer], v0 = [.66, .8, .94][layer], reach = [236, 226, 180][layer];
    for (let t = 0; t < twigs; t++) {
      const a0 = (t + r() * .8) / twigs * Math.PI * 2 + layer, L = reach * (.66 + .34 * r()), bend = (r() - .5) * .9;
      const n = Math.round(L / 27);
      const at = (s) => { const a = a0 + bend * s; return [H / 2 + Math.cos(a) * L * s * .8, H / 2 + Math.sin(a) * L * s * .8]; };
      g.strokeStyle = grey(.5, .8); g.lineWidth = 3.5; g.beginPath(); g.moveTo(H / 2, H / 2);
      for (let i = 1; i <= 8; i++) g.lineTo(...at(i / 8)); g.stroke();
      for (let i = 1; i <= n; i++) {
        const s = i / n, [x, y] = at(s), side = i % 2 ? 1 : -1, end = i === n;
        const a = a0 + bend * s + (end ? 0 : side * (.65 + .5 * r())), len = (58 + 26 * r()) * (end ? .9 : 1), wid = len * (.5 + .12 * r());
        const ex = x + Math.cos(a) * len - H / 2, ey = y + Math.sin(a) * len - H / 2;
        if (Math.hypot(ex, ey) > 250) continue;
        drawLeaf(g, x, y, a, len, wid, v0 * (.9 + .16 * r()), r() * 2 - 1, true);
      }
    }
  }
  for (let i = 0; i < 6; i++) drawLeaf(g, H / 2 + (r() - .5) * 26, H / 2 + (r() - .5) * 26, i * 1.05 + r() * .5, 56 + 16 * r(), 34, .88 + .1 * r(), r() * 2 - 1, true);
}

function drawFine(g, r) {
  // Feathery sprays: every spray is a curved stem with pairs of narrow leaflets.
  backing(g, r, 105, 34, 11, 420);
  for (let layer = 0; layer < 3; layer++) {
    const n = [15, 14, 11][layer], v0 = [.66, .82, .97][layer];
    for (let t = 0; t < n; t++) {
      const a0 = (t + r() * .8) / n * Math.PI * 2 + layer * .7, L = [238, 226, 176][layer] * (.74 + .26 * r()), bend = (r() - .5) * 1.1;
      const at = (s) => { const a = a0 + bend * s; return [H / 2 + Math.cos(a) * L * s, H / 2 + Math.sin(a) * L * s]; };
      g.strokeStyle = grey(.55, .5); g.lineWidth = 2.6; g.beginPath(); g.moveTo(H / 2, H / 2);
      for (let i = 1; i <= 8; i++) g.lineTo(...at(i / 8)); g.stroke();
      const m = Math.round(L / 15.5), v = v0 * (.92 + .12 * r()), w = r() * 2 - 1;
      for (let i = 2; i <= m; i++) {
        const s = i / m, [x, y] = at(s), len = (24 + 9 * r()) * Math.sin(Math.PI * clamp(s * .8 + .14, 0, 1)) + 12;
        for (const side of [-1, 1]) {
          const a = a0 + bend * s * 1.6 + side * (.7 + .35 * r());
          if (Math.hypot(x + Math.cos(a) * len - H / 2, y + Math.sin(a) * len - H / 2) > 250) continue;
          drawLeaf(g, x, y, a, len, 11, v * (.88 + .18 * r()), w, false);
        }
      }
    }
  }
  backing(g, r, 34, 32, 11, 46, .76); // hides the hub where the stems meet
}

function drawFrond(g, r) {
  // Stem up the middle of a 352 px wide strip; the picture is squeezed lengthwise (4.3 m of frond in 512 px).
  const cx = 176, top = 8, bot = 506, n = 74;
  for (let i = 0; i < n; i++) {
    const s = i / (n - 1), y = lerp(bot - 34, top + 14, s);
    const len = 164 * Math.pow(Math.sin(Math.PI * lerp(.13, .985, Math.pow(s, .85))), .62) * (.9 + .12 * r());
    for (const side of [-1, 1]) {
      const rise = lerp(20, 58, s * s) * (.8 + .5 * r()), th = lerp(6.4, 5, s), v = (.76 + .24 * r()) * (i % 2 ? 1 : .88);
      const x1 = cx + side * len, y1 = Math.max(4, y - rise);
      g.fillStyle = grey(v, r() - .3); g.beginPath(); g.moveTo(cx, y + th * .5);
      g.quadraticCurveTo(cx + side * len * .5, y - rise * .35 + th * .75, x1, y1);
      g.quadraticCurveTo(cx + side * len * .5, y - rise * .35 - th * .55, cx, y - th * .5); g.fill();
    }
  }
  g.fillStyle = grey(.98, 1); g.beginPath(); g.moveTo(cx - 8, 512); g.lineTo(cx - 2, top + 8); g.lineTo(cx + 2, top + 8); g.lineTo(cx + 8, 512); g.fill();
}

function drawNeedles(g, r) {
  // Many round tufts of needles; the outer ones make a bristly edge.
  backing(g, r, 150, 60, 5, 900);
  const tufts = [];
  for (let i = 0; i < 40; i++) { const a = i * 2.39996, d = 184 * Math.sqrt((i + .5) / 40); tufts.push([H / 2 + Math.cos(a) * d + (r() - .5) * 24, H / 2 + Math.sin(a) * d + (r() - .5) * 24, r()]); }
  tufts.sort((a, b) => a[2] - b[2]);
  for (const [x, y, k] of tufts) {
    const v0 = lerp(.62, .98, k), out = Math.atan2(y - H / 2, x - H / 2);
    for (let j = 0; j < 46; j++) {
      const a = out + (r() + r() - 1) * 2.5, L = 40 + 24 * r(), ex = x + Math.cos(a) * L, ey = y + Math.sin(a) * L;
      if (Math.hypot(ex - H / 2, ey - H / 2) > 250) continue;
      g.strokeStyle = grey(v0 * (.86 + .22 * r()), r() - .5); g.lineWidth = 3.1;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + ex) / 2 + (r() - .5) * 8, (y + ey) / 2 + (r() - .5) * 8, ex, ey); g.stroke();
    }
  }
}

let atlas = null;
/** RGBA atlas, 1024². Shared: the same texture object is returned on every call. */
export function leafTexture() {
  if (atlas) return atlas;
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d', { willReadFrequently: true });
  [[drawBroad, 0, 0], [drawFine, H, 0], [drawFrond, 0, H], [drawNeedles, H, H]].forEach(([draw, x, y], i) => {
    g.save(); g.beginPath(); g.rect(x, y, H, H); g.clip(); g.translate(x, y); draw(g, rng(71 + i)); g.restore();
  });
  const r = rng(9); // opaque strip: faint upright streaks
  for (let x = 388; x < 504; x += 4) { g.fillStyle = grey(.8 + .2 * r()); g.fillRect(x, H + 10, 4, 372); }
  g.fillStyle = grey(1); g.beginPath(); g.arc(448, S - 64, 53, 0, 7); g.fill();

  // Fill the colour of transparent texels with the local mean, then build mipmaps whose alpha is scaled so that each
  // cell keeps the share of texels that pass the alpha test. Without this, far crowns thin out to nothing.
  let img = g.getImageData(0, 0, S, S); const d = img.data;
  for (let cy = 0; cy < 2; cy++) for (let cx = 0; cx < 2; cx++) {
    const sum = [0, 0, 0]; let n = 0;
    const each = (f) => { for (let y = cy * H; y < (cy + 1) * H; y++) for (let x = cx * H; x < (cx + 1) * H; x++) f((y * S + x) * 4); };
    each((i) => { if (d[i + 3] > 200) { sum[0] += d[i]; sum[1] += d[i + 1]; sum[2] += d[i + 2]; n++; } });
    each((i) => { if (d[i + 3] < 24) { d[i] = sum[0] / n; d[i + 1] = sum[1] / n; d[i + 2] = sum[2] / n; } });
  }
  const cover = (data, size, cx, cy, k) => { // share of a cell's texels above the threshold when alpha is multiplied by k
    const h = size / 2, w = cy && !cx ? Math.max(1, Math.floor(h * 352 / 512)) : h; let n = 0;
    for (let y = cy * h; y < (cy + 1) * h; y++) for (let x = cx * h; x < cx * h + w; x++) if (data[(y * size + x) * 4 + 3] * k >= 128) n++;
    return n / (w * h);
  };
  const want = [0, 1, 2, 3].map((c) => cover(d, S, c & 1, c >> 1, 1));
  const mips = [img]; let prev = { data: Float32Array.from(d), size: S };
  while (prev.size > 8) {
    const size = prev.size / 2, f = new Float32Array(size * size * 4), p = prev.data, ps = prev.size;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) for (let k = 0; k < 4; k++)
      f[(y * size + x) * 4 + k] = (p[((2 * y) * ps + 2 * x) * 4 + k] + p[((2 * y) * ps + 2 * x + 1) * 4 + k] + p[((2 * y + 1) * ps + 2 * x) * 4 + k] + p[((2 * y + 1) * ps + 2 * x + 1) * 4 + k]) / 4;
    const o = new ImageData(size, size); o.data.set(f);
    for (let c = 0; c < 4; c++) {
      let lo = .5, hi = 6; const cx = c & 1, cy = c >> 1, h = size / 2;
      for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (cover(f, size, cx, cy, m) < want[c]) lo = m; else hi = m; }
      for (let y = cy * h; y < (cy + 1) * h; y++) for (let x = cx * h; x < (cx + 1) * h; x++) {
        const i = (y * size + x) * 4 + 3, edge = x === cx * h || y === cy * h || x === (cx + 1) * h - 1 || y === (cy + 1) * h - 1;
        o.data[i] = c === 2 && x >= h * .77 && x < h * .97 && y < h * 1.72 ? 255 : edge ? Math.min(f[i], 90) : f[i] * hi; // edges stay clear: no lines in the sky
      }
    }
    mips.push(o); prev = { data: f, size };
  }
  g.putImageData(img, 0, 0);
  atlas = new THREE.CanvasTexture(cv);
  atlas.mipmaps = mips; atlas.generateMipmaps = false;
  atlas.colorSpace = THREE.SRGBColorSpace; atlas.anisotropy = 4;
  atlas.minFilter = THREE.LinearMipmapLinearFilter; atlas.magFilter = THREE.LinearFilter;
  atlas.name = 'leaves';
  return atlas;
}

/** Leaf material. three.js turns normals round on back faces, which would spot a crown with dark cards; this undoes it. */
export function leafMaterial(params = {}) {
  const m = new THREE.MeshStandardMaterial({ map: leafTexture(), vertexColors: true, alphaTest: .5, side: THREE.DoubleSide, roughness: .85, ...params });
  m.onBeforeCompile = (s) => { // plus a little light coming through the leaves, so shaded sides stay green
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * .14;').replace('#include <normal_fragment_begin>',
      THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''));
  };
  m.customProgramCacheKey = () => 'leaves';
  return m;
}

// ---------------------------------------------------------------------------------------------- mesh builder

class Mesh {
  constructor(uv) { this.p = []; this.n = []; this.c = []; this.t = uv ? [] : null; this.i = []; }
  get count() { return this.p.length / 3; }
  get tris() { return this.i.length / 3; }
  v(p, n, c, u = 0, w = 0) {
    this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.c.push(c[0], c[1], c[2]);
    if (this.t) this.t.push(u, w); return this.count - 1;
  }
  build() {
    const g = new THREE.BufferGeometry(), f = (a, k) => new THREE.BufferAttribute(new Float32Array(a), k);
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('color', f(this.c, 3));
    if (this.t) g.setAttribute('uv', f(this.t, 2));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(this.i), 1)); g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}

/** Bent tapering round limb through pts. rad(t) and col(t, angle, r) along it. */
function limb(m, pts, rad, seg, col, { uvBox = null } = {}) {
  const n = pts.length, rings = []; let side = null;
  for (let i = 0; i < n; i++) {
    const d = pts[Math.min(n - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize();
    side = side ?? (Math.abs(d.x) < .9 ? V(1, 0, 0) : V(0, 0, 1)); side = side.clone().addScaledVector(d, -side.dot(d)).normalize();
    const b = d.clone().cross(side), t = i / (n - 1), R = rad(t);
    rings.push(Array.from({ length: seg }, (_, k) => {
      const a = k / seg * Math.PI * 2, o = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(b, -Math.sin(a));
      return { p: pts[i].clone().addScaledVector(o, R), n: o, t, a };
    }));
  }
  const uvOf = (k, t) => (uvBox ? [lerp(uvBox[0], uvBox[2], k / seg), lerp(uvBox[1], uvBox[3], t)] : [0, 0]);
  const quad = (a, b, c, d) => m.i.push(a, b, c, a, c, d);
  const id = rings.map((ring) => ring.map((x, k) => m.v(x.p, x.n, col(x.t, x.a), ...uvOf(k, x.t))));
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) quad(id[i][k], id[i + 1][k], id[i + 1][(k + 1) % seg], id[i][(k + 1) % seg]);
}
/** Points on a quadratic curve a → b pulled toward c. */
const curve = (a, c, b, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t;
  return V(u * u * a.x + 2 * u * t * c.x + t * t * b.x, u * u * a.y + 2 * u * t * c.y + t * t * b.y, u * u * a.z + 2 * u * t * c.z + t * t * b.z); });

/** One leaf card. `out` is the outward direction there: the card's front is turned that way. */
function card(m, p, face, up, w, h, cell, shade) {
  const f = face.clone().normalize(); if (shade(p).n.dot(f) < 0) f.negate();
  const u = up.clone().addScaledVector(f, -up.dot(f)).normalize(), s = u.clone().cross(f);
  const e = .006, u0 = cell[0] + e, v0 = cell[1] + e, u1 = cell[2] - e, v1 = cell[3] - e, id = [];
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const q = p.clone().addScaledVector(s, a * w / 2).addScaledVector(u, b * h / 2), k = shade(q);
    id.push(m.v(q, k.n, k.c, a < 0 ? u0 : u1, b < 0 ? v0 : v1));
  }
  m.i.push(id[0], id[1], id[2], id[0], id[2], id[3]);
}

const rndDir = (r) => { const y = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(1 - y * y); return V(Math.cos(a) * s, y, Math.sin(a) * s); };

// ---------------------------------------------------------------------------------------------- species

/* Every broadleaf crown is a set of clumps (ellipsoids) inside an envelope. Cards sit on the clump surfaces that are not
   buried in a neighbour, so all of them count for the look. */
const SPEC = {
  plane: { h: 16, env: [[0, 10.4, 0], [5.6, 5.5, 5.6]], clumps: 15, cr: [2.0, 2.7], squash: .82, size: 2.25, cells: ['broad'], tint: ['#93ad58', '#789a4c', '#abb766'], dark: '#40562f', fork: 4.6, trunk: .36,
    bark: ['#d9d0b6', '#b9b294', '#8f8b70', '#a89b7c', '#e6dfc9'], limbs: 6, depth: .42 },
  nettle: { h: 11, env: [[0, 7.2, 0], [4.1, 3.7, 4.1]], clumps: 13, cr: [1.4, 1.9], squash: .8, size: 1.7, cells: ['broad', 'fine'], tint: ['#8caa60', '#749552', '#a2b670'], dark: '#3f5833', fork: 3.1, trunk: .24,
    bark: ['#8d8a82', '#7d7a72', '#99958b'], limbs: 6, depth: .45 },
  jacaranda: { h: 9, env: [[0, 6.3, 0], [4.3, 2.7, 4.3]], clumps: 13, cr: [1.1, 1.6], squash: .72, size: 1.5, cells: ['broad', 'fine', 'broad'], tint: ['#ab98e2', '#9785da', '#c0afec'], dark: '#62559c', fork: 2.3, trunk: .22,
    bark: ['#6b5f54', '#5a5047', '#7a6d60'], limbs: 7, depth: .5, second: '#7d9a4a' },
  olive: { h: 5, env: [[0, 3.35, 0], [2.25, 1.65, 2.15]], clumps: 11, cr: [.75, 1.05], squash: .82, size: .95, cells: ['fine'], tint: ['#a9b79a', '#93a585', '#c0c9b0'], dark: '#485440', fork: 1.25, trunk: .27,
    bark: ['#8b8274', '#6f675b', '#9c9384'], limbs: 5, depth: .45 },
  orange: { h: 4.5, env: [[0, 3.05, 0], [1.5, 1.42, 1.5]], clumps: 9, cr: [.72, .95], squash: .95, size: .72, cells: ['broad'], tint: ['#5c8f3f', '#4a7d36', '#6e9c46'], dark: '#1c3417', fork: 1.55, trunk: .085,
    bark: ['#7b7264', '#6a6255', '#8a8172'], limbs: 4, depth: .4 },
};

function shader(centre, radii, tints, dark, r, { floor = .5, clump = null, second = null } = {}) {
  // per-card tint, per-vertex light: darker inside and below, lighter outside and on top
  let base = mix3(lin(tints[Math.floor(r() * tints.length)]), lin(tints[Math.floor(r() * tints.length)]), r());
  if (second) base = second;
  const D = lin(dark), j = .9 + .2 * r();
  return (q) => {
    const e = V((q.x - centre.x) / radii[0], (q.y - centre.y) / radii[1], (q.z - centre.z) / radii[2]), len = e.length();
    let n = V(e.x / radii[0], e.y / radii[1], e.z / radii[2]).normalize(), k = lerp(.25, 1, smooth(.3, 1, len)) * lerp(floor, 1, smooth(-1, .7, e.y));
    if (clump) {
      const c = q.clone().sub(clump.p); c.y /= clump.sq; const cl = c.length() / clump.r; c.normalize();
      k *= lerp(.6, 1, smooth(-.9, .6, c.y)) * lerp(.5, 1, smooth(.4, 1, cl)); n = n.multiplyScalar(.62).addScaledVector(c, .38).normalize();
    }
    return { n, c: mul3(mix3(D, base, clamp(k * 1.12, 0, 1)), j * lerp(.82, 1.12, clamp(k, 0, 1))) };
  };
}

function clumpsFor(s, r) {
  // spread clump centres evenly over the envelope (best of many candidates), a third of them near the top
  const [c, R] = s.env, out = [];
  for (let i = 0; i < s.clumps; i++) {
    const rad = lerp(s.cr[0], s.cr[1], r()); let best = null, bd = -1;
    for (let k = 0; k < 24; k++) {
      const d = rndDir(r); if (d.y < -.62) continue;
      const f = i < 2 ? .25 : 1, wob = .9 + .18 * r();
      const p = V(c[0] + d.x * (R[0] - rad) * f * wob, c[1] + d.y * (R[1] - rad * s.squash) * f * wob, c[2] + d.z * (R[2] - rad) * f * wob);
      const near = Math.min(9, ...out.map((o) => p.distanceTo(o.p) / (rad + o.r)));
      if (near > bd) { bd = near; best = p; }
    }
    out.push({ p: best, r: rad, sq: s.squash });
  }
  return out;
}

function broadleaf(kind, variant, r) {
  const s = SPEC[kind], trunk = new Mesh(), leaves = new Mesh(true), centre = V(...s.env[0]), R = s.env[1];
  const clumps = clumpsFor(s, r), bark = s.bark.map(lin), pick = () => bark[Math.floor(r() * bark.length)];

  // --- wood
  const lean = V((r() - .5) * .07 * s.h, 0, (r() - .5) * .07 * s.h), fork = V(lean.x, s.fork, lean.z), gnarl = kind === 'olive';
  const base = s.trunk, rows = kind === 'plane' ? 6 : kind === 'olive' ? 5 : 4, seg = kind === 'plane' ? 8 : kind === 'orange' ? 6 : 8;
  const tp = curve(V(0, -.05, 0), V(lean.x * (gnarl ? -1.5 : .1), s.fork * .5, lean.z * .1), fork, rows);
  limb(trunk, tp, (t) => base * (lerp(1, .74, t) + .5 * Math.pow(1 - t, 7) + (gnarl ? .16 * Math.sin(t * 9) : 0)), seg,
    kind === 'plane' ? (t) => mul3(pick(), lerp(.72, 1, smooth(0, .12, t)) * (.92 + .14 * r()))
      : (t, a) => mul3(mix3(bark[0], pick(), .7), lerp(.6, 1, smooth(0, .2, t)) * (gnarl ? .8 + .3 * Math.sin(a * 3 + t * 5) : 1)));
  const order = clumps.map((c, i) => [c, i]).sort((a, b) => b[0].p.distanceTo(centre) - a[0].p.distanceTo(centre)).map((x) => x[0]);
  const shadeWood = (p, c) => mul3(c, lerp(.45, .95, clamp(p, 0, 1)));
  const ends = [];
  order.slice(0, s.limbs).forEach((c) => {
    const low = fork.clone().addScaledVector(UP, -.12 * r() * s.fork), mid = V(lerp(low.x, c.p.x, .62), lerp(low.y, c.p.y, .42), lerp(low.z, c.p.z, .62)), C = pick();
    const pts = curve(low, mid, c.p, 3); limb(trunk, pts, (t) => base * lerp(.66, .12, Math.pow(t, .7)), kind === 'orange' ? 3 : 5, (t) => shadeWood(1 - t * .9, C)); ends.push(pts);
  });
  order.slice(s.limbs, s.limbs + (kind === 'orange' ? 0 : 5)).forEach((c) => { // side branches leave the nearest main limb
    let from = null, dd = 1e9; for (const e of ends) for (const q of [e[1], e[2]]) { const l = q.distanceTo(c.p); if (l < dd) { dd = l; from = q; } }
    limb(trunk, curve(from, from.clone().lerp(c.p, .5).add(V(0, .3, 0)), c.p, 2), (t) => base * lerp(.26, .08, t), 3, (t) => shadeWood(.5 - t * .4, pick()));
  });

  // --- leaves
  const total = kind === 'orange' ? 450 - FRUIT * 3 : 450, area = clumps.map((c) => c.r * c.r), sum = area.reduce((a, b) => a + b, 0);
  let made = 0;
  clumps.forEach((c, ci) => {
    const n = ci === clumps.length - 1 ? total - made : Math.round(total * area[ci] / sum); made += n;
    const green = s.second ? lin(s.second) : null, own = r();
    for (let i = 0; i < n; i++) {
      let p, d;
      for (let k = 0; k < 14; k++) {
        d = rndDir(r); p = c.p.clone().add(V(d.x, d.y * c.sq, d.z).multiplyScalar(c.r * lerp(1 - s.depth, 1, Math.sqrt(r()))));
        const inside = clumps.some((o) => o !== c && V(p.x - o.p.x, (p.y - o.p.y) / o.sq, p.z - o.p.z).length() < o.r * .72);
        if (!inside && (p.y > s.env[0][1] - R[1] * .93)) break;
      }
      const f = d.clone().addScaledVector(rndDir(r), .85), z = s.size * lerp(.78, 1.22, r());
      const leafy = green && r() < .13 + own * .1;
      card(leaves, p, f, rndDir(r), z, z, CELL[leafy ? 'fine' : s.cells[i % s.cells.length]], shader(centre, R, s.tint, leafy ? '#2c4420' : s.dark, r, { clump: c, second: leafy ? green : null }));
    }
  });
  if (kind === 'orange') fruit(trunk, leaves, clumps, r);
  return { trunk, leaves, clumps };
}

const FRUIT = 20;
function fruit(wood, leaves, clumps, r) { // oranges just outside the leaves: solid ones low down (in the trunk mesh), three crossed discs higher up
  const a = new THREE.IcosahedronGeometry(1, 0).attributes.position, cols = ['#f08a18', '#e8760f', '#f59a2a'].map(lin), R = .06;
  for (let i = 0; i < 11 + FRUIT; i++) {
    const c = clumps[i % clumps.length], solid = i < 11, C = cols[i % 3]; let p;
    for (let k = 0; k < 24; k++) { const d = rndDir(r); if (solid ? d.y > .2 : d.y < -.35) continue; p = c.p.clone().add(V(d.x, d.y * c.sq, d.z).multiplyScalar(c.r * 1.08)); if (!clumps.some((o) => o !== c && p.distanceTo(o.p) < o.r)) break; }
    const at = (m, n, u, v) => m.v(p.clone().addScaledVector(n, R * n.length()), n.clone().normalize(), mul3(C, lerp(.62, 1.05, n.y * .5 + .5)), u, v);
    if (solid) { for (let k = 0; k < a.count; k += 3) wood.i.push(...[0, 1, 2].map((q) => at(wood, V().fromBufferAttribute(a, k + q).normalize()))); continue; }
    for (const [x, y] of [[V(1), V(0, 1)], [V(0, 0, 1), V(0, 1)], [V(1), V(0, 0, 1)]]) {
      const id = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => at(leaves, x.clone().multiplyScalar(s).addScaledVector(y, t), s < 0 ? BALL[0] : BALL[2], t < 0 ? BALL[1] : BALL[3]));
      leaves.i.push(id[0], id[1], id[2], id[0], id[2], id[3]);
    }
  }
}

function pine(variant, r) {
  const trunk = new Mesh(), leaves = new Mesh(true), bark = ['#8a6a52', '#7a5a45', '#9b7a60', '#6b5142'].map(lin), pick = () => bark[Math.floor(r() * bark.length)];
  const lx = variant ? .9 : -.5, fork = V(lx, 8.6, .3), centre = V(lx, 10.7, .3), R = [5.5, 2.3, 5.3];
  limb(trunk, curve(V(0, -.05, 0), V(-lx * .5, 4.5, 0), fork, 7), (t) => lerp(.34, .22, t) + .16 * Math.pow(1 - t, 9), 8, (t) => mul3(mix3(pick(), lin('#a98468'), t * .5), lerp(.65, 1, smooth(0, .15, t))));
  const clumps = [{ p: V(lx, 11.65, .3), r: 1.75, sq: .62 }];
  for (const [n, d, y, cr] of [[5, 2.15, 11.4, 1.65], [9, 4.0, 10.65, 1.5]]) for (let i = 0; i < n; i++) {
    const a = (i + r() * .5) / n * 6.283 + d, q = d * (.92 + .16 * r()); clumps.push({ p: V(lx + Math.cos(a) * q, y + (r() - .5) * .45, .3 + Math.sin(a) * q * .97), r: cr * (.88 + .24 * r()), sq: .58 });
  }
  clumps.slice(6).forEach((c, i) => { // umbrella ribs
    const from = fork.clone().add(V(0, -.9 * r(), 0)), to = c.p.clone().add(V(0, -.35, 0)), C = pick();
    limb(trunk, curve(from, V(lerp(from.x, to.x, .55), lerp(from.y, to.y, .35), lerp(from.z, to.z, .55)), to, 3), (t) => lerp(.15, .045, t), 4, (t) => mul3(C, lerp(.8, .45, t)));
  });
  let made = 0;
  clumps.forEach((c, ci) => {
    const n = ci === clumps.length - 1 ? 450 - made : 30; made += n;
    for (let i = 0; i < n; i++) {
      let d = rndDir(r); if (d.y < -.25) d.y *= -.7; d.normalize();
      const p = c.p.clone().add(V(d.x, d.y * c.sq, d.z).multiplyScalar(c.r * lerp(.6, 1, Math.sqrt(r()))));
      const z = lerp(1.05, 1.6, r()); card(leaves, p, d.clone().add(V(0, .25, 0)).addScaledVector(rndDir(r), .9), rndDir(r), z, z, CELL.needle,
        shader(V(centre.x, 9.6, centre.z), [5.6, 3.1, 5.4], ['#7f9a4c', '#6b8a44', '#8fa556'], '#24381c', r, { clump: c, floor: .12 }));
    }
  });
  return { trunk, leaves, clumps };
}

function cypress(variant, r) {
  const trunk = new Mesh(), leaves = new Mesh(true), hgt = variant ? 11.6 : 12, fat = variant ? 1.02 : .86, C = lin('#6f5d4d');
  limb(trunk, [V(0, -.05, 0), V(0, .5, 0), V(.03, 4, 0), V(0, 9.5, 0)], (t) => lerp(.2, .03, t) + .1 * Math.pow(1 - t, 8), 6, (t) => mul3(C, lerp(1, .4, smooth(0, .4, t))));
  const prof = (t) => fat * Math.pow(Math.sin(Math.PI * clamp(.13 + t * .87, 0, 1)), .62) * lerp(1.08, .72, t); // slim flame
  const lumps = Array.from({ length: 5 }, () => [r() * 6.283, 1.5 + r() * 2, r() * 6]);
  for (let i = 0; i < 450; i++) {
    const t = Math.pow((i + .5) / 450, .92), y = lerp(.75, hgt - .55, t), a = i * 2.39996 + r() * .4;
    const bump = 1 + .1 * lumps.reduce((q, l) => q + Math.sin(a * 2 + l[0] + y * l[1]), 0) / 2, rad = prof(t) * bump * lerp(.66, 1, Math.sqrt(r()));
    const d = V(Math.cos(a), 0, Math.sin(a)), p = V(d.x * rad, y, d.z * rad), w = lerp(.52, .8, r()) * lerp(1.05, .62, t), sh = shader(V(0, y - .25, 0), [prof(t) + .12, 1.6, prof(t) + .12], ['#5f8048', '#4d6f3e', '#6f8c50'], '#182a18', r, { floor: .5 });
    card(leaves, p, d.clone().add(V(0, .22, 0)).addScaledVector(rndDir(r), .7), V(d.x * .22, 1, d.z * .22), w, w * 1.75, CELL[i % 3 ? 'needle' : 'fine'], (q) => {
      const o = sh(q); o.c = mul3(o.c, lerp(.72, 1.1, t) * (.86 + .28 * (bump - .85))); o.n = V(q.x, .35, q.z).normalize(); return o; });
  }
  return { trunk, leaves, clumps: null, prof, hgt };
}

function palm(variant, r) {
  const trunk = new Mesh(), leaves = new Mesh(true), top = variant ? 7.1 : 6.7, lx = variant ? .35 : -.15, C = ['#8f7a62', '#76634f', '#a18b70'].map(lin);
  // thick trunk with leaf-scar rings, swelling to the "pineapple" of cut frond bases under the crown
  const rows = 15, pts = curve(V(0, -.05, 0), V(lx * .2, top * .5, 0), V(lx, top, 0), rows);
  limb(trunk, pts, (t) => .40 + .16 * Math.pow(1 - t, 6) + .2 * smooth(.8, .93, t) - .22 * smooth(.95, 1, t) + (Math.round(t * rows) % 2 ? .022 : -.012), 10,
    (t, a) => { const i = Math.round(t * rows), k = Math.round(a / 6.283 * 10); return mul3(t > .82 ? mix3(lin('#a5763f'), C[0], .35) : mix3(C[i % 3], C[(i * 3 + k * 2) % 3], .4), (i % 2 ? 1.08 : .66) * lerp(.75, 1, smooth(0, .15, t))); });
  const o = V(lx, top + .12, 0), centre = V(lx, top - .1, 0), g1 = ['#8fa65a', '#7c9750', '#a2b468'].map(lin), dark = lin('#2f4522'), dry = lin('#b39a5c');
  const fronds = 70; // folded ones (16 triangles) and flat ones (8 to 12)
  for (let i = 0; i < fronds; i++) {
    const s = i / (fronds - 1), a = i * 2.39996 + (r() - .5) * .3, vee = i % 7 < 3, seg = vee ? 4 : i % 7 < 5 ? 6 : 4;
    // s = 0 is the upright middle, s = 1 the lowest, hanging ring
    let el = lerp(1.45, -.62, Math.pow(s, .86)) + (r() - .5) * .14; const L = lerp(3.3, 4.25, Math.sin(Math.PI * clamp(s * .8 + .2, 0, 1))) * (.92 + .14 * r()), droop = lerp(1.05, 1.2, s) * (.85 + .3 * r());
    const n = seg, W = lerp(1.05, 1.3, r()), roll = (r() - .5) * (vee ? .5 : 1.7), warm = s > .9 ? .6 * r() : 0, tone = g1[Math.floor(r() * 3)];
    const h = V(Math.cos(a), 0, Math.sin(a)), across = V(-Math.sin(a), 0, Math.cos(a)); let p = o.clone().addScaledVector(h, .22).add(V(0, lerp(.35, -.25, s), 0));
    const ids = [];
    for (let k = 0; k <= n; k++) {
      const t = k / n, dir = h.clone().multiplyScalar(Math.cos(el)).add(V(0, Math.sin(el), 0)), nor = across.clone().cross(dir).normalize(); if (nor.y < 0 && el < 1.5) nor.negate();
      const x = across.clone().applyAxisAngle(dir, roll), y = nor.clone().applyAxisAngle(dir, roll), w = W / 2;
      const light = lerp(.32, 1, smooth(.0, .55, t)) * lerp(1.05, .62, s), col = mul3(mix3(mix3(dark, tone, clamp(light, 0, 1)), dry, warm), lerp(.8, 1.1, light));
      const N = p.clone().sub(centre).normalize().multiplyScalar(.6).addScaledVector(nor, .55).normalize(), v = lerp(CELL.frond[1], CELL.frond[3], t);
      const lift = vee ? .34 : 0, q = (sgn) => p.clone().addScaledVector(x, sgn * w * (vee ? .93 : 1)).addScaledVector(y, lift * w), um = (CELL.frond[0] + CELL.frond[2]) / 2;
      ids.push(vee ? [m3(q(-1), CELL.frond[0]), m3(p, um), m3(q(1), CELL.frond[2])] : [m3(q(-1), CELL.frond[0]), m3(q(1), CELL.frond[2])]);
      function m3(at, u) { return leaves.v(at, N, col, u, v); }
      p = p.clone().addScaledVector(dir, L / n); el -= droop / n * (.45 + 1.1 * t);
    }
    for (let k = 0; k < n; k++) for (let c = 0; c < ids[0].length - 1; c++) leaves.i.push(ids[k][c], ids[k + 1][c + 1], ids[k + 1][c], ids[k][c], ids[k][c + 1], ids[k + 1][c + 1]);
  }
  return { trunk, leaves, top, lx };
}

const raw = (kind, variant) => {
  const r = rng(1000 + TREE_KINDS.indexOf(kind) * 37 + variant * 7);
  return kind === 'palm' ? palm(variant, r) : kind === 'pine' ? pine(variant, r) : kind === 'cypress' ? cypress(variant, r) : broadleaf(kind, variant, r);
};

/** Full tree, standing on y = 0. variant 0 or 1. */
export function makeTree(kind, variant = 0) {
  const t = raw(kind, variant % 2); return { trunk: t.trunk.build(), leaves: t.leaves.build() };
}

/** Far version: a dark lumpy core, big leaf cards for the ragged outline and a three-sided trunk. One geometry, leaf material. */
export function makeTreeLow(kind) {
  const m = new Mesh(true), t = raw(kind, 0), r = rng(77 + TREE_KINDS.indexOf(kind)), s = SPEC[kind];
  const stem = (pts, r0, r1, c) => limb(m, pts, (q) => lerp(r0, r1, q), 3, () => c, { uvBox: SOLID });
  if (kind === 'palm') {
    stem([V(0, 0, 0), V(t.lx, t.top + .2, 0)], .52, .52, lin('#8a7660'));
    for (let i = 0; i < 27; i++) { // straight broad fronds standing for the seventy bent ones of the near tree
      const k = i / 26, a = i * 2.39996, el = lerp(1.3, -.85, Math.pow(k, .8)), h = V(Math.cos(a), 0, Math.sin(a)), p0 = V(t.lx, t.top + .2, 0), ids = [], L = lerp(3.3, 3.9, Math.sin(k * 3));
      const dir = h.clone().multiplyScalar(Math.cos(el)).add(V(0, Math.sin(el), 0)), nor = V(-h.x * Math.sin(el), Math.cos(el), -h.z * Math.sin(el)), x = V(-h.z, 0, h.x).applyAxisAngle(dir, (i % 3 - 1) * .7);
      for (const j of [0, 1]) for (const q of [-1, 1]) ids.push(m.v(p0.clone().addScaledVector(dir, L * j).addScaledVector(x, q * .95), dir.clone().multiplyScalar(j ? .7 : .1).addScaledVector(nor, .6).normalize(),
        mul3(mix3(lin('#5a7340'), lin('#93a95e'), j), lerp(1.05, .68, k)), q < 0 ? CELL.frond[0] : CELL.frond[2], j * .5));
      m.i.push(ids[0], ids[3], ids[2], ids[0], ids[1], ids[3]);
    }
    return m.build();
  }
  const P = kind === 'pine' ? { c: V(-.5, 10.95, .3), R: [5.5, 1.75, 5.3], y0: 9.3, tr: .3, bark: '#86674f', tint: ['#7f9a4c', '#6b8a44'], dark: '#3a5229', cell: 'needle', core: .86 }
    : kind === 'cypress' ? { c: V(0, 5.9, 0), R: [.85, 5.5, .85], y0: 1.2, tr: .16, bark: '#6f5d4d', tint: ['#5f8048', '#4d6f3e'], dark: '#2a4028', cell: 'needle', core: .9 }
      : { c: V(...s.env[0]), R: s.env[1], y0: s.env[0][1] - s.env[1][1] * .5, tr: s.trunk, bark: s.bark[1], tint: s.tint, dark: s.dark, cell: s.cells[0], core: .84 };
  stem([V(0, 0, 0), V(kind === 'pine' ? P.c.x : 0, P.y0, kind === 'pine' ? .3 : 0)], P.tr * 1.1, P.tr * .8, lin(P.bark));
  // core: icosahedron drawn with the dense middle of the leaf cell
  const cell = CELL[P.cell], uc = (cell[0] + cell[2]) / 2, vc = (cell[1] + cell[3]) / 2;
  const sh = shader(P.c, P.R, P.tint, P.dark, r, { floor: .35 }), ico = new THREE.IcosahedronGeometry(1, 0).attributes.position, seen = new Map();
  for (let i = 0; i < ico.count; i++) {
    const d = V().fromBufferAttribute(ico, i).normalize(), key = d.toArray().map((x) => x.toFixed(3)).join();
    if (!seen.has(key)) {
      const q = P.core * (.9 + .2 * r()), e = V(d.x * P.R[0], d.y * P.R[1], d.z * P.R[2]), k = sh(P.c.clone().add(e));
      if (kind === 'cypress') k.n = V(d.x, .35, d.z).normalize();
      seen.set(key, m.v(e.clone().multiplyScalar(q).add(P.c), k.n, mul3(k.c, .92), uc + (r() - .5) * .17, vc + (r() - .5) * .17));
    }
    m.i.push(seen.get(key));
  }
  // odd cards lie on the core, even ones are upright fins through the clumps, seen face-on where they pass the outline
  for (let i = 0; i < 17; i++) {
    const c = t.clumps && t.clumps[i % t.clumps.length], a = i * 2.39996, y = lerp(.86, -.7, (i + .5) / 17), q = Math.sqrt(1 - y * y);
    const e = kind === 'cypress' ? V(Math.cos(a) * .3, lerp(4.5, -4.3, i / 16), Math.sin(a) * .3) : c && i < t.clumps.length ? c.p.clone().sub(P.c) : V(Math.cos(a) * q * P.R[0] * .7, y * P.R[1] * .7, Math.sin(a) * q * P.R[2] * .7);
    const out = Math.hypot(e.x, e.z) > .01 ? V(e.x, 0, e.z).normalize() : V(1), lie = i % 2 && kind !== 'cypress';
    const f = lie ? e.clone().normalize().addScaledVector(rndDir(r), .35) : V(-out.z, 0, out.x).multiplyScalar(i % 4 ? 1 : -1).addScaledVector(out, (i % 3 - 1) * .8).add(V(0, (r() - .5) * .7, 0));
    if (lie) e.multiply(V(1 / P.R[0], 1 / P.R[1], 1 / P.R[2])).normalize().multiply(V(...P.R)).multiplyScalar(P.core * .96);
    const w = (lie ? .72 : 1) * (kind === 'cypress' ? 2.5 * t.prof(clamp((e.y + 6) / 11.6, 0, .93)) : kind === 'pine' ? 3.9 : (c ? c.r : 1) * 2.75);
    card(m, P.c.clone().add(e), f, kind === 'cypress' || kind === 'pine' ? UP : rndDir(r), w, kind === 'cypress' ? 3 : kind === 'pine' ? 2.4 : w, cell, shader(P.c, P.R, P.tint, P.dark, r, { floor: .4 }));
  }
  return m.build();
}

/** For looking at: demoTree('plane') → Group with near variants 0 and 1 and the far version (kind omitted: all kinds). */
export function demoTree(kind, what = 'all') {
  const G = new THREE.Group(), leaf = leafMaterial(), wood = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 });
  const kinds = kind ? [kind] : TREE_KINDS; let x = 0;
  for (const k of kinds) {
    const w = { plane: 13, pine: 13, nettle: 10, jacaranda: 10, palm: 10, cypress: 4, olive: 6, orange: 4.5 }[k];
    for (const v of what === 'all' ? [0, 1, 'low'] : [what]) {
      const t = v === 'low' ? { leaves: makeTreeLow(k) } : makeTree(k, v), g = new THREE.Group();
      if (t.trunk) g.add(new THREE.Mesh(t.trunk, wood)); g.add(new THREE.Mesh(t.leaves, leaf)); g.position.x = x; x += w; G.add(g);
    }
  }
  return G;
}
/** The atlas on a board, for looking at. */
export const demoAtlas = () => new THREE.Group().add(new THREE.Mesh(new THREE.PlaneGeometry(4, 4).rotateY(Math.PI).translate(0, 2, 0),
  new THREE.MeshBasicMaterial({ map: leafTexture(), alphaTest: .5, side: THREE.DoubleSide })));
