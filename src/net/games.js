// Playing with each other in a room: the ring race with everybody at one start, catch between the roofs, and who finds the sight first.
// Whoever starts a game asks the others; those who come along are flown to the start. The rules and the clock are the server's (rules.js); this file shows them, and tells the server what the own drone does.
import * as THREE from 'three'; import { PL } from '../place.js'; import { COURSES, clock } from '../rings.js'; import { ringsOf } from '../sim/course.js'; import { env } from '../render/env.js'; import { COLORS } from './mates.js'; import { CALL, SIGHTS, FIELD, reach, ranks } from './rules.js'; import { clamp } from '../util.js'; import { el, far, names, nth, touch } from './words.js';
/** Seconds until a sight says how far it is, and until an arrow shows the way; roofs of the field, metres above the ground. */
const WARM = 30, SHOW = 60, ROOF = 65;
const KIND = { race: ['wants to race', 'race', 'The race'], catch: ['wants to play catch', 'play catch', 'Catch'], find: ['wants to look for sights', 'look for sights', 'The search'] }, any = (l) => l[(Math.random() * l.length) | 0], min = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** The edge of the field in catch: a curtain of light that shows itself when one comes near. */
class Fence {
  constructor(scene) {
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uEye: env.uEye, uTime: env.uTime, uNight: env.uNight }, vertexShader: 'varying vec3 p; varying vec2 u; void main() { vec4 w = modelMatrix * vec4(position, 1.); p = w.xyz; u = vec2(uv.x, w.y); gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'uniform vec3 uEye; uniform float uTime, uNight; varying vec3 p; varying vec2 u; void main() { float D = distance(p, uEye), near = 1. - smoothstep(12., 105., D); vec2 q = vec2(u.x * 240., u.y / 5.); vec2 f = abs(fract(vec2(q.x + q.y, q.x - q.y)) - .5), w = fwidth(q) * 1.4 + .012; float net = 1. - min(smoothstep(0., w.x + w.y, f.x), smoothstep(0., w.x + w.y, f.y)); float a = near * (.10 + .62 * net) + .035; a *= .85 + .15 * sin(uTime * 2. + u.y * .4); gl_FragColor = vec4(mix(vec3(1., .74, .2), vec3(.8, .56, .14), uNight), a); }' });
    this.o = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 160, 1, true), m); this.o.frustumCulled = false; this.o.renderOrder = 5; this.o.visible = false; scene.add(this.o);
  }
  show(x, z, r, y) { this.o.position.set(x, y + 70, z); this.o.scale.set(r, 220, r); this.o.visible = true; }
  hide() { this.o.visible = false; }
}

/** What the hunter reaches: a red ring, and for the others a bubble with a glowing edge. */
class Halo {
  constructor(scene) {
    this.u = { uOwn: { value: 0 }, uR: { value: 4 }, uOn: { value: 1 }, uTime: env.uTime }; const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.u, vertexShader: 'varying vec3 n, v; void main() { vec4 w = modelMatrix * vec4(position, 1.); n = normalize(position); v = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'uniform float uOwn, uOn, uR, uTime; varying vec3 n, v; void main() { vec3 k = normalize(n); float y = abs(k.y), w = max(mix(.06, .012, uOwn) / uR, fwidth(k.y)), ring = 1. - smoothstep(w, w * 2., y), glow = exp(-y * mix(16., 9. * uR, uOwn)) * .22, rim = pow(1. - abs(dot(k, normalize(v))), 3.5) * .55 * (1. - uOwn); float a = (ring * .85 + glow + rim) * (.82 + .18 * sin(uTime * 7.)) * mix(.3, 1., uOn); gl_FragColor = vec4(mix(vec3(.80, .06, .04), vec3(1., .30, .20), ring), a); }' });
    this.o = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 33), m); this.o.frustumCulled = false; this.o.renderOrder = 6; this.o.visible = false; scene.add(this.o);
  }
  show(p, r, own, on) { this.o.position.set(p.x, p.y, p.z); this.o.scale.setScalar(r); this.u.uOwn.value = +own; this.u.uR.value = r; this.u.uOn.value = +on; this.o.visible = true; }
  hide() { this.o.visible = false; }
}

