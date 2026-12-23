// Keyboard, two thumb sticks on touch screens, mouse drag and gamepad, all turned into what the drone understands (sim/drone.js freshInput).
import { clamp, damp } from './util.js'; import { freshInput } from './sim/drone.js';
/** Left hand flies, right hand turns and climbs, like the sticks of a real remote. */
const FLY = { KeyW: ['fwd', 1], KeyS: ['fwd', -1], KeyA: ['side', -1], KeyD: ['side', 1], ArrowUp: ['up', 1], ArrowDown: ['up', -1], ArrowLeft: ['turn', -1], ArrowRight: ['turn', 1], Space: ['up', 1], ControlLeft: ['up', -1], KeyQ: ['tilt', 1], KeyE: ['tilt', -1], ShiftLeft: ['fast', 1], ShiftRight: ['fast', 1] };
const AX = ['fwd', 'side', 'up', 'turn'], soft = (v, dead = .1) => { const a = Math.abs(v); return a < dead ? 0 : Math.sign(v) * ((a - dead) / (1 - dead)) ** 1.55; };
/** What the gamepad's buttons do (standard layout). */
const PAD = { 0: 'KeyF', 1: 'KeyC', 2: 'KeyP', 3: 'KeyG', 4: null, 5: null, 8: 'KeyM', 9: 'KeyL' };
export class Controls {
  /** o: { canvas, craft, act(code), live() is the game listening, taken() a hand is on the sticks, block(e, down) true if somebody else takes this key } */
  constructor(o) {
    Object.assign(this, o); this.down = new Set(); this.inp = freshInput(); this.sport = false; this.stick = { l: [0, 0], r: [0, 0] }; this.pad = new Set(); this.used = 'keys';
    addEventListener('keydown', (e) => { if (e.metaKey || e.altKey || (e.ctrlKey && e.code !== 'ControlLeft')) return; if (this.block(e, true)) return; const k = FLY[e.code]; if (k && this.live()) { this.down.add(e.code); e.preventDefault(); this.used = 'keys'; if (AX.includes(k[0])) this.taken(); } if (!e.repeat && this.live() && !k) this.act(e.code); });
    addEventListener('keyup', (e) => { this.down.delete(e.code); this.block(e, false); }); addEventListener('blur', () => this.clear());
    // drag, as if one held the picture: up and down tilts the camera; sideways looks round the drone, or turns it when one looks through its camera
    const c = this.canvas; let at = null; c.addEventListener('pointerdown', (e) => { if (!this.live()) return; at = [e.clientX, e.clientY, e.pointerId]; c.setPointerCapture(e.pointerId); }); c.addEventListener('pointermove', (e) => { if (!at || e.pointerId !== at[2]) return; const dx = e.clientX - at[0], dy = e.clientY - at[1], R = this.craft; at[0] = e.clientX; at[1] = e.clientY; R.lift(dy * .0034); if (R.mode) { R.twist -= dx * .0032; this.taken(true); } else { R.look.x -= dx * .0052; R.look.idle = 0; } }); c.addEventListener('pointerup', () => { at = null; }); c.addEventListener('pointercancel', () => { at = null; });
    c.addEventListener('wheel', (e) => { if (!this.live()) return; e.preventDefault(); this.craft.lift(e.deltaY * -.0011); }, { passive: false }); for (const s of ['l', 'r']) this.thumb(s);
  }
  /** One thumb stick: it stands wherever the thumb lands inside its half. */
  thumb(s) {
    const z = document.querySelector(`#stick-${s}`), b = z.querySelector('i'), k = z.querySelector('b'); let id = null, x0 = 0, y0 = 0; const R = 46, set = (x, y) => { this.stick[s] = [x, y]; k.style.transform = `translate(${x * R}px, ${y * R}px)`; };
    z.addEventListener('pointerdown', (e) => { if (id !== null) return; e.preventDefault(); id = e.pointerId; z.setPointerCapture(id); const r = z.getBoundingClientRect(); x0 = clamp(e.clientX, r.left + 58, r.right - 58); y0 = clamp(e.clientY, r.top + 58, r.bottom - 58); b.style.left = `${x0 - r.left}px`; b.style.top = `${y0 - r.top}px`; z.classList.add('on'); this.used = 'touch'; this.move(e, x0, y0, R, set); });
    z.addEventListener('pointermove', (e) => { if (e.pointerId === id) this.move(e, x0, y0, R, set); }); const end = (e) => { if (e.pointerId !== id) return; id = null; set(0, 0); b.style.left = b.style.top = ''; z.classList.remove('on'); }; z.addEventListener('pointerup', end); z.addEventListener('pointercancel', end);
  }
  move(e, x0, y0, R, set) { let x = (e.clientX - x0) / R, y = (e.clientY - y0) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } set(x, y); if (l > .2) this.taken(); }
  clear() { this.down.clear(); }
  get fast() { return this.sport !== [...this.down].some((k) => FLY[k][0] === 'fast'); }
  /** Reads everything once a frame. */
  read(dt, drone) {
    const want = { fwd: 0, side: 0, up: 0, turn: 0, tilt: 0 }; for (const k of this.down) { const [a, v] = FLY[k]; if (a in want) want[a] += v; } for (const a in want) want[a] = clamp(want[a], -1, 1); let fast = this.fast, direct = false;
    const { l, r } = this.stick; if (l[0] || l[1] || r[0] || r[1]) { direct = true; want.side += soft(l[0]); want.fwd -= soft(l[1]); want.turn += soft(r[0], .14); want.up -= soft(r[1], .2); }
    let gp = null; for (const p of navigator.getGamepads?.() ?? []) if (p?.connected && p.axes.length >= 4) gp = p; if (gp) {
      const a = [soft(gp.axes[0], .12), soft(gp.axes[1], .12), soft(gp.axes[2], .12), soft(gp.axes[3], .16)], t = (i) => gp.buttons[i]?.value ?? 0; if (a.some((v) => v) || t(6) > .1 || t(7) > .1) { direct = true; this.used = 'pad'; this.taken(); } want.side += a[0]; want.fwd -= a[1]; want.turn += a[2]; want.up -= a[3]; want.up += t(7) - t(6); want.tilt += (t(12) > .5) - (t(13) > .5) + (t(5) > .5) - (t(4) > .5); if (t(10) > .5) fast = true;
      for (const i in PAD) { const on = t(+i) > .5; if (on && !this.pad.has(i)) { this.pad.add(i); if (PAD[i]) { this.used = 'pad'; this.act(PAD[i]); } } else if (!on) this.pad.delete(i); } }
    const I = this.inp, R = this.craft; I.fly = null; if (R.mode && Math.abs(R.twist) > .001) { want.turn += clamp(R.twist * 4.5, -1, 1); R.twist -= drone.rate * dt; if (Math.sign(R.twist) !== Math.sign(R.twist + drone.rate * dt)) R.twist = 0; R.twist *= Math.exp(-1.2 * dt); }
    for (const a of AX) { const w = clamp(want[a], -1, 1); I[a] = direct ? w : damp(I[a], w, Math.abs(w) > Math.abs(I[a]) ? 7 : 11, dt); if (Math.abs(I[a]) < .004) I[a] = 0; } if (want.tilt) R.lift(want.tilt * dt * .95); I.sport = fast ? 1 : 0; return I;
  }
}
