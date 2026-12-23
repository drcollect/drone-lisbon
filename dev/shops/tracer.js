// A small WebGPU path tracer for the shop interiors: triangles in a BVH, area/sphere/spot lights, GGX + diffuse, thin glass.
// Two layers: primary rays see only the back (mode 0) or only the front (mode 1); every later ray sees both, so the display
// casts its shadow into the room and is lit by it.
const WGSL = /* wgsl */`
struct Node { mn: vec3f, a: u32, mx: vec3f, n: u32 };
struct Light { p: vec3f, t: f32, u: vec3f, r: f32, v: vec3f, c0: f32, n: vec3f, c1: f32, L: vec3f, pw: f32 };
struct Mat { c: vec3f, rough: f32, e: vec3f, metal: f32, trans: f32, coat: f32, map: f32, nmap: f32, arm: f32, us: f32, vs: f32, flags: f32, sheen: f32, ns: f32, tl: f32, p1: f32 };
struct U { w: u32, h: u32, frame: u32, spp: u32, mode: u32, nl: u32, seed: u32, bounces: u32, sky: vec4f, gnd: vec4f, eye: vec4f, win: vec4f };
@group(0) @binding(0) var<uniform> G: U;
@group(0) @binding(1) var<storage, read> nodes: array<Node>;
@group(0) @binding(2) var<storage, read> tri: array<vec4f>;
@group(0) @binding(3) var<storage, read> att: array<u32>;
@group(0) @binding(4) var<storage, read> mats: array<Mat>;
@group(0) @binding(5) var<storage, read> lights: array<Light>;
@group(0) @binding(6) var<storage, read_write> acc: array<vec4f>;
@group(0) @binding(7) var<storage, read_write> aux: array<vec4f>;
@group(0) @binding(8) var texS: texture_2d_array<f32>;
@group(0) @binding(9) var texL: texture_2d_array<f32>;
@group(0) @binding(10) var smp: sampler;
const PI = 3.14159265;
var<private> rs: u32;
fn rnd() -> f32 { rs = rs * 747796405u + 2891336453u; var w = ((rs >> ((rs >> 28u) + 4u)) ^ rs) * 277803737u; w = (w >> 22u) ^ w; return f32(w >> 8u) / 16777216.0; }
fn hash(a: u32) -> u32 { var v = a; v ^= v >> 16u; v *= 0x7feb352du; v ^= v >> 15u; v *= 0x846ca68bu; v ^= v >> 16u; return v; }
fn lum(c: vec3f) -> f32 { return dot(c, vec3f(.2126, .7152, .0722)); }
fn oct(p: u32) -> vec3f { let e = unpack2x16snorm(p); var v = vec3f(e, 1. - abs(e.x) - abs(e.y)); if (v.z < 0.) { let s = select(vec2f(-1.), vec2f(1.), v.xy >= vec2f(0.)); v = vec3f((1. - abs(v.yx)) * s, v.z); } return normalize(v); }
struct Hit { t: f32, i: u32, u: f32, v: f32 };
fn boxT(o: vec3f, id: vec3f, mn: vec3f, mx: vec3f, tm: f32) -> f32 { let a = (mn - o) * id; let b = (mx - o) * id; let lo = min(a, b); let hi = max(a, b); let n = max(max(lo.x, lo.y), max(lo.z, 0.)); let f = min(min(hi.x, hi.y), min(hi.z, tm)); return select(1e30, n, n <= f); }
fn hit(o: vec3f, d: vec3f, tmax: f32, mask: u32, any: bool) -> Hit {
  var h = Hit(tmax, 0xffffffffu, 0., 0.); let id = 1. / select(d, vec3f(1e-9), abs(d) < vec3f(1e-9));
  var st: array<u32, 48>; var sp = 0u; var cur = 0u;
  loop {
    let nd = nodes[cur];
    if (nd.n > 0u) {
      for (var k = nd.a; k < nd.a + nd.n; k++) {
        let A = tri[k * 3u]; if ((bitcast<u32>(A.w) & mask) != 0u) { continue; }
        let e1 = tri[k * 3u + 1u].xyz; let e2 = tri[k * 3u + 2u].xyz; let p = cross(d, e2); let det = dot(e1, p); if (abs(det) < 1e-14) { continue; }
        let inv = 1. / det; let s = o - A.xyz; let u = dot(s, p) * inv; if (u < 0. || u > 1.) { continue; }
        let q = cross(s, e1); let v = dot(d, q) * inv; if (v < 0. || u + v > 1.) { continue; }
        let t = dot(e2, q) * inv; if (t > 1e-5 && t < h.t) { h = Hit(t, k, u, v); if (any) { return h; } }
      }
      if (sp == 0u) { break; } sp--; cur = st[sp]; continue;
    }
    let a = nodes[nd.a]; let b = nodes[nd.a + 1u]; let ta = boxT(o, id, a.mn, a.mx, h.t); let tb = boxT(o, id, b.mn, b.mx, h.t);
    if (ta > 1e29 && tb > 1e29) { if (sp == 0u) { break; } sp--; cur = st[sp]; continue; }
    if (tb > 1e29) { cur = nd.a; } else if (ta > 1e29) { cur = nd.a + 1u; }
    else if (ta <= tb) { cur = nd.a; st[sp] = nd.a + 1u; sp++; } else { cur = nd.a + 1u; st[sp] = nd.a; sp++; }
  }
  return h;
}
fn basis(n: vec3f) -> mat3x3f { let s = select(-1., 1., n.z >= 0.); let a = -1. / (s + n.z); let b = n.x * n.y * a; return mat3x3f(vec3f(1. + s * n.x * n.x * a, s * b, -s * n.x), vec3f(b, s + n.y * n.y * a, -n.y), n); }
fn env(o: vec3f, d: vec3f) -> vec3f { // the street outside: pavement, a facade 11 m away with windows, sky
  if (d.z < .02) { return G.gnd.rgb; } let t = (11. - o.z) / d.z; let p = o + d * t; if (p.y < 0.) { return G.gnd.rgb * 1.3; } if (p.y > 13.) { return G.sky.rgb * 1.6; }
  let q = vec2f(fract(p.x / 2.6), fract(p.y / 3.1)); let win = q.x > .3 && q.x < .7 && q.y > .22 && q.y < .82; let h = fract(sin(floor(p.x / 7.8) * 12.9) * 437.5); let wall = mix(vec3f(.98, .9, .78), vec3f(.86, .93, .98), h) * (.75 + .5 * h);
  return G.sky.rgb * select(wall, vec3f(.22, .24, .27), win) * .8; }
fn ggxD(a: f32, nh: f32) -> f32 { let a2 = a * a; let q = nh * nh * (a2 - 1.) + 1.; return a2 / (PI * q * q); }
fn smithV(a: f32, nv: f32, nl: f32) -> f32 { let a2 = a * a; return .5 / max(nl * sqrt(nv * nv * (1. - a2) + a2) + nv * sqrt(nl * nl * (1. - a2) + a2), 1e-5); }
fn vndf(v: vec3f, a: f32, r1: f32, r2: f32) -> vec3f { let vh = normalize(vec3f(a * v.xy, v.z)); let phi = 2. * PI * r1; let z = (1. - r2) * (1. + vh.z) - vh.z; let st = sqrt(clamp(1. - z * z, 0., 1.)); let h = vec3f(st * cos(phi), st * sin(phi), z) + vh; return normalize(vec3f(a * h.xy, max(h.z, 1e-6))); }
fn clampL(c: vec3f, m: f32) -> vec3f { let k = max(c.x, max(c.y, c.z)); return select(c, c * (m / k), k > m); }
struct LS { wi: vec3f, d: f32, E: vec3f, ok: bool };
fn lightW(L: Light, p: vec3f, n: vec3f, tl: f32) -> f32 {
  let c = L.p - p; let d2 = max(dot(c, c), .0004); let w = c / sqrt(d2); var k = L.pw / d2; let nd = dot(n, w);
  if (L.t < .5) { k *= max(dot(-w, L.n), 0.) + .02; } else if (L.t > 1.5) { k *= smoothstep(L.c0, L.c1, dot(-w, L.n)); }
  return k * (select(max(nd, 0.), abs(nd), tl > 0.) + select(.0, .15, L.r > .15));
}
fn sampleLight(p: vec3f, n: vec3f, tl: f32) -> LS {
  var tot = 0.; var pick = 0u; var wp = 0.; var r = rnd();
  for (var i = 0u; i < G.nl; i++) { let w = lightW(lights[i], p, n, tl); if (w <= 0.) { continue; } tot += w; let q = w / tot; if (r < q) { pick = i; wp = w; r = r / q; } else { r = (r - q) / (1. - q); } }
  if (tot <= 0.) { return LS(vec3f(0.), 0., vec3f(0.), false); }
  let L = lights[pick]; let inv = tot / wp; let r1 = rnd(); let r2 = rnd(); var q: vec3f; var area: f32; 
  if (L.t < .5) { q = L.p + L.u * (r1 * 2. - 1.) + L.v * (r2 * 2. - 1.); area = 4. * length(L.u) * length(L.v); }
  else { let ax = select(normalize(p - L.p), L.n, L.t > 1.5); let B = basis(ax); let a = 2. * PI * r1; let rr = L.r * sqrt(r2); q = L.p + (B[0] * cos(a) + B[1] * sin(a)) * rr; area = PI * L.r * L.r; }
  let c = q - p; let d2 = max(dot(c, c), 1e-5); let d = sqrt(d2); let wi = c / d; var cl = 1.;
  if (L.t < .5) { cl = max(dot(-wi, L.n), 0.); } else if (L.t > 1.5) { cl = smoothstep(L.c0, L.c1, dot(-wi, L.n)) * max(dot(-wi, L.n), 0.); }
  return LS(wi, d, L.L * (cl * area / d2 * inv), cl > 0.);
}
const THR = .28;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) gid: vec3u) {
  if (gid.x >= G.w || gid.y >= G.h) { return; }
  let ix = gid.y * G.w + gid.x; var sum = vec4f(0.); var sa = vec4f(0.); var sn = vec4f(0.);
  for (var s = 0u; s < G.spp; s++) {
    rs = hash(ix * 1973u + hash(G.frame * 64u + s + G.seed * 7919u));
    let a0 = rnd(); let b0 = rnd(); // tent filter, a little wider than a pixel
    let jx = select(1. - sqrt(2. - 2. * a0), sqrt(2. * a0) - 1., a0 < .5) * .8; let jy = select(1. - sqrt(2. - 2. * b0), sqrt(2. * b0) - 1., b0 < .5) * .8;
    var o = vec3f(G.win.x + (f32(gid.x) + .5 + jx) / f32(G.w) * G.win.z, G.win.y + (1. - (f32(gid.y) + .5 + jy) / f32(G.h)) * G.win.w, 0.); var d = normalize(o - G.eye.xyz);
    var T = vec3f(1.); var C = vec3f(0.); var alpha = 1.; var prim = true; var spec = true; var rmin = 0.; var b = 0u; var first = true;
    for (var it = 0u; it < 24u; it++) {
      let mask = select(0u, select(1u, 2u, G.mode == 1u), prim); let h = hit(o, d, 1e9, mask, false);
      if (h.i == 0xffffffffu) { if (prim && G.mode == 1u) { alpha = 1. - clamp((T.x + T.y + T.z) / 3., 0., 1.); } else { C += T * env(o, d); } break; }
      let k = h.i; let P = o + d * h.t; let e1 = tri[k * 3u + 1u]; let e2 = tri[k * 3u + 2u].xyz; let m = mats[bitcast<u32>(e1.w)]; let fl = u32(m.flags);
      let j = k * 12u; let w0 = 1. - h.u - h.v; var N = normalize(oct(att[j]) * w0 + oct(att[j + 1u]) * h.u + oct(att[j + 2u]) * h.v);
      let u0 = vec2f(bitcast<f32>(att[j + 4u]), bitcast<f32>(att[j + 5u])); let u1 = vec2f(bitcast<f32>(att[j + 6u]), bitcast<f32>(att[j + 7u])); let u2 = vec2f(bitcast<f32>(att[j + 8u]), bitcast<f32>(att[j + 9u]));
      let uv = (u0 * w0 + u1 * h.u + u2 * h.v) * vec2f(m.us, m.vs); let tint = unpack4x8unorm(att[j + 3u]); var Ng = normalize(cross(e1.xyz, e2)); if (dot(Ng, d) > 0.) { Ng = -Ng; } if (dot(N, Ng) < 0.) { N = -N; }
      var base = m.c * tint.rgb * tint.rgb * 2.; if (m.map >= 0.) { let tx = textureSampleLevel(texS, smp, uv, i32(m.map), 0.).rgb; if ((fl & 8u) != 0u && max(tx.r, max(tx.g, tx.b)) < .1) { o = P + d * 2e-4; continue; } base *= tx; }
      var rough = m.rough; var metal = m.metal; if (m.arm >= 0.) { let a = textureSampleLevel(texL, smp, uv, i32(m.arm), 0.); rough *= a.g; metal *= a.b; }
      if (m.nmap >= 0.) { let n = textureSampleLevel(texL, smp, uv, i32(m.nmap), 0.).xyz * 2. - 1.; let du = u1 - u0; let dv = u2 - u0; let det = du.x * dv.y - dv.x * du.y; if (abs(det) > 1e-12) { var t = (e1.xyz * dv.y - e2 * du.y) / det; t = normalize(t - N * dot(N, t)); let bt = cross(N, t) * sign(det); N = normalize(N * n.z + (t * n.x + bt * n.y) * m.ns); if (dot(N, d) > -.02) { N = normalize(N - d * (dot(N, d) + .02)); } } }
      if (first) { sa += vec4f(base, h.t); sn += vec4f(N, 0.); first = false; }
      if (any(m.e > vec3f(0.))) { var E = m.e; if ((fl & 2u) != 0u) { E *= base; } if (prim || spec || (fl & 1u) != 0u) { let c = T * E; C += select(clampL(c, G.sky.w), c, prim); } if ((fl & 4u) != 0u) { break; } }
      let nv = clamp(-dot(N, d), .001, 1.);
      if (m.trans > 0.) { // thin glass: reflect a little, else straight on, tinted
        let F = clamp((.04 + .96 * pow(1. - nv, 5.)) * 1.7 , 0., .9); let r = rnd();
        if (r < F) { d = reflect(d, N); o = P + Ng * 2e-4; prim = false; spec = true; b++; if (b > G.bounces) { break; } continue; }
        if (rnd() < m.trans) { T *= base; o = P + d * 2e-4; continue; }
      }
      rough = max(max(rough, .03), rmin); let al = rough * rough; let F0 = mix(vec3f(.04), base, metal); let Fv = F0 + (1. - F0) * pow(1. - nv, 5.) * (1. - rough * .8);
      let coatF = m.coat * (.04 + .96 * pow(1. - nv, 5.)); var diff = base * (1. - metal); if (m.sheen > 0.) { diff += m.sheen * (.3 + base) * pow(1. - nv, 3.); }
      if (m.coat > 0. && rnd() < coatF) { let r = max(.06, rmin); d = reflect(d, N); let B = basis(d); let x = rnd() * 6.2832; let y = r * r * rnd(); d = normalize(d + (B[0] * cos(x) + B[1] * sin(x)) * y); if (dot(d, Ng) <= 0.) { break; } o = P + Ng * 2e-4; prim = false; spec = true; b++; if (b > G.bounces) { break; } continue; }
      let B = basis(N); let V = vec3f(dot(-d, B[0]), dot(-d, B[1]), nv); let sharp = rough < THR;
      let ls = sampleLight(P, N, m.tl);
      if (ls.ok) { let nl = dot(N, ls.wi); let gl = dot(Ng, ls.wi); var f = vec3f(0.);
        if (nl > 0. && gl > 0.) { f = diff * (1. - m.tl) * (1. - lum(Fv)) / PI; if (!sharp) { let H = normalize(ls.wi - d); let nh = max(dot(N, H), 0.); let vh = max(dot(-d, H), 0.); f += (F0 + (1. - F0) * pow(1. - vh, 5.)) * ggxD(al, nh) * smithV(al, nv, nl); } }
        else if (m.tl > 0. && gl < 0.) { f = diff * m.tl / PI; }
        if (any(f > vec3f(0.))) { let sh = hit(P + Ng * (2e-4 * sign(gl)), ls.wi, ls.d - 1e-3, 4u, true); if (sh.i == 0xffffffffu) { let c = T * f * abs(nl) * ls.E; C += select(clampL(c, G.sky.w), clampL(c, G.sky.w * 12.), prim); } } }
      let ps = clamp(lum(Fv) / max(lum(Fv) + lum(diff) * (1. - lum(Fv)), 1e-4), .06, 1.); let pss = select(ps, 1., metal > .98);
      if (rnd() < pss) { let H = vndf(V, al, rnd(), rnd()); let Lw = reflect(-V, H); if (Lw.z <= 0.) { break; } let F = F0 + (1. - F0) * pow(1. - max(dot(V, H), 0.), 5.); let a2 = al * al; let g1 = 2. * nv / (nv + sqrt(a2 + (1. - a2) * nv * nv)); let g2 = smithV(al, nv, Lw.z) * 4. * nv * Lw.z; T *= F * (g2 / max(g1, 1e-4)) / pss; d = normalize(B * Lw); if (dot(d, Ng) <= 0.) { break; } o = P + Ng * 2e-4; spec = sharp; }
      else { let r1 = rnd() * 2. * PI; let r2 = rnd(); let q = sqrt(r2); var l = B * vec3f(q * cos(r1), q * sin(r1), sqrt(1. - r2)); if (dot(l, Ng) <= 0.) { l = reflect(l, Ng); } var side = 1.; if (m.tl > 0. && rnd() < m.tl) { l = -l; side = -1.; } T *= diff * (1. - lum(Fv)) / (1. - pss); d = l; o = P + Ng * (2e-4 * side); spec = false; rmin = .32; }
      prim = false; b++; if (b > G.bounces) { break; }
      if (b > 2u) { let q = clamp(max(T.x, max(T.y, T.z)), .05, .97); if (rnd() > q) { break; } T /= q; }
    }
    if (C.x == C.x && C.y == C.y && C.z == C.z) { sum += vec4f(min(C, vec3f(60.)), alpha); }
  }
  acc[ix] += sum; aux[ix * 2u] += sa; aux[ix * 2u + 1u] += sn;
}`;