export class Games {
  /** f: friends.js, which has the room, the others and all that main.js gave it: { drone, S, hud, sound, race, sights, world, scene, craft, cam, xmas(), quiet() closes everything, jump, over } */
  constructor(f) {
    this.f = f; this.r = null; this.on = false; this.said = 0; this.k = 0; this.ask = el('div'); this.ask.id = 'ask'; this.ask.hidden = true; this.ask.setAttribute('role', 'status'); document.body.append(this.ask); this.card = el('div'); this.card.id = 'play'; this.card.hidden = true; document.body.append(this.card);
    const B = (this.box = el('div')); B.id = 'game'; B.hidden = true; this.pic = el('img'); this.pic.alt = ''; this.pic.width = 360; this.pic.height = 240; this.eB = el('b'); this.eS = el('span'); this.chips = el('div', 'chips'); this.bLeave = el('button', '', 'Leave game'); this.bLeave.onclick = () => this.leave(); B.append(this.pic, this.eB, this.eS, this.chips, this.bLeave); f.box.append(B);
  }
  get L() { return this.f.link; }
  get me() { return this.f.n; }
  /** The own entry in the round that is on, if one is in it. */
  get mine() { return this.r?.p.find((p) => p.n === this.me && !p.out); }
  get able() { return !!this.L?.up && this.f.able; }
  get paused() { return !this.card.hidden; }
  /** Somebody waits for an answer. */
  get asked() { const r = this.r; return r?.s === 'call' && this.f.able && !r.yes.includes(this.me) && !r.no.includes(this.me); }
  /** The drone waits: before the start, and as a hunter who gives the others a head start. */
  get locked() { const r = this.r; return this.on && r.g !== 'race' && this.L && this.L.now < (r.it === this.me ? r.free : r.at); }
  name(n) { return n === this.me ? 'You' : this.f.mates.get(n)?.name ?? this.r?.p.find((p) => p.n === n)?.name ?? 'A friend'; }
  crowd(l) { return l.length < 4 ? names(l.map((p) => p.name)) : `${l.length} friends`; }
  say(w, more = {}) { this.L?.say({ k: 'say', id: this.r.id, w, ...more }); }
  /** What it is about, in a few words. */
  what(r) { if (r.g === 'race') { const c = COURSES[r.c.id]; return c ? `${c.name}, ${ringsOf(c).length} rings` : 'Ring race'; } const a = this.f.S.area(r.c.x, r.c.z); return r.g === 'catch' ? `Three minutes in ${a}` : `${r.c.l.length} sights, starting in ${a}`; }

