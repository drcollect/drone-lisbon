// The posts of the traffic lights and their burning lamps.
import * as THREE from 'three'; import { Pool } from './props.js'; import { wire } from './env.js'; import { LIGHTS, shows } from '../sim/lights.js'; import * as S from '../models/street.js';
const LAMP = [[2.70, '#1dff86'], [2.985, '#ffb000'], [3.27, '#ff2a14']];
export class Signals {
  constructor(world, scene, mat) {
    this.w = world; this.t = 0; this.k = 9; this.posts = new Pool(scene, [[S.trafficLight(), mat]], 70); const g = new THREE.CircleGeometry(.092, 14).rotateY(Math.PI);
    this.lamps = new Pool(scene, [[g, wire(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1 }), (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * (1.9 + uNight * 1.1); diffuseColor.rgb *= .05;'); }, 'signal'), false]], 150, { color: true, shadow: false, receive: false });
  }
  update(dt, x, z) {
    this.t += dt; if ((this.k += dt) < .2) return; this.k = 0; const P = this.posts, L = this.lamps; P.n = L.n = 0;
    for (const l of LIGHTS) { const d = Math.hypot(l.px - x, l.pz - z); if (d > 260) continue; const y = this.w.height(l.px, l.pz); if (d < 180) P.add(l.px, y, l.pz, Math.PI - l.h); // the model looks to -z, the lamps look at whoever comes
      const [h, c] = LAMP[shows(l, this.t)], k = 1 + Math.min(1.1, Math.max(0, d - 18) / 60), bx = Math.sin(l.h), bz = -Math.cos(l.h); L.add(l.px - bx * .226, y + h, l.pz - bz * .226, Math.PI - l.h, k, k, 1, c); } P.end(); L.end();
  }
}
