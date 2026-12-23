// Kinds of Lisbon houses and where their windows and doors sit. One rule in two languages: JS for the world builder and the frames near the rider, GLSL for the wall shader. Change both together.
// Kinds: 0 plain, 1 cottage, 2 Pombaline block, 3 tiled 19th-century front, 4 early 1900s, 5 Estado Novo and later, 6 empty house. Who gets which: pipeline/houses.py.
const U = (n) => n >>> 0;
/** The same random numbers as the wall shader (hs). */
export function hs(a, b, c) { let h = U(Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 2246822519)); h = U(Math.imul(h ^ (h >>> 13), 1274126177)); h = U(h ^ (h >>> 16)); return [(h & 1023) / 1023, ((h >>> 10) & 1023) / 1023, ((h >>> 20) & 1023) / 1023]; }
export const GF = [4, 3, 4.3, 4, 4, 3.7, 4], FH = [3.1, 2.6, 3.2, 3.3, 3.3, 2.9, 3.1], SIGN = [3.25, 2.78, 3.66, 3.3, 3.3, 3.1, 3.25]; // ground storey, other storeys, middle of a shop sign
export const floorY = (T, f) => (f > 0 ? GF[T] + (f - 1) * FH[T] : f * FH[T]), levels = (T, eave) => (eave < 3.5 && T !== 1 ? 1 : Math.max(1, Math.floor((eave - GF[T]) / FH[T] + 1.2)));
export const signY = (T, ref, g) => Math.min(Math.max(ref + SIGN[T], g + (T === 1 ? 2.45 : 2.7)), g + 5.2);
export const bayOf = (T, style, r) => (T === 1 ? 2.05 + r * .75 : T === 2 ? 2.5 : T === 3 ? 2.35 + r * .5 : T === 4 ? 2.6 + r * .5 : T === 5 ? 3 + r * .5 : style === 2 ? 3.1 : style === 3 ? 3.7 : style === 4 ? 4.4 : 2.35 + r * .95);
/** Lowest storey that shows above the street. */
export const lowest = (T, g) => (g < -.9 ? Math.max(-4, Math.floor(g / FH[T])) : 0);
/** Painted base and window bands of cottages. */
export const BAND = ['#3a659f', '#cf9b46', '#8f918c', '#7b3630', '#4f7059', '#3a659f'], bandOf = (rs) => Math.min(5, Math.floor(rs * 6));
/** One opening of a wall, or null. f = storey (below 0: under the ground floor, on a slope), g = street height at the wall above b.ref. w half width, lo sill (-9: down to the street, 0 for a door: up outside stairs), hi head, ox shift, fw frame, rise height of the curve. */
export function opening({ T, style, kind, shop, stairs, bal, seed, rs, rs2, bay, lv, q, f, g }) {
  if (shop && !f && (g > .85 || g < -1.9)) shop = false; // the street lies too high or too low for a shop front
  const r = hs(q, f + 40, seed), pick = T === 1 ? (q + seed) % 2 === 0 : (q + seed) % 3 === 0, one = kind === 1, y = g - floorY(T, f); let w = .52, lo = .75, hi = 2.45, fw = .16, rise = 0, ox = 0, door = false, gate = false; // y: street above this floor
  if (f < 0) { const fh = FH[T]; if (y > fh - .9) return null; fw = T === 1 ? .11 : T === 5 ? .07 : .13; w = .46; lo = 1; hi = Math.min(2.3, fh - .5); const flush = y > -.8 && y < .55;
    if (one && flush && pick) { door = true; w = T === 1 ? .46 : .56; lo = -9; } else if (one && flush && r[0] < .42) { gate = true; w = Math.min(1.2, bay * .4); lo = -9; } else if (r[1] < .2) return null; else if (y > lo - .45) { lo = y + .4; w = .36; if (hi - lo < .4) return null; }
    return { r, w, lo, hi, fw, rise, ox, door, gate }; }
  if (style === 2) { w = bay * .38; lo = rs > .6 ? .15 : .85; hi = 2.35; fw = 0; } if (style === 3) { w = .62; lo = .6; hi = 2.6; fw = .24; } if (style === 4) { w = bay * .36; lo = .9; hi = 2.5; fw = .1; }
  const tall = f > 0 && style !== 2 && style !== 4 && (bal === 2 || (bal === 1 && f < 2)); if (tall) lo = .06;
  if (!f) { w = .5; lo = 1.05; hi = 2.75; if (one && pick) { door = true; lo = -9; w = .62; } if (style === 4 && !shop) { door = r[0] > .5; w = 1.4; lo = door ? -9 : 1.2; hi = 3.1; } }
  if (!one && f) { w = .45; lo = 1; hi = 2.2; fw = r[0] > .5 ? .1 : 0; if (r[1] < .22) return null; }
  if (one && T === 1) { fw = .11; ox = (r[2] - .5) * Math.min(.55, bay - 1.65); if (!f) { hi = 2.08; if (pick) { door = true; lo = -9; w = .46; hi = 2.12; } else { door = false; if (r[1] < .22) return null; w = .3 + .14 * r[2]; lo = 1.12 + .22 * r[0]; } } else { w = .34 + .16 * r[2]; lo = .68 + .28 * r[0]; hi = 1.86 + .2 * r[1]; if (bal === 1 && f < 2 && r[0] > .5) { lo = .06; w = .42; } else if (r[1] < .13) return null; } }
  if (one && T === 2) { fw = .17; if (!f) { w = .72; hi = 3.22; fw = .2; door = r[0] > .3; lo = door ? -9 : .7; } else { w = .54; hi = 2.55; lo = f < 2 || (f < 3 && bal === 2) ? .06 : .62; if (f === lv - 1 && lv > 3) { w = .5; lo = .7; hi = 1.95; } } }
  if (one && T === 3) { fw = .17; if (!f) { fw = .2; hi = 2.95; w = door ? .68 : .55; if (!door) lo = .85; rise = rs2 > .5 ? w * .8 : 0; } else { w = .54; hi = 2.66; if (!tall) lo = .6; } }
  if (one && T === 4) { fw = .17; if (!f) { hi = 3.05; w = .7; rise = .42; if (!door) lo = .85; } else { w = .6; hi = 2.72; rise = rs > .68 ? .55 : .24; if (!tall) lo = .62; } }
  if (one && T === 5) { fw = .07; if (!f) { hi = 2.4; w = Math.min(.95, bay * .3); lo = 1.1; door = pick; if (door) { lo = -9; w = .78; hi = 2.55; } else if (r[0] > .72) { gate = true; lo = -9; w = 1.25; hi = 2.5; } } else { w = bay * .29; lo = .95; hi = 2.32; if (q % 3 === seed % 3) { lo = .06; w = bay * .36; } } }
  if (shop && !f) { w = T === 2 ? .92 : bay * .42; lo = r[0] > .4 && g > -.7 ? -9 : .45; hi = T === 1 ? 2.36 : T === 2 ? 3.22 : 2.75; fw = .14; door = gate = false; rise = 0; ox = 0; }
  if (!f && !shop && (door || gate)) { if (door && stairs && g < -.45 && g > -1.9) lo = 0; else if (g < -.8) { door = gate = false; lo = T === 2 ? .7 : 1.05; } } // up some steps, or the way in is one storey lower
  if (f && one && pick && y > -.5 && y < .5) { door = true; lo = -9; rise = 0; } // or higher
  if ((door || gate) && hi - y < Math.min(1.95, hi - .4)) return null; if (!shop && !door && !gate && lo > -1 && y > lo - .45) { lo = y + .7; if (hi - rise - lo < .55) return null; }
  return { r, w, lo, hi, fw, rise, ox, door, gate };
}
/** The same in GLSL: sets lo, hi, ox, rise, frameW, door, gate, win from bi, f, gC and the wall's own numbers. */
export const OPENING = /* glsl */`
const float GF_[7] = float[7](4., 3., 4.3, 4., 4., 3.7, 4.), FH_[7] = float[7](3.1, 2.6, 3.2, 3.3, 3.3, 2.9, 3.1);
bool opening(int T, int style, bool one, bool shop, bool stairs, int bal, float seed, float rs, float rs2, float bay, float lv, float q, float f, float g, vec3 r, out vec4 o, out float fw, out float rise, out float ox, out bool door, out bool gate) {
  float w = .52, lo = .75, hi = 2.45; fw = .16; rise = 0.; ox = 0.; door = false; gate = false; o = vec4(0.); float sd = floor(seed + .5); bool pick = mod(q + sd, T == 1 ? 2. : 3.) < .5; float y = g - (f < -.5 ? f * FH_[T] : f > .5 ? GF_[T] + (f - 1.) * FH_[T] : 0.);
  if (f < -.5) { float fh = FH_[T]; if (y > fh - .9) return false; fw = T == 1 ? .11 : T == 5 ? .07 : .13; w = .46; lo = 1.; hi = min(2.3, fh - .5); bool flush = y > -.8 && y < .55;
    if (one && flush && pick) { door = true; w = T == 1 ? .46 : .56; lo = -9.; } else if (one && flush && r.x < .42) { gate = true; w = min(1.2, bay * .4); lo = -9.; } else if (r.y < .2) return false; else if (y > lo - .45) { lo = y + .4; w = .36; if (hi - lo < .4) return false; }
    o = vec4(-w, lo, w, hi); return true; }
  if (style == 2) { w = bay * .38; lo = rs > .6 ? .15 : .85; hi = 2.35; fw = 0.; } if (style == 3) { w = .62; lo = .6; hi = 2.6; fw = .24; } if (style == 4) { w = bay * .36; lo = .9; hi = 2.5; fw = .1; }
  bool up = f > .5, tall = up && style != 2 && style != 4 && (bal == 2 || (bal == 1 && f < 1.5)); if (tall) lo = .06;
  if (!up) { w = .5; lo = 1.05; hi = 2.75; if (one && pick) { door = true; lo = -9.; w = .62; } if (style == 4 && !shop) { door = r.x > .5; w = 1.4; lo = door ? -9. : 1.2; hi = 3.1; } }
  if (!one && up) { w = .45; lo = 1.; hi = 2.2; fw = r.x > .5 ? .1 : 0.; if (r.y < .22) return false; }
  if (one && T > 0) {
    if (T == 1) { fw = .11; ox = (r.z - .5) * min(.55, bay - 1.65); if (!up) { hi = 2.08; if (pick) { door = true; lo = -9.; w = .46; hi = 2.12; } else { door = false; if (r.y < .22) return false; w = .3 + .14 * r.z; lo = 1.12 + .22 * r.x; } } else { w = .34 + .16 * r.z; lo = .68 + .28 * r.x; hi = 1.86 + .2 * r.y; if (bal == 1 && f < 1.5 && r.x > .5) { lo = .06; w = .42; } else if (r.y < .13) return false; } }
    else if (T == 2) { fw = .17; if (!up) { w = .72; hi = 3.22; fw = .2; door = r.x > .3; lo = door ? -9. : .7; } else { w = .54; hi = 2.55; lo = f < 1.5 || (f < 2.5 && bal == 2) ? .06 : .62; if (abs(f - lv + 1.) < .5 && lv > 3.5) { w = .5; lo = .7; hi = 1.95; } } }
    else if (T == 3) { fw = .17; if (!up) { fw = .2; hi = 2.95; w = door ? .68 : .55; if (!door) lo = .85; rise = rs2 > .5 ? w * .8 : 0.; } else { w = .54; hi = 2.66; if (!tall) lo = .6; } }
    else if (T == 4) { fw = .17; if (!up) { hi = 3.05; w = .7; rise = .42; if (!door) lo = .85; } else { w = .6; hi = 2.72; rise = rs > .68 ? .55 : .24; if (!tall) lo = .62; } }
    else if (T == 5) { fw = .07; if (!up) { hi = 2.4; w = min(.95, bay * .3); lo = 1.1; door = pick; if (door) { lo = -9.; w = .78; hi = 2.55; } else if (r.x > .72) { gate = true; lo = -9.; w = 1.25; hi = 2.5; } } else { w = bay * .29; lo = .95; hi = 2.32; if (mod(q, 3.) == mod(sd, 3.)) { lo = .06; w = bay * .36; } } } }
  if (shop && !up) { w = T == 2 ? .92 : bay * .42; lo = r.x > .4 && g > -.7 ? -9. : .45; hi = T == 1 ? 2.36 : T == 2 ? 3.22 : 2.75; fw = .14; door = gate = false; rise = 0.; ox = 0.; }
  if (!up && !shop && (door || gate)) { if (door && stairs && g < -.45 && g > -1.9) lo = 0.; else if (g < -.8) { door = gate = false; lo = T == 2 ? .7 : 1.05; } }
  if (up && one && pick && y > -.5 && y < .5) { door = true; lo = -9.; rise = 0.; }
  if ((door || gate) && hi - y < min(1.95, hi - .4)) return false; if (!shop && !door && !gate && lo > -1. && y > lo - .45) { lo = y + .7; if (hi - rise - lo < .55) return false; }
  o = vec4(-w, lo, w, hi); return true; }`;
/** The bay window of an early 1900s front: which bay, from which storey to which, how wide. */
export function bayWindow(T, lv, n, rs2, L, bay, corner) { if (T !== 4 || corner || lv < 3 || n < 3 || L > 24 || rs2 > .45) return null; return { q: n >> 1, f0: 1, f1: lv > 3 ? lv - 2 : 1, w: Math.min(bay * .9, 2.4), out: .58 }; }