  // ---- asking and answering
  /** g: race, catch or find; id: the course. */
  start(g, id) {
    const d = this.f.drone, C = this.f.world.cfg, in_ = (v, a, n) => clamp(v, a + FIELD * .7, a + (n - 1) * C.grid - FIELD * .7), x = in_(d.x, C.X0, C.NX), z = in_(d.z, C.Z0, C.NZ); this.hide(); this.L?.say({ k: 'play', g, c: g === 'race' ? { id } : g === 'catch' ? { x, z } : { x: d.x, z: d.z, l: this.route() } });
  }
  /** Sights to look for, each some way from the one before. */
  route() { const left = [...this.f.sights.list], out = []; let at = this.f.drone; while (out.length < SIGHTS && left.length) { const D = (s) => Math.hypot(s.x - at.x, s.z - at.z); let l = left.filter((s) => D(s) > 260 && D(s) < 1000); if (!l.length) l = left.sort((a, b) => D(b) - D(a)).slice(0, 3); const s = any(l); left.splice(left.indexOf(s), 1); out.push(s.id); at = s; } return out; }
  answer(yes) { if (!this.asked) return; this.say(yes ? 'yes' : 'no'); this.r[yes ? 'yes' : 'no'].push(this.me); this.bar(); document.activeElement?.blur?.(); }
  /** The question, or how the answers stand. */
  bar() {
    const r = this.r, A = this.ask, show = r?.s === 'call' && !r.no.includes(this.me) && this.f.able; document.body.classList.toggle('asking', !!show); A.hidden = !show; if (!show) return; const by = r.by === this.me, but = (cls, t, f) => { const b = el('button', cls, t); b.onclick = f; return b; }, row = el('div', 'row'), t = el('div', 'text'), on = r.yes.filter((n) => n !== r.by && n !== this.me).map((n) => this.name(n));
    if (this.asked) { t.append(el('b', '', `${this.name(r.by)} ${KIND[r.g][0]}`), el('span', '', this.what(r))); row.append(but('main', 'Come along', () => this.answer(true)), but('plain', 'Not now', () => this.answer(false))); }
    else { t.append(el('b', '', by ? 'Asking the others' : 'You come along'), el('span', '', on.length ? `${names(on)} ${on.length > 1 ? 'come' : 'comes'} along${by ? '' : ' too'}` : by ? this.what(r) : 'Waiting for the others')); if (by) row.append(but('plain', 'Call it off', () => this.say('no'))); }
    this.strip = el('i'); A.replaceChildren(t, row, this.strip);
  }

  // ---- what the server says
  on_round(m) {
    const { r, e } = m, L = this.f, s = this.f.sound, was = this.r, who = e.n === undefined ? '' : this.name(e.n), mine = e.n === this.me; this.r = r.s === 'end' ? null : r; if (e.w === 'ring') return;
    if (e.w === 'call') { if (!mine && s.on) s.chime(); } else if (e.w === 'off') { if (this.f.able && !mine && !was?.no.includes(this.me)) L.hud.toast(`${this.name(r.by)} has called it off`, '', 2); } else if (e.w === 'nobody') { if (r.by === this.me) L.hud.toast('Nobody comes along just now', 'Ask again in a moment', 2.6); }
    else if (e.w === 'set') { if (this.mine) this.begin(r); else L.hud.toast(`${this.crowd(r.p)} ${KIND[r.g][1]}`, 'You are asked again next time', 2.6); }
    else if (e.w === 'end') { const inn = this.on || this.home; this.stop(); if (inn) this.results(r); else if (r.p.length) { const l = ranks(r).filter((p) => p.pos === 1); L.hud.toast(`${names(l.map((p) => p.name))} ${l.length > 1 ? 'win' : 'wins'}`, `${KIND[r.g][2]} is over`, 2.4); } }
    else if (this.on || this.home) this[`e_${e.w}`]?.(e, who, mine, was); this.bar(); this.f.tell();
  }
  on_ring(m) { const p = this.r?.p.find((p) => p.n === m.n); if (!p) return; p.i = m.i; (this.split[m.i] ??= []).push([m.t, m.n]); if (this.on && this.last?.i === m.i) this.gap(m.i); }
  e_left(e, who, mine) { if (!mine) this.f.hud.toast(`${who} is out`, '', 1.8); }
  e_done(e, who, mine) { if (!mine && this.on) this.f.hud.toast(`${who} is home`, 'One minute left for the others', 2.4); }
  e_got(e, who, mine) {
    const s = this.f.sound, m = this.name(e.m); this.armed = this.quiet = true; this.cd = 9; if (e.m === this.me) { const d = this.f.drone; d.vwr += 6; d.vwp += 3; this.f.hud.toast('Caught! You hunt now', 'The others have three seconds to get away', 2.6); s.shot?.('knock', 6); s.shot?.('rattle', 3, { delay: .08 }); } else if (mine) { this.f.hud.toast(`You caught ${m}`, 'Now get away', 2.4); if (s.on) s.chime(); this.armed = false; } else { this.f.hud.toast(`${who} caught ${m}`, `${m} hunts now`, 2.2); s.shot?.('knock', 0); }
  }
  e_it(e, who, mine) { this.armed = mine; this.quiet = true; this.cd = 9; this.f.hud.toast(mine ? 'You hunt now' : `${who} hunts now`, '', 2.2); }
  e_found(e, who, mine) { const s = this.sight(e.i); if (!s) return; if (mine) { this.f.S.sights.add(s.id); this.f.sights.keep(); if (this.f.sound.on) this.f.sound.chime(); } else this.f.sound.shot?.('knock', -2); this.f.hud.toast(mine ? 'You found it first' : `${who} found it first`, `${s.name}. ${s.line}`, 3.4); this.found = who; }
  e_none(e) { const s = this.sight(e.i); if (s) this.f.hud.toast('Nobody found it', `${s.name} is in ${this.f.S.area(s.x, s.z)}`, 3.2); this.found = ''; }
  /** After the line was broken, or the page loaded anew: goes on where it is. */
  sync(r) {
    const old = this.r; this.r = r ?? null; if (!r) { if (this.on || this.home) { this.stop(); this.f.hud.toast('The game is over', '', 2); } } else if (r.s === 'on' && this.mine) { if (old?.id === r.id && (this.on || this.home)) { /* as if nothing had been */ } else if (r.g === 'race') { this.say('no'); } else this.begin(r); } else if (this.on) this.stop(); this.bar();
  }

