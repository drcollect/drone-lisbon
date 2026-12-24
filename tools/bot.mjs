// A player without a game: joins a room and flies in circles. For the tests of flying together.
import WebSocket from 'ws'; import { VERSION, FLAG, pack, unpack } from '../src/net/wire.js';
export const ROOMS = process.env.ROOMS ?? 'ws://localhost:5340', ORIGIN = process.env.ORIGIN ?? 'http://localhost:5310', wait = (ms) => new Promise((r) => setTimeout(r, ms));
export class Bot {
  /** o: { name, me, x, y, z, r radius, v speed, hour, wx, place, lag ms before a message leaves, shake ms of that by chance } */
  constructor(room, o = {}) { Object.assign(this, { name: 'Bot', me: Math.random().toString(36).slice(2), x: -24, y: 30, z: -40, r: 12, v: 8, hour: 12, wx: 0, place: '', lag: 0, shake: 0, version: VERSION }, o); this.room = room; this.got = []; this.poses = new Map(); this.n = -1; this.a = (o.a ?? 0); this.code = 0; }
  open(origin = ORIGIN) {
    const w = (this.w = new WebSocket(`${ROOMS}/room/${this.room}`, { origin })); w.binaryType = 'arraybuffer'; w.on('message', (d, bin) => { if (bin) { const p = unpack(d); this.count = (this.count ?? 0) + 1; (this.poses.get(p.n) ?? this.poses.set(p.n, []).get(p.n)).push(p); return; } const m = JSON.parse(d.toString()); this.got.push(m); if (m.k === 'in') { this.n = m.n; this.in = m; } }); w.on('close', (c) => { this.code = c; clearInterval(this.T); }); w.on('error', (e) => { this.err = e.message; });
    return new Promise((r) => { w.on('open', () => { this.say({ k: 'hi', v: this.version, me: this.me, name: this.name, place: this.place, hour: this.hour, wx: this.wx }); r(true); }); w.on('close', () => r(false)); });
  }
  say(m) { this.w.readyState === 1 && this.w.send(m instanceof ArrayBuffer ? m : JSON.stringify(m)); }
  pose(more = {}) { const a = this.a, r = this.r, v = this.v; return { t: performance.now(), x: this.x + Math.sin(a) * r, y: this.y, z: this.z - Math.cos(a) * r, yaw: a + Math.PI / 2, pitch: -.1, roll: .15, vx: Math.cos(a) * v, vy: 0, vz: Math.sin(a) * v, flags: 0, cut: 0, ...more }; }
  fly(hz = 10) { const q = []; let t = performance.now(), due = 0; this.T = setInterval(() => { const now = performance.now(); this.a += this.v / this.r * (now - t) / 1000; t = now; const m = pack(this.pose()), at = (due = Math.max(due, now + this.lag + Math.random() * this.shake)); q.push(m); setTimeout(() => this.say(q.shift()), at - now); /* late, but never out of order, as on a real line */ }, 1000 / hz); return this; }
  last(k) { return this.got.filter((m) => m.k === k).at(-1); }
  shut() { clearInterval(this.T); this.w?.close(); }
}
export { FLAG };
