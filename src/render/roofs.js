// Where the drone can stand on a tram or a car: the height of the roof as drawn, and the level spots on it, clear of the trolley pole and other roof gear.
// foot(x, z) → [x, z, height] of the nearest such spot, in the vehicle's own metres (it faces -z and stands on y = 0). Made when somebody first lands on that kind of vehicle.
const C = .1, BODY = 2, REACH = 4; // cell in metres; the drone's body and its propellers, in cells from the middle
export class Roof {
  constructor(g, top) {
    const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count, H = new Map(), K = (i, j) => (i + 512) * 1024 + j + 512, A = [0, 0, 0].map(() => [0, 0, 0]);
    for (let t = 0; t < n; t += 3) { for (let k = 0; k < 3; k++) { const v = ix ? ix.getX(t + k) : t + k; A[k][0] = p.getX(v); A[k][1] = p.getY(v); A[k][2] = p.getZ(v); } const [a, b, c] = A, lo = Math.min(a[1], b[1], c[1]); if (Math.max(a[1], b[1], c[1]) < top * .6 || lo > top + .45) continue; /* the wire end of the pole is high enough to stand under */
      const m = Math.max(1, Math.ceil(Math.max(Math.hypot(b[0] - a[0], b[2] - a[2]), Math.hypot(c[0] - a[0], c[2] - a[2]), Math.hypot(c[0] - b[0], c[2] - b[2])) / (C * .5))); for (let i = 0; i <= m; i++) for (let j = 0; j <= m - i; j++) { const u = i / m, v = j / m, q = 1 - u - v, y = a[1] * q + b[1] * u + c[1] * v; if (y > top + .45) continue; const k = K(Math.round((a[0] * q + b[0] * u + c[0] * v) / C), Math.round((a[2] * q + b[2] * u + c[2] * v) / C)); if (!(H.get(k) >= y)) H.set(k, y); } }
    this.spots = []; for (const k of H.keys()) { const i = Math.floor(k / 1024) - 512, j = k % 1024 - 512; let hi = -9, lo = 9, ok = true; for (let di = -BODY; di <= BODY && ok; di++) for (let dj = -BODY; dj <= BODY; dj++) { const h = H.get(K(i + di, j + dj)); if (h === undefined) { ok = false; break; } if (h > hi) hi = h; if (h < lo) lo = h; } if (!ok || hi - lo > .09 || lo < top * .62) continue; for (let di = -REACH; di <= REACH && ok; di++) for (let dj = -REACH; dj <= REACH; dj++) if (H.get(K(i + di, j + dj)) > hi + .1) { ok = false; break; } if (ok) this.spots.push([i * C, j * C, hi]); }
  }
  foot(x, z) { let b = null, d = 1e9; for (const s of this.spots) { const q = (s[0] - x) ** 2 + (s[1] - z) ** 2; if (q < d) { d = q; b = s; } } return b; }
}
const made = new Map();
/** One part of a vehicle that carries the drone. v: the tram or car, with its speed v.v; at() → [x, y, z, yaw, pitch], or null when it is no longer there. */
export class Deck {
  constructor(v, g, [hx, hz, top], name, line, at) { Object.assign(this, { who: v, g, hx, hz, top, name, line, at }); }
  get v() { return this.who.v; } get last() { return this.who.end > 0; }
  foot(x, z) { if (!made.has(this.g)) made.set(this.g, new Roof(this.g, this.top)); return made.get(this.g).foot(x, z); }
}