  // ---- the game itself
  begin(r) {
    const f = this.f; f.quiet(); this.hide(); this.stop(true); this.on = true; this.home = 0; this.armed = true; this.quiet = false; this.cd = 9; this.said = 0; this.split = []; this.last = null; this.found = ''; this.jT = -1e9; this.box.className = r.g; document.body.classList.remove('more'); f.box.classList.add('gaming'); const k = r.p.findIndex((p) => p.n === this.me), N = r.p.length;
    if (r.g === 'race') { this.bL = f.race.box.querySelector('button'); this.dots = r.p.filter((p) => p.n !== this.me).map((p) => { const i = el('i', 'foe'); i.style.background = COLORS[p.n][1]; return [p.n, i]; }); f.race.begin(r.c.id, null, { slot: k, now: () => (this.L ? this.L.now : performance.now() + this.skew) - r.at, ring: (i, t) => { this.say('ring', { i, t: Math.round(t * 1000) }); (this.split[i] ??= []).push([t * 1000, this.me]); this.last = { i, t: t * 1000 }; this.gap(i); }, done: (t) => this.done(t), quit: () => this.left(), draw: (R) => this.places(R) }); this.bL.textContent = 'Leave race'; f.race.box.querySelector('.bar').prepend(...this.dots.map((d) => d[1])); return; }
    const it = r.g === 'catch' && r.it === this.me, l = r.p.filter((p) => p.n !== r.it || r.g !== 'catch'), j = l.findIndex((p) => p.n === this.me), a = (it ? 0 : j / l.length) * 6.2832 + .6, R = it ? 0 : r.g === 'catch' ? 24 : 3 + N * .8, x = r.c.x + Math.sin(a) * R, z = r.c.z - Math.cos(a) * R; if (it) f.hud.toast('You hunt', 'Touch somebody with your red ring. It grows while you hunt', 4); else if (r.g === 'catch') f.hud.toast(`${this.name(r.it)} hunts`, `Get away! ${touch ? 'Sport' : 'Shift'} is fast. Keep away from the red ring`, 3.2); else f.hud.toast('First to find it', 'Look at the picture. The map helps', 3.2);
    f.jump(x, z, a, 24, () => f.over(x, z, a, 5)); if (r.g === 'catch') { f.drone.pen = { x: r.c.x, z: r.c.z, r: FIELD, up: ROOF }; f.S.field = f.drone.pen; (this.fence ??= new Fence(f.scene)).show(r.c.x, r.c.z, FIELD, Math.max(0, f.world.height(r.c.x, r.c.z))); } this.box.hidden = false; this.draw();
  }
  /** Everything back to flying freely. */
  stop(again) {
    const f = this.f; if (this.on && f.race.crew) { f.race.crew = null; f.race.quit(); } for (const [, i] of this.dots ?? []) i.remove(); this.dots = null; if (this.bL) this.bL.textContent = 'End race'; this.on = false; this.home = 0; f.drone.pen = f.S.field = null; f.drone.boost = 1; this.fence?.hide(); this.halo?.hide(); this.box.hidden = true; f.box.classList.remove('gaming'); document.body.classList.remove('hunting'); for (const m of f.mates.values()) m.role = ''; if (this.goal && f.S.goal === this.goal) { f.S.goal = null; f.S.route = null; } this.goal = null; f.race.mark.className = ''; if (!again) f.xmas()?.nap?.(false);
  }
  /** Out of the game, the others go on. */
  leave() { if (!this.on) return; if (this.r?.g === 'race' && this.f.race.running) this.f.race.quit(); else this.left(); }
  left() { this.say('no'); this.stop(); this.f.hud.toast('You left the game', '', 1.8); this.f.tell(); }
  /** The room is gone. */
  drop() { this.stop(); this.r = null; this.bar(); this.hide(); }
  flash(t, c) { this.f.race.flash(t, c); }
  sight(i) { return this.f.sights.by[this.r?.c.l?.[i]]; }

