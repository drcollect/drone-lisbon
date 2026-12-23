// The well-known buildings in the scene: a plain stage that is always there and a rich one near the rider. Both are built by a worker from src/models/famous.
import * as THREE from 'three'; import { LAYER } from './street_light.js'; import { buildingMaterial } from './materials.js'; import { FAMOUS } from '../models/famous.js';
const swap = (s, a, b) => { if (!s.includes(a)) console.warn('famous: the wall shader has changed near', a.slice(0, 40)); return s.replace(a, b); };
/** The material of the city's houses with smooth normals and four more kinds: 41 painted wood, 42 bronze, 43 carved stone, 44 gilding (the houses use the low numbers). By night the stone is lit from below, as these buildings are. */
export function famousMaterial(tex) {
  const m = buildingMaterial(tex), own = m.onBeforeCompile; m.onBeforeCompile = (s, r) => {
    own.call(m, s, r); s.vertexShader = swap(s.vertexShader, 'flat varying vec3 vNw;', 'varying vec3 vNw;'); let f = swap(s.fragmentShader, 'flat varying vec3 vNw;', 'varying vec3 vNw;'); f = swap(f, 'vec3 N = vNw,', 'vec3 N = normalize(vNw),'); f = swap(f, 'vec3 n_ = vNw * faceDirection', 'vec3 n_ = normalize(vNw) * faceDirection');
    f = swap(f, 'else if (kind == 10)', /* glsl */`else if (kind == 43) { // carved limestone: grain, soot where rain does not reach, washed edges
        float ao_ = vC.a / 255., vg = vU.z; vec3 st_ = TX(8., 1.7); st_ = mix(vec3(dot(st_, vec3(.3, .55, .15))), st_, .2) * vec3(1.02, 1.005, .985); float soot = smoothstep(.42, .86, fbm(vec2(u.x * 1.7 + vWp.x * .11, u.y * .5 + vWp.z * .11)) + .22 * clamp(-N.y, 0., 1.)), run_ = smoothstep(.45, .8, vn(vec2(u.x * 7.5, u.y * .5 + 3.)));
        gCol = st_ * vC.rgb * 1.42 * (.9 + .2 * grime); gCol *= mix(vec3(1.), vec3(.69, .665, .62), soot * .55 + run_ * .14 * (1. - abs(N.y))); gCol *= mix(1., .86, smoothstep(.6, 1., N.y)); gCol *= mix(.62, 1., ao_) * mix(.72, 1., smoothstep(-.1, .7, vg)); nn = (NX(8., 1.7).rg * 2. - 1.) * near * .55; gRough = .82; gAO = mix(.5, 1., ao_) * mix(.7, 1., smoothstep(0., 1.6, vg)) * mix(.72, 1., smoothstep(-.9, -.2, N.y)); }
      else if (kind == 41) { gCol = vC.rgb * (.84 + .22 * grime); gRough = .5; gAO = .85; }
      else if (kind == 42) { gCol = vC.rgb * (.7 + .5 * grime); gRough = .46; gMetal = .55; }
      else if (kind == 44) { gCol = vC.rgb; gRough = .3; gMetal = .85; }
      else if (kind == 10)`);
    f = swap(f, 'if (iv_ > .95)', 'if (false)'); // no ivy on the well-known buildings
    f = swap(f, 'gN = normalize(vec3(nn, 1.));', `gN = normalize(vec3(nn, 1.)); if (kind != 3 && kind != 4 && gRough > .1) { float up_ = clamp(.62 - N.y * .5, .25, 1.) * (.5 + .5 * exp(-max(vU.z, 0.) * .07)) * smoothstep(-.4, 1.4, vU.z); gGlow += gCol * vec3(1., .70, .40) * uNight * .34 * up_ * step(vU.z, 80.); }`); s.fragmentShader = f;
  }; m.customProgramCacheKey = () => 'wfamous'; return m;
}
export class Famous {
  constructor(world, scene, tex, force = false) {
    this.w = world; this.scene = scene; this.mat = famousMaterial(tex); this.jobs = 0; this.done = []; this.ms = {}; this.worker = new Worker(new URL('./famous.worker.js', import.meta.url), { type: 'module' });
    this.worker.onmessage = ({ data }) => { this.jobs--; if (data.err) return console.error('famous', data.id, data.err); this.done.push(data); }; this.worker.onerror = (e) => { console.error('famous worker', e.message); this.jobs = 0; };
    const made = new Set(world.base.famous ?? []); // the world lists the ids whose houses it left out; without that the generated house still stands there
    this.list = FAMOUS.filter((f) => force || made.has(f.id)).map((f) => ({ f, id: f.id, x: f.at.x + (f.mid?.[0] ?? 0), z: f.at.z + (f.mid?.[1] ?? 0), r: f.r, y: world.height(f.at.x, f.at.z), near: null, far: null, askN: false, askF: false }));
  }
  ask(o, far) { const R = o.r + 15, step = 2.5, n = Math.ceil(2 * R / step) + 1, x0 = o.x - o.f.at.x - R, z0 = o.z - o.f.at.z - R, h = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = this.w.height(o.f.at.x + x0 + i * step, o.f.at.z + z0 + j * step) - o.y; this.jobs++; o[far ? 'askF' : 'askN'] = true; this.worker.postMessage({ id: o.id, far, at: [o.f.at.x, o.f.at.z], ground: { h, x0, z0, n, step } }, [h.buffer]); }
  mesh(o, d) { const g = new THREE.BufferGeometry(), A = (k, a, n, norm) => g.setAttribute(k, new THREE.BufferAttribute(a, n, norm)); A('position', d.p, 3); A('normal', d.n, 4, true); A('aA', d.a, 4); A('aC', d.c, 4); A('aS', d.s, 4); g.setIndex(new THREE.BufferAttribute(d.i, 1)); const b = d.box; g.boundingBox = new THREE.Box3(new THREE.Vector3(b[0], b[1], b[2]), new THREE.Vector3(b[3], b[4], b[5])); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere()); const m = new THREE.Mesh(g, this.mat); m.position.set(o.f.at.x, o.y, o.f.at.z); m.castShadow = m.receiveShadow = true; m.layers.enable(LAYER); m.updateMatrixWorld(); m.matrixAutoUpdate = false; this.scene.add(m); return m; }
  /** Once a frame: at most one new building goes to the scene. Near stage within `near` metres of its walls. */
  update(x, z, near = 125) {
    const got = this.done.shift(); if (got) { const o = this.list.find((q) => q.id === got.id); o[got.far ? 'far' : 'near'] = this.mesh(o, got.d); if (got.far) this.w.addShape(o.id, got.d.p, got.d.i, o.f.at.x, o.y, o.f.at.z); this.ms[got.id + (got.far ? ' far' : '')] = [got.d.i.length / 3, Math.round(got.d.ms)]; }
    let want = null, best = 1e9; for (const o of this.list) { const d = Math.max(0, Math.hypot(o.x - x, o.z - z) - o.r), on = o.near && d < near + (o.near.visible ? 20 : 0); if (o.near) { o.near.visible = on; if (d > 420) { this.scene.remove(o.near); o.near.geometry.dispose(); o.near = null; o.askN = false; } } if (o.far) { o.far.visible = !on; o.far.castShadow = d < 320; } if (!o.askF && d - 1e3 < best) { best = d - 1e3; want = [o, true]; } if (!o.askN && d < near + 45 && d - 2e3 < best) { best = d - 2e3; want = [o, false]; } } if (want && this.jobs < 2) this.ask(...want);
  }
  /** Still waiting for something that would be seen now? */
  busy(x, z) { return this.jobs > 0 || this.done.length > 0 || this.list.some((o) => !o.askF || (!o.askN && Math.hypot(o.x - x, o.z - z) - o.r < 170)); }
}
