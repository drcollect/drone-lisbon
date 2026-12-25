// Flying together. Whoever opens the same link is in the same Lisbon: up to eight drones, each flown by its own game. This file joins the room, sends where the own drone is,
// follows the others and shows the card with link, names and who is where. Loaded only when somebody wants it.
import { Link } from './link.js'; import { Track } from './track.js'; import { Mate, COLORS, paint } from './mates.js'; import { MAX, NAME, FLAG, newRoom, cleanName, pack } from './wire.js'; import { PL } from '../place.js'; import { RAD } from '../sim/drone.js'; import { wrapPi } from '../util.js'; import { Games } from './games.js'; import { el, far, names, touch } from './words.js';
const box = { get(k, s = localStorage) { try { return s.getItem(k); } catch { return null; } }, set(k, v, s = localStorage) { try { s.setItem(k, v); } catch { /* private mode */ } } };
/** For those who do not want to think of a name. */
const NAMES = ['Andorinha', 'Sardinha', 'Gaivota', 'Azulejo', 'Manjerico', 'Fadista', 'Ginjinha', 'Varina', 'Caravela', 'Pardal', 'Castanha', 'Saudade', 'Bica', 'Pastel', 'Papagaio', 'Eléctrico'];
/** The name used last, or one from the list. */
export const myName = () => { let n = cleanName(box.get('dl-name')); if (!n) box.set('dl-name', (n = NAMES[Math.random() * NAMES.length | 0])); return n; };
export const setName = (s) => { const n = cleanName(s); if (n) box.set('dl-name', n); return n || myName(); };
const WX = ['Fine weather', 'Rain', 'Mist'], daytime = (h) => (h < 5 || h >= 22 ? 'Night' : h < 11 ? 'Morning' : h < 16 ? 'Midday' : h < 20 ? 'Late afternoon' : h < 21 ? 'Sunset' : 'Dusk');
/** Where a name may move to when its place is taken, nearest first: rather up than to the side. */
const SLOTS = [0, -30, -60, -90, -120, 30, 60, 90].flatMap((y) => [0, 84, -84, 168, -168, 252, -252].map((x) => [x, y])).sort((a, b) => Math.hypot(a[0] * 1.3, a[1] * (a[1] > 0 ? 1.4 : 1)) - Math.hypot(b[0] * 1.3, b[1] * (b[1] > 0 ? 1.4 : 1)));
export class Friends {
  /** o: { scene, cam, craft, drone, world, hud, sound, S, weather, race, sights, xmas(), quiet() closes whatever is open, jump(x, z, yaw, y, then), drop(x, z, yaw, y), over(x, z, yaw, up), clear() } */
  constructor(o) {
    Object.assign(this, o); this.link = null; this.mates = new Map(); this.box = document.querySelector('#hud'); this.card = el('div'); this.card.id = 'crew'; this.card.hidden = true; document.body.append(this.card); this.line = el('span'); this.line.id = 'with'; document.querySelector('#tr').append(this.line); this.S.friends = [];
    let me = box.get('dl-me', window.sessionStorage); if (!me) box.set('dl-me', (me = newRoom()), window.sessionStorage); this.me = me; this.cut = 0; this.idle = 0; this.due = 0; this.last = null; this.t = 0; this.games = new Games(this);
    document.addEventListener('visibilitychange', () => { const L = this.link; clearTimeout(this.sleep); if (!L) return; if (document.hidden) { this.away(); this.sleep = setTimeout(() => L.rest(), 180e3); } else L.open(); });
  }
  get on() { return !!this.link; }
  get open() { return !this.card.hidden || this.games.paused; }
  /** Those here who can play games with one. */
  get others() { return [...this.mates.values()].filter((m) => m.plays); }
  /** The link that brings somebody here. */
  get url() { const u = new URL('./', location.href), q = u.searchParams; if (PL.id) q.set('place', PL.id); q.set('room', this.link.room); if (this.xmas()?.on) q.set('christmas', ''); return u.href.replace(/christmas=(?=&|$)/, 'christmas'); }

