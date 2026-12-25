// The games friends play with each other: who is asked, who comes along, when it starts, what counts and when it is over. The room server (rooms/worker.js) keeps one round per room
// by these rules and knows nothing of the city: the players' games tell it what happened. No three.js and no browser here, tools/rules.mjs plays whole rounds in Node. Times are milliseconds.
/** How long one is asked; from the last answer to the start; how long the first hunter waits, and each one after a catch; how long catch lasts; how long the others may still fly when the first is home;
 *  from one sight to the next; how long a sight is looked for; how long somebody may be gone; the longest race; a hunter who does nothing. */
export const CALL = 15e3, LEAD = 6500, HEAD = 4e3, FREE = 3e3, CATCH = 180e3, CLOSE = 60e3, NEXT = 6e3, LOOK = 150e3, GONE = 10e3, LONG = 900e3, IDLE = 20e3;
/** Sights in one game, and the metres round the start in which catch is played. */
export const SIGHTS = 5, FIELD = 190;
/** Catch: metres at which the hunter r.it has somebody. It grows while the hunt goes on: without that, whoever flies small circles is never caught. */
export const reach = (r, now) => 4 + Math.max(0, Math.min(26, (now - r.free) / 1000 * .5));
const num = (v) => Number.isFinite(v) && Math.abs(v) < 2e4, word = (s) => typeof s === 'string' && /^[a-zA-Z0-9_]{1,16}$/.test(s);
/** What a game is about, tidied: race { id }, catch { x, z }, find { x, z, l: sights }. null if it makes no sense. */
export function about(g, c) {
  if (!c || typeof c !== 'object') return null; if (g === 'race') return word(c.id) ? { id: c.id } : null; if (!num(c.x) || !num(c.z)) return null; const at = { x: Math.round(c.x), z: Math.round(c.z) };
  if (g === 'catch') return at; return g === 'find' && Array.isArray(c.l) && c.l.length > 0 && c.l.length <= SIGHTS && c.l.every(word) ? { ...at, l: [...c.l] } : null;
}
/** here: everybody in the room, [{ n, name, me, play: can it play, idle: ms with the map open or on the same spot }]. n asks the others; null if there is nobody to ask. */
export function call(id, n, g, c, here, now) { const a = about(g, c); return a && here.some((h) => h.n !== n && h.play) ? { id, g, c: a, by: n, s: 'call', at: 0, end: now + CALL, yes: [n], no: [], p: [], it: -1, free: 0, since: 0, i: 0, from: 0 } : null; }
const over = (r, w = 'end') => { r.s = 'end'; return { w }; }, any = (l, rnd) => l[Math.min(l.length - 1, Math.floor(rnd() * l.length))];
/** The time as a hunter so far is written down. */
const note = (r, now) => { const h = r.p.find((p) => p.n === r.it); if (h) h.t += Math.max(0, Math.min(now, r.end) - r.since); };
const hunt = (r, n, now, wait) => { r.it = n; r.free = r.since = now + wait; };
const onward = (r, now) => { r.i++; r.from = now + NEXT; };
/** Player n says something: { w: 'yes' | 'no' | 'ring', i, t | 'done', t | 'got', m | 'here', i }. Changes the round and returns what happened, or null. far: metres between two players, as far as the server knows. */
export function say(r, n, q, here, now, far = () => 0) {
  if (r.s === 'call') { if (!['yes', 'no'].includes(q.w) || !here.some((h) => h.n === n && h.play)) return null; if (n === r.by) return q.w === 'no' ? over(r, 'off') : null; r.yes = r.yes.filter((k) => k !== n); r.no = r.no.filter((k) => k !== n); r[q.w].push(n); return { w: q.w, n }; }
  const p = r.s === 'on' && r.p.find((p) => p.n === n && !p.out); if (!p || p.done) return null; if (q.w === 'no') { p.out = 1; if (r.it === n) note(r, now); return { w: 'left', n }; } if (now < r.at) return null;
  if (r.g === 'race') { if (q.w === 'ring' && q.i > p.i && q.i < 999 && num(q.t / 1e3)) { p.i = Math.floor(q.i); return { w: 'ring', n, i: p.i, t: Math.round(q.t) }; } if (q.w === 'done' && q.t > 3e3 && q.t < LONG && q.t > now - r.at - 8e3) { p.done = Math.round(q.t); r.end ||= now + CLOSE; return { w: 'done', n }; } return null; }
  if (r.g === 'catch') { const m = r.p.find((p) => p.n === q.m && !p.out && !p.gone); if (q.w !== 'got' || r.it !== n || !m || m === p || now < r.free - 60 || now >= r.end || far(n, m.n) > 70) return null; note(r, now); p.k++; hunt(r, m.n, now, FREE); return { w: 'got', n, m: m.n }; }
  if (q.w !== 'here' || q.i !== r.i || now < r.from - 60) return null; p.k++; const i = r.i; onward(r, now); return { w: 'found', n, i };
}
/** What happens by itself as time goes by. Returns the first thing that does, or null; ask again until it is null. */
export function tick(r, here, now, rnd = Math.random) {
  if (r.s === 'call') {
    if (!here.some((h) => h.n === r.by)) return over(r, 'off'); const is = (n) => here.some((h) => h.n === n && h.play); r.yes = r.yes.filter(is); if (now < r.end && here.some((h) => h.play && !r.yes.includes(h.n) && !r.no.includes(h.n))) return null; if (r.yes.length < 2) return over(r, 'nobody');
    r.s = 'on'; r.at = r.from = now + LEAD; r.p = r.yes.map((n) => { const h = here.find((h) => h.n === n); return { n, name: h.name, me: h.me, k: 0, t: 0, i: 0, done: 0, gone: 0, out: 0 }; }); r.end = r.g === 'catch' ? r.at + CATCH : 0; if (r.g === 'catch') hunt(r, any(r.p, rnd).n, r.at, HEAD); return { w: 'set' };
  }
  if (r.s !== 'on') return null; for (const p of r.p) if (p.gone && !p.out && now - p.gone > GONE) { p.out = 1; if (!p.done) return { w: 'left', n: p.n }; }
  const live = r.p.filter((p) => !p.out), left = live.filter((p) => !p.done);
  if (r.g === 'race') return !left.length || (r.end && now >= r.end) || (!r.end && live.length < 2) || now > r.at + LONG ? over(r) : null;
  if (live.length < 2) { if (r.g === 'catch' && live[0]?.n === r.it) note(r, now); return over(r); }
  if (r.g === 'catch') { if (now >= r.end) { note(r, now); return over(r); } const idle = (p) => here.find((q) => q.n === p.n)?.idle ?? 0, h = live.find((p) => p.n === r.it), lazy = h && (now - h.gone > 3e3 && h.gone || Math.min(now - r.free, idle(h)) > IDLE); if (h && !lazy) return null; if (h) note(r, now); const l = live.filter((p) => p.n !== r.it && !p.gone); if (!l.length) return null; const w = l.filter((p) => idle(p) < IDLE); hunt(r, any(w.length ? w : l, rnd).n, Math.max(now, r.at), FREE); return { w: 'it', n: r.it }; }
  if (r.i >= r.c.l.length) return now >= r.from - NEXT + 3500 ? over(r) : null; if (now > r.from + LOOK) { const i = r.i; onward(r, now); return { w: 'none', i }; } return null;
}
/** A line broke: the place is kept for a while. */
export const away = (r, me, now) => { const p = r.p.find((p) => p.me === me && !p.out); if (p) p.gone = now; };
/** Who comes back in time goes on; returns the number, -1 for everybody else. */
export const back = (r, me) => { const p = r.p.find((p) => p.me === me && !p.out); if (!p) return -1; p.gone = 0; return p.n; };
/** Without what only the server may know. */
export const open = (r) => ({ ...r, p: r.p.map(({ me, ...p }) => p) });
/** Everybody in the order of the result, each with .pos; whoever is level shares it. */
export function ranks(r) {
  const v = (p) => (r.g === 'race' ? (p.done ? -1e9 + p.done : p.out ? 1e9 : -p.i) : (p.out ? 1e9 : 0) + (r.g === 'catch' ? Math.round(p.t / 100) : -p.k)), l = r.p.map((p) => ({ ...p, v: v(p) })).sort((a, b) => a.v - b.v); l.forEach((p, i) => { p.pos = i && l[i - 1].v === p.v ? l[i - 1].pos : i + 1; }); return l;
}
