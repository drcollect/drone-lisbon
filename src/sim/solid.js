// What a flying thing can bump into: the drawn houses themselves (walls, roofs, chimneys), the landmarks, trees, lamps, parked cars.
// The same triangles that are drawn are given to the physics, so nothing is solid where nothing is seen, and nothing seen can be flown through.
// Also a coarse map of how high things reach (top), for the pilot, the race and the camera. No three.js here: tools/ run the same code in Node.
import { clamp } from '../util.js'; import { LIGHTS } from './lights.js';

/** Crown of a tree at scale 1: [height of its middle, radius, half height of the straight part]. Sizes of the drawn models, a little smaller, so that leaves give way. */
const CROWN = { jacaranda: [6.7, 4, 0], plane: [10.2, 4.7, 0], nettle: [7.1, 3.5, 0], orange: [3.1, 1.3, 0], olive: [3.4, 2, 0], palm: [8, 1.6, 0], pine: [10.5, 3.6, 0], cypress: [6.2, 1, 4], ...{} };
const TALL = { jacaranda: 10.2, plane: 15.6, nettle: 10.9, orange: 4.6, olive: 5.1, palm: 12.4, pine: 14.5, cypress: 12.3 }, CELL = 4;

/** Colliders of one 250 m tile. */
export function solidTile(w, t, k) {
  const R = w.R, b = t.buf, made = [], tag = (kind) => { for (; tag.n < made.length; tag.n++) w.what.set(made[tag.n].handle, kind); }; tag.n = 0;
  if (b.bp?.length) { const n = b.bp.length / 4, v = new Float32Array(n * 3); for (let i = 0; i < n; i++) { v[i * 3] = b.bp[i * 4] / 100 + t.cx; v[i * 3 + 1] = b.bp[i * 4 + 1] / 100; v[i * 3 + 2] = b.bp[i * 4 + 2] / 100 + t.cz; } made.push(w.phys.createCollider(R.ColliderDesc.trimesh(v, Uint32Array.from(b.bi)))); } tag('house');
  const post = (x, z, r, h) => { const y = w.height(x, z); made.push(w.phys.createCollider(R.ColliderDesc.cylinder(h / 2 + .25, r).setTranslation(x, y + h / 2 - .25, z))); };
  for (const p of t.trees) { const [mid, rad, half] = CROWN[p[2]] ?? CROWN.nettle, s = p[3], y = w.height(p[0], p[1]); post(p[0], p[1], p[2] === 'palm' ? .34 : p[2] === 'plane' ? .3 : .17, mid * s); made.push(w.phys.createCollider((half ? R.ColliderDesc.capsule(half * s, rad * s) : R.ColliderDesc.ball(rad * s)).setTranslation(p[0], y + mid * s, p[1]))); } tag('tree');
  const P = t.props; for (const p of P.lamp ?? []) post(p[0], p[1], .12, 3.9); for (const p of P.tpole ?? []) post(p[0], p[1], .13, 6.2); for (const l of LIGHTS) if (w.key(l.px, l.pz) === t.key) post(l.px, l.pz, .16, 3.4); tag('lamp');
  for (const p of P.kiosk ?? []) post(p[0], p[1], 1.5, 3); for (const p of P.postbox ?? []) post(p[0], p[1], .28, 1.5); for (const p of P.fountain ?? []) post(p[0], p[1], 1.6, 1); for (const p of P.eco ?? []) post(p[0], p[1], .62, 1.6); for (const p of P.sign ?? []) post(p[0], p[1], .05, 2.4); tag('post');
  const box = (...a) => { w.box(...a, made); }; for (const p of P.scaffold ?? []) box(p[0] - Math.sin(p[2]) * .56, p[1] - Math.cos(p[2]) * .56, p[3] * 1.2, .38, -p[2], 8);
  for (const p of P.moto ?? []) box(p[0], p[1], .26, .88, p[2], 1); for (const p of P.van ?? []) box(p[0], p[1], .9, 2.1, p[2], 1.9); for (const p of P.car ?? []) box(p[0], p[1], .82, 1.95, p[2], 1.42); for (const p of P.bench ?? []) box(p[0], p[1], .85, .3, -p[2], .8); tag('parked');
  w.colliders.set(k, made);
}
/** Walks over the surface of a triangle in steps of about 2 m. */
function over(ax, ay, az, bx, by, bz, cx, cy, cz, f) { const n = Math.max(1, Math.ceil(Math.max(Math.hypot(bx - ax, bz - az), Math.hypot(cx - ax, cz - az), Math.hypot(cx - bx, cz - bz)) / 2)); for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, v = j / n, q = 1 - u - v; f(ax * q + bx * u + cx * v, ay * q + by * u + cy * v, az * q + bz * u + cz * v); } }
/** Highest thing in each cell of 4 m of a tile: houses and trees. */
export function topsOf(w, t) {
  const T = w.cfg.tile, N = Math.ceil(T / CELL), o = new Float32Array(N * N).fill(-99), x0 = t.cx - T / 2, z0 = t.cz - T / 2, put = (x, y, z) => { const i = clamp(Math.floor((x - x0) / CELL), 0, N - 1), j = clamp(Math.floor((z - z0) / CELL), 0, N - 1); if (y > o[j * N + i]) o[j * N + i] = y; };
  const p = t.buf.bp, ix = t.buf.bi; if (p) for (let i = 0; i < ix.length; i += 3) { const a = ix[i] * 4, b = ix[i + 1] * 4, c = ix[i + 2] * 4; over(p[a] / 100 + t.cx, p[a + 1] / 100, p[a + 2] / 100 + t.cz, p[b] / 100 + t.cx, p[b + 1] / 100, p[b + 2] / 100 + t.cz, p[c] / 100 + t.cx, p[c + 1] / 100, p[c + 2] / 100 + t.cz, put); }
  for (const q of t.trees) { const [, r] = CROWN[q[2]] ?? CROWN.nettle, y = w.height(q[0], q[1]) + (TALL[q[2]] ?? 11) * q[3], R = r * q[3]; for (let x = -R; x <= R + .1; x += Math.min(2, R)) for (let z = -R; z <= R + .1; z += Math.min(2, R)) put(q[0] + x, y, q[1] + z); } return o;
}
/** How high anything reaches at a place: roof, treetop, landmark or the ground. */
export function top(w, x, z) {
  const k = w.key(x, z), t = w.tiles.get(k), g = Math.max(0, w.height(x, z)); let y = g; if (t) { const T = w.cfg.tile, N = Math.ceil(T / CELL), o = (t.top ??= topsOf(w, t)), i = clamp(Math.floor((x - t.cx + T / 2) / CELL), 0, N - 1), j = clamp(Math.floor((z - t.cz + T / 2) / CELL), 0, N - 1); y = Math.max(y, o[j * N + i]); }
  return Math.max(y, w.high?.get(Math.floor(x / CELL) * 65536 + Math.floor(z / CELL)) ?? 0);
}
/** The same within r metres. */
export function topNear(w, x, z, r) { let y = top(w, x, z); for (const d of r > 6 ? [r * .5, r] : [r]) for (let k = 0; k < 8; k++) y = Math.max(y, top(w, x + Math.cos(k * .7854) * d, z + Math.sin(k * .7854) * d)); return y; }