  /** Once a frame, after the others have been moved. go: the own drone flies. */
  update(dt, go) {
    const r = this.r, L = this.L; if (!r || !L) return; const now = L.now; this.skew = L.ahead; if (r.s === 'call') { if (this.strip) this.strip.style.transform = `scaleX(${clamp((r.end - now) / CALL, 0, 1).toFixed(3)})`; return; } if (this.home) { if ((this.k += dt) > .3) { this.k = 0; this.draw(); } return; } if (!this.on || r.g === 'race') return;
    const T = r.it === this.me ? r.free : r.at; if (now < T) { const n = Math.ceil((T - now) / 1000); if (n !== this.cd && n <= 3) { this.cd = n; if (!this.quiet) this.flash(String(n)); /* after a catch the message says it */ this.f.sound.shot?.('click', 4, { rate: .8 }); } } else if (this.armed) { this.armed = false; this.flash('Go', 'go'); if (this.f.sound.on) this.f.sound.chime(); }
    this[`f_${r.g}`](dt, now, go); if ((this.k += dt) > .1) { this.k = 0; this.draw(); }
  }
  f_catch(dt, now, go) {
    const r = this.r, f = this.f, d = f.drone, it = r.it === this.me; d.boost = it && now > r.free ? 1.12 : 1; /* more would only make wider curves */ document.body.classList.toggle('hunting', it); this.near = null; const R = reach(r, now), hot = it ? d : f.mates.get(r.it)?.at; this.halo ??= new Halo(f.scene); if (hot && now > r.free - 2000) this.halo.show(hot, R, it, now >= r.free); else this.halo.hide(); const D = (m) => Math.hypot(m.at.x - d.x, m.at.y - d.y, m.at.z - d.z);
    for (const p of r.p) { const m = f.mates.get(p.n); if (!m) continue; m.role = p.n === r.it ? 'hunter' : ''; if (!m.at || p.out || !it) continue; const q = D(m); if (!this.near || q < this.near[1]) this.near = [m, q]; }
    if (it) { if (go && this.near && this.near[1] < R && now >= r.free && now > this.said && d.crash <= 0 && performance.now() / 1000 - this.near[0].track.heard < 1.5) { this.said = now + 500; this.say('got', { m: this.near[0].n }); } return; }
    const h = f.mates.get(r.it); if (!h?.at) return; const q = D(h); this.near = [h, q]; if (q < 75 && now > r.free && (this.tick = (this.tick ?? 0) - dt) <= 0) { this.tick = .16 + q / 75 * .9; f.sound.shot?.('click', 5 - q / 12, { rate: 1.5 - q / 150 }); } // the closer, the faster it ticks
  }
  f_find(dt, now, go) {
    const r = this.r, f = this.f, s = this.sight(r.i), t = (now - r.from) / 1000; if (!s || t < 0) { if (this.goal) { f.S.goal = this.goal = null; f.S.route = null; f.race.mark.className = ''; } return; } if (go && now > this.said && f.sights.at(s)) { this.said = now + 600; this.say('here', { i: r.i }); }
    if (t > SHOW) { if (this.goal?.id !== s.id) f.S.goal = this.goal = { id: s.id, name: s.name, x: s.mx, z: s.mz, race: true }; f.S.route = [[f.drone.x, f.drone.z], [s.mx, s.mz]]; f.race.pointAt(f.cam, { x: s.mx, y: (s.top ?? f.world.top(s.mx, s.mz)) + 4, z: s.mz }, 60); }
  }
  // ---- the race
  /** How far everybody is, first one first: [n, metres along the course]. */
  order() { const f = this.f, R = f.race, len = R.c.line.len; return this.r.p.map((p) => { if (p.n === this.me) return [p.n, R.running ? R.along(R.next, f.drone.x, f.drone.z) : len]; const m = f.mates.get(p.n), q = m?.at, w = m?.track.wait ?? 0; return [p.n, p.done ? len + 1e7 - p.done : p.out ? -1 : q ? R.along(p.i, q.x + q.vx * w, q.z + q.vz * w) : p.i ? R.R[p.i - 1]?.s ?? 0 : 0]; }).sort((a, b) => b[1] - a[1]); }
  places(R) {
    const o = this.order(), len = R.c.line.len, now = performance.now(); for (const [n, i] of this.dots) { const v = o.find((q) => q[0] === n)[1]; i.style.left = `${(clamp(v / len, 0, 1) * 100).toFixed(1)}%`; i.style.opacity = v < 0 ? .25 : 1; } if (R.t < 0) { R.eT.textContent = 'Get ready'; const l = this.r.p.filter((p) => p.n !== this.me).map((p) => p.name); R.eG.textContent = `Against ${l.length < 4 ? names(l) : `${l.length} friends`}`; this.pl = 0; return; }
    const at = o.findIndex((q) => q[0] === this.me) + 1; if (at === this.pl || !this.pl) { this.pl = at; this.plT = now; } else if (now - this.plT > 350) this.pl = at; R.eT.textContent = `${nth(this.pl)} of ${o.length}`; R.eG.textContent = `${clock(Math.max(0, R.t))}${this.gapT ? `, ${this.gapT}` : ''}`;
  }
  /** Ahead of or behind the others at the ring both have passed. */
  gap(i) { const l = (this.split[i] ?? []).filter((q) => q[1] !== this.me).sort((a, b) => a[0] - b[0]), b = l[0], d = b && (this.last.t - b[0]) / 1000; this.gapT = !b ? 'in the lead' : Math.abs(d) < .05 ? `level with ${this.name(b[1])}` : `${Math.abs(d).toFixed(1)} s ${d < 0 ? 'ahead of' : 'behind'} ${this.name(b[1])}`; }
  done(t) { this.say('done', { t: Math.round(t * 1000) }); this.on = false; this.home = t; this.gapT = ''; this.f.box.classList.remove('gaming'); this.box.className = 'race home'; this.box.hidden = false; this.f.hud.toast('You are home', clock(t), 2.6); this.draw(); }

