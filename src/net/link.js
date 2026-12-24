// The line to the room server: opens it, says hello, comes back by itself when it breaks, and knows what time it is in the room.
import { VERSION, RATE, POSE, unpack } from './wire.js'; import { ROOMS } from './where.js';
/** After these it makes no sense to try again. */
const OVER = { 4001: 'full', 4002: 'old', 4003: 'twice', 4008: 'rude' };
export class Link {
  /** o: { room, me, hello() what to say, on(kind, message) } . Kinds: in, new, out, name, sky, pose, lost, back, over. */
  constructor(o) { Object.assign(this, o); this.up = false; this.tries = 0; this.over = null; this.ping = []; this.ahead = 0; this.sky = null; this.open(); this.T = setInterval(() => this.beat(), 1000); this.n = 0; }
  /** Milliseconds of the server's clock. */
  get now() { return performance.now() + this.ahead; }
  /** What hour it is in the room. */
  get hour() { const s = this.sky; return s ? (s.hour + Math.max(0, this.now - s.at) / 1000 * RATE) % 24 : null; }
  open() {
    if (this.over || this.w) return; clearTimeout(this.R); let w; try { w = this.w = new WebSocket(`${ROOMS}/room/${this.room}`); } catch { return this.again(); } w.binaryType = 'arraybuffer'; const slow = setTimeout(() => this.drop(w), 9000);
    w.onopen = () => { this.asked = 0; this.say({ k: 'hi', v: VERSION, me: this.me, ...this.hello() }); }; w.onclose = (e) => { clearTimeout(slow); if (this.w === w) this.drop(w, e.code); };
    w.onmessage = (e) => {
      if (this.w !== w) return; this.asked = 0; if (typeof e.data !== 'string') { if (e.data.byteLength === POSE) this.on('pose', unpack(e.data)); return; } let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.k === 't') return this.clock(m); if (m.k === 'in') { clearTimeout(slow); this.up = true; this.tries = 0; this.ping = []; this.ahead = m.t - performance.now(); this.beats = 0; for (let i = 0; i < 4; i++) setTimeout(() => this.up && this.say({ k: 't', c: performance.now() }), i * 220); } if (m.sky) this.sky = m.sky; this.on(m.k, m);
    };
  }
  /** The answer that came back quickest tells the time best. */
  clock(m) { const c = performance.now(), q = { rtt: c - m.c, ahead: m.t - (m.c + c) / 2 }; this.ping.push(q); if (this.ping.length > 10) this.ping.shift(); this.ahead = this.ping.reduce((a, b) => (b.rtt < a.rtt ? b : a)).ahead; this.rtt = q.rtt; }
  /** Once a second (in a hidden window much less often): asks for the time, which also shows that both are still there. */
  beat() { if (!this.w || !this.up) return; const now = performance.now(); if (this.asked && now - this.asked > 12e3) return this.drop(this.w); if (++this.beats % 5 === 0 || document.hidden) { this.asked ||= now; this.say({ k: 't', c: now }); } }
  /** The line is gone. Unless there is a reason not to, it is opened again: soon at first, then less often. */
  drop(w, code = 0) { if (this.w !== w) return; this.w = null; w.onclose = w.onmessage = null; try { w.close(); } catch { /* gone already */ } const was = this.up; this.up = false; if (OVER[code]) { this.over = OVER[code]; clearInterval(this.T); return this.on('over', this.over); } this.on('lost', { was, tries: this.tries }); this.again(); }
  again() { clearTimeout(this.R); if (!this.over && !document.hidden) this.R = setTimeout(() => this.open(), Math.min(15e3, 700 * 2 ** this.tries++) * (.75 + Math.random() * .5)); }
  say(m) { if (this.w?.readyState === 1) this.w.send(m instanceof ArrayBuffer ? m : JSON.stringify(m)); }
  /** A position. If the line is so slow that old ones still wait, a new one would only make it worse. */
  pose(b) { if (this.up && this.w.bufferedAmount < 400) this.say(b); }
  /** For a while: the window is hidden. open() comes back. */
  rest() { const w = this.w; clearTimeout(this.R); this.w = null; this.up = false; if (w) { w.onclose = w.onmessage = null; w.close(1000); } }
  end() { this.over ??= 'left'; clearInterval(this.T); this.rest(); }
}
