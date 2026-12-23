// The autopilot behind "Fly for me": climbs out of the street, crosses the roofs with room to spare, stops where the sight shows well and circles it slowly. No three.js: the robot tester flies with it too.
import { clamp, damp, wrapPi } from '../util.js'; import { freshInput, RAD } from './drone.js';
const CLEAR = 7, UP = 7.5;
export class Flyer {
  /** goal: { x, z } with, for a sight, size and mx, mz (its middle). cruise in m/s. */
  constructor(drone, goal, { cruise = 14, clear = CLEAR } = {}) { this.d = drone; this.w = drone.w; this.cruise = cruise; this.clear = clear; this.inp = freshInput(); this.v = 0; this.still = 0; this.t = 0; this.aim(goal); }
  aim(goal) { this.goal = goal; this.round = 0; this.path = null; this.view = null; this.best = 1e9; this.lag = 0; this.tries = 0; }
  need(x, z) { return this.w.topNear(x, z, 5) + this.clear; }
  /** Where the sight shows well: at some distance, above the roofs around, with nothing in between; the way there counts too. */
  spot() {
    const g = this.goal, w = this.w, d = this.d, C = w.cfg, cx = clamp(g.mx ?? g.x, C.X0 + 75, C.X0 + (C.NX - 1) * C.grid - 75), cz = clamp(g.mz ?? g.z, C.Z0 + 75, C.Z0 + (C.NZ - 1) * C.grid - 75) /* one building reaches over the edge of the map */, base = Math.max(0, w.height(cx, cz)), top = Math.max(base + 6, w.top(cx, cz), w.topNear(cx, cz, Math.min(8, g.size ?? 5))), tall = top - base, size = g.size ?? 8, a0 = Math.atan2(d.x - cx, -(d.z - cz)); let best = null, b = 1e9;
    for (const R of [clamp(size * 1.1 + 14 + tall * .5, 24, 125), clamp(size + 9 + tall * .3, 18, 100)]) { const arc = []; for (let i = 0; i < 24; i++) {
      const a = a0 + i * Math.PI / 12, x = cx + Math.sin(a) * R, z = cz - Math.cos(a) * R; if (!this.inside(x, z)) { arc[i] = false; continue; } const y = Math.max(this.need(x, z), base + tall * .55 + 5 + size * .12); let hid = 0; const my = base + tall * .6; for (let q = 4; q < R - size * .7; q += 4) { const u = q / R; if (w.top(x + (cx - x) * u, z + (cz - z) * u) > y + (my - y) * u) hid++; }
      const see = (arc[i] = hid < 2); const c = Math.abs(wrapPi(a - a0)) * 5 + (see ? 0 : 8) + hid * 5 + Math.max(0, y - top) * .35 + (R > 60 ? 2 : 0); if (c < b) { b = c; best = { x, z, y, a, a0, R, arc }; } } }
    return { ...(best ?? { x: cx, z: cz, y: this.need(cx, cz), a: a0, R: 5 }), cx, cz, my: base + tall * .5, tall };
  }
  inside(x, z) { const C = this.w.cfg; return x > C.X0 + 30 && z > C.Z0 + 30 && x < C.X0 + (C.NX - 1) * C.grid - 30 && z < C.Z0 + (C.NZ - 1) * C.grid - 30; }
  /** What the camera should look at once the sight is near. */
  get gaze() { const V = this.view; return V && Math.hypot(V.x - this.d.x, V.z - this.d.z) < 90 ? { x: V.cx, y: V.my, z: V.cz } : null; }
  /** Open sky from here? */
  sky(p, up = 70) { const h = this.w.phys.castShape(p, { x: 0, y: 0, z: 0, w: 1 }, { x: 0, y: 1, z: 0 }, (this.fat ??= new this.w.R.Ball(RAD + .3)), 0, up, true); return !h; }
  /** The way out from under a roof, an arch or a tree: a search over free spots at this height. */
  exit() {
    const d = this.d, S = 1.6, from = [0, 0], seen = new Map([['0_0', null]]), q = [from], N = { x: 0, y: 0, z: 0, w: 1 }, slim = (this.slim ??= new this.w.R.Ball(RAD + .1)); const at = ([i, j]) => ({ x: d.x + i * S, y: d.y, z: d.z + j * S }); let n = 0;
    while (q.length && n++ < 900) { const c = q.shift(), p = at(c); if (n > 1 && this.sky(p)) { const o = []; for (let k = c; k; k = seen.get(k.join('_'))) o.unshift(at(k)); return o; } for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const e = [c[0] + i, c[1] + j], k = e.join('_'); if (seen.has(k) || Math.abs(e[0]) > 24 || Math.abs(e[1]) > 24) continue; const t = at(e); if (this.w.ride(t.x, t.z) + RAD + .3 > d.y) continue; if (this.w.phys.castShape(p, N, { x: i, y: 0, z: j }, slim, 0, S, true)) continue; seen.set(k, c); q.push(e); } } return null;
  }
  drive(dt) {
    const d = this.d, w = this.w, F = (this.inp.fly ??= { vx: 0, vy: 0, vz: 0, yaw: d.yaw }); this.t += dt; this.view ??= this.spot(); const V = this.view; if (d.landed || d.crash > 0) { F.vx = F.vz = 0; F.vy = 2; F.yaw = d.yaw; this.v = 0; return this.inp; }
    // --- first out from under anything
    if (this.path) { const p = this.path[0]; if (!p) this.path = null; else { const dx = p.x - d.x, dz = p.z - d.z, dy = p.y - d.y, l = Math.hypot(dx, dz); if (l < .35) this.path.shift(); const v = Math.min(2.6, .6 + l * 2); F.vx = dx / (l || 1) * v; F.vz = dz / (l || 1) * v; F.vy = clamp(dy * 2, -1, 1); F.yaw = l > .8 ? Math.atan2(dx, -dz) : F.yaw; this.v = 0; this.lag += dt; if (this.lag > 14) { this.path = null; this.lag = 0; this.tries++; } return this.inp; } }
    let tx = V.x, tz = V.z, ty = V.y, most = this.cruise; const far = Math.hypot(V.x - d.x, V.z - d.z);
    if (!this.round && far < 5 && Math.abs(d.y - Math.max(V.y, this.need(d.x, d.z))) < 5) { this.round = 1e-6; this.sense = (this.goal.size ?? 0) % 2 > 1 ? -1 : 1; this.lag = 0; }
    if (this.round) { // the slow circle round the sight
      this.round += dt; const a = Math.atan2(d.x - V.cx, -(d.z - V.cz)); let e = a + this.sense * clamp(9 / V.R, .06, .4); tx = V.cx + Math.sin(e) * V.R; tz = V.cz - Math.cos(e) * V.R; if (!this.inside(tx, tz) || (V.arc && V.arc[Math.round(wrapPi(e + this.sense * .13 - V.a0) / (Math.PI / 12) + 48) % 24] === false && this.turned !== this.sense)) { this.turned = this.sense *= -1; e = a + this.sense * .2; tx = V.cx + Math.sin(e) * V.R; tz = V.cz - Math.cos(e) * V.R; } most = clamp(V.R * .075, 1.6, 4.2) * clamp(this.round / 3, 0, 1); }
    const dx = tx - d.x, dz = tz - d.z, D = Math.hypot(dx, dz) || 1e-6, ux = dx / D, uz = dz / D, S = Math.min(D, Math.max(30, d.v * 6)); let high = this.need(d.x, d.z), vmax = most, jam = 0;
    for (let s = 0; s <= S; s += 4) { const r = this.need(d.x + ux * s, d.z + uz * s); if (s < Math.max(24, d.v * 4.5) || r > high) high = Math.max(high, r); const up = r - 1.5 - d.y; if (up > 0) { const v = Math.max(0, s - 7) / (up / UP); if (v < vmax) { vmax = v; jam = up; } } }
    const near = clamp(1 - (D - 30) / 90, 0, 1), y = this.round ? Math.max(high, V.y) : Math.max(high, V.y * near + Math.min(d.y, high + 14) * (1 - near)); vmax = Math.min(vmax, this.round ? 9 : .5 + D * .42); this.v = damp(this.v, vmax, vmax < this.v ? 3 : .9, dt); if (this.v > vmax) this.v = Math.max(vmax, this.v - 6 * dt);
    F.vx = ux * this.v; F.vz = uz * this.v; F.vy = clamp((y - d.y) * .9, -3.2, UP); if (F.vy > 2.5 && w.R && !this.sky(d, 9)) F.vy = 2.5; /* something hangs above */ const c = Math.atan2(V.cx - d.x, -(V.cz - d.z)); F.yaw = this.round || far < 45 ? c : D > 3 && this.v > 1 ? Math.atan2(ux, -uz) : D > 25 ? Math.atan2(ux, -uz) : F.yaw;
    if (jam > 1 && this.v < 1 && d.vy < 1.2) { this.still += dt; if (this.still > .5 && w.R) { if (!this.sky(d, Math.min(60, jam + 2)) || this.still > 3) { this.path = this.exit(); this.lag = 0; if (!this.path) d.above(); this.still = 0; } } } else this.still = 0;
    // --- no progress for a while: more room, and if that does not help, back to free air
    if (!this.round) { const q = far + Math.abs(d.y - y) * .5; if (q < this.best - 1.5) { this.best = q; this.lag = 0; } else if ((this.lag += dt) > 7) { this.lag = 0; this.best = 1e9; this.tries++; this.clear += 4; this.view = null; if (this.tries > 3) { d.above(); this.tries = 0; } } } return this.inp;
  }
}