/** Binned SAH BVH over n triangles; T = Float32Array(9n). Returns nodes (8 words each) and the triangle order. */
export function buildBVH(T, n) {
  const cen = new Float32Array(n * 3), bb = new Float32Array(n * 6), ord = new Uint32Array(n);
  for (let i = 0; i < n; i++) { ord[i] = i; for (let a = 0; a < 3; a++) { const p = T[i * 9 + a], q = T[i * 9 + 3 + a], r = T[i * 9 + 6 + a], lo = Math.min(p, q, r), hi = Math.max(p, q, r); bb[i * 6 + a] = lo; bb[i * 6 + 3 + a] = hi; cen[i * 3 + a] = (lo + hi) / 2; } }
  const buf = new ArrayBuffer(n * 2 * 32 + 64), F = new Float32Array(buf), I = new Uint32Array(buf); let used = 1; const K = 16, stack = [[0, 0, n]];
  const cnt = new Uint32Array(K), B = new Float32Array(K * 6), RA = new Float32Array(K), RN = new Uint32Array(K);
  while (stack.length) {
    const [nd, s, e] = stack.pop(), o = nd * 8; let x0 = 1e30, y0 = 1e30, z0 = 1e30, x1 = -1e30, y1 = -1e30, z1 = -1e30; const c0 = [1e30, 1e30, 1e30], c1 = [-1e30, -1e30, -1e30];
    for (let k = s; k < e; k++) { const i = ord[k], b = i * 6; x0 = Math.min(x0, bb[b]); y0 = Math.min(y0, bb[b + 1]); z0 = Math.min(z0, bb[b + 2]); x1 = Math.max(x1, bb[b + 3]); y1 = Math.max(y1, bb[b + 4]); z1 = Math.max(z1, bb[b + 5]); for (let a = 0; a < 3; a++) { const c = cen[i * 3 + a]; if (c < c0[a]) c0[a] = c; if (c > c1[a]) c1[a] = c; } }
    F[o] = x0 - 1e-5; F[o + 1] = y0 - 1e-5; F[o + 2] = z0 - 1e-5; F[o + 4] = x1 + 1e-5; F[o + 5] = y1 + 1e-5; F[o + 6] = z1 + 1e-5; const m = e - s;
    const leaf = () => { I[o + 3] = s; I[o + 7] = m; }; if (m <= 2) { leaf(); continue; }
    const area = (a, b, c) => a * b + b * c + c * a; let best = area(x1 - x0, y1 - y0, z1 - z0) * m * 1.0, ax = -1, sp = 0;
    for (let a = 0; a < 3; a++) {
      const w = c1[a] - c0[a]; if (w < 1e-7) continue; const f = K * .9999 / w; cnt.fill(0); for (let i = 0; i < K; i++) for (let q = 0; q < 6; q++) B[i * 6 + q] = q < 3 ? 1e30 : -1e30;
      for (let k = s; k < e; k++) { const i = ord[k], c = ((cen[i * 3 + a] - c0[a]) * f) | 0, q = c * 6, b = i * 6; cnt[c]++; for (let z = 0; z < 3; z++) { if (bb[b + z] < B[q + z]) B[q + z] = bb[b + z]; if (bb[b + 3 + z] > B[q + 3 + z]) B[q + 3 + z] = bb[b + 3 + z]; } }
      let l = [1e30, 1e30, 1e30, -1e30, -1e30, -1e30], c = 0; const grow = (i) => { for (let z = 0; z < 3; z++) { l[z] = Math.min(l[z], B[i * 6 + z]); l[z + 3] = Math.max(l[z + 3], B[i * 6 + z + 3]); } };
      for (let i = K - 1; i > 0; i--) { grow(i); c += cnt[i]; RN[i] = c; RA[i] = c ? area(l[3] - l[0], l[4] - l[1], l[5] - l[2]) : 0; }
      l = [1e30, 1e30, 1e30, -1e30, -1e30, -1e30]; c = 0; const root = area(x1 - x0, y1 - y0, z1 - z0);
      for (let i = 0; i < K - 1; i++) { grow(i); c += cnt[i]; if (!c || !RN[i + 1]) continue; const cost = area(l[3] - l[0], l[4] - l[1], l[5] - l[2]) * c + RA[i + 1] * RN[i + 1] + root * .8; if (cost < best) { best = cost; ax = a; sp = i; } }
    }
    let mid; if (ax < 0) { if (m <= 6) { leaf(); continue; } mid = (s + e) >> 1; }
    else { const f = K * .9999 / (c1[ax] - c0[ax]); let i = s, j = e - 1; while (i <= j) { if ((((cen[ord[i] * 3 + ax] - c0[ax]) * f) | 0) <= sp) i++; else { const t = ord[i]; ord[i] = ord[j]; ord[j] = t; j--; } } mid = i; if (mid === s || mid === e) mid = (s + e) >> 1; }
    const l = used; used += 2; I[o + 3] = l; I[o + 7] = 0; stack.push([l, s, mid], [l + 1, mid, e]);
  }
  return { nodes: new Uint8Array(buf, 0, used * 32), ord };
}

