// Small moving things of the Christmas mode: falling snow, puffs of snow and smoke, sparks. And the light bulbs, which are all points of light.
import * as THREE from 'three'; import { env } from '../render/env.js';
const HAZE = 'float hz(float d) { return exp(-d * .0010); }';
/** Bulbs: position, colour, and [phase, size in metres] for each. Shine after dark, glimmer by day. */
export const bulbMat = (() => { let m; return () => (m ??= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: env.uTime, uNight: env.uNight, uOn: { value: 1 }, uH: { value: 900 } },
  vertexShader: `attribute vec3 color; attribute vec2 aB; uniform float uTime, uH, uNight, uOn; varying vec3 vC; ${HAZE} void main() { vec4 p = modelViewMatrix * vec4(position, 1.); float d = length(p.xyz), s = uH * aB.y * 3.2 / d; gl_Position = projectionMatrix * p; gl_PointSize = clamp(s, 2.2, 64.); vC = color * uOn * hz(d) * (.80 + .35 * sin(uTime * (1.4 + aB.x) + aB.x * 40.)) * mix(.55, 1.5, uNight) * min(1., .35 + s * .22); }`,
  fragmentShader: 'varying vec3 vC; void main() { float d = length(gl_PointCoord - .5) * 2.; float a = pow(max(1. - d, 0.), 2.6) * .7 + (1. - smoothstep(.16, .42, d)) * 1.9; gl_FragColor = vec4(vC * a, 1.); }' })); })();
/** list: [x, y, z, colour, size]… → points of light. */
export function bulbs(list) {
  const n = list.length, p = new Float32Array(n * 3), c = new Float32Array(n * 3), b = new Float32Array(n * 2), C = new THREE.Color(), g = new THREE.BufferGeometry(); list.forEach(([x, y, z, col, s = .12], i) => { p.set([x, y, z], i * 3); C.set(col); c.set([C.r, C.g, C.b], i * 3); b.set([(i * .618034) % 1, s], i * 2); });
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aB', new THREE.BufferAttribute(b, 2)); if (n) g.computeBoundingSphere(); const o = new THREE.Points(g, bulbMat()); o.renderOrder = 6; return o;
}
/** Snow in the air around the eye. */
export class Flakes {
  constructor(scene, n) {
    const p = new Float32Array(n * 3), s = new Float32Array(n); for (let i = 0; i < n; i++) { p.set([Math.random(), Math.random(), Math.random()], i * 3); s[i] = Math.random(); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 1));
    this.o = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: env.uTime, uEye: env.uEye, uSnow: env.uSnow, uFogCol2: env.uFogCol2, uNight: env.uNight, uH: { value: 900 } },
      vertexShader: 'attribute float aS; uniform float uTime, uH; uniform vec3 uEye; varying float vA; void main() { vec3 B = vec3(58., 36., 58.), v = vec3(1.1, -1.5 - 1.1 * aS, .5), q = position * B + v * uTime + vec3(sin(uTime * .9 + aS * 40.), 0., cos(uTime * .7 + aS * 60.)) * .8, p = mod(q - uEye, B) - B * .5; float r = length(p); vA = smoothstep(.7, 2.4, r) * (1. - smoothstep(20., 28., r)); vec4 m = viewMatrix * vec4(p + uEye, 1.); gl_Position = projectionMatrix * m; gl_PointSize = clamp(uH * (.05 + .05 * aS) / r, 1.4, 26.); }',
      fragmentShader: 'uniform vec3 uFogCol2; uniform float uSnow, uNight; varying float vA; void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(uFogCol2 * 1.1 + mix(.35, .22, uNight), vA * uSnow * .85 * (1. - smoothstep(.35, 1., d))); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); this.o.frustumCulled = false; this.o.renderOrder = 7; this.o.visible = false; scene.add(this.o);
  }
}
/** Particles worked out one by one: puffs (soft, solid colour) or sparks (light). */
export class Bits {
  constructor(scene, n = 500, glow = false) {
    this.n = n; this.i = 0; this.l = Array.from({ length: n }, () => ({ t: 1, T: 1 })); this.p = new Float32Array(n * 3).fill(-999); this.c = new Float32Array(n * 4); this.s = new Float32Array(n); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('aC', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('aS', new THREE.BufferAttribute(this.s, 1)); this.C = new THREE.Color();
    this.o = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uH: { value: 900 } }, vertexShader: `attribute vec4 aC; attribute float aS; uniform float uH; varying vec4 vC; void main() { vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; gl_PointSize = clamp(uH * aS / max(-m.z, .3), ${glow ? '2.' : '0.'}, 420.); vC = aC; }`,
      fragmentShader: glow ? 'varying vec4 vC; void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC.rgb * vC.a * (pow(max(1. - d, 0.), 2.) + (1. - smoothstep(.1, .35, d)) * 2.), 1.); }' : 'varying vec4 vC; void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC.rgb, vC.a * pow(max(1. - d, 0.), 1.3)); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); this.o.frustumCulled = false; this.o.renderOrder = 8; scene.add(this.o);
  }
  /** at x, y, z with a speed; T seconds; size s growing by grow a second; fall: m/s²; drag. */
  add(x, y, z, vx, vy, vz, col, { T = 1.2, s = .5, grow = 0, fall = 0, drag = 1, a = 1 } = {}) { const q = this.l[(this.i = (this.i + 1) % this.n)]; this.C.set(col); Object.assign(q, { x, y, z, vx, vy, vz, t: 0, T, s, grow, fall, drag, a, r: this.C.r, g: this.C.g, b: this.C.b }); }
  /** A cloud thrown outwards. */
  burst(x, y, z, n, v, col, o = {}) { for (let k = 0; k < n; k++) { const a = Math.random() * 6.283, u = (o.flat ?? 0) + (1 - (o.flat ?? 0)) * (Math.random() * 2 - 1), c = Math.sqrt(Math.max(0, 1 - u * u * (o.flat ? .1 : 1))), q = v * (.55 + .6 * Math.random()); this.add(x + Math.cos(a) * (o.r ?? 0), y, z + Math.sin(a) * (o.r ?? 0), Math.cos(a) * c * q, (o.up ?? 0) * Math.random() + u * q * (o.flat ? .2 : 1), Math.sin(a) * c * q, Array.isArray(col) ? col[k % col.length] : col, { ...o, T: (o.T ?? 1.2) * (.7 + .6 * Math.random()), s: (o.s ?? .5) * (.6 + .8 * Math.random()) }); } }
  update(dt) {
    let any = false; this.l.forEach((q, i) => { if (q.t >= q.T) { if (this.s[i]) { this.s[i] = 0; this.p[i * 3 + 1] = -999; any = true; } return; } any = true; q.t += dt; const d = Math.exp(-q.drag * dt); q.vx *= d; q.vz *= d; q.vy = q.vy * d - q.fall * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const k = q.t / q.T; this.s[i] = q.s + q.grow * q.t; this.p[i * 3] = q.x; this.p[i * 3 + 1] = q.y; this.p[i * 3 + 2] = q.z; this.c[i * 4] = q.r; this.c[i * 4 + 1] = q.g; this.c[i * 4 + 2] = q.b; this.c[i * 4 + 3] = q.a * Math.min(1, k * 9) * Math.max(0, 1 - k) ** 1.2; });
    this.o.visible = any; if (any) for (const a of ['position', 'aC', 'aS']) this.o.geometry.attributes[a].needsUpdate = true;
  }
}
