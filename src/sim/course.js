// The ring races: where the rings hang. No three.js here, so tools/course.mjs can fly the lines and check that nothing stands in the way.
import { clamp } from '../util.js';
export const RING = 5; // inner radius in metres
/** way: points of the line [x, height above sea level, z]; the first ring hangs at the first point, the last at the last. gap: metres from ring to ring. */
const ALL = {
  '': {
    roofs: { name: 'Over the Baixa', from: 'Praça do Comércio', to: 'the river', gap: 105, arch: 1, way: [[-4, 13, 12], [-22.3, 13, -97], [-52, 30, -180], [-108, 40, -330], [-170, 48, -480], [-238, 50, -600], [-330, 56, -690], [-400, 74, -610], [-405, 78, -500], [-480, 80, -400], [-585, 72, -300], [-640, 62, -180], [-640, 58, -40], [-570, 44, 110], [-440, 32, 190], [-280, 27, 200], [-120, 13, 175]] },
    hills: { name: 'Over the hills', from: 'Praça do Comércio', to: 'the river', gap: 150, way: [[30, 18, 20], [130, 42, -90], [262, 66, -190], [400, 80, -330], [500, 88, -500], [420, 112, -640], [330, 128, -800], [330, 126, -960], [450, 132, -1090], [600, 122, -1090], [700, 116, -960], [800, 114, -850], [930, 112, -760], [1010, 102, -690], [1030, 60, -560], [960, 38, -450], [820, 29, -330], [640, 27, -130], [470, 17, 40], [300, 11, 150], [130, 10, 190]] },
  },
  belem: { river: { name: 'Along the river', from: 'Praça do Império', to: 'the tower', gap: 130, way: [[-6035, 14, 1330], [-6000, 30, 1200], [-5900, 42, 1130], [-5770, 34, 1160], [-5640, 34, 1230], [-5600, 33, 1340], [-5690, 32, 1450], [-5830, 28, 1530], [-5950, 30, 1590], [-6060, 44, 1580], [-6180, 24, 1590], [-6310, 26, 1650], [-6460, 12, 1700], [-6620, 10, 1740], [-6760, 14, 1790], [-6880, 24, 1830], [-6990, 30, 1790], [-6960, 24, 1690]] } },
};
export const coursesOf = (id) => ALL[id] ?? {};
/** The smooth line through the points: at(s) gives place and direction s metres from the start. */
export function line(way) {
  const P = [], n = way.length, Q = (i) => way[clamp(i, 0, n - 1)]; for (let i = 0; i < n - 1; i++) for (let k = 0; k < 24; k++) { const t = k / 24, [a, b, c, d] = [Q(i - 1), Q(i), Q(i + 1), Q(i + 2)]; P.push([0, 1, 2].map((q) => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t))); } P.push(way[n - 1]);
  const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2])); const len = S.at(-1); let j = 1;
  const at = (s) => { s = clamp(s, 0, len); if (S[j - 1] > s) j = 1; while (j < S.length - 1 && S[j] < s) j++; const a = P[j - 1], b = P[j], l = S[j] - S[j - 1] || 1, t = (s - S[j - 1]) / l; return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, z: a[2] + (b[2] - a[2]) * t, dx: (b[0] - a[0]) / l, dy: (b[1] - a[1]) / l, dz: (b[2] - a[2]) / l }; }; return { len, at, knot: (k) => S[k * 24] };
}
/** The rings of a course: [{ s, x, y, z, dx, dz, r }], evenly along the line, one of them inside the triumphal arch. They stand upright, turned the way one flies through. */
export function ringsOf(c) { const L = (c.line ??= line(c.way)), n = Math.max(2, Math.round(L.len / c.gap)); return Array.from({ length: n + 1 }, (_, i) => { const s = i === c.arch ? L.knot(i) : L.len * i / n, a = L.at(s), b = L.at(Math.min(L.len, s + 6)), d = L.at(Math.max(0, s - 6)), dx = b.x - d.x, dz = b.z - d.z, l = Math.hypot(dx, dz) || 1; return { s, x: a.x, y: a.y, z: a.z, dx: dx / l, dz: dz / l, r: i === c.arch ? 3.6 : RING }; }); }