const octE = (x, y, z) => { const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; let a = x / s, b = y / s; if (z < 0) { const p = (1 - Math.abs(b)) * (a >= 0 ? 1 : -1), q = (1 - Math.abs(a)) * (b >= 0 ? 1 : -1); a = p; b = q; } const f = (v) => (Math.round(Math.max(-1, Math.min(1, v)) * 32767) & 0xffff); return (f(a) | (f(b) << 16)) >>> 0; };

let dev, pipe; const TS = 1024;
export async function gpu() {
  if (dev) return dev; const ad = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
  dev = await ad.requestDevice({ requiredLimits: { maxStorageBufferBindingSize: 1 << 30, maxBufferSize: 1 << 30, maxTextureArrayLayers: 512, maxStorageBuffersPerShaderStage: 8 } });
  dev.addEventListener?.('uncapturederror', (e) => console.log('[gpu]', e.error.message)); dev.lost.then((i) => console.log('[gpu lost]', i.message));
  const mod = dev.createShaderModule({ code: WGSL }); const inf = await mod.getCompilationInfo(); for (const m of inf.messages) if (m.type === 'error') console.log('[wgsl]', m.lineNum, m.linePos, m.message);
  const E = GPUShaderStage.COMPUTE, b = (i, buffer) => ({ binding: i, visibility: E, buffer: { type: buffer } });
  const bgl = dev.createBindGroupLayout({ entries: [b(0, 'uniform'), ...[1, 2, 3, 4, 5].map((i) => b(i, 'read-only-storage')), b(6, 'storage'), b(7, 'storage'), { binding: 8, visibility: E, texture: { viewDimension: '2d-array' } }, { binding: 9, visibility: E, texture: { viewDimension: '2d-array' } }, { binding: 10, visibility: E, sampler: {} }] });
  pipe = await dev.createComputePipelineAsync({ layout: dev.createPipelineLayout({ bindGroupLayouts: [bgl] }), compute: { module: mod, entryPoint: 'main' } }); return dev;
}

