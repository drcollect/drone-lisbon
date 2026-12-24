// Where a link lets the flight begin: ?at=38.7107,-9.1370 (as maps on the web show it) or ?at=Rua Augusta, a sight, a square or a part of town; ?at=random picks a street.
// Accents, capitals, house numbers and small typing mistakes do not matter. No three.js here, tools/at.mjs runs the same code in Node.
import { toLocal } from './geo.js';
const SHORT = { r: 'rua', av: 'avenida', avda: 'avenida', pc: 'praca', pca: 'praca', lg: 'largo', tv: 'travessa', trav: 'travessa', cc: 'calcada', calc: 'calcada', bc: 'beco', esc: 'escadinhas', s: 'sao', sto: 'santo', sta: 'santa', d: 'dom', dr: 'doutor', eng: 'engenheiro', gen: 'general' };
const KIND = new Set(['rua', 'avenida', 'praca', 'largo', 'travessa', 'calcada', 'beco', 'escadinhas', 'de', 'da', 'do', 'das', 'dos', 'e', 'a', 'o', 'the', 'street', 'square', 'lisboa', 'lisbon', 'portugal']);
/** Plain words: 'R. Augusta' becomes 'rua augusta'. */
export const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’'`´]/g, ' ').split(/[^a-z0-9]+/).filter(Boolean).map((q) => SHORT[q] ?? q).join(' ');
/** Without what follows the street in an address: 'rua augusta 100 1100 053 lisboa' becomes 'rua augusta'. */
const short = (s) => { const w = s.split(' '); while (w.length > 1 && /^(\d+[a-z]?|lisboa|lisbon|portugal)$/.test(w[w.length - 1])) w.pop(); return w.join(' '); };
const core = (s) => { const w = s.split(' ').filter((q) => !KIND.has(q)); return w.length ? w.join(' ') : s; };
/** Letters to change, add or leave out until a is b; gives up beyond m. */
function typos(a, b, m) { if (Math.abs(a.length - b.length) > m) return 99; let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const q = [i]; let low = i; for (let j = 1; j <= b.length; j++) { q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); low = Math.min(low, q[j]); } if (low > m) return 99; p = q; } return p[b.length]; }
/** Two numbers in a text, as [lat, lon]; null if it is a name. The order does not matter near Lisbon, and neither does a forgotten minus sign. */
export function latLon(s) {
  const m = /^\s*[@(]?\s*([-−]?\d{1,3}(?:\.\d+)?)\s*°?\s*([NS]?)\s*[,;\s]\s*([-−]?\d{1,3}(?:\.\d+)?)\s*°?\s*([EWO]?)\s*\)?\s*(?:,.*)?$/i.exec(s); if (!m) return null; let a = +m[1].replace('−', '-'), b = +m[3].replace('−', '-'); if (Math.abs(a) < 12 && b > 36 && b < 43) [a, b] = [b, a]; if (a > 36 && a < 43 && b > 6 && b < 12) b = -b; return [a, b];
}
/** The best entry for a name out of [{ name, … }], or null. Earlier ones win when two fit equally well. */
export function match(name, list) {
  const full = plain(name), q = short(full), c = core(q); if (!q) return null; let best = null; const words = c.split(' ');
  for (const e of list) {
    const n = (e.plain ??= plain(e.name)), k = (e.core ??= core(n)); let v = n === full ? 0 : n === q ? .5 : k === c ? 1 : 99;
    if (v === 99) { const W = n.split(' '); if (c.length > 2 && words.every((x, i) => (i === words.length - 1 ? W.some((y) => y.startsWith(x)) : W.includes(x)))) v = 2 + Math.min(.9, (n.length - q.length) / 100); else if (c.length > 4) { const m = c.length > 9 ? 2 : 1, d = Math.min(typos(q, n, m), typos(c, k, m) + .1); if (d <= m + .1) v = 3 + d; } }
    if (v < 99 && (!best || v < best[0])) best = [v, e];
  }
  return best?.[1] ?? null;
}
/** Reads the link. boxes: { place: [x0, z0, x1, z1] } of the maps; want: the place the link names, or ''; names: loads streets.js.
 *  → { place, x, z, name?, yaw?, up? } | { lost: what was asked for, far?: true } | null when the link says nothing about it. */
export async function startAt(arg, boxes, want, names, rnd = Math.random) {
  const lat = arg.get('lat'), lon = arg.get('lon') ?? arg.get('lng') ?? arg.get('long'), s = (lat && lon ? `${lat},${lon}` : arg.get('at') ?? arg.get('street') ?? '').trim().slice(0, 80); if (!s) return null; const p = latLon(s);
  if (p) { const { x, z } = toLocal(p[1], p[0]), k = Object.keys(boxes).find((k) => { const [a, b, c, d] = boxes[k]; return x > a && z > b && x < c && z < d; }); return k === undefined ? { lost: s, far: true } : { place: k, x, z }; }
  let L; try { L = (await names()).STARTS; } catch { return { lost: s }; } const order = Object.keys(L).sort((a, b) => (b === want) - (a === want)), all = order.flatMap((place) => L[place].map(([name, x, z, yaw, up]) => ({ place, name, x, z, yaw, up }))), e = /^(random|any|surprise)$/i.test(s) ? all.filter((q) => !arg.has('place') || q.place === want)[Math.floor(rnd() * all.filter((q) => !arg.has('place') || q.place === want).length)] : match(s, all); return e ? { place: e.place, x: e.x, z: e.z, name: e.name, yaw: e.yaw, up: e.up } : { lost: s };
}
