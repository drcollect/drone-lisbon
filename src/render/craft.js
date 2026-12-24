// The drone in the scene: body, turning propellers, tilting camera, lights, its shadow straight below; and the two views, from behind and through its camera.
import * as THREE from 'three'; import { droneParts, MOTORS, PROP_R, PROP_Y, GIMBAL } from '../models/drone.js'; import { vehicleMaterial } from './vehiclemat.js'; import { env } from './env.js'; import { clamp, damp, wrapPi } from '../util.js';
const UP = new THREE.Vector3(0, 1, 0), N = new THREE.Vector3(), O = { x: 0, y: 0, z: 0 };
export const SIZE = 1.12, TILT = [-Math.PI / 2, .45];
export const round = (f, n = 128) => { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), d = g.createImageData(n, n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i + .5) / n * 2 - 1, y = (j + .5) / n * 2 - 1, [r, v, b, a] = f(Math.hypot(x, y), Math.atan2(y, x)); d.data.set([r * 255, v * 255, b * 255, a * 255], (j * n + i) * 4); } g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
export class Craft {
  constructor(scene) {
    const p = droneParts(), m = vehicleMaterial({ dirt: false }), mk = (g, par, mat = m, s = true) => { const o = new THREE.Mesh(g, mat); o.castShadow = o.receiveShadow = s; par.add(o); return o; };
    this.g = new THREE.Group(); this.g.rotation.order = 'YXZ'; this.g.scale.setScalar(SIZE); this.g.visible = false; scene.add(this.g); mk(p.body, this.g); this.eye = mk(p.cam, this.g); this.eye.position.set(...GIMBAL);
    this.props = MOTORS.map(([x, z, s]) => { const o = mk(p.props[s > 0 ? 0 : 1], this.g); o.position.set(x, PROP_Y + (z < 0 ? .008 : 0), z); o.dir = s; return o; });
    // turning fast, a propeller is a faint disc with a brighter rim where the yellow tips run
    const disc = new THREE.MeshBasicMaterial({ map: round((r) => (r > 1 ? [0, 0, 0, 0] : r > .84 ? [.98, .78, .3, .55 * (1 - Math.max(0, r - .95) * 20)] : [.16, .18, .21, r < .08 ? 0 : .36 - .14 * r])), transparent: true, depthWrite: false, side: THREE.DoubleSide }), D = new THREE.PlaneGeometry(PROP_R * 2.04, PROP_R * 2.04).rotateX(-Math.PI / 2); this.discMat = disc; this.discs = MOTORS.map(([x, z]) => { const o = mk(D, this.g, disc, false); o.position.set(x, PROP_Y + (z < 0 ? .011 : .003), z); o.renderOrder = 6; return o; });
    const glow = round((r) => [1, 1, 1, Math.max(0, 1 - r) ** 2.6], 64); this.glow = MOTORS.map(([x, z]) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: z < 0 ? '#fff3dc' : '#ff3a2a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.position.set(x, -.012, z); s.renderOrder = 7; this.g.add(s); return s; });
    this.spot = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: round((r) => [0, 0, 0, Math.max(0, 1 - r) ** 1.4]), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); this.spot.renderOrder = 3; this.spot.visible = false; scene.add(this.spot);
    this.mode = 0; this.tilt = 0; this.look = { x: 0, y: 0, idle: 9 }; this.cam = { yaw: 0, tilt: 0, dist: 3, x: 0, y: 0, z: 0, init: false, fov: 62 }; this.twist = 0; this.idle = 9; this.calm = false; this.reach = 0;
  }
  /** Where the lens is. */
  lens(v) { const g = this.g; return v.set(GIMBAL[0], GIMBAL[1], GIMBAL[2] - .03).multiplyScalar(SIZE).applyAxisAngle(UP, g.rotation.y).add(g.position); }
  /** In the picture or not. */
  see(on) { this.g.visible = on; if (!on) this.spot.visible = false; }
  /** Tilt of the camera by hand: up is positive, radians. */
  lift(d) { this.tilt = clamp(this.tilt + d, ...TILT); this.idle = 0; }
  pose(p, sim, dt) {
    const g = this.g, k = sim.landed || sim.crash > 0 ? 0 : 1, t = sim.t, sway = k * (this.calm ? .3 : 1), b = sway * .014 * Math.sin(t * 1.9) * (1 - clamp(sim.v / 6, 0, 1)); g.position.set(p.x, p.y + b, p.z); g.rotation.set(p.pitch + sway * .012 * Math.sin(t * 2.3 + 1), -p.yaw, -p.roll + sway * .014 * Math.sin(t * 1.7)); this.seen = this.mode === 0 || this.show; g.visible = this.seen;
    const fast = clamp((p.rpm - .35) / .4, 0, 1); this.props.forEach((o) => { o.rotation.y = -p.spin * o.dir; o.visible = fast < 1; }); this.discMat.opacity = fast; this.discs.forEach((o) => { o.visible = fast > .02; }); this.eye.rotation.x = clamp(this.cam.tilt, ...TILT) - g.rotation.x;
    const n = env.uNight.value, blink = t % 1.4 < .12 ? 1.6 : 1; this.glow.forEach((s, i) => { s.scale.setScalar((.09 + .34 * n) * (i > 1 ? blink : 1)); s.material.opacity = (.35 + .5 * n) * (i > 1 ? blink * .8 : .8); });
  }
  /** The soft dark spot straight below shows how high it is and where it will land. */
  shade(p, sim, world) {
    const s = this.spot; s.visible = false; if (!world.phys) return; O.x = p.x; O.y = p.y; O.z = p.z; const g = Math.max(0, world.ride(p.x, p.z)), wet = world.surface(p.x, p.z) === 254; let y = wet ? 0 : g; N.copy(UP); const h = world.phys.castRayAndGetNormal(new world.R.Ray(O, { x: 0, y: -1, z: 0 }), 60, false); if (h && p.y - h.timeOfImpact > y) { y = p.y - h.timeOfImpact; N.set(h.normal.x, Math.abs(h.normal.y), h.normal.z); if (N.y < .3) N.copy(UP); } else if (!wet) { const e = .6; N.set(world.height(p.x - e, p.z) - world.height(p.x + e, p.z), 2 * e, world.height(p.x, p.z - e) - world.height(p.x, p.z + e)).normalize(); }
    if (sim.ride) { y = p.y - .11; N.set(0, 1, 0).applyEuler(this.g.rotation); } const H = p.y - y, a = clamp(1 - H / 32, 0, 1); if (a <= 0 || !this.seen) return; s.visible = true; s.position.set(p.x + N.x * .02, y + .025, p.z + N.z * .02); s.quaternion.setFromUnitVectors(UP, N); s.scale.setScalar(.75 + H * .055); s.material.opacity = (.42 * a * a + .1 * a) * (1 - .45 * env.uNight.value);
  }
  /** mode 0: from behind · 1: through the drone's camera. gaze: a point the autopilot wants to show. */
  camera(cam, p, sim, dt, world, gaze = null) {
    const c = this.cam, l = this.look; if (!c.init) { c.init = true; c.yaw = p.yaw; c.dist = 2.2; c.tilt = this.tilt; c.x = p.x; c.y = p.y; c.z = p.z; l.x = 0; } l.idle += dt; this.idle += dt; if (l.idle > 1.4 && sim.v > 1.5) l.x = damp(l.x, 0, 2, dt);
    if (gaze && this.idle > 2.5) { const D = Math.hypot(gaze.x - p.x, gaze.z - p.z), a = Math.atan2(gaze.y - p.y, D); this.tilt = damp(this.tilt, clamp(this.mode ? a : a + .3, -1.2, .1), .9, dt); }
    const one = this.mode === 1; c.yaw += wrapPi(p.yaw - c.yaw) * (1 - Math.exp(-(one ? 16 : 4.2) * dt)); c.tilt = damp(c.tilt, this.tilt, 9, dt); const sport = clamp((sim.v - 11) / 13, 0, 1), fov = (one ? 68 : 60) + 9 * sport; if (Math.abs(fov - cam.fov) > .04) { cam.fov = damp(cam.fov, fov, 2.6, dt); cam.updateProjectionMatrix(); } cam.up.copy(UP);
    if (one) { const s = Math.sin(p.yaw), k = -Math.cos(p.yaw), f = -GIMBAL[2] + .03; cam.position.set(p.x + s * f, p.y + GIMBAL[1], p.z + k * f); cam.rotation.set(c.tilt - .1, -c.yaw - l.x * .6, this.calm ? 0 : -p.roll * .05, 'YXZ'); return; }
    // the camera hangs on a soft line behind the drone; tilting it down lifts it over the drone
    const F = clamp(.3 - c.tilt + clamp(sim.h / 130, 0, 1) * .12, -.12, 1.45), a = c.yaw + l.x, want = 2.75 + .7 * sport + .25 * clamp(sim.h / 60, 0, 1), sy = Math.sin(F), cy = Math.cos(F), dx = -Math.sin(a) * cy, dy = sy, dz = Math.cos(a) * cy; c.x = p.x; c.y = damp(c.y, p.y, 13, dt); c.z = p.z; if (Math.abs(c.y - p.y) > .45) c.y = p.y + Math.sign(c.y - p.y) * .45; if (sim.ride) c.y = p.y; const from = { x: c.x, y: c.y + (sim.ride ? .34 : .16), z: c.z };
    let free = want; if (world.phys) { this.probe ??= new world.R.Ball(.22); const h = world.phys.castShape(from, { x: 0, y: 0, z: 0, w: 1 }, { x: dx, y: dy, z: dz }, this.probe, 0, want, true, undefined, undefined, undefined, undefined, sim.ride ? (q) => !world.decks.has(q.handle) : undefined); if (h) free = Math.max(.75, h.time_of_impact - .05); } c.dist = free < c.dist ? damp(c.dist, free, 18, dt) : damp(c.dist, free, 2.2, dt); if (free < c.dist - .5) c.dist = free + .5;
    let x = from.x + dx * c.dist, y = from.y + dy * c.dist, z = from.z + dz * c.dist; const wet = world.surface(x, z) === 254, g = (wet ? .3 : world.ride(x, z)) + .28; if (y < g) y = g; cam.position.set(x, y, z); cam.rotation.set(-F + .17 - (y > from.y + dy * c.dist ? .12 : 0), -a, this.calm ? 0 : -p.roll * .07, 'YXZ');
  }
}