  // ---- the room
  /** room: from a link; without it a new one is made. near: begin beside whoever is there. */
  join(room, near) {
    this.leave(true, true); const id = room ?? newRoom(); this.near = !!near; const u = new URL(location.href); for (const k of ['at', 'street', 'lat', 'lon', 'lng', 'long', 'x', 'z', 'y', 'yaw', 'race', 'beat', 'go']) if (!room) u.searchParams.delete(k); u.searchParams.set('room', id); if (PL.id) u.searchParams.set('place', PL.id); history.replaceState(null, '', u.href.replace(/=(?=&|$)/g, ''));
    this.link = new Link({ room: id, me: this.me, hello: () => ({ play: 1, name: myName(), place: PL.id, hour: this.link?.hour ?? this.time(), wx: this.weather.kind }), on: (k, m) => this[`on_${k}`]?.(m) }); this.tell();
  }
  /** stay: the address keeps the room, so that loading the page again tries once more. */
  leave(quiet, stay) { if (!this.link) return; this.games.drop(); this.able = false; this.link.end(); this.link = null; this.said = false; this.S.mine = null; this.clearAll(); paint(this.craft.g.children[0].geometry, COLORS[0][0]); this.line.textContent = ''; if (stay) return; const u = new URL(location.href); u.searchParams.delete('room'); history.replaceState(null, '', u.href.replace(/=(?=&|$)/g, '')); if (!quiet) this.hud.toast('You fly alone again', '', 2.2); }
  clearAll() { for (const m of this.mates.values()) m.gone(); this.mates.clear(); this.S.friends = []; }
  add(n, name, plays) { let m = this.mates.get(n); if (m) { m.name = name; m.plays = !!plays; m.track.fresh(); return m; } m = new Mate(this.scene, this.box, n, name); m.track = new Track(); m.plays = !!plays; this.mates.set(n, m); return m; }
  on_in(m) {
    if (m.place !== PL.id) { const u = new URL(location.href); u.search = ''; if (m.place) u.searchParams.set('place', m.place); u.searchParams.set('room', this.link.room); location.replace(u.href); return; }
    const again = this.n !== undefined && this.said; this.n = m.n; this.able = !!m.play; const here = new Set(m.all.map(([n]) => n)); for (const n of [...this.mates.keys()]) if (!here.has(n)) { this.mates.get(n).gone(); this.mates.delete(n); } for (const [n, name, plays] of m.all) this.add(n, name, plays); this.games.sync(m.round); paint(this.craft.g.children[0].geometry, COLORS[m.n][0]); this.S.mine = COLORS[m.n][1]; this.last = null; this.wx(m.sky); this.tell(); if (this.open) this.fill();
    const l = m.all.map(([, name]) => name); if (again) { if (this.broke) this.hud.toast('Connected again', l.length ? `With ${l.length < 4 ? names(l) : `${l.length} friends`}` : '', 2.4); } else if (l.length) { this.hud.toast(`You fly with ${l.length < 4 ? names(l) : `${l.length} friends`}`, `Your drone is ${COLORS[m.n][2]}`, 3.3); this.sound.on && this.sound.chime(); } else if (this.near) this.hud.toast('You are the first', 'The others see you as soon as they open the link', 3.3); this.said = true; this.broke = false; this.until = performance.now() + 2500;
  }
  on_new(m) { const old = this.mates.has(m.n); this.add(m.n, m.name, m.play); this.last = null; if (!old && !m.back) { this.hud.toast(`${m.name} is here`, `The ${COLORS[m.n][2]} drone`, 2.8); this.sound.on && this.sound.chime(); } this.tell(); if (this.open) this.fill(); }
  on_out(m) { const q = this.mates.get(m.n); if (!q) return; this.mates.delete(m.n); q.gone(); this.hud.toast(`${q.name} has left`, '', 2.2); this.tell(); if (this.open) this.fill(); }
  on_round(m) { this.games.on_round(m); }
  on_ring(m) { this.games.on_ring(m); }
  on_name(m) { const q = this.mates.get(m.n); if (q) q.name = m.name; this.tell(); if (this.open) this.fill(); }
  on_sky(m) { this.wx(m.sky); if (this.xmas()?.on) return; const who = this.mates.get(m.n)?.name ?? 'A friend', w = m.sky.wx !== this.kind; this.hud.toast(w ? WX[m.sky.wx] : daytime(m.sky.hour), `${who} changed the ${w ? 'weather' : 'time'}`, 2.4); this.kind = m.sky.wx; }
  on_pose(p) { const m = this.mates.get(p.n); if (!m) return; p.t /= 1000; m.track.add(p, performance.now() / 1000); if (this.near && performance.now() < this.until && !this.race.running && !this.games.on && !this.xmas()?.held) { this.near = false; m.track.step(performance.now() / 1000, .016); this.visit(m, true); } }
  on_lost(m) { this.broke = this.broke || m.was; if (m.was) { this.hud.toast('Connection lost', 'You fly on, and the game keeps trying', 3); this.clearAll(); } else if (m.tries === 1 && !this.said) this.hud.toast('Your friends cannot be reached just now', 'You fly alone, and the game keeps trying', 3.3); this.tell(); if (this.open) this.fill(); }
  on_over(why) { this.clearAll(); const t = { full: ['The room is full', `${MAX} are flying there already. You fly alone`], old: ['There is a newer version', 'Load the page again to fly together'], twice: ['You fly in another window now', 'This one flies alone'], rude: ['The connection was closed', 'Load the page again to fly together'] }[why]; this.leave(true, true); this.hud.toast(...t, 3.3); if (this.open) this.fill(); }
  // ---- time of day and weather belong to everybody
  time() { const x = this.xmas(); return x?.on ? x.old.hour : this.S.hour; }
  wx(s) { this.weather.kind = this.kind = s.wx; }
  /** After T or O. */
  share() { const L = this.link; if (!L || this.xmas()?.on) return; L.sky = { hour: this.S.hour, at: L.now, wx: (this.kind = this.weather.kind) }; L.say({ k: 'sky', hour: this.S.hour, wx: this.weather.kind }); }

