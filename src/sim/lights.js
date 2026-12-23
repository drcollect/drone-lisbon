// Traffic lights: which one shows what, and what a driver sees ahead. Positions come from the real map (pipeline/signals.py).
import CENTRE from './signals.js'; import BELEM from './signals_belem.js'; import { PL } from '../place.js'; const data = PL.id === 'belem' ? BELEM : CENTRE;
/** One turn: the main street, then the street across it. Without a street across, the second part is for people on foot. */
const TWO = [15, 3, 2, 9, 3, 2], ONE = [19, 3, 11], CELL = 30, key = (i, j) => i * 4096 + j, sum = (a) => a.reduce((x, y) => x + y, 0);
export const LIGHTS = data.stops.map(([x, z, h, j, axis, px, pz], i) => ({ i, x, z, h, fx: Math.sin(h), fz: -Math.cos(h), j, axis, px, pz, two: data.two.includes(j) }));
const grid = new Map(); for (const l of LIGHTS) { const k = key(Math.floor(l.x / CELL), Math.floor(l.z / CELL)); grid.has(k) ? grid.get(k).push(l) : grid.set(k, [l]); }
/** 0 green, 1 yellow, 2 red, at t seconds */
export function shows(l, t) { const P = l.two ? TWO : ONE; let u = (t + l.j * 7.3) % sum(P); if (!l.two) return u < P[0] ? 0 : u < P[0] + P[1] ? 1 : 2; if (l.axis) u -= P[0] + P[1] + P[2]; const g = l.axis ? P[3] : P[0], y = l.axis ? P[4] : P[1]; return u < 0 ? 2 : u < g ? 0 : u < g + y ? 1 : 2; }
/** Metres from a driver's front to the line where he has to stop now, or 1e9. */
export function red(x, z, fx, fz, nose, v, t, brake = 3) {
  let best = 1e9; const a = Math.floor(x / CELL), b = Math.floor(z / CELL); for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) for (const l of grid.get(key(i, j)) ?? []) {
    if (l.fx * fx + l.fz * fz < .8) continue; const dx = l.x - x, dz = l.z - z, D = dx * l.fx + dz * l.fz - nose; if (D < -.6 || D > 28 || D > best || Math.abs(dx * l.fz - dz * l.fx) > 4.5) continue;
    const s = shows(l, t); if (s === 0 || (s === 1 && D < v * v / (2 * brake))) continue; best = Math.max(0, D); } return best;
}
