// The orchestra of the Christmas mode. Real recordings of real carols (credits.html), and which one plays depends on what happens: Jingle Bells and The First Noel while one flies,
// Carol of the Bells when Rabugento wakes up, In the Hall of the Mountain King while he is after the drone, We Wish You a Merry Christmas on the way to him with the last present,
// Joy to the World for the fireworks and Silent Night when he sleeps. Pieces change on the beat (score.js).
import { SCORE } from './score.js';
const LEVEL = 10 ** (-3.5 / 20), ROUND = ['jingle', 'noel'], small = () => matchMedia('(pointer: coarse)').matches;
export class Music {
  constructor(sound) { this.s = sound; this.buf = {}; this.now = null; this.off = false; this.reset(); }
  reset() { this.heat = 0; this.fear = false; this.tune = { n: 'jingle', at: SCORE.jingle.chorus }; this.awake = -1; this.after = 0; this.t = 0; this.finale = null; }
  get c() { return !this.off && this.s.on && !this.s.muted && this.s.c && this.s.out ? this.s.c : null; }
  /** Fetches and unpacks a piece; phones get a smaller copy in memory. */
  load(n) {
    const e = (this.buf[n] ??= { b: null, busy: false, bad: 0 }); if (e.b || e.busy || e.bad > 2) return e.b; e.busy = true;
    fetch(new URL(`music/${n}.mp3`, document.baseURI)).then((r) => { if (!r.ok) throw new Error(`${n} ${r.status}`); return r.arrayBuffer(); }).then((a) => new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(2, 1, small() ? 32000 : 44100).decodeAudioData(a)).then((b) => { if (this.buf[n] === e) e.b = b; }, (x) => { e.bad++; console.warn('music', x.message); }).finally(() => { e.busy = false; }); return null;
  }
  keep(...l) { for (const n in this.buf) if (!l.includes(n) && this.now?.n !== n && !this.buf[n].busy) delete this.buf[n]; }
  /** Where the piece is, in seconds. */
  get pos() { const o = this.now; return o ? this.s.c.currentTime - o.t + o.from : 0; }
  /** The root that fits a chime right now, in half tones above C; null when nothing plays. */
  root() { if (!this.c || !this.now) return null; const p = this.pos; let r = 0; for (const [t, k] of SCORE[this.now.n].key) if (p >= t) r = k; return r > 6 ? r - 12 : r; }
  /** When the next beat (or the next bar) comes. */
  beat(bar) { const o = this.now, c = this.s.c; if (!o) return c.currentTime + .05; const S = SCORE[o.n], p = this.pos + .05; for (let i = 0; i < S.beats.length; i++) if (S.beats[i] > p && (!bar || i % S.m === 0)) return S.beats[i] - p < 2.4 ? o.t + S.beats[i] - o.from : c.currentTime + .05; return c.currentTime + .05; }
  /** Plays a piece from a place on; the one before fades away under it. */
  cue(n, from, at = 0, fade = .5) {
    const c = this.c, b = this.buf[n]?.b; if (!c || !b) return false; const o = this.now, t = Math.max(at, c.currentTime + .02, o && o.t > c.currentTime ? o.t + .02 : 0), s = c.createBufferSource(), g = c.createGain(); if (!this.bus) { this.bus = c.createGain(); this.bus.gain.value = LEVEL; this.bus.connect(this.s.out); }
    s.buffer = b; g.gain.setValueAtTime(0, c.currentTime); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + .02); s.connect(g).connect(this.bus); s.start(t, from); s.onended = () => g.disconnect(); if (o) this.hush(o, t, fade); this.now = { n, s, g, t, from }; return true;
  }
  hush(o, t, T) { const p = o.g.gain; p.cancelScheduledValues(t); p.setValueAtTime(1, t); p.linearRampToValueAtTime(0, t + T); try { o.s.stop(t + T + .05); } catch { /* it has ended */ } }
  stop(T = 1.2) { if (this.now && this.s.c) this.hush(this.now, this.s.c.currentTime, T); this.now = null; }
  begin() { this.stop(.8); this.reset(); if (this.c) for (const n of ['jingle', 'bells', 'king']) this.load(n); }
  end() { this.stop(1.6); this.buf = {}; }
  /** Puts the flying music aside, to go on with it later. */
  aside() { const o = this.now; if (o && ROUND.includes(o.n)) { const S = SCORE[o.n], p = this.pos, a = S.chorus ?? 0, k = S.m * 4; let q = a || S.beats[0]; for (let i = Math.max(0, S.beats.findIndex((t) => t > a - .1)) % k; i < S.beats.length; i += k) if (S.beats[i] <= p) q = S.beats[i]; this.tune = S.end - p > 14 ? { n: o.n, at: q } : this.turn(o.n); } }
  turn(n) { const k = ROUND[(ROUND.indexOf(n) + 1) % ROUND.length]; return { n: k, at: SCORE[k].open }; }
  /** What he does: 'woke', 'caught' (two crashes), 'free' (the last chord), 'wave' (Father Christmas), 'near' (a snowball, a grab). */
  event(k) {
    if (k === 'woke') { this.awake = 0; return; } if (!this.c) return; const K = SCORE.king;
    if (k === 'caught') { this.aside(); this.cue('king', K.hit, 0, .12); this.after = 9; } else if (k === 'free') { if (this.now?.n === 'king') this.cue('king', K.last, 0, .1); this.heat = 0; this.fear = false; this.after = 1.75; }
    else if (k === 'near' && this.now?.n === 'king' && this.after <= 0 && this.pos < K.storm - 1) this.cue('king', K.storm, this.beat(), .25); else if (k === 'wave' && this.awake > 30 && this.now && ROUND.includes(this.now.n) && !this.fear) { const S = SCORE.jingle; if (this.now.n !== 'jingle' || this.pos < S.chorus - 2) this.cue('jingle', S.big, this.beat(true)); }
  }
  /** Once a frame. q: { st, dt, D: how far he is, wild: he grabs, leaps or throws, up: he is awake and about }. */
  follow({ st, dt, s, D, wild, up }) {
    if (this.awake >= 0) this.awake += dt; const hot = up && (D < 46 || (wild && D < 85)); this.heat = Math.min(1, Math.max(0, this.heat + dt * (hot ? 2.2 : D < 66 && up ? 0 : -.3))); if (this.heat >= 1) this.fear = true; else if (this.heat <= 0) this.fear = false;
    const c = this.c; if (!c) { if (this.now && this.s.c?.state === 'closed') this.now = null; return; } this.t += dt; if (this.bus) this.s.set(this.bus.gain, LEVEL * (dt > 0 || st === 'done' ? 1 : .5), .25);
    const o = this.now, S = o && SCORE[o.n], p = this.pos, over = o && p > S.end - .35; if (this.after > 0) { this.after -= dt; return; } if (o && o.t > c.currentTime) return;
    if (st === 'intro') { if (!o && this.load('jingle')) this.cue('jingle', SCORE.jingle.chorus); return; }
    if (st === 'done') return this.close(s, o, over);
    if (this.t > 25) this.load('noel'); if (st === 'gift') { this.load('joy'); if (this.load('wish') && (o?.n !== 'wish' || over)) this.cue('wish', SCORE.wish.open, over ? 0 : this.beat()); if (o?.n === 'wish') this.keep('wish', 'king', 'joy'); return; }
    if (this.awake >= 0 && this.awake < 30 && !(this.fear && this.awake > 7)) { if (o?.n === 'bells') { if (!over) return; } else if (this.awake < 4 && this.load('bells')) { this.aside(); this.cue('bells', SCORE.bells.open, this.beat()); return; } }
    if (this.fear) { if (!this.load('king')) return; const K = SCORE.king; if (o?.n !== 'king') { this.aside(); this.cue('king', wild && D < 40 ? K.storm : K.open, this.beat()); } else if (p > K.storm2 - .3) this.cue('king', K.storm, o.t + K.storm2 - o.from, .12); return; }
    if (this.awake > 30) this.keep('jingle', 'noel', 'king', 'wish'); if (!o || over || !ROUND.includes(o.n)) { if (over && ROUND.includes(o.n)) this.tune = this.turn(o.n); const u = this.tune; if (this.load(u.n)) this.cue(u.n, u.at, over ? 0 : this.beat(o?.n !== 'king'), .7); else if (over) this.cue('jingle', SCORE.jingle.open); }
  }
  /** The end: silence while he puts the ear muffs on, then the whole city, then Silent Night. */
  close(s, o, over) {
    if (!this.finale) { this.finale = 'hush'; this.stop(1.4); this.load('joy'); } if (this.finale === 'hush') { if (s > 4.9 && this.load('joy') && this.cue('joy', SCORE.joy.open)) { this.finale = 'joy'; this.keep('joy', 'silent'); this.load('silent'); } return; }
    if (!o || over) { if (this.finale === 'joy') { if (this.load('silent') && this.cue('silent', SCORE.silent.open, this.s.c.currentTime + 1)) this.finale = 'silent'; } else { const n = this.finale === 'silent' ? 'noel' : this.turn(this.finale).n; if (this.load(n) && this.cue(n, SCORE[n].open)) this.finale = n; } }
  }
}