  // ---- once a frame
  /** pose: where the own drone is drawn. go: it moves (no map or card is open). */
  update(dt, pose, go) {
    const L = this.link; if (!L) return; if (L.up && L.hour !== null && !this.xmas()?.on && go) this.S.hour = L.hour; const now = performance.now(); if (L.up && pose) this.send(now, pose, go); const l = (this.S.friends = []), tags = []; this.t += dt; if (!this.rects || now > this.rt) { this.rt = now + 300; this.rects = ['#mini', '#speed', '#tl', '#tr', '#acts', '#race', '#game', '#ask', '#toast.on'].map((s) => document.querySelector(s)?.getBoundingClientRect()).filter(Boolean); }
    for (const m of this.mates.values()) { const q = m.track.step(now / 1000, dt); m.draw(q, this.cam, dt); if (!q) continue; l.push({ x: q.x, z: q.z, yaw: q.yaw, c: COLORS[m.n][1], name: m.name }); const at = m.point(this.cam), H = innerHeight; if (at[2] && touch) at[1] = Math.min(at[1], H - (H < 500 ? 190 : 250)); /* not under the thumbs */ tags.push([m, at, q]); }
    this.games.update(dt, go);
    // the nearest one first: whose name would lie on another or on the instruments moves to the nearest free place, softly
    const put = []; let named = 0; tags.sort((a, b) => (b[0].role === 'hunter') - (a[0].role === 'hunter') || a[0].D - b[0].D); for (const [m, at, q] of tags) {
      if ((m.bare = this.games.on && ++named > 3)) { m.shift = null; m.place(at, ''); continue; } // in a game only the hunter and the nearest ones have names, the others are coloured arrows
      const y0 = at[2] ? -16 : -52, y1 = at[2] ? 46 : 0, free = (x, y) => x > 40 && x < innerWidth - 40 && y + y0 > 4 && y + y1 < innerHeight - 4 && !this.rects.some((r) => r.width && x > r.left - 36 && x < r.right + 36 && y + y1 > r.top && y + y0 < r.bottom) && !put.some((o) => Math.abs(o[0] - x) < 76 && y + y0 < o[2] && y + y1 > o[1]); const s = SLOTS.find(([dx, dy]) => free(at[0] + dx, at[1] + (at[2] ? -dy : dy))) ?? SLOTS[0], dx = s[0], dy = at[2] ? -s[1] : s[1]; put.push([at[0] + dx, at[1] + dy + y0, at[1] + dy + y1]);
      const o = (m.shift ??= [dx, dy]), k = 1 - Math.exp(-9 * dt); o[0] += (dx - o[0]) * k; o[1] += (dy - o[1]) * k; m.place([at[0] + o[0], at[1] + o[1], at[2]], now / 1000 - m.track.heard > 4 ? 'no signal' : q.flags & FLAG.away ? 'away' : m.role === 'hunter' ? `hunts${m.D < 20 ? '' : `, ${far(m.D)}`}` : ''); }
    if (this.open && this.t > .5) { this.t = 0; this.where(); }
  }
  send(now, p, go) {
    if (now < this.due) return; this.due = Math.max(this.due + 100, now + 60); const d = this.drone, a = this.last, dt = a ? (now - a.t) / 1000 : 1, flags = (d.landed ? FLAG.landed : 0) | (d.crash > 0 ? FLAG.crash : 0) | (d.ride ? FLAG.ride : 0) | (go ? 0 : FLAG.away), D = a ? Math.hypot(p.x - a.x, p.y - a.y, p.z - a.z) : 0; if (a && D > 3 + 45 * dt) this.cut++;
    const still = a && D < .012 && Math.abs(wrapPi(p.yaw - a.yaw)) < .006 && flags === a.flags; this.idle = still ? this.idle + 1 : 0; if (this.idle > 1 && now - a.t < 1000) return; // whoever stands still says so only once a second
    const own = !go || still ? [0, 0, 0] : d.ride || this.xmas()?.held ? (a && D < 3 ? [(p.x - a.x) / dt, (p.y - a.y) / dt, (p.z - a.z) / dt] : [0, 0, 0]) : [d.vx, d.vy, d.vz]; this.last = { x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch, roll: p.roll, t: now, vx: own[0], vy: own[1], vz: own[2], flags, cut: this.cut }; this.link.pose(pack(this.last));
  }
  /** The window is hidden: nothing is drawn or sent any more, so say it now. */
  away() { if (this.last && this.link?.up) this.link.pose(pack({ ...this.last, t: performance.now(), vx: 0, vy: 0, vz: 0, flags: this.last.flags | FLAG.away })); this.last = null; }
  /** Two drones do not fly through each other: they push each other away, softly. Before the drone moves. */
  push(dt) {
    const d = this.drone; if (d.landed || d.crash > 0 || this.race.running || this.games.on) return; for (const m of this.mates.values()) { const q = m.at; if (!q) continue; const x = d.x - q.x, y = d.y - q.y, z = d.z - q.z, D = Math.hypot(x, y * 1.6, z); if (D > 1.5) { m.close = false; continue; } const k = (1 - D / 1.5) * 34 * dt, e = Math.max(D, .05); d.vx += (D < .05 ? 1 : x / e) * k; d.vy += y / e * k * .6; d.vz += z / e * k;
      if (D < .8 && !m.close) { m.close = true; d.vwr += 2.4 * (Math.sin(d.yaw) * z - Math.cos(d.yaw) * -x > 0 ? 1 : -1); d.vwp += 1.4; this.sound.shot?.('click', 2.4, { rate: 1.3 }); } }
  }
  /** Flies the own drone over to a friend: beside, a little behind. */
  visit(m, quiet) {
    const q = m.at ?? m.track.now; if (!q) return; this.hide(); this.race.quit(); const w = this.world, h = (x, z) => Math.max(0, w.ride(x, z));
    this.jump(q.x, q.z, q.yaw, Math.max(4, q.y - h(q.x, q.z)), () => { const p = m.track.now ?? q; for (const r of [3, 5, 8]) for (const a of [2.5, -2.5, 3.14, 1.6, -1.6, .8, -.8, 0]) { const x = p.x + Math.sin(p.yaw + a) * r, z = p.z - Math.cos(p.yaw + a) * r, y = Math.max(p.y + .2, h(x, z) + 1.6); if (y < w.topNear(x, z, 1.2) + .9) continue; return this.drop(x, z, r > 4 ? Math.atan2(p.x - x, -(p.z - z)) : p.yaw, y - RAD - h(x, z)); } this.over(p.x, p.z, p.yaw, 6); });
    if (!quiet) this.hud.toast(m.name, `Beside you, over ${this.S.area(q.x, q.z)}`, 2.6);
  }
  tell() { const L = this.link, l = [...this.mates.values()].map((m) => m.name), j = document.querySelector('#acts [data-c=KeyJ]'); const play = L && l.length && this.able, k = [...document.querySelectorAll('#keys span')].find((s) => s.firstChild.textContent === 'J'); j.textContent = play ? 'Play' : 'Ring race'; if (k) k.lastChild.textContent = play ? 'play' : 'ring race'; this.line.textContent = !L ? '' : !L.up ? (this.said ? 'Connecting again…' : 'Connecting…') : !l.length ? 'Nobody else here yet' : this.games.line ? this.games.line : l.length < 3 ? `With ${names(l)}` : `With ${l.length} friends`; }