  // ---- the display
  draw() {
    const r = this.r, now = this.L.now, set = (e, t) => { if (e.textContent !== t) e.textContent = t; }; let val = null, pic = '';
    if (this.home) { const l = r.p.filter((p) => !p.done && !p.out && p.n !== this.me).map((p) => p.name); set(this.eB, clock(this.home)); set(this.eS, l.length ? `Waiting for ${l.length < 4 ? names(l) : `${l.length} others`}${r.end ? `, ${Math.max(0, Math.ceil((r.end - now) / 1000))} s` : ''}` : ''); }
    else if (r.g === 'catch') { set(this.eB, now < r.at ? 'Catch' : min(Math.max(0, r.end - now) / 1000)); const n = this.near, w = n && n[1] > 20 ? `, ${Math.round(n[1] / 5) * 5} m` : ''; set(this.eS, r.it === this.me ? (now < r.free ? `You hunt in ${Math.ceil((r.free - now) / 1000)}` : n ? `You hunt. ${n[0].name}${w}` : 'You hunt') : `${this.name(r.it)} hunts${w}`); val = (p) => min((p.t + (p.n === r.it ? Math.max(0, Math.min(now, r.end) - r.since) : 0)) / 1000); }
    else if (r.g === 'find') { const old = now < r.from - 3500 && r.i > 0, i = old || r.i >= r.c.l.length ? r.i - 1 : r.i, s = this.sight(i), t = (now - r.from) / 1000; if (s) { pic = `${PL.dir}sights/${s.id}.webp`; const D = far(Math.hypot(s.mx - this.f.drone.x, s.mz - this.f.drone.z)); set(this.eB, s.name); set(this.eS, i !== r.i ? (this.found ? `${this.found} found it` : 'Nobody found it') : t < 0 && r.i ? 'The next one. Get ready' : t < WARM ? `Sight ${i + 1} of ${r.c.l.length}. Who is there first?` : t < SHOW ? `${D} from here` : `${D}, follow the arrow`); } val = (p) => String(p.k); }
    if (this.src !== pic) { this.src = pic; this.pic.hidden = !pic; if (pic) this.pic.src = pic; } const key = val ? r.p.map((p) => `${p.n}${p.out}${r.it === p.n}${val(p)}`).join() : ''; if (key === this.key) return; this.key = key; this.chips.replaceChildren(...(val ? r.p.filter((p) => !p.out).map((p) => { const c = el('span', p.n === r.it ? 'it' : p.n === this.me ? 'mine' : '', val(p)); c.style.setProperty('--c', COLORS[p.n][1]); c.title = this.name(p.n); return c; }) : []));
  }