/** A landmark or a well-known building, as drawn: corner points (x, y, z each) and triangles, standing at x, y, z. The same id again replaces the first. */
export function addShape(w, id, pos, index, x, y, z) {
  const n = pos.length / 3, v = new Float32Array(pos.length); let r = 0; for (let i = 0; i < n; i++) { v[i * 3] = pos[i * 3] + x; v[i * 3 + 1] = pos[i * 3 + 1] + y; v[i * 3 + 2] = pos[i * 3 + 2] + z; r = Math.max(r, Math.hypot(pos[i * 3], pos[i * 3 + 2])); }
  const ix = index ? Uint32Array.from(index) : Uint32Array.from({ length: n }, (_, i) => i), old = w.shapes.get(id); if (old?.on) { w.what.delete(old.on.handle); w.phys.removeCollider(old.on, false); w.stale = true; } w.shapes.set(id, { id, x, z, r, v, ix, on: null });
  const H = (w.high ??= new Map()), put = (X, Y, Z) => { const k = Math.floor(X / CELL) * 65536 + Math.floor(Z / CELL); if (Y > (H.get(k) ?? 0)) H.set(k, Y); }; for (let i = 0; i < ix.length; i += 3) { const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3; over(v[a], v[a + 1], v[a + 2], v[b], v[b + 1], v[b + 2], v[c], v[c + 1], v[c + 2], put); }
}
/** Keeps things solid only near the drone. At most one large piece is prepared per call, unless `now`. */
export function keepSolid(w, x, z, r = 90, now = false) {
  const T = w.cfg.tile, want = new Set(); for (let i = Math.floor((x - r) / T); i <= Math.floor((x + r) / T); i++) for (let j = Math.floor((z - r) / T); j <= Math.floor((z + r) / T); j++) want.add(i + '_' + j);
  let ch = w.stale ?? false, n = now ? 99 : 1; w.stale = false; const near = [...want].filter((k) => w.tiles.has(k) && !w.colliders.has(k)).map((k) => { const t = w.tiles.get(k); return [Math.max(Math.abs(t.cx - x), Math.abs(t.cz - z)), k]; }).sort((a, b) => a[0] - b[0]);
  for (const [, k] of near) { if (n-- <= 0) break; w.solidify(k); ch = true; }
  for (const s of w.shapes.values()) { const d = Math.hypot(s.x - x, s.z - z) - s.r; if (d < r && !s.on && n > 0) { n--; s.on = w.phys.createCollider(w.R.ColliderDesc.trimesh(s.v, s.ix)); w.what.set(s.on.handle, 'landmark'); ch = true; } else if (d > r + 60 && s.on) { w.what.delete(s.on.handle); w.phys.removeCollider(s.on, false); s.on = null; ch = true; } }
  for (const k of [...w.colliders.keys()]) if (!want.has(k)) { const t = w.tiles.get(k); if (t && Math.max(Math.abs(t.cx - x), Math.abs(t.cz - z)) < T / 2 + r + 40) continue; w.soften(k); ch = true; } if (ch) w.phys.step(); return want;
}