/** scene: { pos, nor, uv (Float32 per vertex), mat, tint, flag (per tri), mats, lights, images, sky, gnd } -> renderer for both layers */
export async function prepare(sc) {
  await gpu(); const n = sc.mat.length, { nodes, ord } = buildBVH(sc.pos, n), A = new Float32Array(n * 12), AU = new Uint32Array(A.buffer), D = new Uint32Array(n * 12), DF = new Float32Array(D.buffer);
  for (let k = 0; k < n; k++) {
    const i = ord[k], p = i * 9, a = k * 12, P = sc.pos; A[a] = P[p]; A[a + 1] = P[p + 1]; A[a + 2] = P[p + 2]; for (let c = 0; c < 3; c++) { A[a + 4 + c] = P[p + 3 + c] - P[p + c]; A[a + 8 + c] = P[p + 6 + c] - P[p + c]; } AU[a + 3] = sc.flag[i]; AU[a + 7] = sc.mat[i];
    for (let c = 0; c < 3; c++) { D[a + c] = octE(sc.nor[p + c * 3], sc.nor[p + c * 3 + 1], sc.nor[p + c * 3 + 2]); DF[a + 4 + c * 2] = sc.uv[i * 6 + c * 2]; DF[a + 5 + c * 2] = sc.uv[i * 6 + c * 2 + 1]; } D[a + 3] = sc.tint[i];
  }
  const own = [], sb = (data, extra = 0) => { const b = dev.createBuffer({ size: Math.max(64, Math.ceil(data.byteLength / 16) * 16), usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST }); dev.queue.writeBuffer(b, 0, data); own.push(b); return b; };
  const mk = (k) => { const M = new Float32Array(sc.mats.length * 20); sc.mats.forEach((m, i) => M.set([...m.c, m.rough, ...m.e.map((v) => v * k), m.metal, m.trans, m.coat, m.map, m.nmap, m.arm, m.us, m.vs, m.flags, m.sheen, m.ns, m.tl, 0], i * 20)); return M; }, ml = (k) => { const L = new Float32Array(Math.max(1, sc.lights.length) * 20); sc.lights.forEach((l, i) => { const q = l.rel ? k * 3 : 1; L.set([...l.p, l.t, ...l.u, l.r, ...l.v, l.c0, ...l.n, l.c1, ...l.L.map((v) => v * q), l.pw * q], i * 20); }); return L; }; let ek = 1;
  const lay = Math.max(1, sc.images.length), tex = dev.createTexture({ size: [TS, TS, lay], format: 'rgba8unorm', viewFormats: ['rgba8unorm-srgb'], usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT }); own.push(tex);
  const cv = new OffscreenCanvas(TS, TS), g = cv.getContext('2d', { willReadFrequently: false }); g.imageSmoothingQuality = 'high';
  sc.images.forEach((im, i) => { let s = im; if (im.width !== TS || im.height !== TS) { g.clearRect(0, 0, TS, TS); g.drawImage(im, 0, 0, TS, TS); s = cv; } dev.queue.copyExternalImageToTexture({ source: s, flipY: true }, { texture: tex, origin: [0, 0, i] }, [TS, TS]); });
  const bufs = [sb(nodes), sb(A), sb(D), sb(mk(1)), sb(ml(1))], ub = dev.createBuffer({ size: 96, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }); own.push(ub); const smp = dev.createSampler({ magFilter: 'linear', minFilter: 'linear', addressModeU: 'repeat', addressModeV: 'repeat' });
  const v = (f) => tex.createView({ dimension: '2d-array', format: f });
  return {
    /** all emission, the daylight and the display spots are given in display units: divide by the exposure k */
    relate(k) { ek = Math.min(2.6, Math.max(.35, k)); dev.queue.writeBuffer(bufs[3], 0, mk(k)); dev.queue.writeBuffer(bufs[4], 0, ml(k)); },
    tris: n, async render({ W, H, mode, spp, bounces = 7, seed = 1, clamp = 4 }) {
      const nb = (s) => dev.createBuffer({ size: s, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC }), acc = nb(W * H * 16), aux = nb(W * H * 32);
      const bg = dev.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [ub, ...bufs, acc, aux].map((b, i) => ({ binding: i, resource: { buffer: b } })).concat([{ binding: 8, resource: v('rgba8unorm-srgb') }, { binding: 9, resource: v('rgba8unorm') }, { binding: 10, resource: smp }]) });
      const per = 4, u = new ArrayBuffer(96), U = new Uint32Array(u), F = new Float32Array(u); F.set([...sc.sky.map((v) => v * ek), clamp, ...sc.gnd.map((v) => v * ek), 0, 0, 1.6, 4.5, 0, -1.8, 0, 3.6, 2.7], 8);
      for (let f = 0; f * per < spp; f++) { U.set([W, H, f, per, mode, sc.lights.length, seed, bounces]); dev.queue.writeBuffer(ub, 0, u); const e = dev.createCommandEncoder(), p = e.beginComputePass(); p.setPipeline(pipe); p.setBindGroup(0, bg); p.dispatchWorkgroups(Math.ceil(W / 8), Math.ceil(H / 8)); p.end(); dev.queue.submit([e.finish()]); if (f % 4 === 3) await dev.queue.onSubmittedWorkDone(); }
      const rd = async (b, s) => { const r = dev.createBuffer({ size: s, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST }), e = dev.createCommandEncoder(); e.copyBufferToBuffer(b, 0, r, 0, s); dev.queue.submit([e.finish()]); await r.mapAsync(GPUMapMode.READ); const o = new Float32Array(r.getMappedRange().slice(0)); r.destroy(); return o; };
      const c = await rd(acc, W * H * 16), a = await rd(aux, W * H * 32), N = Math.ceil(spp / per) * per; for (let i = 0; i < c.length; i++) c[i] /= N; for (let i = 0; i < a.length; i++) a[i] /= N; acc.destroy(); aux.destroy(); return { c, a };
    }, free() { own.forEach((b) => b.destroy()); }
  };
}