  // ---- the cards
  toggle() { this.paused ? this.hide() : this.show(); }
  hide() { if (!this.paused) return; this.card.hidden = true; document.activeElement?.blur?.(); }
  open(title, build) { this.f.hide(); this.f.clear(); const c = el('div', 'card'); c.setAttribute('role', 'dialog'); c.setAttribute('aria-label', title); c.append(el('h2', '', title)); build(c, (cls, t, f) => { const b = el('button', cls, t); b.onclick = f; c.append(b); return b; }); this.card.replaceChildren(c); this.card.hidden = false; if (!touch) c.querySelector('button')?.focus({ preventScroll: true }); }
  /** Which game? */
  show() {
    const busy = this.r, some = this.f.others.length; this.open('Play together', (c, but) => {
      const pick = (t, s, g, id) => { const b = but('pick', '', () => this.start(g, id)); b.append(el('b', '', t), el('span', '', s)); };
      if (!this.able) c.append(el('p', '', 'The games cannot be reached just now. Try again in a moment.')); else if (busy) c.append(el('p', '', busy.s === 'call' ? 'Somebody is asking for a game right now.' : `${this.crowd(busy.p.filter((p) => !p.out))} ${KIND[busy.g][1]}. When that is over, you can start the next game.`)); else if (!some) c.append(el('p', '', this.f.mates.size ? 'The others have an older version of the game. Ask them to load the page again.' : 'As soon as a friend is here, you can play with each other.'));
      else { c.append(el('p', '', 'The others are asked first. Whoever comes along starts beside you.')); for (const [id, k] of Object.entries(COURSES)) pick(`Ring race: ${k.name}`, `${ringsOf(k).length} rings, ${(k.line.len / 1000).toFixed(1)} km, everybody at once`, 'race', id); pick('Catch', 'One hunts, whoever is caught hunts next. Three minutes, right here', 'catch'); pick('First to find it', `You see a picture of a sight, not the way. ${SIGHTS} sights`, 'find'); }
      if (!this.f.xmas()?.on) but('plain', 'Ring race alone', () => { this.hide(); this.f.race.open(); }); but('plain', 'Not now', () => this.hide());
    });
  }
  results(r) {
    const l = ranks(r), top = l.filter((p) => p.pos === 1), alone = r.p.filter((p) => !p.out).length < 2 && !(r.g === 'race' && l[0].done), mine = l.find((p) => p.n === this.me), title = alone ? 'The others have left' : r.g === 'race' && !l[0].done ? 'Nobody came home' : top.length > 1 ? 'A draw' : top[0].n === this.me ? 'You win' : `${top[0].name} wins`; if (document.body.classList.contains('snapping')) return this.f.hud.toast(title, KIND[r.g][2] + ' is over', 3); if (mine?.pos === 1 && this.f.sound.on) this.f.sound.chime();
    this.open(title, (c, but) => {
      c.append(el('p', '', { race: `${this.what(r)}.`, catch: 'Whoever hunts the least wins.', find: 'Whoever finds the most sights first wins.' }[r.g])); const ol = el('ol'); for (const p of l) { const li = el('li', p.n === this.me ? 'mine' : ''), i = el('i'), t = el('div'); i.style.background = COLORS[p.n][1]; t.append(el('b', '', p.n === this.me ? `${p.name} (you)` : p.name)); const v = r.g === 'race' ? (p.done ? clock(p.done / 1000) : p.out ? 'left' : `ring ${p.i}`) : r.g === 'catch' ? `${min(p.t / 1000)}` : `${p.k}`; if (r.g === 'catch') t.append(el('span', '', p.out ? 'left early' : p.k ? `caught ${p.k === 1 ? 'one' : p.k}` : 'caught nobody')); else if (r.g === 'find' && p.out) t.append(el('span', '', 'left early')); li.append(el('em', '', `${p.pos}.`), i, t, el('strong', '', v)); ol.append(li); } c.append(ol);
      but('main', 'Once more', () => { if (this.r?.s === 'call') { this.hide(); this.answer(true); } else this.start(r.g, r.c.id); }); but('plain', 'Another game', () => this.show()); but('plain', 'Fly on', () => this.hide());
    });
  }

  /** Keys and buttons while a game is on, or a question waits. true: taken. */
  act(c) {
    if (this.asked && (c === 'Enter' || c === 'Escape')) { this.answer(c === 'Enter'); return true; } const f = this.f;
    if (!this.on) { if (c !== 'KeyJ' || !this.able || !f.mates.size || f.race.running) return false; this.toggle(); return true; }
    if (c === 'KeyJ') { const t = performance.now(); if (t - this.jT < 3000) this.leave(); else { this.jT = t; f.hud.toast('Leave the game?', 'Press J again', 2.4); } return true; }
    if (['KeyL', 'KeyP', 'KeyG', 'KeyN', 'KeyH', 'KeyI'].includes(c)) { f.hud.toast('Finish the game first', touch ? '' : 'J leaves it', 1.6); return true; } return false;
  }
  /** For the line under the clock: what the others are playing. */
  get line() { const r = this.r; return r?.s === 'on' && !this.on && !this.home ? `${this.crowd(r.p.filter((p) => !p.out))} ${KIND[r.g][1]}` : ''; }
}