  // ---- the card
  toggle() { this.open ? this.hide() : this.show(); }
  hide() { this.games.hide(); if (this.card.hidden) return; this.rename(); this.card.hidden = true; document.activeElement?.blur?.(); }
  show() { this.clear(); this.card.hidden = false; this.fill(); if (!touch) this.card.querySelector(this.link ? '.main' : 'input')?.focus({ preventScroll: true }); }
  rename() { const i = this.card.querySelector('.name input'); if (!i) return; const old = myName(), n = setName(i.value); i.value = n; if (n !== old) this.link?.say({ k: 'name', name: n }); }
  fill() {
    const typing = document.activeElement?.closest?.('#crew .name') ? document.activeElement.value : null, L = this.link, c = el('div', 'card'), but = (cls, t, f) => { const b = el('button', cls, t); b.onclick = () => f(b); return b; }; c.setAttribute('role', 'dialog'); c.setAttribute('aria-label', 'Fly with friends'); c.append(el('h2', '', 'Fly with friends'));
    const field = el('label', 'name'), i = el('input'); i.maxLength = NAME; i.autocomplete = 'off'; i.spellcheck = false; i.enterKeyHint = 'done'; i.value = typing ?? myName(); i.onchange = () => this.rename(); i.onkeydown = (e) => { if (e.key === 'Enter') { this.rename(); i.blur(); } }; field.append(el('span', '', 'Your name'), i);
    if (!L) { c.append(el('p', '', `Everybody who opens your link flies in the same Lisbon as you, up to ${MAX} drones.`), field, but('main', 'Make a link', () => { this.rename(); this.said = false; this.join(null, false); this.fill(); }), but('plain', 'Not now', () => this.hide())); }
    else {
      const on = [...this.mates.values()], url = this.url; c.append(el('p', '', !L.up ? 'Connecting. You can fly on, the game keeps trying.' : on.length > MAX - 2 ? `All ${MAX} places are taken.` : on.length ? `${on.length + 1} of ${MAX} are flying. Send the link to more friends.` : 'Send this link to your friends. Whoever opens it flies here with you.'));
      const box = el('div', 'link'), u = el('input'); u.readOnly = true; u.value = url; u.setAttribute('aria-label', 'Link for your friends'); u.onclick = () => u.select(); box.append(u, but('main', touch && navigator.share ? 'Send link' : 'Copy link', (b) => this.send_(b, u))); c.append(box, field);
      if (on.length) { const ul = el('ul'); this.rows = on.map((m) => { const li = el('li'), dot = el('i'), t = el('div'), s = el('span'); dot.style.background = COLORS[m.n][1]; t.append(el('b', '', m.name), s); const b = but('plain', 'Fly there', () => this.visit(m)); b.setAttribute('aria-label', `Fly to ${m.name}`); li.append(dot, t, b); ul.append(li); return [m, s, b]; }); c.append(ul); } else this.rows = [];
      if (on.length && this.able) c.append(but('main', 'Play together', () => { this.hide(); this.games.show(); })); const row = el('div', 'row'); row.append(but('plain', 'Leave', () => { this.leave(); this.hide(); }), but('plain', 'Fly on', () => this.hide())); c.append(row);
    }
    this.card.replaceChildren(c); this.where(); if (typing !== null) { i.focus({ preventScroll: true }); i.setSelectionRange(typing.length, typing.length); }
  }
  /** Where everybody is, twice a second. */
  where() { for (const [m, s, b] of this.rows ?? []) { const q = m.at; b.disabled = !q; const t = q ? `${this.S.area(q.x, q.z)}, ${far(Math.hypot(q.x - this.drone.x, q.z - this.drone.z))}` : 'on the way'; if (s.textContent !== t) s.textContent = t; } }
  async send_(b, u) { const url = this.url, text = 'Come and fly over Lisbon with me:', t = b.textContent; try { if (touch && navigator.share) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(url); b.textContent = 'Copied'; setTimeout(() => { b.textContent = t; }, 1800); } } catch (e) { if (e?.name !== 'AbortError') { u.focus(); u.select(); b.textContent = 'Copy it here'; } } }
}
