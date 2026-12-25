// The drone: flies where the sticks say, hovers when they are let go, leans into the movement, bumps and recovers. Fixed 120 Hz, in the browser and in the robot tester.
// x east, y up, z south; yaw 0 looks north, clockwise. The middle of the drone is a ball of radius RAD for the physics.
import { clamp, damp, lerp, smooth, wrapPi } from '../util.js';
const STEP = 1 / 120, G = 9.81; export const RAD = .3, CEIL = 120;
/** fwd, side, up, turn: -1 to 1. sport: 1 = fast mode. fly: { vx, vy, vz, yaw } asks for a movement directly (autopilot). */
export const freshInput = () => ({ fwd: 0, side: 0, up: 0, turn: 0, sport: 0, fly: null });
/** v, up, down: m/s. turn: rad/s. acc: how hard it may pull, m/s². lean: most lean, rad. k: how eagerly speed follows the stick. */
export const MODE = [{ v: 12, up: 5, down: 3.8, turn: 1.35, acc: 7, lean: .42, k: 1.9 }, { v: 25, up: 9, down: 7, turn: 2, acc: 14, lean: .68, k: 2 }];
const NONE = { x: 0, y: 0, z: 0, w: 1 };

export class Drone {
  constructor(world) { this.w = world; this.acc = 0; this.ev = []; this.best = 0; /* for games with friends: how much faster than usual, and { x, z, r, up }, the field one stays in */ this.boost = 1; this.pen = null; if (world.R) this.ball = new world.R.Ball(RAD); this.reset(0, 0, 0); }
  /** Puts the drone at x, z. y: height of its middle; left out, it stands on the ground. */
  reset(x, z, yaw, y = null) {
    Object.assign(this, { x, z, yaw, vx: 0, vy: 0, vz: 0, ax: 0, ay: 0, az: 0, rate: 0, pitch: 0, roll: 0, wp: 0, wr: 0, wy: 0, vwp: 0, vwr: 0, vwy: 0, spin: 0, rpm: y === null ? 0 : 1, landed: y === null, lift: 0, crash: 0, tp: 0, tr: 0, vtp: 0, vtr: 0, dist: this.dist ?? 0, t: 0, n: 0, calm: 9, held: 0, edge: 0, high: 0, cut: true, ground: 0, look: null, tick: 0, settle: y === null ? 1 : 0, wall: 9, over: 0, ride: null, off: null, tow: null });
    this.y = y ?? this.w.ride(x, z) + RAD; this.ground = this.w.ride(x, z); this.trail = [{ x, y: Math.max(this.y, this.ground + 1.8), z, yaw }]; this.acc = 0; this.prev = this.pose(); return this;
  }
  get v() { return Math.hypot(this.vx, this.vz); } get speed() { return this.ride ? Math.abs(this.ride.deck.v) : Math.hypot(this.vx, this.vy, this.vz); }
  /** Metres above the street or the water. */
  get h() { return this.y - RAD - Math.max(0, this.ground); }
  pose() { return { x: this.x, y: this.y - .19 * this.settle, z: this.z, yaw: this.yaw + this.wy, pitch: this.pitch + this.wp + this.tp, roll: this.roll + this.wr + this.tr, spin: this.spin, rpm: this.rpm }; }
  /** Advance by real time; returns a pose blended between the last two steps, so motion stays smooth at any frame rate. */
  update(dt, inp) {
    this.acc = Math.min(this.acc + dt, .1); while (this.acc >= STEP) { this.prev = this.pose(); this.step(STEP, inp); this.acc -= STEP; }
    const a = this.prev, b = this.pose(), t = this.acc / STEP, o = {}; for (const k in b) o[k] = lerp(a[k], b[k], t); return o;
  }
  /** Something solid on the way? Metres to it and which way it faces, or null. */
  feel(dx, dy, dz, far, r = null) { const w = this.w; if (!w.R) return null; if (r !== null && r !== RAD) this.big = this.big?.radius === r ? this.big : new w.R.Ball(r); const l = Math.hypot(dx, dy, dz); if (l < 1e-6) return null; const h = w.phys.castShape(this, NONE, { x: dx / l, y: dy / l, z: dz / l }, r === null ? this.ball : this.big, 0, far, true); if (!h) return null; const n = this.facing(h.normal1, dx, dy, dz); return { d: h.time_of_impact, n, c: h.collider }; }
  facing(n, dx, dy, dz) { return n.x * dx + n.y * dy + n.z * dz > 0 ? { x: -n.x, y: -n.y, z: -n.z } : n; }

