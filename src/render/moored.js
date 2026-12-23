// The two docks of Belém: pontoons and boats that lie there with their sails down, rocking a little.
import * as THREE from 'three'; import { env, propMat } from './env.js'; import { Pool } from './props.js'; import { sailboat } from '../models/vehicles.js'; import { box, merge } from '../models/kit.js'; import { LAYER } from './street_light.js'; import D from '../models/belem/moored.js';
export class Moored {
  constructor(scene) {
    const g = []; for (const [a, b, c, d] of D.decks) { const n = Math.hypot(c - a, d - b), q = box(1.9, .34, n + .8, '#9c958a', 0, 0, 0); q.rotateY(Math.atan2(c - a, d - b)); q.translate((a + c) / 2, .3, (b + d) / 2); g.push(q); for (let s = 4; s < n; s += 12) { const p = box(.32, 3.4, .32, '#5d6468', 0, 0, 0); p.translate(a + (c - a) * s / n, .2, b + (d - b) * s / n); g.push(p); } }
    const m = new THREE.Mesh(merge(g), propMat({}, null, 'prop')); m.castShadow = m.receiveShadow = true; m.layers.enable(LAYER); m.matrixAutoUpdate = false; scene.add(m);
    this.pool = new Pool(scene, [[sailboat(), propMat({}, null, 'prop')]], D.boats.length, { shadow: false }); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.t = -1;
  }
  /** Only boats within 700 m are drawn. */
  update(X, Z) { const T = env.uTime.value; if (T - this.t < .03) return; this.t = T; this.pool.n = 0; for (const [i, [x, z, h, k]] of D.boats.entries()) { if (Math.abs(x - X) > 700 || Math.abs(z - Z) > 700) continue; this.pool.add(x, Math.sin(T * .8 + i * 1.7) * .035, z, -h, k); } this.pool.end(); }
}
