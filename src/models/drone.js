// The drone: a small camera quadcopter of our own design, cream and azulejo blue with sun-yellow propeller tips. Drone space: nose to -z, metres, origin at the middle of the body, feet at y = -.095.
import * as THREE from 'three'; import { M, PI, TAU, Part, as, smooth, curve } from './shape.js'; import { pipe } from './cockpit.js'; import { lathe, box, sphere, cyl, tube, place, merge } from './kit.js';
const CREAM = '#ece5d3', BLUE = '#1c4a94', DARK = '#22262b', GREY = '#5c636a', SUN = '#f2b632', STEEL = '#b9bec2';
/** Where the four motors stand: [x, z], front right, front left, back right, back left; and which way each turns. */
export const MOTORS = [[.215, -.185, 1], [-.215, -.185, -1], [.2, .19, -1], [-.2, .19, 1]], PROP_R = .152, PROP_Y = .062, GIMBAL = [0, -.052, -.158];
/** One closed shell from rows of rounded sections. */
function shell(P, z0, z1, w, up, dn, N, col) {
  const S = 28, rows = []; for (let i = 0; i <= N; i++) { const t = i / N, z = z0 + (z1 - z0) * t, W = w(t), U = up(t), D = dn(t); rows.push(Array.from({ length: S }, (_, j) => { const a = j / S * TAU, c = Math.cos(a), s = Math.sin(a), e = .62; return [Math.sign(c) * Math.abs(c) ** e * W, s > 0 ? Math.abs(s) ** e * U : -(Math.abs(s) ** .8) * D, z]; })); }
  P.grid(rows, (i, j) => col((i + .5) / N, (j + .5) / S * TAU), (x, y) => [x, y, 0], { loop: true }); P.cap(rows[0], col(0, 1.5), [0, 0, -1]); P.cap(rows[N], col(1, 1.5), [0, 0, 1]);
}
export function droneParts() {
  const paint = [M.paint, 0, 0], body = new Part(.7), W = curve([[0, .034], [.12, .06], [.35, .078], [.7, .07], [.92, .05], [1, .03]]), U = curve([[0, .012], [.14, .03], [.4, .05], [.72, .046], [.93, .026], [1, .012]]), D = curve([[0, .012], [.15, .03], [.5, .036], [.85, .032], [1, .012]]);
  shell(body, -.172, .188, W, U, D, 30, (t, a) => { const s = Math.sin(a), c = Math.abs(Math.cos(a)); if (s < -.12) return [DARK, [M.plastic, .1, .15]]; if (s < .06) return [BLUE, paint]; const band = c < .42 && t > .2 && t < .9; return [band ? BLUE : CREAM, paint]; });
  const L = [body.done()], add = (g, k, a = 0, b = 0) => L.push(as(g, k, a, b));
  // the blue panel carries a small tile star, the same as the city's azulejos
  for (let i = 0; i < 4; i++) { const g = box(.012, .0016, .012, CREAM); g.rotateY(PI / 4); g.translate(Math.cos(i * PI / 2) * .0125, .0508, .005 + Math.sin(i * PI / 2) * .0125); add(g, M.paint); } { const g = box(.0085, .0018, .0085, SUN); g.translate(0, .0508, .005); add(g, M.paint); }
  add(box(.07, .03, .13, GREY, 0, -.052, .055), M.plastic, .1); for (let i = 0; i < 4; i++) add(box(.007, .004, .003, i < 3 ? '#9fe8b0' : '#40464c', -.0165 + i * .011, -.03, .1215), M.light, i < 3 ? 1.6 : 0); // battery with its four little lamps
  for (const s of [-1, 1]) { add(sphere(.0095, '#07090c', s * .03, .006, -.1655, [1, 1, .5], 12, 8), M.glass, .96); add(cyl(.0125, .0125, .006, DARK, 0, 0, 0, 14).rotateX(PI / 2).translate(s * .03, .006, -.1625), M.plastic); } // eyes for obstacles
  add(tube([.028, .034, .1], [.034, .085, .125], .0022, DARK, 6), M.plastic); add(tube([-.028, .034, .1], [-.034, .085, .125], .0022, DARK, 6), M.plastic); // aerials
  for (const [x, z] of MOTORS) { const s = Math.sign(x), f = z < 0 ? -1 : 1, A = new Part(.8), y = f < 0 ? .012 : .004; pipe(A, [[s * .045, .004, f * .062], [s * .105, .014, f * .105], [Math.abs(x) * s, y + .006, z]], (t) => [.0115 - .0025 * smooth(0, 1, t), .019 - .006 * smooth(0, 1, t)], (i) => (i > 8 ? [BLUE, paint] : [CREAM, paint]), { n: 12, seg: 12 }); L.push(A.done());
    add(lathe([[0, -.022], [.017, -.02], [.0215, -.008], [.022, .012], [.02, .017]], DARK, 20, x, y, z), M.plastic, .05); add(lathe([[.0185, .017], [.0205, .02], [.0205, .038], [.016, .044], [0, .045]], STEEL, 20, x, y, z), M.metal, .1); add(cyl(.0045, .0045, .02, STEEL, x, y + .04, z, 8), M.metal);
    add(tube([x, y - .015, z], [x * 1.03, -.082, z * 1.02], .0125, DARK, 8, .0095), M.plastic); add(sphere(.013, '#33383e', x * 1.03, -.082, z * 1.02, [1, 1, 1], 10, 6), M.rubber); // feet
    add(lathe([[.0222, -.004], [.0236, -.001], [.0222, .003]], f < 0 ? '#ffffff' : '#ff3324', 20, x, y, z), M.light, 2.2); add(sphere(.0075, f < 0 ? '#ffffff' : '#ff3324', x, y - .024, z, [1, .7, 1], 10, 6), M.light, 2.4); }
  // the camera hangs under the nose and tilts on its own
  const cam = [], c = (g, k, a = 0, b = 0) => cam.push(as(g, k, a, b)); c(box(.044, .038, .05, DARK, 0, -.019, .004), M.plastic, .02); c(lathe([[0, 0], [.0175, 0], [.0175, .012], [.0145, .015], [.0125, .012]], '#101216', 24).rotateX(-PI / 2).translate(0, .001, -.021), M.metal, .1); c(sphere(.0125, '#05070b', 0, .001, -.0315, [1, 1, .4], 18, 10), M.glass, .97); c(box(.046, .006, .036, BLUE, 0, .0175, .006), M.paint);
  const yoke = [as(tube([.028, 0, 0], [.028, .034, .012], .0045, GREY, 8), M.metal, .1), as(tube([-.028, 0, 0], [-.028, .034, .012], .0045, GREY, 8), M.metal, .1), as(tube([-.03, .035, .012], [.03, .035, .012], .006, GREY, 8), M.metal, .1), as(cyl(.0075, .0075, .008, GREY, 0, 0, 0, 12).rotateZ(PI / 2).translate(.028, 0, 0), M.metal), as(cyl(.0075, .0075, .008, GREY, 0, 0, 0, 12).rotateZ(PI / 2).translate(-.028, 0, 0), M.metal)]; for (const g of yoke) { g.translate(...GIMBAL); L.push(g); }
  // propeller: two twisted blades, yellow tips
  const blade = (sg) => { const P = new Part(.9), n = 14, rows = []; for (let i = 0; i <= n; i++) { const t = i / n, r = .009 + (PROP_R - .009) * t, w = .0075 + .0125 * Math.sin(Math.min(1, t * 1.25 + .12) * PI * .8) * (1 - smooth(.86, 1, t) * .55), a = .5 - .33 * t; rows.push([[-1, 0], [0, 1], [1, 0], [0, -1]].map(([u, v]) => [r, Math.sin(a) * u * w * sg + v * .0011, u * w * Math.cos(a)])); } P.grid(rows, (i) => [i > 11 ? SUN : '#2b3036', [M.plastic, .05, 0]], null, { loop: true, }); return P; };
  const prop = (sg) => { const a = blade(sg).done(), b = a.clone().rotateY(PI), h = as(lathe([[0, -.004], [.0095, -.004], [.0095, .006], [.006, .0095], [0, .0105]], DARK, 14), M.plastic); return merge(a, b, h); };
  return { body: merge(L), cam: merge(cam), props: [prop(1), prop(-1)] };
}
