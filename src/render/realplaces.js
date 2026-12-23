// Puts the real trees and props (realprops.js) where props.js used to put its simple models, and adds menu boards, plants, flower boxes and rubbish.
// props.js calls loadPlaces once; from then on props.real answers for the tree kinds, café tables and bins it covers.
import { loadRealProps, FADE } from './realprops.js'; import { rng } from '../util.js';
const MOVE = 14, NEAR = 32, WALL = 255; // props.js refills after 14 m, so every ring is that much wider than what the eye may see change
const seedOf = (x, z, k = 0) => (Math.abs(Math.round(x * 10) * 7349 + Math.round(z * 10) * 3571 + k * 9176) | 0) + 1, WALK = (s) => s === 0 || s === 11 || s === 12;

/** Starts loading with the first picture (that is when the renderer is at hand). */
export function loadPlaces(props, Pool) {
  const h = props.halo; h.onBeforeRender = (renderer) => { h.onBeforeRender = () => {}; loadRealProps(renderer).then((R) => { props.real = new RealPlaces(props, R, Pool); props.ver = -1; }).catch((e) => console.warn('real props:', e.message)); };
}
export class RealPlaces {
  constructor(props, R, Pool) {
    const q = Math.min(1, props.q), s = props.scene, L = props.pools; this.p = props; this.R = R; this.t = {}; this.o = {};
    for (const k of Object.keys(R.trees)) { const T = R.trees[k], two = (l, cap, cast) => [0, 1].map((v) => { const m = T[l][v], o = new Pool(s, [[m.wood.geometry, m.wood.material, cast], [m.leaf.geometry, m.leaf.material, cast]], cap); if (cast) { o.m[0].customDepthMaterial = m.wood.depth; o.m[1].customDepthMaterial = m.leaf.depth; } return o; });
      this.t[k] = { near: two('near', 70, false), mid: two('mid', 150, true), far: [0, 1].map((v) => { const m = T.far[v], o = new Pool(s, [[m.geometry, m.material, true]], 1000); o.m[0].customDepthMaterial = m.depth; return o; }) };
      const old = props.trees[k]; if (old) for (const o of [...old.near, old.low]) { o.n = 0; o.end(); } }
    const cap = { cafeSet: [40, 110], cafeTable: [40, 160], cafeTable2: [40, 160], bin: [16, 90], windowbox: [90, 320], bag: [16, 90], crate: [12, 60], bottles: [12, 0], menu: [14, 50], menu2: [14, 50], planter: [14, 50], plant1: [20, 60], plant2: [20, 60], plant3: [20, 60], plant4: [24, 60] };
    for (const [k, [a, b]] of Object.entries(cap)) { const e = R[k], m = (l, n, cast) => n && new Pool(s, [[e[l].geometry, e[l].material, cast]], n); this.o[k] = { near: m('near', a, true), far: m('far', b, k !== 'windowbox') }; }
    for (const k of ['table', 'set', 'bin']) { L[k].n = 0; L[k].end(); } this.q = q;
  }
  has(kind) { return kind in this.t; }
  begin(...k) { for (const n of k) for (const o of Object.values(this.o[n])) if (o) o.n = 0; } end(...k) { for (const n of k) for (const o of Object.values(this.o[n])) if (o) o.end(); }
  put(k, d2, x, y, z, ry, s = 1) { const o = this.o[k], n = o.near; if (d2 < NEAR * NEAR && n.n < n.cap) n.add(x, y, z, ry, s); else if (o.far) o.far.add(x, y, z, ry, s); }
  // ---------------------------------------------------------------------------------------- trees
  trees(kind, list) { const T = this.t[kind], P = this.p, a = (FADE.near[1] + MOVE + 1) ** 2, b = (FADE.mid[1] + MOVE) ** 2, c = (FADE.mid[0] - MOVE - 1) ** 2, all = [...T.near, ...T.mid, ...T.far]; for (const o of all) o.n = 0; list((p, d2) => { const y = P.w.height(p[0], p[1]), v = (p[4] * 10 | 0) % 2, put = (o) => o.add(p[0], y, p[1], p[4], p[3]); if (d2 < a) put(T.near[v]); if (d2 < b) put(T.mid[v]); if (d2 > c) put(T.far[v]); }); for (const o of all) o.end(); }
  // ---------------------------------------------------------------------------------------- cafés: tables, menu boards, pots
  cafeBegin() { this.begin('cafeSet', 'cafeTable', 'cafeTable2', 'menu', 'menu2', 'planter', 'plant1', 'plant2', 'plant3', 'plant4'); this.tab = []; }
  /** One table of the world. big = four seats and a parasol. Chairs of one café look alike. */
  cafe(p, y, big, d2) { const white = seedOf(Math.round(p[0] / 18), Math.round(p[1] / 18), 3) % 5 < 2; this.put(big ? 'cafeSet' : white ? 'cafeTable2' : 'cafeTable', d2, p[0], y, p[1], p[2]); this.tab.push([p[0], p[1], big ? 2.1 : 1.8, d2, p[2]]); }
  free(x, z, r) { const w = this.p.w; if (!WALK(w.surface(x, z)) || w.tram(x, z) < 1.4 + r) return false; for (let i = 0; i < 6; i++) { const a = i * 1.0472; if (!WALK(w.surface(x + Math.cos(a) * r, z + Math.sin(a) * r))) return false; } return true; }
  /** Way from a table to the nearest house wall within 5 m: [direction x, z, distance] */
  toWall(x, z) { const w = this.p.w; for (let d = .8; d < 5; d += .3) for (let i = 0; i < 16; i++) { const a = i * .3927, X = Math.cos(a), Z = Math.sin(a); if (w.surface(x + X * d, z + Z * d) === WALL) return [X, Z, d]; } return null; }
  wall(x, z, r = .95) { const w = this.p.w; let X = 0, Z = 0, n = 0; for (let i = 0; i < 8; i++) { const a = i * .7854; if (w.surface(x + Math.cos(a) * r, z + Math.sin(a) * r) === WALL) { X += Math.cos(a); Z += Math.sin(a); n++; } } return n ? [X, Z] : null; }
  cafeEnd(tables) { // things to go with the tables: each table asks for them by its own random numbers, places near a wall are taken first
    const T = this.tab, want = []; for (const t of T) { if (t[3] > 85 * 85) continue; const r = rng(seedOf(t[0], t[1])), ask = []; if (r() < .34) ask.push([r() < .5 ? 'menu' : 'menu2', .42, 1]); if (r() < .50) ask.push([['plant1', 'plant2', 'plant3', 'plant4'][(r() * 4) | 0], .3, .8 + r() * .2]); if (r() < .13) ask.push(['planter', .72, 1]);
      const W = ask.length ? this.toWall(t[0], t[1]) : null;
      for (const [k, rad, s] of ask) { let best = null, score = -1; for (let i = 0; i < 14; i++) { let x, z; if (W && i < 10) { const o = W[2] - rad - .12, u = (r() < .5 ? -1 : 1) * (.4 + r() * 2.6); x = t[0] + W[0] * o - W[1] * u; z = t[1] + W[1] * o + W[0] * u; } else { const a = r() * 6.2832, d = t[2] + rad * .5 + r() * .5; x = t[0] + Math.cos(a) * d; z = t[1] + Math.sin(a) * d; } if (!this.free(x, z, rad) || T.some((o) => Math.hypot(o[0] - x, o[1] - z) < o[2] + rad * .3)) continue; const w = this.wall(x, z), v = (w ? 2 : 0) + r() * .5; if (v > score) { score = v; best = [k, x, z, w ? Math.atan2(-w[0], -w[1]) + (r() - .5) * .3 : r() * 6.2832, rad, seedOf(x, z, 5), s]; } } if (best) want.push(best); } }
    for (const a of want) { if (want.some((b) => b !== a && Math.hypot(a[1] - b[1], a[2] - b[2]) < (/menu/.test(a[0]) && /menu/.test(b[0]) ? 9 : (a[4] + b[4]) * .95) && b[5] > a[5])) continue; const d2 = (a[1] - this.p.at.x) ** 2 + (a[2] - this.p.at.z) ** 2; this.put(a[0], d2, a[1], this.p.gnd(a[1], a[2]), a[2], a[3], a[6]); if (d2 < 4900) tables?.push([a[1], a[2], a[4] + .15]); }
    this.end('cafeSet', 'cafeTable', 'cafeTable2', 'menu', 'menu2', 'planter', 'plant1', 'plant2', 'plant3', 'plant4'); }
  // ---------------------------------------------------------------------------------------- bins, with a bag or a crate beside some
  bins() { const P = this.p; this.begin('bin', 'bag', 'crate', 'bottles'); P.each((d) => d.props.bin, 130, (p, d2) => { const r = rng(seedOf(p[0], p[1], 9)), k = r(); this.put('bin', d2, p[0], P.gnd(p[0], p[1]), p[1], p[2]); if (k > .6) return; let a = r() * 6.2832; for (let n = k < .2 ? 2 : 1; n > 0; n--) for (let i = 0; i < 6; i++, a += 1.05) { const x = p[0] + Math.cos(a) * .62, z = p[1] + Math.sin(a) * .62; if (!this.free(x, z, .3)) continue; const y = P.gnd(x, z), t = r() * 6.2832; if (k < .42) this.put('bag', d2, x, y, z, t, .85 + r() * .3); else { this.put('crate', d2, x, y, z, t); if (d2 < NEAR * NEAR && this.p.w.tram(x, z) > 2.1) this.put('bottles', d2, x + Math.cos(a + 1.4) * .38, y, z + Math.sin(a + 1.4) * .38, t); } a += 1.05; break; } }); this.end('bin', 'bag', 'crate', 'bottles'); }
  // ---------------------------------------------------------------------------------------- geraniums on balcony rails
  boxes() { const P = this.p; this.begin('windowbox'); for (const t of P.t.live.values()) { const b = t.data.buf.balc; if (!b || Math.abs(t.x - P.at.x) > 220 || Math.abs(t.z - P.at.z) > 220) continue; for (let i = 0; i < b.length; i += 4) { const X = b[i] / 100 + t.data.cx, Z = b[i + 2] / 100 + t.data.cz, d2 = (X - P.at.x) ** 2 + (Z - P.at.z) ** 2; if (d2 > 95 * 95) continue; const h = seedOf(X, Z, b[i + 1]) % 100; if (h > 21) continue; const a = b[i + 3] / 1e4, e = -.56, u = ((h % 3) - 1) * .22; this.put('windowbox', d2, X + Math.sin(a) * e + Math.cos(a) * u, b[i + 1] / 100 + .74, Z + Math.cos(a) * e - Math.sin(a) * u, a, .92); } } this.end('windowbox'); }
}
