// The drone's camera: the city stands still, you look around, zoom and take a picture, and get it as a postcard to keep or to send.
// The picture is drawn again in its own size, so it is sharp on every screen. Nothing leaves the device unless you share it.
import { PL } from './place.js'; import { clamp } from './util.js';
const el = (tag, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }, coarse = matchMedia('(pointer: coarse)').matches;
const RAD = Math.PI / 180, F = '"Avenir Next", "Gill Sans", "Segoe UI", system-ui, sans-serif', KEYS = { KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0], KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1] };
/** The address on the postcard: wherever the game is served from. */
const HOME = new URL('./', location.href).href;
export class Photo {
  /** o: { renderer, cam, craft, drone, S, hud, sights, sound, draw(), size(), world } */
  constructor(o) {
    Object.assign(this, o); this.on = false; this.held = new Set(); this.shown = false; this.fov = 50; const R = (this.box = el('div')); R.id = 'snap'; R.hidden = true;
    this.frame_ = el('div', 'frame'); this.bar = el('div', 'bar'); this.bShow = el('button', 'side', 'Show drone'); this.bTake = el('button', 'take'); this.bTake.setAttribute('aria-label', 'Take the photo'); this.bBack = el('button', 'side', 'Back'); const z = el('label', 'zoom', 'Zoom'); this.zoom = el('input'); Object.assign(this.zoom, { type: 'range', min: 0, max: 100, step: 1, value: 0 }); z.append(this.zoom); this.tip = el('p', 'tip', coarse ? 'Drag to look around, pinch to zoom' : 'Drag to look around, scroll to zoom, Enter takes the photo');
    this.bar.append(this.bShow, this.bTake, this.bBack); this.aim = el('div', 'aim'); this.aim.append(this.frame_, this.tip, z, this.bar); this.card = el('div', 'done'); this.card.hidden = true; R.append(this.aim, this.card); document.body.append(R);
    this.bTake.onclick = () => this.take(); this.bBack.onclick = () => this.close(); this.bShow.onclick = () => this.toggleDrone(); this.zoom.oninput = () => { this.fov = 78 - this.zoom.value * .6; };
    // look around with one finger or the mouse, zoom with two or the wheel
    const pts = new Map(); let gap = 0; const f = this.frame_, spread = () => { const [a, b] = [...pts.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    this.aim.onpointerdown = (e) => { if (e.target.closest('button, label')) return; this.aim.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) gap = spread(); };
    this.aim.onpointermove = (e) => { const p = pts.get(e.pointerId); if (!p) return; const k = this.fov * RAD / innerHeight; if (pts.size === 1) this.turn((e.clientX - p[0]) * k, (e.clientY - p[1]) * k); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { const g = spread(); if (gap > 0 && g > 0) this.setFov(this.fov * gap / g); gap = g; } };
    this.aim.onpointerup = this.aim.onpointercancel = (e) => { pts.delete(e.pointerId); }; this.aim.addEventListener('wheel', (e) => { e.preventDefault(); this.setFov(this.fov * Math.exp(e.deltaY * .0012)); }, { passive: false }); addEventListener('resize', () => this.on && this.fit()); this.f = f;
  }
  turn(a, b) { this.yaw += a; this.pitch = clamp(this.pitch + b, -1.56, 1.2); }
  setFov(v) { this.fov = clamp(v, 18, 78); this.zoom.value = (78 - this.fov) / .6; }
  toggleDrone() { this.shown = !this.shown; this.bShow.textContent = this.shown ? 'Hide drone' : 'Show drone'; }
  /** The frame: as large as the window allows, upright on an upright phone. */
  fit() { const W = innerWidth, H = innerHeight, low = H < 500, up = H > W * 1.05, r = up ? 2 / 3 : 3 / 2, mx = low ? 170 : 16, my = low ? 16 : up ? 150 : 104; let h = H - 2 * my, w = h * r; if (w > W - 2 * mx) { w = W - 2 * mx; h = w / r; } this.w = w; this.h = h; this.up = up; this.f.style.width = `${w}px`; this.f.style.height = `${h}px`; }
  open() {
    if (this.on) return; this.on = true; const c = this.cam; this.pos = c.position.clone(); this.yaw = c.rotation.y; this.pitch = c.rotation.x; this.was = this.craft.mode; this.eye = this.craft.lens(new c.position.constructor()); this.shown = false; this.bShow.textContent = 'Show drone'; this.bShow.hidden = this.was === 1; this.setFov(56); this.craft.tip = this.pitch; this.held.clear(); this.hud.quiet(); document.body.classList.add('snapping'); this.card.hidden = true; this.aim.hidden = false; this.box.hidden = false; this.fit(); this.bTake.focus({ preventScroll: true });
  }
  close() { if (!this.on) return; this.on = false; this.box.hidden = true; this.craft.see(true); document.body.classList.remove('snapping'); this.card.innerHTML = ''; if (this.url) URL.revokeObjectURL(this.url); this.url = null; this.craft.tilt = clamp(this.was ? this.pitch + .1 : this.craft.tilt, -1.5, .45); this.craft.cam.init = false; document.activeElement?.blur?.(); }
  get done() { return !this.card.hidden; }
  /** Keys while the camera is up. */
  key(e, on) {
    const k = e.code; if (KEYS[k]) { on && !this.done ? this.held.add(k) : this.held.delete(k); if (!this.done && e.target !== this.zoom) e.preventDefault(); return; } if (!on || e.repeat) return;
    if (k === 'Escape' || k === 'KeyP') { this.done && k === 'KeyP' ? this.again() : this.close(); } else if (!this.done && (k === 'Enter' || k === 'Space') && ![this.bBack, this.bShow].includes(document.activeElement)) { e.preventDefault(); this.take(); } else if (!this.done && k === 'KeyB') this.toggleDrone();
  }
  /** Puts the camera in place, once a frame: in the nose of the drone, or behind it to have it in the picture. */
  place(dt) {
    for (const k of this.held) this.turn(-KEYS[k][0] * dt * this.fov * RAD * .8, KEYS[k][1] * dt * this.fov * RAD * .8); const c = this.cam; this.craft.see(this.shown); c.position.copy(this.shown ? this.pos : this.eye); c.rotation.set(this.pitch, this.yaw, 0, 'YXZ'); if (Math.abs(c.fov - this.fov) > .01) { c.fov = this.fov; c.updateProjectionMatrix(); }
  }
  take() {
    if (!this.on || this.done) return; const c = this.cam, r = this.renderer, L = coarse ? 1350 : 1800, s = L * 2 / 3, [w, h] = this.up ? [s, L] : [L, s]; this.place(0); r.setPixelRatio(1); r.setSize(w, h, false); c.aspect = w / h; c.fov = 2 * Math.atan(Math.tan(this.fov * RAD / 2) * this.h / innerHeight) / RAD; c.updateProjectionMatrix(); c.updateMatrixWorld(true); this.draw();
    const pic = document.createElement('canvas'); pic.width = w; pic.height = h; pic.getContext('2d').drawImage(r.domElement, 0, 0, w, h); const sight = this.sights.inView(c); this.size(); c.fov = this.fov; c.updateProjectionMatrix(); this.draw(); this.sound.on && this.sound.shot?.('click', 5, { rate: 1.15 });
    if (sight) { const t = document.createElement('canvas'); t.width = 360; t.height = 240; const k = Math.min(w / 360, h / 240), W = 360 * k, H = 240 * k; t.getContext('2d').drawImage(pic, (w - W) / 2, (h - H) * .42, W, H, 0, 0, 360, 240); this.fresh = !this.sights.has(sight.id); this.sights.photo(sight, t.toDataURL('image/jpeg', .74)); } else this.fresh = false;
    this.show(this.postcard(pic, sight), sight);
  }
  postcard(pic, sight) {
    const w = pic.width, h = pic.height, u = Math.min(w, h) / 1000, b = Math.round(38 * u), low = Math.round(150 * u), k = document.createElement('canvas'), g = k.getContext('2d'); k.width = w + 2 * b; k.height = h + b + low; g.fillStyle = '#f4efe3'; g.fillRect(0, 0, k.width, k.height); g.drawImage(pic, b, b);
    const b_ = this.drone, S = this.S, area = S.area(b_.x, b_.z), street = this.hud.street, name = S.subject?.(this.cam) ?? sight?.name ?? street ?? area, H = Math.floor(S.hour), M = Math.floor(S.hour % 1 * 60), sub = `${area === name ? '' : area + ', '}Lisboa, ${String(H).padStart(2, '0')}:${String(M).padStart(2, '0')}`; this.title = name;
    const line = (t, x, y, px, wt, col, max, al = 'left') => { g.textAlign = al; g.fillStyle = col; do g.font = `${wt} ${px}px ${F}`; while (g.measureText(t).width > max && --px > 8); g.fillText(t, x, y); }, y = h + b; g.textBaseline = 'alphabetic'; const site = /^(localhost|127\.|\[)/.test(location.host) ? 'Drone Lisbon' : location.host, right = Math.min(w * .36, 420 * u);
    line(name, b, y + 72 * u, 54 * u, 700, '#1c4a94', w - right - 30 * u); line(sub, b, y + 114 * u, 27 * u, 500, '#16233d', w - right - 30 * u); line(site, w + b, y + 66 * u, 30 * u, 600, '#1c4a94', right, 'right'); line('Map data © OpenStreetMap contributors', w + b, y + 112 * u, 22 * u, 500, '#16233dcc', right, 'right'); return k;
  }
  show(card, sight) {
    this.aim.hidden = true; const D = this.card; D.innerHTML = ''; D.hidden = false; const img = el('img'), row = el('div', 'row'), note = el('p', '', sight ? (this.fresh ? `${sight.name} is in your sights book now, with this photo.` : `This photo is now the tile for ${sight.name} in your sights book.`) : 'Get a sight into the picture and its name goes on the card.'); img.alt = `Postcard: ${this.title}`; D.append(img, note, row); const n = (this.n = (this.n ?? 0) + 1);
    const again = el('button', 'plain', 'Another photo'), on = el('button', 'plain', 'Fly on'); again.onclick = () => this.again(); on.onclick = () => this.close(); row.append(again, on);
    card.toBlob((blob) => {
      if (!blob || !this.on || n !== this.n) return; if (this.url) URL.revokeObjectURL(this.url); this.url = img.src = URL.createObjectURL(blob); this.blob = blob; const name = `drone-lisbon-${this.title.normalize('NFD').replace(/[^\w]+/g, ' ').trim().replace(/ +/g, '-').toLowerCase()}.jpg`, file = new File([blob], name, { type: 'image/jpeg' }), b = this.drone;
      const link = `${HOME}?${PL.id ? `place=${PL.id}&` : ''}x=${b.x.toFixed(1)}&z=${b.z.toFixed(1)}&y=${Math.max(2, b.h).toFixed(1)}&yaw=${Math.round(b.yaw / RAD)}&tilt=${Math.round(this.pitch / RAD)}&hour=${this.S.hour.toFixed(1)}`, text = `${this.title}, from the air in Drone Lisbon. Start right there:`, can = coarse && navigator.canShare?.({ files: [file] }), btn = [];
      const save = el('a', can ? 'plain' : 'main', 'Save picture'); save.href = this.url; save.download = name; btn.push(save); if (can) { const s = el('button', 'main', 'Send postcard'); s.onclick = () => navigator.share({ files: [file], text: `${text} ${link}` }).catch(() => {}); btn.unshift(s); }
      else if (navigator.clipboard && window.ClipboardItem) { const c = el('button', 'plain', 'Copy picture'); c.onclick = () => { const png = new Promise((ok) => card.toBlob(ok, 'image/png')); navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]).then(() => { c.textContent = 'Copied'; }, () => { c.textContent = 'Not possible here'; }); }; btn.push(c); }
      if (!can && navigator.clipboard) { const l = el('button', 'plain', 'Copy link to this spot'); l.onclick = () => navigator.clipboard.writeText(link).then(() => { l.textContent = 'Link copied'; }, () => { l.textContent = 'Not possible here'; }); btn.push(l); } row.prepend(...btn); btn[0].focus({ preventScroll: true });
    }, 'image/jpeg', .92);
  }
  again() { this.card.hidden = true; this.card.innerHTML = ''; this.aim.hidden = false; this.n++; this.fit(); this.bTake.focus({ preventScroll: true }); }
}
