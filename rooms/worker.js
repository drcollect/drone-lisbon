// The room server: passes on what the games of one room tell each other, and keeps the clock, the weather, the list of players and the game they play (src/net/rules.js). It does not know the city.
// One room is one Durable Object. Nothing is stored but time of day, weather, place and the game being played, and that is thrown away ten minutes after the last one has left.
import { DurableObject } from 'cloudflare:workers'; import { VERSION, MAX, POSE, ID, RATE, FLAG, cleanName, unpack } from '../src/net/wire.js'; import * as G from '../src/net/rules.js';
const SILENT = 75e3, SWEEP = 30e3, KEEP = 600e3, MANY = 120, PER = 25; // ms without a sign of life, how often that is checked, how long an empty room stays; messages at once and per second
/** Why the server hangs up. The game does not try again after these. */
const FULL = 4001, OLD = 4002, TWICE = 4003, RUDE = 4008;

export default {
  async fetch(req, env) {
    const u = new URL(req.url), id = u.pathname.slice(6); if (u.pathname === '/') return new Response('The room server of Drone Lisbon.\n'); if (!u.pathname.startsWith('/room/') || !ID.test(id)) return new Response('Not here\n', { status: 404 });
    if (req.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('Only for the game\n', { status: 426 }); const from = req.headers.get('Origin') ?? ''; if (!env.ORIGINS.split(' ').includes(from) && !(env.LOCAL && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(from))) return new Response('Only for the game\n', { status: 403 });
    return env.ROOMS.get(env.ROOMS.idFromName(id)).fetch(req);
  },
};

export class Room extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.live = new Map(); /* socket: { at, left, pose }, gone after a sleep and then simply begun anew */ ctx.blockConcurrencyWhile(async () => { this.room = (await ctx.storage.get('room')) ?? null; }); }
  /** Everybody who has said hello: [socket, { n, name, me }]. */
  all() { return this.ctx.getWebSockets().filter((w) => w.readyState === 1).map((w) => [w, w.deserializeAttachment()]).filter(([, a]) => a).sort((a, b) => a[1].n - b[1].n); }
  tell(m, not = null) { if (!(m instanceof ArrayBuffer)) m = JSON.stringify(m); for (const [w] of this.all()) if (w !== not) try { w.send(m); } catch { /* it is just going */ } }
  // ---- the games
  here(now) { return this.all().map(([w, a]) => ({ n: a.n, name: a.name, me: a.me, play: !!a.play, idle: Math.max(...['away', 'since'].map((k) => (this.live.get(w)?.[k] ? now - this.live.get(w)[k] : 0))) })); }
  /** Tells everybody how the game stands after e, and keeps it. Nothing here needs a timer: every message lets the time go by, and whoever plays sends at least one a second. */
  async round(e) { const r = this.room.round; this.tell({ k: 'round', r: G.open(r), e, t: Date.now() }); if (r.s === 'end') this.room.round = null; await this.ctx.storage.put('room', this.room); }
  async turn(now) { for (let i = 0; i < 12 && this.room?.round; i++) { const e = G.tick(this.room.round, this.here(now), now); if (!e) break; await this.round(e); } }
  /** Metres between two players by their last positions, 0 if one is not known. */
  far(a, b) { const p = [a, b].map((n) => { const w = this.all().find(([, q]) => q.n === n)?.[0], l = w && this.live.get(w)?.pose; return l && unpack(l); }); return p[0] && p[1] ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y, p[0].z - p[1].z) : 0; }
  life(w) { let l = this.live.get(w); if (!l) this.live.set(w, (l = { at: Date.now(), left: MANY, pose: null })); return l; }

  async fetch() {
    if (this.ctx.getWebSockets().length > MAX + 8) return new Response('Full\n', { status: 503 });
    const { 0: theirs, 1: ours } = new WebSocketPair(); this.ctx.acceptWebSocket(ours); this.life(ours); if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now() + SWEEP); return new Response(null, { status: 101, webSocket: theirs });
  }
  async webSocketMessage(w, m) {
    const l = this.life(w), now = Date.now(); l.left = Math.min(MANY, l.left + (now - l.at) / 1000 * PER) - 1; l.at = now; if (l.left < 0) return this.bye(w, RUDE, 'too much'); const a = w.deserializeAttachment(); if (this.room?.round) await this.turn(now);
    if (typeof m !== 'string') { if (!a || m.byteLength !== POSE) return this.bye(w, RUDE, 'what'); const b = m.slice(0); new Uint8Array(b)[0] = 16 + a.n; l.pose = b; const p = unpack(b); l.away = p.flags & FLAG.away ? l.away || now : 0; if (!l.spot || Math.hypot(p.x - l.spot.x, p.y - l.spot.y, p.z - l.spot.z) > 4) { l.spot = p; l.since = now; } /* since when it has been on this spot */ return this.tell(b, w); }
    let q = null; try { if (m.length < 400) q = JSON.parse(m); } catch { /* below */ } if (!q || typeof q !== 'object') return this.bye(w, RUDE, 'what');
    if (q.k === 't') return w.send(JSON.stringify({ k: 't', c: +q.c || 0, t: now }));
    if (q.k === 'hi' && !a) return this.hello(w, q, now); if (!a) return;
    if (q.k === 'name') { const name = cleanName(q.name); if (!name || name === a.name) return; a.name = name; w.serializeAttachment(a); return this.tell({ k: 'name', n: a.n, name }, w); }
    if (q.k === 'sky') { this.room.sky = sky(q, now); await this.ctx.storage.put('room', this.room); return this.tell({ k: 'sky', sky: this.room.sky, n: a.n }, w); }
    if (q.k === 'play' && a.play && !this.room.round) { const r = G.call(this.room.games = (this.room.games ?? 0) + 1, a.n, q.g, q.c, this.here(now), now); if (r) { this.room.round = r; return this.round({ w: 'call', n: a.n }); } }
    if (q.k === 'say' && this.room.round?.id === q.id) { const e = G.say(this.room.round, a.n, q, this.here(now), now, (x, y) => this.far(x, y)); if (e?.w === 'ring') return this.tell({ k: 'ring', ...e }, w); if (e) { await this.round(e); return this.turn(now); } }
  }
  async hello(w, q, now) {
    if (q.v !== VERSION) return this.bye(w, OLD, 'version'); const me = String(q.me ?? '').slice(0, 24); let n = -1; for (const [o, a] of this.all()) if (me && a.me === me) { n = a.n; o.serializeAttachment(null); this.live.delete(o); try { o.close(TWICE, 'again'); } catch { /* gone already */ } }
    const back = n >= 0, all = this.all(), R = this.room?.round, mine = R && me ? G.back(R, me) : -1; if (!back) { const used = new Set(all.map(([, a]) => a.n)), kept = new Set(R?.p.filter((p) => p.gone && !p.out).map((p) => p.n)); if (used.size >= MAX) return this.bye(w, FULL, 'full'); n = mine; if (n < 0 || used.has(n)) { n = 0; while (used.has(n) || kept.has(n)) n++; } if (n >= MAX) { n = 0; while (used.has(n)) n++; for (const p of R.p) if (p.n === n) p.out = 1; /* no other place is left */ } }
    if (!this.room) this.room = { place: q.place === 'belem' ? 'belem' : '', sky: sky(q, now) }; if (this.room.empty || !this.room.kept) { this.room.empty = 0; this.room.kept = true; await this.ctx.storage.put('room', this.room); }
    const name = cleanName(q.name) || `Drone ${n + 1}`, play = q.play ? 1 : 0; w.serializeAttachment({ n, name, me, play }); w.send(JSON.stringify({ k: 'in', n, t: now, place: this.room.place, sky: this.room.sky, all: all.map(([, a]) => [a.n, a.name, a.play ? 1 : 0]), play: 1, round: this.room.round ? G.open(this.room.round) : null }));
    for (const [o] of all) { const p = this.live.get(o)?.pose; if (p) w.send(p); } this.tell({ k: 'new', n, name, back, play }, w);
  }
  bye(w, code, why) { try { w.close(code, why); } catch { /* gone already */ } return this.gone(w); }
  async gone(w) {
    const a = w.deserializeAttachment(); this.live.delete(w); if (a) { w.serializeAttachment(null); this.tell({ k: 'out', n: a.n }, w); if (this.room?.round) { G.away(this.room.round, a.me, Date.now()); await this.turn(Date.now()); } }
    if (this.room && !this.room.empty && !this.all().length) { this.room.empty = Date.now(); this.room.round = null; await this.ctx.storage.put('room', this.room); }
  }
  async webSocketClose(w, code) { try { w.close(code >= 3000 && code < 5000 ? code : 1000); } catch { /* closed on both sides */ } await this.gone(w); }
  async webSocketError(w) { await this.gone(w); }
  /** Sends away whoever has gone silent, and forgets a room that stays empty. */
  async alarm() {
    const now = Date.now(); await this.turn(now); for (const w of this.ctx.getWebSockets()) if (now - this.life(w).at > SILENT) await this.bye(w, 4000, 'silent');
    if (this.all().length || this.live.size) return this.ctx.storage.setAlarm(now + SWEEP); if (this.room && now - (this.room.empty || (this.room.empty = now)) < KEEP - 1e3) return this.ctx.storage.setAlarm(this.room.empty + KEEP); this.room = null; await this.ctx.storage.deleteAll();
  }
}
/** hour at the moment at; it goes on by itself (RATE hours a second). */
const sky = (q, now) => ({ hour: Number.isFinite(q.hour) ? ((q.hour % 24) + 24) % 24 : 17.4, at: now, wx: [0, 1, 2].includes(q.wx) ? q.wx : 0, rate: RATE });
