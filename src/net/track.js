// Where another drone is right now. Its positions arrive ten times a second and never evenly; they are played back a little late, so that there is always a next one to fly to.
// No three.js and no browser here: tools/track.mjs tests it in Node. Times are seconds of our own clock, t of a position is in seconds of the sender's.
import { clamp, wrapPi } from '../util.js';
const GAP = .1, WAIT = [.13, .7]; // seconds from one position to the next; how late at least and at most
const blend = (a, b, u, h) => { const u2 = u * u, u3 = u2 * u, A = 2 * u3 - 3 * u2 + 1, B = u3 - 2 * u2 + u, C = -2 * u3 + 3 * u2, D = u3 - u2; return (p, v) => A * a[p] + B * h * a[v] + C * b[p] + D * h * b[v]; };
export class Track {
  constructor() { this.l = []; this.off = Infinity; this.late = 0; this.wait = WAIT[0]; this.heard = -1e9; this.play = null; this.rate = 1; this.err = [0, 0, 0]; this.now = null; }
  /** A new position p, arrived at the moment now. */
  add(p, now) {
    let last = this.l.at(-1); if (last && p.t === last.t) return; if (last && p.t < last.t) last = this.fresh(); // the sender's clock began anew: it has loaded the page again
    const l = this.l; // the quickest one so far shows how the two clocks stand to each other; every other one is late by the rest
    const o = now - p.t; this.off = this.off === Infinity ? o : Math.min(o, this.off + 2e-4); const late = o - this.off; this.late = Math.max(late, this.late - (now - this.heard < 5 ? (now - this.heard) * .02 : 0)); this.heard = now;
    const was = this.play !== null && this.play > (last?.t ?? 0) ? this.at(this.play) : null; l.push(p); while (l.length > 3 && l[1].t < (this.play ?? p.t) - .5) l.shift(); if (l.length > 90) l.shift();
    if (was) { const is = this.at(this.play), d = [was.x - is.x, was.y - is.y, was.z - is.z]; if (Math.hypot(...d) < 8) for (let i = 0; i < 3; i++) this.err[i] += d[i]; } // it had flown on by guess: the mistake goes away softly
  }
  fresh() { this.l = []; this.off = Infinity; this.late = 0; this.play = null; this.rate = 1; this.err = [0, 0, 0]; }
  /** Moves on to the moment now; the place is in .now, null as long as nothing is known. */
  step(now, dt) {
    if (!this.l.length) return (this.now = null); const want = clamp(GAP + .03 + this.late, ...WAIT); this.wait += clamp(want - this.wait, -.06 * dt, .25 * dt); const at = now - this.off - this.wait;
    if (this.play === null || Math.abs(at - this.play) > 1.6) { this.play = at; this.rate = 1; this.err = [0, 0, 0]; }
    // a little faster or slower, never back; if nothing newer has come it flies on for a moment and slows down
    const z = this.l.at(-1), dry = this.play > z.t && Math.hypot(z.vx, z.vy, z.vz) > .3; this.rate += ((dry ? 0 : 1 + clamp((at - this.play) * 1.6, -.35, .6)) - this.rate) * (1 - Math.exp(-(dry ? 7 : 5) * dt)); this.play += this.rate * dt;
    const k = Math.exp(-7 * dt); for (let i = 0; i < 3; i++) this.err[i] *= k; const q = this.at(this.play); q.x += this.err[0]; q.y += this.err[1]; q.z += this.err[2]; return (this.now = q);
  }
  at(T) {
    const l = this.l; let i = l.length - 1; while (i > 0 && l[i].t > T) i--; const a = l[i], b = l[i + 1];
    if (!b) { const s = clamp(T - a.t, 0, .4); return { ...a, x: a.x + a.vx * s, y: a.y + a.vy * s, z: a.z + a.vz * s }; }
    if (T < a.t || b.cut !== a.cut) return { ...a }; // a jump: not through the houses, but there at once
    const g = b.t - a.t, h = g < .3 ? g : GAP * 1.2, u = clamp((T - (b.t - h)) / h, 0, 1) /* after a pause it moves only at its end */, f = blend(a, b, u, h); return { ...(u < .5 ? a : b), x: f('x', 'vx'), y: f('y', 'vy'), z: f('z', 'vz'), vx: a.vx + (b.vx - a.vx) * u, vy: a.vy + (b.vy - a.vy) * u, vz: a.vz + (b.vz - a.vz) * u, yaw: a.yaw + wrapPi(b.yaw - a.yaw) * u, pitch: a.pitch + wrapPi(b.pitch - a.pitch) * u, roll: a.roll + wrapPi(b.roll - a.roll) * u };
  }
}
