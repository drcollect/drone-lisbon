// Finds room in the streets: is this spot free, where is the next free one, where is the nearest wall. Reads the loaded tiles, so it follows every change of the map. No three.js here.
import { nearestEdge } from './world.js'; import { hs, opening } from '../houses.js'; import { LIGHTS } from './lights.js';
/** Room that street furniture takes up, in metres around its middle. */
const ROOM = { lamp: .3, bench: 1, bin: .4, postbox: .4, bollard: .2, kiosk: 1.7, fountain: 1.9, signal: .25, busstop: 2, bikestand: .9, cafe: 1.35, car: 2.1, moto: .9, van: 2.3, pbike: .8, eco: .8, wheelie: .45, sign: .2, meter: .3, cabinet: .6, carton: .35, pot: .45, hydrant: .3, tpole: .3, scaffold: 1.6 };
/** Everything that stands within R of a place: [x, z, r]. */
export function things(w, x, z, R) {
  const o = [], T = w.cfg.tile, put = (X, Z, r) => { if (Math.hypot(X - x, Z - z) < R + r) o.push([X, Z, r]); };
  for (let i = Math.floor((x - R - 3) / T); i <= Math.floor((x + R + 3) / T); i++) for (let j = Math.floor((z - R - 3) / T); j <= Math.floor((z + R + 3) / T); j++) { const t = w.tiles.get(i + '_' + j); if (!t) continue; for (const k in ROOM) for (const p of t.props[k] ?? []) put(p[0], p[1], ROOM[k]); for (const p of t.trees) put(p[0], p[1], .45); for (const b of w.extra?.get(i + '_' + j) ?? []) put(b.x, b.z, Math.hypot(b.hx, b.hz)); }
  for (const g of w.base.gira) put(g.x, g.z, g.n * .39 + 1); for (const l of LIGHTS) put(l.px, l.pz, .3); return o;
}
export const WALK = (s) => s === 0 || s === 5 || s === 7 || s === 11 || s === 12 || s === 4 || s === 10;
/** The steepest ground within r of a place (.25 = 25 %). */
export function steep(w, x, z, r) { const at = (X, Z) => Math.hypot(w.height(X + .5, Z) - w.height(X - .5, Z), w.height(X, Z + .5) - w.height(X, Z - .5)); let m = at(x, z); for (let q = Math.min(r, 1.5); q <= r; q += 1.5) for (let k = 0; k < 8; k++) m = Math.max(m, at(x + Math.cos(k * .7854) * q, z + Math.sin(k * .7854) * q)); return m; }
/** Is a circle free of walls, roads, rails, furniture? ok(surface) says which ground will do, edge: metres to keep from the middle of every street, so that people get past, flat: how steep it may be, clear: metres to keep from furniture and parked bikes when that is more than r. Never beside a stone bank (ground over 60 % within 2.5 m). */
export function free(w, x, z, r, { ok = WALK, edge = 0, list = null, flat = .22, clear = 0 } = {}) {
  if (!ok(w.surface(x, z)) || w.tram(x, z) < r + 1.7) return false; for (let k = 0; k < 12; k++) for (const q of r > 1 ? [r, r * .5] : [r]) if (!ok(w.surface(x + Math.cos(k * .5236) * q, z + Math.sin(k * .5236) * q))) return false;
  for (const [a, b, c] of list ?? things(w, x, z, Math.max(r, clear))) if (Math.hypot(a - x, b - z) < Math.max(r, clear) + c) return false; if (steep(w, x, z, r) > flat || steep(w, x, z, r + 2.5) > .6) return false; return !edge || (nearestEdge(w.graph, x, z)?.d ?? 99) >= edge;
}
/** The free place nearest to a wish, at most far metres away, or null. */
export function settle(w, x, z, r, o = {}, far = 9) { const list = things(w, x, z, far + Math.max(r, o.clear ?? 0)); for (let d = 0; d <= far; d += .5) for (let k = 0, n = d ? Math.ceil(d * 5) : 1; k < n; k++) { const a = k / n * 6.2832, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (free(w, X, Z, r, { ...o, list })) return [X, Z]; } return null; }
/** The nearest house wall: { x, z: its nearest point, nx, nz: away from the house, d, len, u: metres from its start }. */
export function wall(w, x, z, R = 5, min = 1.6) {
  let b = null; const T = w.cfg.tile; for (let i = Math.floor((x - R) / T); i <= Math.floor((x + R) / T); i++) for (let j = Math.floor((z - R) / T); j <= Math.floor((z + R) / T); j++) { const t = w.tiles.get(i + '_' + j), c = t?.buf.col; if (!c) continue;
    for (let k = 0; k < c.length; k += 6) { const x1 = t.cx + c[k] / 100, z1 = t.cz + c[k + 1] / 100, dx = t.cx + c[k + 2] / 100 - x1, dz = t.cz + c[k + 3] / 100 - z1, L = Math.hypot(dx, dz); if (L < min) continue; const u = Math.min(L - min / 2, Math.max(min / 2, ((x - x1) * dx + (z - z1) * dz) / L)), X = x1 + dx / L * u, Z = z1 + dz / L * u, d = Math.hypot(X - x, Z - z); if (d > R || (b && d >= b.d)) continue; let nx = dz / L, nz = -dx / L; if (w.surface(X + nx * .6, Z + nz * .6) >= 254) { nx = -nx; nz = -nz; } if (w.surface(X + nx * .6, Z + nz * .6) >= 254) continue; b = { x: X, z: Z, nx, nz, d, len: L, u }; } } return b;
}
/** What the ground floors near a place have to the street: [{ kind: 'shop' | 'door' | 'window' | 'gate', x, z, nx, nz (away from the house), ref (height of its floor), g (street above that floor), lo, hi, w (sill, head and half width of the opening), stairs, d, len }], nearest first. The rule itself is opening() in houses.js. */
export function fronts(w, x, z, R = 14) {
  const o = [], T_ = w.cfg.tile; for (let i = Math.floor((x - R) / T_); i <= Math.floor((x + R) / T_); i++) for (let j = Math.floor((z - R) / T_); j <= Math.floor((z + R) / T_); j++) { const t = w.tiles.get(i + '_' + j), W = t?.buf.wal; if (!W) continue; const U = new Uint16Array(W.buffer, W.byteOffset, W.length);
    for (let k = 0; k + 9 < W.length; k += 10) { const x1 = W[k] / 100 + t.cx, z1 = W[k + 1] / 100 + t.cz, x2 = W[k + 2] / 100 + t.cx, z2 = W[k + 3] / 100 + t.cz, L = Math.hypot(x2 - x1, z2 - z1); if (L < 1.2 || Math.hypot((x1 + x2) / 2 - x, (z1 + z2) / 2 - z) > R + L / 2) continue;
      const dx = (x2 - x1) / L, dz = (z2 - z1) / L, ref = W[k + 4] / 100, bay = U[k + 6] / 100, a = U[k + 7], fl = (a >> 8) & 15, seed = U[k + 8] & 255, [rs, rs2] = hs(seed, 77, 5), n = Math.max(1, Math.round(L / bay)); if (!(bay > .8) || w.surface((x1 + x2) / 2 + dz * .8, (z1 + z2) / 2 - dx * .8) >= 254) continue;
      for (let q = 0; q < n; q++) { const u = (q + .5) * L / n, g = w.height(x1 + dx * u, z1 + dz * u) - ref, v = opening({ T: a >> 12, style: a & 15, kind: (a >> 4) & 15, shop: fl & 1, stairs: (fl & 8) > 0, bal: (fl >> 1) & 3, seed, rs, rs2, bay, lv: U[k + 8] >> 8, q, f: 0, g }); if (!v) continue; const X = x1 + dx * (u + v.ox), Z = z1 + dz * (u + v.ox), d = Math.hypot(X - x, Z - z); if (d < R) o.push({ kind: v.door ? 'door' : v.gate ? 'gate' : fl & 1 ? 'shop' : 'window', x: X, z: Z, nx: dz, nz: -dx, ref, g, lo: v.lo, hi: v.hi, w: v.w, stairs: (fl & 8) > 0, d, len: L }); } } } return o.sort((a, b) => a.d - b.d);
}
