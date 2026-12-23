// The street lamps of the whole city after dark, seen from the air: for every lamp a point of light and a warm pool on the ground. Near the drone the real lamps take over (props.js).
import * as THREE from 'three'; import { env } from './env.js'; import { LAMP_POST_LIGHT, LAMP_WALL_LIGHT } from '../models/street.js';
const HAZE = 'float hz(float d) { return exp(-d * .0011); }';
export class CityLights {
  constructor(world, tiles, scene) {
    this.w = world; this.t = tiles; this.scene = scene; this.on = new Map(); const u = { uNight: env.uNight, uCol: env.uLampCol, uEye: env.uEye, uH: { value: 900 } }; this.u = u;
    this.pm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: `uniform float uH; varying float f; ${HAZE} void main() { vec4 p = modelViewMatrix * vec4(position, 1.); float d = length(p.xyz); gl_Position = projectionMatrix * p; gl_PointSize = clamp(uH * 3.4 / d, 2.8, 44.); f = smoothstep(130., 230., d) * hz(d) * mix(1., .55, smoothstep(500., 1800., d)); }`, fragmentShader: 'uniform float uNight; uniform vec3 uCol; varying float f; void main() { float d = length(gl_PointCoord - .5) * 2.; float a = pow(max(1. - d, 0.), 2.4) * .8 + (1. - smoothstep(.1, .34, d)) * 1.5; gl_FragColor = vec4(uCol * a * uNight * f, 1.); }' });
    this.gm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -30, uniforms: u, vertexShader: `uniform vec3 uEye; varying vec2 v; varying float f; ${HAZE} void main() { v = position.xz; vec4 w = instanceMatrix * vec4(position, 1.); float d = distance(uEye, w.xyz); w.y += d * .0012; f = smoothstep(34., 62., d) * hz(d); gl_Position = projectionMatrix * viewMatrix * w; }`, fragmentShader: 'uniform float uNight; uniform vec3 uCol; varying vec2 v; varying float f; void main() { float r = length(v); float a = pow(max(1. - r, 0.), 1.8) * .62; gl_FragColor = vec4(uCol * vec3(1., .86, .66) * a * uNight * f, 1.); }' });
    this.quad = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  }
  /** One tile a frame, and only when it is dark. */
  update() {
    const dark = env.uNight.value > .02; for (const [t, o] of this.on) { if (!this.t.live.has(t.k)) { this.drop(t, o); continue; } o.p.visible = o.g.visible = dark; } if (!dark) return; for (const t of this.t.live.values()) if (!this.on.has(t)) { this.build(t); return; }
  }
  build(t) {
    const w = this.w, l = [], q = []; for (const p of t.data.props?.lamp ?? []) { const y = w.height(p[0], p[1]); l.push(p[0], y + LAMP_POST_LIGHT[1] + .1, p[1]); q.push([p[0], y, p[1], 13]); } for (const p of t.data.props?.lampwall ?? []) { const s = Math.sin(p[2]), c = Math.cos(p[2]), y = w.height(p[0], p[1]), x = p[0] + s * LAMP_WALL_LIGHT[2], z = p[1] + c * LAMP_WALL_LIGHT[2]; l.push(x, y + 4, z); q.push([x + s * -1.5, y, z + c * -1.5, 11]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(l, 3)); const p = new THREE.Points(g, this.pm), m = new THREE.InstancedMesh(this.quad, this.gm, q.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), N = new THREE.Vector3(), U = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), K = new THREE.Vector3(); q.forEach(([x, y, z, r], i) => { const e = 4; N.set(w.height(x - e, z) - w.height(x + e, z), 2 * e, w.height(x, z - e) - w.height(x, z + e)).normalize(); if (N.y < .85) N.copy(U); M.compose(P.set(x, y + .12, z), Q.setFromUnitVectors(U, N), K.set(r, 1, r)); m.setMatrixAt(i, M); });
    p.renderOrder = 6; m.renderOrder = 4; p.matrixAutoUpdate = m.matrixAutoUpdate = false; if (l.length) { g.computeBoundingSphere(); m.computeBoundingSphere(); this.scene.add(p, m); } this.on.set(t, { p, g: m });
  }
  drop(t, o) { this.scene.remove(o.p, o.g); o.p.geometry.dispose(); o.g.dispose(); this.on.delete(t); }
}
