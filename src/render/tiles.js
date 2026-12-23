// Streams the city around the drone: nearest tiles first, unpacked in workers, at most one tile turned into meshes per frame.
import { PL } from '../place.js'; import * as THREE from 'three'; import { LAYER } from './street_light.js';
export class Unpacker {
  constructor(n = 3) { this.w = Array.from({ length: n }, () => { const w = new Worker(new URL('./unpack.worker.js', import.meta.url), { type: 'module' }); w.busy = 0; w.onmessage = ({ data }) => { w.busy--; const j = this.jobs.get(data.id); this.jobs.delete(data.id); data.err ? j.no(new Error(data.err)) : j.ok(data.d); }; return w; }); this.jobs = new Map(); this.n = 0; }
  open = (name) => new Promise((ok, no) => { const id = this.n++, w = this.w.reduce((a, b) => (b.busy < a.busy ? b : a)); w.busy++; this.jobs.set(id, { ok, no }); w.postMessage({ id, url: new URL(PL.dir + name, document.baseURI).href }); });
}
function geo(b, pre, extra) {
  const p = b[pre + 'p']; if (!p) return null; const g = new THREE.BufferGeometry(), ib = new THREE.InterleavedBuffer(p, 4); g.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0)); g.setAttribute('aCls', new THREE.InterleavedBufferAttribute(ib, 1, 3)); g.setAttribute('normal', new THREE.BufferAttribute(b[pre + 'n'], 4, true)); g.setIndex(new THREE.BufferAttribute(b[pre + 'i'], 1));
  if (extra) { g.setAttribute('aA', new THREE.BufferAttribute(b.ba, 4)); g.setAttribute('aC', new THREE.BufferAttribute(b.bc, 4)); g.setAttribute('aS', new THREE.BufferAttribute(b.bs, 4)); }
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < p.length; i += 4) { const x = p[i], y = p[i + 1], z = p[i + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  g.boundingBox = new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1)); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere()); return g;
}
export class Tiles {
  constructor(world, scene, mats, { range = 3000, casts = 320 } = {}) { this.w = world; this.scene = scene; this.m = mats; this.range = range; this.casts = casts; this.live = new Map(); this.queue = []; this.busy = 0; this.version = 0; this.list = world.base.tiles.map(([i, j, b]) => ({ k: i + '_' + j, x: (i + .5) * 250, z: (j + .5) * 250, b })); this.t = 0; }
  near(x, z, r) { return this.list.filter((t) => Math.hypot(t.x - x, t.z - z) < r + 177); }
  /** Share of the tiles within r metres that stand ready. */
  ready(x, z, r) { const n = this.near(x, z, r); return n.length ? n.filter((t) => this.live.has(t.k)).length / n.length : 1; }
  update(x, z, dt, burst = 1) {
    for (let n = 0; n < burst && this.queue.length; n++) this.build(this.queue.shift()); this.t -= dt; if (this.t > 0) return; this.t = .12;
    const d = (t) => Math.hypot(t.x - x, t.z - z); const want = this.list.filter((t) => !t.on && d(t) < this.range).sort((a, b) => d(a) - d(b));
    while (this.busy < 6 && want.length) { const t = want.shift(); t.on = true; this.busy++; this.w.tile(t.k).then((data) => { this.busy--; this.queue.push([t, data]); }, (e) => { this.busy--; t.on = false; t.fail = (t.fail ?? 0) + 1; if (t.fail > 3) t.on = true; console.warn(e); }); }
    for (const t of this.live.values()) { const q = d(t); if (t.d) t.d.visible = q < 480; if (t.o) t.o.visible = q < 380; if (t.bm) t.bm.castShadow = q < this.casts + 177; if (q > this.range + 500) this.drop(t); }
  }
  build([t, data]) {
    const b = data.buf, g = new THREE.Group(); g.position.set(data.cx, 0, data.cz); g.scale.setScalar(.01); g.matrixAutoUpdate = false; g.updateMatrix(); t.g = g; const add = (q, m, f) => { if (!q) return null; const o = new THREE.Mesh(q, m); o.matrixAutoUpdate = false; f?.(o); g.add(o); return o; };
    add(geo(b, 'g'), this.m.ground, (o) => { o.receiveShadow = true; o.layers.enable(LAYER); }); t.bm = add(geo(b, 'b', true), this.m.building, (o) => { o.castShadow = o.receiveShadow = true; o.layers.enable(LAYER); }); t.o = add(geo(b, 'o'), this.m.shade, (o) => { o.renderOrder = 1; }); t.d = add(geo(b, 'd'), this.m.decal, (o) => { o.receiveShadow = true; o.renderOrder = 2; });
    this.scene.add(g); g.updateMatrixWorld(true); this.live.set(t.k, t); t.data = data; for (const k of ['gp', 'gn', 'gi', 'dp', 'dn', 'di', 'op', 'on', 'oi', 'bn', 'ba', 'bc', 'bs']) delete b[k]; this.version++;
  }
  drop(t) { this.scene.remove(t.g); t.g.traverse((o) => o.geometry?.dispose()); this.live.delete(t.k); t.on = false; this.w.tiles.delete(t.k); this.version++; }
}
