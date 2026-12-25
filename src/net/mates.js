// The other drones as one sees them: body in the colour of its player, turning propellers, a glow at night, name and distance, an arrow at the rim when they are out of the picture.
import * as THREE from 'three'; import { droneParts, MOTORS, PROP_R, PROP_Y, GIMBAL } from '../models/drone.js'; import { merge } from '../models/kit.js'; import { vehicleMaterial } from '../render/vehiclemat.js'; import { round, SIZE } from '../render/craft.js'; import { env } from '../render/env.js'; import { clamp, damp } from '../util.js'; import { FLAG } from './wire.js';
/** One for each of the eight places: [paint, light for names and maps, what one calls it]. */
export const COLORS = [['#1c4a94', '#5b95ee', 'blue'], ['#b3261f', '#ff6a55', 'red'], ['#e8b10c', '#ffd23c', 'yellow'], ['#1f8a4c', '#4fd487', 'green'], ['#6f35a8', '#bd8bf0', 'purple'], ['#0d8f94', '#3fdbe0', 'turquoise'], ['#cf4a86', '#ff92c0', 'pink'], ['#d9600f', '#ff9a4a', 'orange']];
const V = new THREE.Vector3(), BLUE = new THREE.Color(COLORS[0][0]), el = (tag, cls = '') => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };
/** Gives the blue paint of a drone another colour. */
export function paint(g, hex) { const a = g.attributes.color, c = new THREE.Color(hex), l = (g.userData.blue ??= Array.from({ length: a.count }, (_, i) => i).filter((i) => Math.abs(a.getX(i) - BLUE.r) + Math.abs(a.getY(i) - BLUE.g) + Math.abs(a.getZ(i) - BLUE.b) < .004)); for (const i of l) a.setXYZ(i, c.r, c.g, c.b); a.needsUpdate = true; return l.length; }
let P = null; const made = new Map();
/** Geometry and materials of one colour, made when the first one needs them. */
function look(n) {
  P ??= (() => { const p = droneParts(), D = new THREE.PlaneGeometry(PROP_R * 2.04, PROP_R * 2.04).rotateX(-Math.PI / 2); return { body: merge(p.body, p.cam.clone().translate(...GIMBAL)), blades: merge(...MOTORS.map(([x, z, s]) => p.props[s > 0 ? 0 : 1].clone().translate(x, PROP_Y, z))), discs: merge(...MOTORS.map(([x, z], i) => D.clone().translate(x, PROP_Y + i * .002, z))), rim: round((r) => (r > 1 ? [0, 0, 0, 0] : r > .8 ? [1, 1, 1, .8 * (1 - Math.max(0, r - .94) * 16)] : [.35, .35, .35, r < .08 ? 0 : .34 - .12 * r])), glow: round((r) => [1, 1, 1, Math.max(0, 1 - r) ** 2.6], 64) }; })();
  let m = made.get(n); if (!m) { const [c, light] = COLORS[n], body = P.body.clone(); paint(body, c); made.set(n, (m = { body, disc: new THREE.MeshBasicMaterial({ map: P.rim, color: light, transparent: true, depthWrite: false, side: THREE.DoubleSide }), glow: new THREE.SpriteMaterial({ map: P.glow, color: light, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }) })); } return m;
}
export class Mate {
  constructor(scene, hud, n, name) {
    const L = look(n), m = vehicleMaterial({ dirt: false }), mk = (g, mat, s) => { const o = new THREE.Mesh(g, mat); o.castShadow = o.receiveShadow = s; this.g.add(o); return o; }; this.n = n; this.scene = scene; this.g = new THREE.Group(); this.g.rotation.order = 'YXZ'; this.g.visible = false; scene.add(this.g); this.body = mk(L.body, m, true); this.blades = mk(P.blades, m, false); this.discs = mk(P.discs, L.disc, false); this.discs.renderOrder = 6; this.glow = new THREE.Sprite(L.glow); this.glow.renderOrder = 7; this.glow.position.y = -.05; this.g.add(this.glow);
    const t = (this.tag = el('div', 'mate')); t.style.setProperty('--c', COLORS[n][1]); this.i = el('i'); this.b = el('b'); this.s = el('span'); t.append(this.i, this.b, this.s); hud.append(t); this.name = name; this.rpm = 1; this.t = n * 3;
  }
  set name(s) { this.b.textContent = this.nm = s; } get name() { return this.nm; }
  /** q: where it is (net/track.js), null if nothing is known. */
  draw(q, cam, dt) {
    this.at = q; this.g.visible = !!q; if (!q) { this.tag.className = 'mate'; return; } this.t += dt; const t = this.t, air = !(q.flags & (FLAG.landed | FLAG.ride)), D = (this.D = Math.hypot(q.x - cam.position.x, q.y - cam.position.y, q.z - cam.position.z));
    // from some twenty metres on it is drawn larger than it is, or one would never find it
    const k = clamp(D * .065 * Math.tan(cam.fov * Math.PI / 360) / .577, SIZE, 11); this.k = k; this.g.scale.setScalar(k); this.g.position.set(q.x, q.y + (air ? .014 * Math.sin(t * 1.9) : 0), q.z); this.g.rotation.set(q.pitch, -q.yaw, -q.roll); this.body.castShadow = k < 3;
    this.rpm = damp(this.rpm, q.flags & FLAG.crash ? .1 : air ? 1 : 0, 3, dt); const fast = clamp((this.rpm - .35) / .4, 0, 1); this.blades.visible = fast < .6; this.discs.visible = fast > .3; const n = env.uNight.value; this.glow.scale.setScalar(.5 + .9 * n + (t % 1.4 < .12 ? .25 : 0)); this.glow.material.opacity = .25 + .5 * n;
  }
  /** Name over it, or an arrow at the rim. Returns [x, y, out] in pixels. */
  point(cam) {
    const q = this.at, W = innerWidth, H = innerHeight; if (!q) return null; V.set(q.x, q.y + .3 * this.k, q.z).applyMatrix4(cam.matrixWorldInverse); const front = V.z < -.05; V.applyMatrix4(cam.projectionMatrix); let x = V.x, y = V.y; if (!front) { x = -x; y = -y; } const mx = 1 - 64 / W * 2, my = 1 - (H < 500 ? 56 : 96) / H * 2, out = !front || Math.abs(x) > mx || Math.abs(y) > my; if (out) { const k = Math.max(Math.abs(x) / mx, Math.abs(y) / my, 1e-6); x /= k; y /= k; this.tag.style.setProperty('--a', `${Math.atan2(x * W, y * H)}rad`); } return [(x + 1) / 2 * W, (1 - y) / 2 * H, out];
  }
  /** note: what is said instead of the distance. */
  place([x, y, out], note) { this.tag.className = `mate on${out ? ' out' : ''}${this.role ? ` ${this.role}` : ''}${this.bare ? ' bare' : ''}`; this.tag.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; const s = note || (this.D < 20 ? '' : this.D > 950 ? `${(this.D / 1000).toFixed(1)} km` : `${Math.round(this.D / 10) * 10} m`); if (s !== this.st) this.s.textContent = this.st = s; }
  gone() { this.scene.remove(this.g); this.tag.remove(); }
}
