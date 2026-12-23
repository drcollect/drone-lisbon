// The whole solid world in Node, for the robot tests: tiles, landmarks and well-known buildings, exactly as the game makes them solid.
import fs from 'node:fs'; import path from 'node:path'; import RAPIER from '@dimforge/rapier3d-compat'; import { World } from '../src/sim/world.js'; import { LANDMARKS } from '../src/models/here.js'; import { FAMOUS } from '../src/models/famous.js'; import { B } from '../src/models/famous/kit.js'; import { BUILD } from '../src/models/famous/all.js';
export const ROOT = path.resolve(import.meta.dirname, '..'), BELEM = process.env.PLACE === 'belem';
export async function solidWorld() {
  await RAPIER.init(); const w = new World(async (n) => new Uint8Array(fs.readFileSync(`${ROOT}/public/world${BELEM ? '_belem' : ''}/${n}`)), RAPIER); w.only = ['ras', 'bp', 'bi']; await w.init(); w.addLandmarks(LANDMARKS); for (const k of w.index) await w.tile(k);
  for (const l of LANDMARKS) if (l.make && !l.far) { const g = l.make(); w.addShape(l.id, g.attributes.position.array, g.index?.array, l.at.x, w.height(l.at.x, l.at.z) + (l.id === 'castelo' ? 0 : .08), l.at.z); }
  const made = new Set(w.base.famous ?? []); for (const f of FAMOUS) if (made.has(f.id)) { const y = w.height(f.at.x, f.at.z), b = new B({ far: true, at: [f.at.x, f.at.z], ground: (x, z) => w.height(f.at.x + x, f.at.z + z) - y }); BUILD[f.id](b); const d = b.done(); w.addShape(f.id, d.p, d.i, f.at.x, y, f.at.z); } return w;
}
/** The sights one can fly to: [{ id, name, x, z, mx, mz, size }]. */
export const sights = (w) => { const made = new Set(w.base.famous ?? []); return LANDMARKS.filter((l) => !l.far && (l.make || made.has(l.id))).map((l) => ({ id: l.id, name: l.name, x: l.at.x, z: l.at.z, mx: l.at.x + (l.mid?.[0] ?? 0), mz: l.at.z + (l.mid?.[1] ?? 0), size: Math.min(70, Math.max(4, l.r ?? Math.max(4, ...l.colliders.map((c) => Math.hypot(c.x, c.z) + Math.max(c.hx, c.hz))))) })); };