  step(dt, inp) {
    const w = this.w; this.t += dt; this.tick++; this.calm += dt; this.edge = Math.max(0, this.edge - dt);
    this.ground = w.ride(this.x, this.z); const surf = w.surface(this.x, this.z), wet = surf === 254 || surf === 8 || this.ground < 3.05 && surf !== 255 && this.ground <= 3.01, floor = (wet ? Math.max(0, surf === 254 ? 0 : this.ground) : this.ground) + RAD; this.wet = wet; this.surf = surf;
    if (this.crash > 0) return this.tumble(dt, floor, wet);
    const M = MODE[inp.sport ? 1 : 0], s = Math.sin(this.yaw), c = -Math.cos(this.yaw), F = inp.fly, any = F || Math.abs(inp.fwd) + Math.abs(inp.side) > .1 || inp.up > .1;
    if (this.landed) { // on the ground or on a roof: any wish to fly lifts it off
      this.rpm = damp(this.rpm, any ? 1 : this.t < 1 ? .2 : 0, any ? 6 : 1.4, dt); this.settle = damp(this.settle, 1, 8, dt); this.vx = this.vy = this.vz = this.ax = this.ay = this.az = 0; if (!this.ride) { this.pitch = damp(this.pitch, 0, 8, dt); this.roll = damp(this.roll, 0, 8, dt); } this.wobble(dt); this.spin += this.rpm * 55 * dt; if (this.tick % 6 === 0 && !this.ride) this.free(); if (any && this.rpm > .8) { if (this.ride) this.leave(2.6); else { this.landed = false; this.lift = this.y + 1.5; } this.ev.push(['up']); } return;
    }
    this.settle = damp(this.settle, 0, 4, dt);
    // --- what the sticks ask for, as a speed over the ground
    let tx, ty, tz, tr; if (F) { tx = F.vx; ty = F.vy; tz = F.vz; tr = clamp(wrapPi(F.yaw - this.yaw) * 1.8, -1.1, 1.1); }
    else {
      const go = this.vx * s + this.vz * c, bend = smooth(2.5, 8, go) * (inp.fwd > 0 ? 1 : 0), V = M.v * this.boost, fw = inp.fwd * V * (inp.fwd < 0 ? .7 : 1), sd = inp.side * V * (.72 - .5 * bend); // flying ahead, the side stick leads through a curve; hovering, it slides sideways
      tx = s * fw - c * sd; tz = c * fw + s * sd; tr = clamp(inp.turn + inp.side * bend * .62, -1, 1) * M.turn; ty = inp.up > 0 ? inp.up * M.up : inp.up * M.down;
    }
    if (this.lift) { if (this.y < this.lift && !(inp.up < -.1) && !F) ty = Math.max(ty, 2.2); else this.lift = 0; }
    // --- over the roof of a tram or a car: rising from it or coming down to it, the drone keeps up with it
    if (!this.lift) this.off = null; const with_ = F ? null : this.off ?? (inp.up < -.1 ? this.below() : null); this.tow = with_; if (with_) { const [mx, mz] = this.pace(with_), [ex, ez] = this.off ? [0, 0] : this.aside(with_); tx += mx + ex; tz += mz + ez; }
    // --- gentle guards: not into the ground, not above the ceiling, not off the map, not into a wall
    if (!F && !(inp.up < -.05)) { const q = .7, ahead = Math.max(this.ground, w.height(this.x + this.vx * q, this.z + this.vz * q), w.height(this.x + this.vx * q * .5, this.z + this.vz * q * .5)), low = Math.max(floor, ahead + RAD) + .7; if (this.y < low) ty = Math.max(ty, Math.min(4.5, (low - this.y) * 3)); }
    if (wet && this.y < floor + .55) ty = Math.max(ty, (floor + .55 - this.y) * 4);
    const P = this.pen, top = Math.max(0, this.ground) + (P?.up ?? CEIL) - this.y; if (ty > 0 && ty > top * .8) { ty = Math.max(0, top * .8); if (top < 1 && inp.up > 0 && !P) this.high = 1; }
    if (P) { const dx = this.x - P.x, dz = this.z - P.z, D = Math.hypot(dx, dz) || 1, d = P.r - D, out = (tx * dx + tz * dz) / D - (d > 0 ? d * .5 : d * .8); if (d < 60 && out > 0) { tx -= dx / D * out; tz -= dz / D * out; } }
    const C = w.cfg, X0 = C.X0 + 22, Z0 = C.Z0 + 22, X1 = C.X0 + (C.NX - 1) * C.grid - 22, Z1 = C.Z0 + (C.NZ - 1) * C.grid - 22; for (const [d, sg, ax] of [[this.x - X0, -1, 0], [X1 - this.x, 1, 0], [this.z - Z0, -1, 1], [Z1 - this.z, 1, 1]]) if (d < 60) { const m = d > 0 ? d * .5 : d * .8, v = (ax ? tz : tx) * sg; if (v > m) { if (ax) tz = m * sg; else tx = m * sg; if (d < 12 && !F) this.edge = 1; } }
    if (this.off) this.look = null; else if (this.tick % 3 === 0 && !this.blind /* blind: the tests fly into walls on purpose */) { const v = Math.hypot(this.vx, this.vy, this.vz), a = inp.sport ? 11 : 8; this.look = null; if (v > 1.2) { const h = this.feel(this.vx, this.vy, this.vz, v * v / (2 * a) + v * .12 + 1.2, RAD + .12); if (h && (!inp.sport || v < 14)) this.look = { ...h, most: Math.sqrt(2 * a * Math.max(0, h.d - .55)) }; } }
    let hard = 0; const L = this.look; if (L) { const k = tx * L.n.x + ty * L.n.y + tz * L.n.z; if (k < -L.most) { const f = -L.most - k; tx += L.n.x * f; tz += L.n.z * f; ty += L.n.y * f * (L.n.y > .5 && inp.up < 0 ? 0 : 1); } const now = this.vx * L.n.x + this.vy * L.n.y + this.vz * L.n.z; if (now < -L.most - .3) hard = 1; }
    // --- speed follows softly: the pull itself changes softly too, so nothing jerks
    const lim = hard ? 17 : F ? 6 : with_ ? 14 : M.acc, k = hard ? 5 : with_ ? 4 : M.k; let gx = (tx - this.vx) * k, gz = (tz - this.vz) * k; const g = Math.hypot(gx, gz); if (g > lim) { gx *= lim / g; gz *= lim / g; } const f = 1 - Math.exp(-(hard ? 26 : 7.5) * dt); this.ax += (gx - this.ax) * f; this.az += (gz - this.az) * f; this.ay += (clamp((ty - this.vy) * 3.2, -9, 9) - this.ay) * (1 - Math.exp(-(hard ? 26 : 10) * dt));
    this.vx += this.ax * dt; this.vy += this.ay * dt; this.vz += this.az * dt; this.rate = damp(this.rate, tr, Math.abs(tr) < Math.abs(this.rate) ? 6.5 : 4.2, dt); this.yaw += this.rate * dt;
    // --- lean: what the pull and the wind need
    const fx = this.ax + this.vx * .2, fz = this.az + this.vz * .2, lf = clamp(Math.atan2(fx * s + fz * c, G), -M.lean, M.lean), ls = clamp(Math.atan2(-fx * c + fz * s + this.rate * this.v * .22, G), -M.lean, M.lean); this.pitch = damp(this.pitch, -lf, 9, dt); this.roll = damp(this.roll, ls, 9, dt); this.wobble(dt);
    this.rpm = damp(this.rpm, 1 + clamp(this.ay * .05 + this.vy * .025, -.25, .35) + Math.hypot(this.ax, this.az) * .012 + this.v * .006, 8, dt); this.spin += this.rpm * 55 * dt;
    const px = this.x, pz = this.z, py = this.y; this.move(dt, inp, floor); this.dist += Math.hypot(this.x - px, this.y - py, this.z - pz); if (this.tick % 5 === 0) this.free();
    // --- pushing against something without getting anywhere
    const want = Math.hypot(tx, ty, tz); this.held = !F && any && want > 1 && this.speed < .25 && this.calm < 1 ? this.held + dt : 0; if (this.tick % 30 === 0 && this.calm > 1.2 && this.y - floor > .5 && !this.near(.55)) { this.trail.push({ x: this.x, y: this.y, z: this.z, yaw: this.yaw }); if (this.trail.length > 24) this.trail.shift(); }
  }
  /** Moves by the speed, sliding along what is in the way. */
  move(dt, inp, floor) {
    let rx = this.vx * dt, ry = this.vy * dt, rz = this.vz * dt; const w = this.w;
    for (let i = 0; i < 4 && w.R; i++) {
      const l = Math.hypot(rx, ry, rz); if (l < 1e-6) break; const h = w.phys.castShape(this, NONE, { x: rx, y: ry, z: rz }, this.ball, .012, 1, false); if (!h) break; const n = this.facing(h.normal1, rx, ry, rz), t = Math.max(0, h.time_of_impact - .002 / l); this.x += rx * t; this.y += ry * t; this.z += rz * t; rx *= 1 - t; ry *= 1 - t; rz *= 1 - t;
      const m = rx * n.x + ry * n.y + rz * n.z; if (m < 0) { rx -= n.x * m; ry -= n.y * m; rz -= n.z * m; } const hit = -(this.vx * n.x + this.vy * n.y + this.vz * n.z); if (hit > 0) { const D = w.decks?.get(h.collider.handle); if (n.y > .75 && inp.up < -.1 && (D ? hit < 8 && this.board(D) : hit < 5 && this.v < 2.5)) return D ? undefined : this.land(); this.bounce(n, hit, w.what.get(h.collider.handle) ?? 'thing'); if (this.crash > 0) return; } }
    this.x += rx; this.y += ry; this.z += rz; const g = Math.max(floor, w.ride(this.x, this.z) + (this.wet ? 0 : RAD)); if (this.y < g && !this.wet) { const hit = -this.vy; this.y = g; if (inp.up < -.1 && this.v < 2.5) return this.land(); if (hit > .3) this.bounce({ x: 0, y: 1, z: 0 }, hit, 'ground'); else this.vy = Math.max(0, this.vy); } else if (this.y < floor) { this.y = floor; this.vy = Math.max(0, this.vy); }
  }
  land() { this.landed = true; this.vx = this.vy = this.vz = 0; this.lift = 0; this.ev.push(['land']); }
  // ---- riding on a roof. w.decks: collider → what moves there (render/roofs.js Deck); Life fills it, in the robot tester there is none.
  /** How fast a tram or car moves, east and south. */
  pace(D) { const p = D.at(); return p ? [Math.sin(p[3]) * D.v, -Math.cos(p[3]) * D.v] : [0, 0]; }
  /** Where the drone is, seen from the vehicle: x to its right, y up, z to its back. */
  seen(p) { const s = Math.sin(p[3]), c = Math.cos(p[3]), dx = this.x - p[0], dy = this.y - RAD - p[1], dz = this.z - p[2], b = c * dz - s * dx, S = Math.sin(p[4]), C = Math.cos(p[4]); return [c * dx + s * dz, dy * C + b * S, b * C - dy * S]; }
  /** The roof below, up to 3.5 m down, if the drone flies along with it: whoever hovers in the street is not dragged away by a passing car. */
  below() { for (const D of this.w.decks?.values() ?? []) { const p = D.at(); if (!p || Math.abs(p[0] - this.x) + Math.abs(p[2] - this.z) > 9) continue; const [x, y, z] = this.seen(p); if (Math.abs(x) > D.hx + .5 || Math.abs(z) > D.hz + 1.2 || y < D.top - .3 || y > D.top + 3.5) continue; const [mx, mz] = this.pace(D); if (this.tow === D || Math.hypot(this.vx - mx, this.vz - mz) < 5) return D; } return null; }
  /** A soft pull to the nearest place on that roof where it can stand. */
  aside(D) { const p = D.at(), [x, , z] = this.seen(p), f = D.foot(x, z); if (!f) return [0, 0]; const a = clamp((f[0] - x) * 1.8, -3, 3), b = clamp((f[1] - z) * 1.8, -3, 3), s = Math.sin(p[3]), c = Math.cos(p[3]); return [c * a - s * b, s * a + c * b]; }
  /** Touches down on a roof: slides to a level spot and stays there. False if it is too fast for that or there is none. */
  board(D) {
    const p = D.at(); if (!p) return false; const [mx, mz] = this.pace(D), rx = this.vx - mx, rz = this.vz - mz; if (Math.hypot(rx, rz) > 9) return false; const [x, y, z] = this.seen(p), s = Math.sin(p[3]), c = Math.cos(p[3]), vx = c * rx + s * rz, vz = c * rz - s * rx, to = D.foot(x + vx / 7, z + vz / 7); if (!to) return false;
    this.land(); this.ride = { deck: D, x, y, z, vx, vz, to, yaw: wrapPi(this.yaw - p[3]), at: [...p] }; this.ev.push(['ride', D]); return true;
  }
  /** Goes along with what it stands on. Once a frame, after the traffic has moved; false when it stands on nothing that moves. */
  carry(dt) {
    const R = this.ride; if (!R) return false; const p = R.deck.at(); if (!p || Math.hypot(p[0] - R.at[0], p[2] - R.at[2]) > 3) { this.leave(.6, false); return false; } R.at = [...p];
    for (let n = Math.ceil(dt / .01), h = dt / (n || 1), i = 0; i < n; i++) { for (const [a, v, q] of [['x', 'vx', 0], ['z', 'vz', 1]]) { R[v] += ((R.to[q] - R[a]) * 49 - R[v] * 14) * h; R[a] += R[v] * h; } } R.y = damp(R.y, R.to[2], 14, dt);
    const s = Math.sin(p[3]), c = Math.cos(p[3]), S = Math.sin(p[4]), C = Math.cos(p[4]), b = R.y * S + R.z * C; this.x = p[0] + c * R.x - s * b; this.z = p[2] + s * R.x + c * b; this.y = p[1] + R.y * C - R.z * S + RAD; this.yaw = p[3] + R.yaw; this.pitch = damp(this.pitch, p[4] * Math.cos(R.yaw), 9, dt); this.roll = damp(this.roll, p[4] * Math.sin(R.yaw), 9, dt); this.ground = this.w.ride(this.x, this.z); this.prev = this.pose(); return true;
  }
  /** Off the roof again, at first with the speed it had there. */
  leave(up, along = true) { const D = this.ride.deck; if (along) { [this.vx, this.vz] = this.pace(D); this.off = D; } this.ride = null; this.landed = false; this.lift = this.y + up; }
  bounce(n, hit, what) {
    const e = hit > 2 ? 1.38 : 1.05; this.vx += n.x * hit * e; this.vy += n.y * hit * e; this.vz += n.z * hit * e; const into = this.ax * n.x + this.ay * n.y + this.az * n.z; if (into < 0) { this.ax -= n.x * into; this.ay -= n.y * into; this.az -= n.z * into; } this.calm = 0; if (hit < .9) return;
    const s = Math.sin(this.yaw), c = -Math.cos(this.yaw), nf = n.x * s + n.z * c, ns = -n.x * c + n.z * s, k = Math.min(hit, 9); this.vwp += nf * k * .75; this.vwr += ns * k * .75; this.vwy += (this.tick % 2 ? 1 : -1) * k * .1 * (1 - Math.abs(n.y)); this.ev.push(['hit', hit, what]); this.best = Math.max(this.best, hit);
    if (hit > 13) { this.crash = 1.9; this.vtp = nf * 9 + 3; this.vtr = ns * 9 + 2; this.vx *= .35; this.vz *= .35; this.vy = Math.max(this.vy, 1.5); this.ev.push(['crash', hit, what]); }
  }
  /** Shaking after a bump: a soft spring that comes to rest by itself. */
  wobble(dt) { for (const [a, v, K, D] of [['wp', 'vwp', 95, 6.5], ['wr', 'vwr', 95, 6.5], ['wy', 'vwy', 60, 7]]) { this[v] += (-this[a] * K - this[v] * D) * dt; this[a] = clamp(this[a] + this[v] * dt, -.9, .9); } }
  /** After a hard crash: it falls and turns over, then it is put back where it last flew freely. */
  tumble(dt, floor, wet) {
    this.crash -= dt; this.vy -= G * dt; this.vx *= 1 - .6 * dt; this.vz *= 1 - .6 * dt; this.rpm = damp(this.rpm, .1, 2.5, dt); this.spin += this.rpm * 55 * dt; this.tp += this.vtp * dt; this.tr += this.vtr * dt; let rx = this.vx * dt, ry = this.vy * dt, rz = this.vz * dt; const w = this.w, h = w.R && w.phys.castShape(this, NONE, { x: rx, y: ry, z: rz }, this.ball, .012, 1, false);
    const n = h ? this.facing(h.normal1, rx, ry, rz) : null, t = h ? Math.max(0, h.time_of_impact - .01) : 1; this.x += rx * t; this.y += ry * t; this.z += rz * t; const on = (q) => { const v = this.vx * q.x + this.vy * q.y + this.vz * q.z; if (v < 0) { const e = v < -1.5 ? 1.35 : 1; this.vx -= q.x * v * e; this.vy -= q.y * v * e; this.vz -= q.z * v * e; this.vx *= .9; this.vz *= .9; this.vtp *= .7; this.vtr *= .7; if (v < -2) this.ev.push(['hit', -v * .6, 'ground']); } }; if (n) on(n); if (this.y < floor) { this.y = floor; if (wet) { this.vx = this.vy = this.vz = 0; this.crash = Math.min(this.crash, .5); } else on({ x: 0, y: 1, z: 0 }); }
    if (this.crash <= 0) { this.back(); this.ev.push(['back']); }
  }
  /** Back to where it last flew freely, some nine metres before the crash. */
  back() { if (this.again > 0 && this.t < 4) return this.above(); this.again = 1; const T = this.trail; let i = T.length - 1; while (i > 0 && Math.hypot(T[i].x - this.x, T[i].y - this.y, T[i].z - this.z) < 9) i--; const p = T[i]; if (Math.hypot(p.x - this.x, p.z - this.z) > 45) return this.above(); const keep = T.slice(0, i + 1), d = this.dist; this.reset(p.x, p.z, p.yaw, p.y); this.trail = keep; this.dist = d; }
  /** The way out that always works: into the free air over whatever is here. */
  above() { const d = this.dist; this.reset(this.x, this.z, this.yaw, this.w.topNear(this.x, this.z, 4) + 4); this.dist = d; this.again = 0; }
  near(r) { const w = this.w; if (!w.R) return false; const q = w.phys.projectPoint(this, false); return !!q && Math.hypot(q.point.x - this.x, q.point.y - this.y, q.point.z - this.z) < RAD + r; }
  /** Something moved into the drone (a tram, a car), or it touches too closely: out of it. */
  free() {
    const w = this.w; if (!w.R) return; for (let i = 0; i < 3; i++) { const q = w.phys.projectPoint(this, false); if (!q) return; let dx = this.x - q.point.x, dy = this.y - q.point.y, dz = this.z - q.point.z, d = Math.hypot(dx, dy, dz); const inside = q.isInside; if (!inside && d >= RAD - .002) return; if (d < 1e-5) { dx = 0; dy = 1; dz = 0; d = 1; }
      const s = inside ? -1 : 1, k = inside ? d + RAD : RAD - d; dx *= s / d; dy *= s / d; dz *= s / d; this.x += dx * k; this.y += dy * k; this.z += dz * k; const v = this.vx * dx + this.vy * dy + this.vz * dz; if (v < 0) { this.vx -= dx * v; this.vy -= dy * v; this.vz -= dz * v; } if (k > .04) { this.calm = 0; if (this.landed) this.landed = false; } }
  }
}
