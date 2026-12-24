// Ground, facades, water. Surfaces are picked in the shader from a class stored with every vertex, so a whole tile is one draw call.
import * as THREE from 'three';
import { env, wire } from './env.js'; import { OPENING } from '../houses.js';

const blank3 = (c) => { const t = new THREE.DataArrayTexture(new Uint8Array(Array.from({ length: 32 }, () => c).flat()), 1, 1, 32); t.needsUpdate = true; return t; }, blank2 = () => { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; return t; };
/** Splits the stacked texture sheets into array textures. */
export async function loadTextures(renderer) {
  const one = async (url, srgb) => {
    const bmp = await createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), S = bmp.width, n = bmp.height / S, c = new OffscreenCanvas(S, bmp.height), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0); bmp.close();
    const t = new THREE.DataArrayTexture(new Uint8Array(g.getImageData(0, 0, S, S * n).data.buffer), S, S, n); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; return t;
  };
  const [col, nrm] = await Promise.all([one('tex/color.webp', true), one('tex/normal.webp', false)]), T = { col, nrm, wear: { value: blank2() }, back: { value: blank3([26, 22, 18, 255]) }, front: { value: blank3([0, 0, 0, 0]) } };
  T.later = Promise.all([(async () => { const b = await createImageBitmap(await (await fetch('tex/wear.webp')).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), t = new THREE.Texture(b); t.flipY = false; t.premultiplyAlpha = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; T.wear.value = t; })(), ...['back', 'front'].map(async (k) => { const r = await fetch(`tex/shops_${k}.webp`); if (!r.ok || !/image/.test(r.headers.get('content-type'))) return; const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), w = b.width, n = Math.round(b.height / 384), h = 384, c = new OffscreenCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true }), d = new Uint8Array(w * h * 4 * n); for (let i = 0; i < n; i++) { g.clearRect(0, 0, w, h); g.drawImage(b, 0, -i * h); d.set(g.getImageData(0, 0, w, h).data, i * w * h * 4); if (i % 6 === 5) await new Promise((q) => setTimeout(q)); } const t = new THREE.DataArrayTexture(d, w, h, n); t.format = THREE.RGBAFormat; t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; T[k].value = t; })]).catch((e) => console.warn(e)); return T;
}
export const TEX = /* glsl */`
precision highp sampler2DArray; uniform sampler2DArray tCol, tNrm;
float h21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
uniform sampler2D tNoise; float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return textureLod(tNoise, (i + f + .5) / 256., 0.).r; }
float fbm(vec2 p) { return vn(p) * .55 + vn(p * 2.13 + 7.1) * .29 + vn(p * 4.4 + 3.7) * .16; }
vec3 gCol, gN; float gRough, gMetal, gAO, gSp, gDir; vec3 gGlow;
uint hsu(uint a, uint b, uint c) { uint h = a * 374761393u + b * 668265263u + c * 2246822519u; h = (h ^ (h >> 13u)) * 1274126177u; return h ^ (h >> 16u); }
vec3 hs(float a, float b, float c) { uint h = hsu(uint(int(a)), uint(int(b)), uint(int(c))); return vec3(h & 1023u, (h >> 10u) & 1023u, (h >> 20u) & 1023u) / 1023.; }`;
const WEAR = /* glsl */`uniform sampler2D tWear;
vec4 wear(float i, vec2 q, vec2 gx, vec2 gy) { if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) return vec4(0.); return textureGrad(tWear, (vec2(mod(i, 4.), floor(i / 4.)) + clamp(q, .006, .994)) * .25, gx * .25, gy * .25); }`;
const PATCH = (s, body) => {
  s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `gN = vec3(0., 0., 1.); gRough = .9; gMetal = 0.; gAO = 1.; gGlow = vec3(0.); gCol = vec3(1.); gSp = 1.; gDir = 1.;\n${body}\ndiffuseColor.rgb = gCol;`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gMetal;')
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += gGlow;')
    .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= gAO; reflectedLight.indirectSpecular *= gAO * gSp; reflectedLight.directDiffuse *= mix(1., gAO, .35) * gDir; reflectedLight.directSpecular *= min(gSp, 1.3);');
};

export function groundMaterial(T) {
  const m = new THREE.MeshStandardMaterial({ roughness: .9 }); m.defines.GLOSS = '';
  return wire(m, (s) => {
    s.uniforms.tCol = { value: T.col }; s.uniforms.tNrm = { value: T.nrm }; s.uniforms.tWear = T.wear; s.uniforms.tBack = T.back; s.uniforms.tFront = T.front;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCls; flat varying float vCls;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCls = aCls;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nflat varying float vCls; uniform float uWet, uRain;' + TEX + WEAR); s.uniforms.uWet = env.uWet; s.uniforms.uRain = env.uRain;
    PATCH(s, /* glsl */`
      int c = int(vCls + .5); vec2 p = vWp.xz; float dist = length(vWp - uEye);
      vec3 fn_ = normalize(cross(dFdx(vWp), dFdy(vWp))); fn_ *= sign(fn_.y + 1e-5); // too steep to be paved: a retaining wall where it is nearly upright, else a rough green bank, with a ragged edge instead of the corners of the ground triangles
      float sy_ = dot(normalize(vNormal), viewMatrix[1].xyz), rag_ = (fbm(p * .35 + 3.) - .5) * .16 + (fbm(p * 1.7) - .5) * .07, bank_ = 0.; if (c != 13 && c != 6 && c != 8 && c != 1 && c != 2 && c != 3 && c != 14) bank_ = 1. - smoothstep(.885, .925, sy_ + rag_); if (c != 13 && c != 6 && c != 8 && fn_.y < (bank_ > .5 ? .56 : c == 4 || c == 5 ? .70 : .80)) c = 15;
      float layer = 0., size = 1.1, bump = .8; vec3 tint = vec3(1.); gRough = .82; vec2 uv = p; float big = fbm(p * .07), mid = fbm(p * .6);
      if (c == 1 || c == 3 || c == 14) { layer = 1.; size = 2.6; gRough = .86; bump = .7; tint = vec3(1.68, 1.61, 1.48); gDir = .60; gSp = .55; if (c == 3) tint = vec3(.98, .46, .36); if (c == 14) tint = vec3(.62, .8, .62); }
      else if (c == 2) { layer = 2.; size = 1.35; bump = 1.1; gRough = .66; tint = vec3(1.08, 1.07, 1.06); }
      else if (c == 4) { layer = 3.; size = 2.2; gRough = .95; tint = mix(vec3(.95, .92, .62), vec3(.8, .95, .7), big); }
      else if (c == 5) { layer = 4.; size = 2.4; gRough = .95; }
      else if (c == 6) { layer = 11.; size = 2.; bump = .4; tint = vec3(1.02, 1., .95); }
      else if (c == 7) { layer = 5.; size = 3.2; bump = .5; tint = vec3(.86, .83, .78); }
      else if (c == 8) { layer = 5.; size = 4.; tint = vec3(.12, .3, .34); gRough = .06; bump = .1; }
      else if (c == 9) { layer = 4.; size = 1.6; tint = vec3(.62, .56, .54); }
      else if (c == 10) { layer = 4.; size = 5.; bump = .2; tint = vec3(1.25, 1.2, 1.1); }
      else if (c == 12) { layer = 11.; size = 2.2; bump = .4; tint = vec3(1.16, 1.13, 1.08); }
      else if (c == 13) { layer = 8.; size = 1.6; bump = .4; tint = vec3(.92); uv = vec2(p.x + p.y, vWp.y * 1.); }
      else if (c == 15) { layer = 9.; size = 2.6; bump = 1.1; gRough = .95; gDir = .74; tint = vec3(.98, .93, .85) * (.66 + .4 * big) * (.8 + .3 * mid); vec2 h_ = normalize(fn_.xz + 1e-5); uv = vec2(dot(p, vec2(-h_.y, h_.x)), vWp.y / max(.35, sqrt(1. - fn_.y * fn_.y))); }
      vec2 q = uv / size, gx = dFdx(q), gy = dFdy(q);
      vec3 a = textureGrad(tCol, vec3(q, layer), gx, gy).rgb, n = textureGrad(tNrm, vec3(q, layer), gx, gy).rgb;
      // a second, turned copy hides the repeat
      if (c != 13 && c != 12 && c != 6 && c != 15) { vec2 r = mat2(.8, .6, -.6, .8) * q * .83 + 3.3; float k = smoothstep(.42, .58, fbm(p * .23 + 9.)); if (c == 0 || c == 2 || c == 11) k *= step(.5, fract(floor(p.x / 3.7) * .5 + 0.25)) * 0.; if (k > .01) { vec3 a2 = textureGrad(tCol, vec3(r, layer), gx, gy).rgb; a = mix(a, a2, k); } }
      gCol = a * tint; float hgt = n.b; vec2 nn = (n.rg * 2. - 1.) * bump * (1. - smoothstep(18., 60., dist));
      if (c == 0 || c == 11 || c == 12) { // limestone cubes worn smooth, with the black basalt drawing
        gCol *= vec3(.93, .905, .85) * (.80 + .26 * big) * (.93 + .12 * mid); gRough = mix(.36, .66, vn(p * 8.3) * .65 + mid * .35);
        if (c == 11) { float w = sin(p.x * 1.02 + .6 * sin(p.x * .51)) * .72, st = fract((p.y + w) / 1.9), aa = fwidth(p.y / 1.9) + .012, k = smoothstep(.0, aa, st) * (1. - smoothstep(.5, .5 + aa, st)); gCol *= mix(vec3(1.), vec3(.17, .175, .19), k * .94); }
        if (c == 0) { float band = smoothstep(.72, .78, vn(p * .035 + 4.)); vec2 d = abs(fract(vec2(p.x + p.y, p.x - p.y) / 2.4) - .5); float k = (1. - smoothstep(.045, .055, abs(d.x + d.y - .5))) + (1. - smoothstep(.09, .1, d.x + d.y)); gCol *= mix(1., .3, k * band * (1. - smoothstep(20., 70., dist) * .6)); } }
      if (c == 1 || c == 14 || c == 3) { float crack = (1. - smoothstep(.0, .035, abs(fbm(p * .45 + 20.) - .5))) * .22; gCol *= .82 + .35 * big - crack; gRough = .8 + .12 * mid; }
      if (c == 2) { gCol *= .78 + .4 * big; gRough = mix(.30, .62, vn(p * 6.1) * .7 + mid * .3); }
      if (c == 4) { gCol *= .75 + .5 * mid; }
      if (c == 6) { float t = fract((vWp.y - .1) / .15), aw = fwidth(vWp.y / .15), far = smoothstep(.4, 1.2, aw), nose = (1. - smoothstep(.0, .2 + aw, t)) ; gCol *= mix(mix(1., .5, nose), .86, far); gCol *= mix(1. + .12 * smoothstep(.8, 1., t), 1., far); }
      if (c == 8) { nn = vec2(sin(p.x * 3. + uTime * 1.4 + sin(p.y * 2.)), cos(p.y * 3.3 + uTime * 1.2)) * .05; }
      if (bank_ > .004 && c != 15) { vec2 q3 = p / 2.7, h3 = dFdx(q3), k3 = dFdy(q3); vec3 e_ = textureGrad(tCol, vec3(q3, 4.), h3, k3).rgb * vec3(.80, .74, .56), g_ = textureGrad(tCol, vec3(q3 * 1.21, 3.), h3 * 1.21, k3 * 1.21).rgb * mix(vec3(.78, .72, .50), vec3(.60, .66, .44), big); gCol = mix(gCol, mix(e_, g_, smoothstep(.22, .62, fbm(p * .42 + 17.) + .10)) * (.66 + .5 * mid), bank_); gRough = mix(gRough, .95, bank_); }
      if (dist < 70. && bank_ < .5 && (c <= 2 || c == 11 || c == 12 || c == 14)) { float fd = 1. - smoothstep(45., 70., dist); vec2 px_ = dFdx(p), py_ = dFdy(p);
        if (c == 1 || c == 14) { vec2 g = p / 7., id = floor(g); vec3 r = hs(id.x, id.y, 3.), r_ = hs(id.x, id.y, 8.); vec2 o = (fract(g) - .5 - (r.xy - .5) * .4) * 7.; float an = floor(r.z * 4.) * 1.5708 + (r_.x - .5) * .3, cs = cos(an), sn = sin(an); mat2 R = mat2(cs, -sn, sn, cs); vec2 q_ = R * o;
          if (r_.y < .12) { vec2 h_ = vec2(.6 + r_.z * 1.2, .5 + r.x * .7), e = abs(q_) - h_; float d_ = max(e.x, e.y); gCol *= mix(1., .66 + .1 * mid, (1. - smoothstep(-.02, .02, d_)) * fd); gCol *= 1. - .45 * (1. - smoothstep(.0, .035, abs(d_))) * fd; } // a repaired rectangle with its tar seam
          vec2 g2 = p / 4.3 + 5.5, i2 = floor(g2); vec3 t = hs(i2.x, i2.y, 21.); if (t.x < .2) { vec2 o2 = (fract(g2) - .5) * 4.3; float a2 = t.y * 6.283; mat2 R2 = mat2(cos(a2), -sin(a2), sin(a2), cos(a2)); float sz = 1.5 + t.z * 1.5; vec4 w_ = wear(floor(t.y * 97.) - 4. * floor(floor(t.y * 97.) / 4.) + (t.z < .22 ? 4. : 0.), R2 * o2 / sz + .5, R2 * px_ / sz, R2 * py_ / sz); gCol = mix(gCol, w_.rgb * (t.z < .22 ? .75 : .62), w_.a * .85 * fd); gRough = mix(gRough, .95, w_.a); } }
        vec2 g3 = p / 11., i3 = floor(g3); vec3 m_ = hs(i3.x, i3.y, 55.); if (m_.x < (c == 1 ? .2 : .11)) { vec2 o3 = (fract(g3) - .5 - (m_.yz - .5) * .7) * 11.; if (dot(o3, o3) < .3) { float a3 = m_.y * 40.; mat2 R3 = mat2(cos(a3), -sin(a3), sin(a3), cos(a3)); vec4 w_ = wear(8., R3 * o3 / .84 + .5, R3 * px_ / .84, R3 * py_ / .84); float in_ = (1. - smoothstep(.36, .38, length(o3))); gCol = mix(gCol, mix(gCol * .6, w_.rgb * vec3(.72, .74, .76), in_), w_.a * max(in_, .4)); gRough = mix(gRough, .42, in_ * w_.a); gMetal = .55 * in_ * w_.a; nn = mix(nn, vec2(dFdx(w_.g), dFdy(w_.g)) * 0., in_); } }
        float st_ = smoothstep(.62, .8, fbm(p * .33 + 40.)) * .22 + smoothstep(.7, .78, fbm(p * 1.7 + 11.)) * .13; gCol *= 1. - st_ * fd; if (c != 1 && dist < 18.) { vec2 g4 = p / .42, i4 = floor(g4); vec3 s_ = hs(i4.x, i4.y, 91.); if (s_.x < .16) gCol *= 1. - .5 * (1. - smoothstep(.03, .055 + .03 * s_.y, length(fract(g4) - .3 - s_.yz * .4))); } }
      gAO = mix(1., .55 + .45 * smoothstep(.15, .6, hgt), 1. - smoothstep(12., 45., dist)); if (c == 8) gAO = 1.;
      if (c == 0 || c == 2 || c == 11) { gRough = mix(.80, gRough, smoothstep(.12, .45, hgt)); { float m_ = smoothstep(3., 17., dist); gRough = mix(gRough, .46, m_); gSp = mix(.35 + .65 * smoothstep(.1, .45, hgt), 1.25, m_); gAO = mix(gAO, 1., m_ * .9); } } // only the worn tops of the stones shine, each a little differently; far away they melt into one sheen
      if (uWet > .004 && c != 8) { // rain: stone turns dark and shines, water stands in the hollows of flat ground and mirrors the street
        float flat_ = smoothstep(.9962, .9992, fn_.y), soak = c == 4 || c == 5 || c == 10 ? .35 : 1., pud = c == 4 || c == 13 || c == 15 ? 0. : smoothstep(.485, .565, fbm(p * .30 + 40.) + (.5 - hgt) * .08 - (1. - uWet) * .25) * flat_ * smoothstep(.2, .7, uWet);
        gCol *= mix(1., mix(.76, .47, soak), uWet); gRough = mix(gRough, max(gRough * .34, .09), uWet * soak); gSp = mix(gSp, 1.25, uWet * soak); nn *= 1. - .35 * uWet; gCol *= 1. - .35 * pud; gRough = mix(gRough, .035, pud); nn *= 1. - pud; gAO = mix(gAO, 1., pud); gSp = mix(gSp, 1.45, pud);
        if (uRain > .01 && dist < 24.) { for (int k = 0; k < 2; k++) { vec2 g_ = p * (k == 0 ? 3.1 : 4.3) + float(k) * 7.7, id = floor(g_); vec3 r0 = hs(id.x, id.y, 17. + float(k)); float T_ = uTime * 1.7 + r0.x * 9., t_ = fract(T_); vec3 r1 = hs(id.x, id.y, floor(T_)); vec2 o = fract(g_) - .5 - (r1.xy - .5) * .5; float l = length(o), w = l - t_ * .42; nn += o / max(l, .02) * sin(w * 44.) * exp(-abs(w) * 20.) * (1. - t_) * step(r1.z, uRain) * (.10 + .55 * pud) * (1. - smoothstep(9., 24., dist)) * soak; } }
      }
      gSnow = c == 8 ? 0. : c == 1 || c == 3 || c == 14 ? .34 : c == 2 || c == 9 ? .42 : c == 0 || c == 11 || c == 12 ? .60 : c == 6 ? .5 : .96; // trodden streets, white gardens
      gN = normalize(vec3(nn, 1.));`);
    // ground is seen from above: tangent x = east, bitangent = north
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `{ vec3 up_ = inverseTransformDirection(normal, viewMatrix), t_ = normalize(vec3(up_.y, -up_.x, 0.)), b_ = cross(up_, t_); normal = normalize((viewMatrix * vec4(normalize(t_ * gN.x - b_ * gN.y + up_ * gN.z), 0.)).xyz); }`);
  }, 'ground');
}

export function decalMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: .7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, transparent: true, depthWrite: false });
  return wire(m, (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCls; flat varying float vCls;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCls = aCls;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nflat varying float vCls;' + TEX.replace('precision highp sampler2DArray; uniform sampler2DArray tCol, tNrm;', ''));
    PATCH(s, `vec2 p = vWp.xz; if (vCls < .5 && abs(normalize(cross(dFdx(vWp), dFdy(vWp))).y) < .82) discard; if (vCls > .5) { gCol = vec3(.52, .5, .48); gRough = .28; gMetal = .9; diffuseColor.a = .96; } else { float w = fbm(p * 5.) * .6 + fbm(p * 1.1) * .5; gCol = vec3(.78, .77, .73); gRough = .62; diffuseColor.a = smoothstep(.2, .5, w) * .82; }`);
  }, 'decal');
}
/** Soft shade where walls meet the ground. */
export const shadeMaterial = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
  vertexShader: 'attribute float aCls; varying float v; void main() { v = aCls; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float v; void main() { gl_FragColor = vec4(.03, .028, .03, v * v * .5); }' });

export function buildingMaterial(T) {
  return wire(new THREE.MeshStandardMaterial({ roughness: .9 }), (s) => {
    s.uniforms.tCol = { value: T.col }; s.uniforms.tNrm = { value: T.nrm }; s.uniforms.tWear = T.wear; s.uniforms.tBack = T.back; s.uniforms.tFront = T.front;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aA, aC, aS; varying vec3 vU; flat varying float vBay; flat varying vec4 vC, vS; flat varying vec3 vNw;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvU = aA.xyz * .01; vBay = aA.w * .01; vC = vec4(aC.rgb / 255., aC.a); vC.rgb = pow(vC.rgb, vec3(2.2)); vS = aS; vNw = normalize(normal);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vU; flat varying float vBay; flat varying vec4 vC, vS; flat varying vec3 vNw;' + TEX + WEAR + /* glsl */`
      uniform sampler2DArray tBack, tFront;
      float bx(vec2 p, vec2 lo, vec2 hi, vec2 a) { vec2 q = smoothstep(lo - a, lo + a, p) * (1. - smoothstep(hi - a, hi + a, p)); return q.x * q.y; }
      float arc(float x, float w, float rise) { return rise > 0. ? rise * (1. - sqrt(max(0., 1. - min(1., x * x / (w * w))))) : 0.; }
      const vec3 BAND_[6] = vec3[6](vec3(0.038, 0.130, 0.354), vec3(0.632, 0.334, 0.058), vec3(0.280, 0.289, 0.267), vec3(0.201, 0.033, 0.025), vec3(0.076, 0.164, 0.099), vec3(0.038, 0.130, 0.354));
      vec3 gT, gF = vec3(9.);` + OPENING);
    PATCH(s, /* glsl */`
      int kind = int(vS.y + .5), T = int(vS.x + .5) >> 4, style = int(vS.x + .5) & 15, fl = int(vS.z + .5); float seed = vS.w, dist = length(vWp - uEye); vec3 N = vNw, dN_ = cross(dFdx(vWp), dFdy(vWp)); if ((kind == 9 || kind == 10) && vNw.y > .9995) { dN_ = normalize(dN_ + vec3(0., 1e-12, 0.)); N = gF = dot(dN_, uEye - vWp) < 0. ? -dN_ : dN_; } /* trim of the houses: flat faces that share their corners, stored with the normal straight up */ vec3 Tn = normalize(vec3(-N.z, 0., N.x) + vec3(1e-5, 0., 0.)); vec2 u = vU.xy; if (kind == 4) u = abs(N.y) > .7 ? vWp.xz : vec2(dot(vWp.xz, Tn.xz), vWp.y); if (kind == 9 || kind == 10) u = abs(N.y) > .7 ? vWp.xz : vec2(abs(N.x) > abs(N.z) ? vWp.z : vWp.x, vWp.y); if (kind == 3) u = vec2(dot(vWp.xz, Tn.xz), -dot(vWp, cross(N, Tn))); vec2 du = fwidth(u); float px = max(du.x, du.y), near = 1. - smoothstep(25., 80., dist);
      gT = Tn; if (abs(N.y) > .9) gT = vec3(1., 0., 0.);
      vec2 gx = dFdx(u), gy = dFdy(u); vec3 rb_ = hs(seed, 77., 5.); float rs = rb_.x, rs2 = rb_.y;
      #define TX(l, sz) textureGrad(tCol, vec3(u / (sz), l), gx / (sz), gy / (sz)).rgb
      #define NX(l, sz) textureGrad(tNrm, vec3(u / (sz), l), gx / (sz), gy / (sz)).rgb
      vec2 uw = mat2(.86, .51, -.51, .86) * u; float grime = fbm(uw * vec2(.62, .44) + seed + .5 * vn(u * 1.3)); vec2 nn = vec2(0.);
      if (kind == 3) { vec3 t = TX(7., 2.6); float a = fbm(vWp.xz * .35); t = mix(vec3(dot(t, vec3(.4, .5, .1))), t, .8) * vec3(1.02, 1.16, 1.12); gCol = mix(t, t * vec3(.70, .68, .66), smoothstep(.35, .8, a) * .75) * mix(vec3(1.), vec3(1.16, 1.1, .98), rs) * (.8 + .35 * rs2); if (fl == 1) gCol = mix(gCol, dot(t, vec3(.45)) * mix(vec3(dot(vC.rgb, vec3(.35, .5, .15))), vC.rgb, .8) * 2.3, .62); nn = (NX(7., 2.6).rg * 2. - 1.) * near * 1.1; gRough = .85; }
      else if (kind == 4) { vec3 t = TX(5., 4.); gCol = fl == 1 ? t * vC.rgb * 1.7 : t * mix(vec3(.95, .9, .84), vec3(.75, .5, .4), step(.6, rs)); gCol *= .7 + .5 * fbm(vWp.xz * .3); gRough = .95; }
      else if (kind == 5) { if (style == 1) { vec3 t = TX(6., 3.); gCol = t * vec3(1.12, 1.08, 1.) * (.72 + .4 * grime); float iv = smoothstep(.58, .66, fbm(u * vec2(.17, .05) + seed) + .24 * (vn(u * 3.1) - .5) + .11 * (u.y - 1.1)); if (iv > .01) { float k_ = vn(u * 11.) * .6 + vn(u * 23.) * .4; gCol = mix(gCol, TX(3., .8) * vec3(.66, .78, .42) * (.22 + .85 * k_), iv * smoothstep(.2, .35, k_ + iv * .3)); nn = vec2(vn(u * 11. + 3.) - .5, k_ - .5) * 1.5 * near * iv; } } else { gCol = TX(9., 2.6) * vec3(1.05, 1., .92) * (.75 + .4 * grime); nn = (NX(9., 2.6).rg * 2. - 1.) * near; } gRough = .95; }
      else if (kind == 11) { // attic window
        vec2 aa = du * .6 + 1e-4, p = u; float hole = bx(p, vec2(-.4, .2), vec2(.4, 1.36), aa), e_ = min(min(p.x + .4, .4 - p.x), min(p.y - .2, 1.36 - p.y)), fr = max(max(1. - smoothstep(.05, .05 + aa.x, e_), 1. - smoothstep(.026, .026 + aa.x, abs(p.x))), 1. - smoothstep(.02, .02 + aa.y, abs(p.y - .94))); vec3 r_ = hs(vBay, seed, 9.), w_ = vC.rgb * (.62 + .5 * TX(6., 3.4)) * (.82 + .2 * grime);
        w_ = mix(w_, TX(8., 1.7) * 1.05, bx(p, vec2(-.52, .1), vec2(.52, 1.48), aa)); float on = step(.6, r_.x) * smoothstep(.25, .7, uNight); gCol = mix(w_, mix(mix(vec3(.035, .04, .045), vec3(.4, .38, .33), step(.55, r_.y) * step(p.y, .9)), vec3(.8, .79, .74), fr), hole); gRough = mix(.85, .07, hole * (1. - fr)); gGlow = vec3(1., .7, .38) * on * hole * (1. - fr) * .8 * uNight; gCol *= mix(.6, 1., smoothstep(0., .25, 1.62 - p.y)); }
      else if (kind == 12) { // a balcony closed with aluminium windows
        vec2 aa = du * .6 + 1e-4; float n_ = floor(u.x / .64), x_ = mod(u.x, .64) - .32, y_ = u.y; vec3 r_ = hs(n_, seed, 23.); float fr = max(1. - smoothstep(.03, .03 + aa.x, .32 - abs(x_)), max(1. - smoothstep(.03, .03 + aa.y, abs(y_ - 1.12)), 1. - smoothstep(.05, .05 + aa.y, min(y_, 1.55 - y_)))); vec3 in_ = mix(vec3(.05, .055, .06), vec3(.5, .47, .42) * (.8 + .2 * sin(u.x * 50.)), step(.52, r_.x) * step(y_, 1.1 + r_.z)); in_ = mix(in_, vec3(.6, .6, .57) * (.85 + .15 * step(.4, fract(y_ * 16.))), step(.78, r_.y) * step(1.5 - r_.z, y_));
        fr = mix(fr, .22, smoothstep(.08, .25, px)); gCol = mix(in_, vC.rgb * .95, fr); gRough = mix(.06, .4, fr); gGlow = vec3(1., .74, .44) * step(.7, hs(seed, floor(vWp.y / 2.9), 3.).x) * smoothstep(.3, .7, uNight) * uNight * (1. - fr) * .6; }
      else if (kind == 6) { vec3 t = TX(3., 1.4); float k = fbm(vWp.xz * 6. + vWp.y * 5.); gCol = t * vec3(.62, .8, .5) * (.4 + k); gRough = .95; nn = vec2(k - .5, fbm(vWp.zy * 7.) - .5) * 1.6; }
      else if (kind == 7) { gCol = TX(8., 1.9) * (.5 + .5 * smoothstep(-1., 2., vWp.y)) * mix(vec3(1.), vec3(.5, .56, .42), (1. - smoothstep(.2, 1.2, vWp.y))); nn = (NX(8., 1.9).rg * 2. - 1.) * near; }
      else if (kind == 8) { gCol = TX(6., 3.) * vC.rgb * .9; }
      else if (kind == 9) { gCol = mix(vec3(1.), TX(8., 2.2) * 1.25, .7) * vC.rgb; gRough = .8; }
      else if (kind == 10) { gCol = TX(6., 2.) * vC.rgb * 1.15 * (.75 + .35 * grime); }
      else {
        // ------------------------------------------------ a wall
        float gf = GF_[T], fh = FH_[T], v = u.y, vg = vU.z, bay = vBay, lv = vC.a; vec3 plaster = TX(6., 3.4), wall = vC.rgb * (.62 + .5 * plaster) * 1.02; 
        float topd_ = lv < 1. ? 99. : gf + (lv - 1.) * fh; if (dist < 90.) { vec4 w_ = wear(12., vec2(fract(u.x / 4.3 + rs), (topd_ - v) / (1.6 + 2.2 * rs2)), gx / 4.3, gy * .4); wall = mix(wall, wall * w_.rgb * 1.5, w_.a * .5 * rs * (1. - smoothstep(55., 90., dist))); } wall *= .86 + .2 * grime; wall *= mix(.72, 1., smoothstep(-.2, 1.6, vg)); if (near > .01) { vec3 pl_ = NX(6., 3.4), pf_ = NX(6., 1.15); vec2 q_ = u * 1.7 + seed; float a_ = vn(q_); nn = ((pl_.rg * 2. - 1.) + (pf_.rg * 2. - 1.) * .55 * (1. - smoothstep(6., 22., dist))) * near * mix(.55, 1., smoothstep(.02, .32, abs(dot(N, uSun)))); wall *= 1. + near * ((pl_.b - .5) * .20 + (pf_.b - .5) * .16 + (a_ - .5) * .07); } gRough = .88; // trowel marks in two sizes
        { float f_ = v < gf ? 0. : floor((v - gf) / fh) + 1.; vec3 t_ = hs(seed, f_ + 3., 211.); wall *= (.955 + .09 * t_.x) * mix(vec3(1.02, 1., .97), vec3(.985, 1., 1.02), t_.y); } /* no two storeys were painted from the same bucket */ wall *= .90 + .2 * fbm(uw * .29 + seed * 3.); wall = mix(wall, vec3(dot(wall, vec3(.33))) * vec3(1.06, 1.03, .96), .13 * smoothstep(.3, .8, fbm(uw * .37 + seed * 5.)));
        vec3 stone = TX(8., 1.7); stone = mix(vec3(dot(stone, vec3(.3, .55, .15))), stone, .55) * vec3(1.03, 1.01, .985); vec2 sn = (NX(8., 1.7).rg * 2. - 1.) * near * .7;
        bool az = style == 1 && kind == 1; 
        if (az) { vec2 b = vec2(mod(floor(seed), 2.), mod(floor(seed * .5), 2.)) * .5, tl = u / .56, f = fract(tl) * .5 + b + vec2(0., 0.); float lod = smoothstep(.014, .06, px); vec3 t = textureGrad(tCol, vec3(clamp(fract(tl), .004, .996) * .5 + b, 10.), gx / 1.12, gy / 1.12).rgb; vec3 av = textureLod(tCol, vec3(b + .25, 10.), 9.).rgb; vec3 tile = mix(t, av, lod); tile *= mix(vec3(1.), vC.rgb / max(dot(vC.rgb, vec3(.33)), .05), .10); vec2 gr = abs(fract(u / .14) - .5); tile *= .90 + .16 * grime; tile *= 1. - .14 * smoothstep(.46, .5, max(gr.x, gr.y)) * (1. - lod); tile *= .9 + .2 * h21(floor(u / .14)); wall = tile; gRough = mix(.16, .4, lod); nn = (vec2(h21(floor(u / .14)), h21(floor(u / .14) + 9.)) - .5) * .05 * near; }
        if (style == 3) { wall = mix(wall, stone * vC.rgb * 1.5, .75); nn = sn; }
        if (dist < 90. && (kind == 1 || kind == 2 || kind == 0) && !az && style != 2) { float fd = 1. - smoothstep(55., 90., dist); // years of weather
          if (rs > .56 && style != 3) { float bias = .20 * (1. - smoothstep(.0, 1.5, vg)) + .05 * rs2, d0 = fbm(u * .62 + seed * 7.) + bias + .06 * vn(u * 7.), th = .86 - .09 * rs, m_ = smoothstep(th, th + .018, d0), rim = smoothstep(th - .03, th, d0) * (1. - m_); float dn = fbm((u + vec2(.0, .035)) * .62 + seed * 7.) + bias + .06 * vn((u + vec2(0., .035)) * 7.) - d0; vec3 raw_ = TX(9., 1.9); raw_ = rs2 > .6 ? mix(vec3(dot(raw_, vec3(.33))), raw_, .45) * vec3(1.02, .95, .86) : TX(5., 2.) * vec3(.92, .86, .77); wall = mix(wall, raw_ * (.72 - clamp(dn * 9., -.3, .35)), m_ * fd); wall *= 1. + .16 * rim * fd; if (m_ > .5) nn = (NX(9., 1.9).rg * 2. - 1.) * near * 1.2; } 
          vec4 dk = wear(13., vec2(fract(u.x / 3.1 + rs), 1. - vg / 1.25), gx / 3.1, gy / 1.25); wall = mix(wall, dk.rgb * .9, dk.a * .75 * fd); 
          if (kind != 2) { vec2 gc_ = vec2(floor(u.x / 3.4), seed); vec3 t_ = hs(gc_.x, seed, 131.); if (t_.x < (rs2 > .35 ? .26 : .07) && (int(vS.z + .5) & 1) == 0 && T != 2) { vec2 q_ = vec2(1. - (fract(u.x / 3.4) - .1 - t_.y * .3) * 3.4 / 1.5, 1. - (vg - .55 - t_.z * .5) / .95); if (q_.x > 0. && q_.x < 1. && q_.y > 0. && q_.y < 1.) { float id_ = floor(t_.y * 7.99); vec4 w_ = wear(14. + step(.5, t_.z), (vec2(mod(id_, 4.), floor(id_ / 4.)) + q_) * vec2(.25, .5), gx * vec2(.25, .5) / 1.5, gy * vec2(.25, .5) / .95); wall = mix(wall, mix(w_.rgb * .5, vec3(.03, .03, .035), step(.45, fract(t_.z * 7.))), w_.a * .85 * fd); } }
            if (t_.z > .7) { vec2 e_ = abs(vec2(fract(u.x / 3.4) - .5, (vg - 1.) / 3.4)) - vec2(.32, .2 + .12 * t_.y); wall *= 1. + (t_.x - .4) * .22 * (1. - smoothstep(.0, .012, max(e_.x, e_.y))); } } }
        float g = v - vg; // where the ground is, in wall coordinates
        float base = kind == 0 ? 0. : T == 1 ? (rs2 < .82 ? .55 + .5 * rs2 + .07 * (vn(u * .9) - .5) : 0.) : style == 2 ? .35 : .85, isBase = (1. - smoothstep(base - px, base + px, vg)) * step(.01, base); 
        // which storey
        float f = v < gf ? 0. : floor((v - gf) / fh) + 1., y = v < gf ? v : mod(v - gf, fh); bool win = bay > .5 && f < lv && kind != 0; float bi = win ? floor(u.x / bay) : 0., x = win ? (fract(u.x / bay) - .5) * bay : 0.; float sl_ = abs(gx.x) > abs(gy.x) ? dFdx(g) / gx.x : dFdy(g) / (abs(gy.x) > 1e-6 ? gy.x : 1.), gC = g - clamp(sl_, -.7, .7) * x; if (win && v < 0. && gC < -.9) { f = floor(v / fh); y = v - f * fh; } g -= f < 0. ? f * fh : f > .5 ? gf + (f - 1.) * fh : 0.; vec2 cell = vec2(bi + seed * 3., f + rs * 9.); vec3 r_ = hs(bi, f + 40., seed); float r1 = r_.x, r2 = r_.y, r3 = r_.z;
        bool shop = (fl & 1) == 1 && f < .5, door = false, gate = false, brick = false; int bal = (fl >> 1) & 3; vec4 o_ = vec4(-.5, .7, .5, 2.4); float mull = style == 4 ? 2. : 1., frameW = 0., rise = 0., ox = 0.;
        if (gC > .85 || gC < -1.9) shop = false; if (win) win = opening(T, style, kind == 1, shop, (fl & 8) > 0, bal, seed, rs, rs2, bay, lv, bi, f, gC, r_, o_, frameW, rise, ox, door, gate); vec2 lo = o_.xy, hi = o_.zw; x -= ox;
        bool paintB = T == 1 && kind == 1 && rs2 < .5; vec3 bandC = BAND_[min(5, int(rs * 6.))] * (.7 + .4 * plaster.r);
        if (T > 1 && kind == 1) { // what covers the ground floor, and what runs under the eaves
          if (T == 2 && v < gf - .02) { float j_ = min(abs(fract(v / .46) - .5), 1.); wall = stone * .98 * (1. - .30 * smoothstep(.465, .49, j_) * near); nn = sn; }
          else if (T == 4) { if (v < gf - .3) { float j_ = abs(fract(v / .38) - .5); wall = mix(stone, wall, .35) * (1. - .42 * smoothstep(.44, .485, j_) * (1. - smoothstep(.03, .12, px))); nn = vec2(0., (fract(v / .38) - .5) * smoothstep(.42, .48, j_)) * near; }
            float a_ = topd_ + .02, b_ = topd_ + .5; if (v > a_ && v < b_ + .06) { vec2 q_ = vec2(u.x / .96, (v - a_) / .48 * .5); float lod = smoothstep(.014, .06, px); vec2 b2 = vec2(mod(floor(seed / 4.), 2.), mod(floor(seed / 8.), 2.)) * .5; vec3 t_ = mix(textureGrad(tCol, vec3(fract(q_) * .5 + b2, 10.), gx * .5, gy * .5).rgb, textureLod(tCol, vec3(b2 + .25, 10.), 9.).rgb, lod), k_ = rs2 < .3 ? vec3(.35, .85, .55) : rs2 < .6 ? vec3(1.25, .82, .30) : rs2 < .85 ? vec3(.40, .62, 1.3) : vec3(1.1, .42, .35); float w_ = abs(sin(u.x * 3.27)) * .30 + .07; vec3 gr_ = k_ * mix(vec3(.62), t_, .55); gr_ = mix(gr_, vec3(.92, .88, .74), (1. - smoothstep(.0, .02, abs((v - a_) - w_) - .02 - px)) * .9); wall = mix(gr_ * .8, stone, step(b_, v) + (1. - step(.05, v - a_))); gRough = .25; nn = vec2(0.); } }
          else if (T == 5) { float sp_ = rs2 > .62 ? step(abs(x), hi.x + .07) * step(gf, v) * step(v, topd_) : 0.; wall = mix(wall, wall * (rs < .5 ? vec3(.62, .60, .56) : vec3(1.15, 1.12, 1.06)), sp_); if (v < gf - .15) { vec3 m_ = rs < .3 ? vec3(.92, .74, .64) : rs < .55 ? vec3(.62, .62, .60) : rs < .75 ? vec3(.88, .84, .74) : vec3(.16, .19, .17); vec2 j_ = abs(fract(u / vec2(1.1, .72) + vec2(.5 * mod(floor(v / .72), 2.), 0.)) - .5); float ve = fbm(uw * vec2(1.6, .9) + seed); wall = m_ * (.62 + .22 * ve + .35 * smoothstep(.46, .5, vn(uw * 2.3 + seed)) * .3) * (1. - .35 * smoothstep(.488, .497, max(j_.x, j_.y)) * near); gRough = .24; nn = vec2(0.); } } }
        if (T == 6 && kind != 0) { wall *= vec3(.80, .77, .71) * (.72 + .5 * fbm(u * vec2(1.9, .35) + seed)); brick = r3 < .72; if (az) { vec2 i_ = floor(u / .14); if (fbm(i_ * .11 + seed) + .12 * h21(i_) > .66) { wall = TX(5., 2.) * vec3(.80, .74, .66); gRough = .95; } } }
        if (kind != 0 && dist < 130. && T != 2 && T != 5 && !az) { float iv_ = hs(seed, 5., 61.).x; if (iv_ > .95) { float k0 = fbm(u * vec2(.34, .20) + seed * 3.), h_ = 2. + 5. * hs(seed, 6., 61.).y, m_ = smoothstep(.0, .10, k0 + .16 * vn(u * 5.) - .07 - vg / h_ * .6); if (m_ > .01) { float k_ = vn(u * 11.) * .6 + vn(u * 23.) * .4; wall = mix(wall, TX(3., .8) * vec3(.66, .78, .42) * (.22 + .85 * k_), m_ * smoothstep(.18, .34, k_ + m_ * .35)); nn = mix(nn, vec2(vn(u * 11. + 3.) - .5, k_ - .5) * 1.5 * near, m_); gRough = mix(gRough, .8, m_); } } } // ivy
        vec2 p = vec2(x, y), aa = du * .6 + 1e-4; vec3 litCol = vec3(0.), refl = vec3(0.); float fade = win ? smoothstep(.09, .34, px) : 0.; vec3 far = wall;
        if (isBase > 0. && T != 5) { wall = mix(wall, (T == 1 ? bandC * 1.35 : stone * .97) * mix(.75, 1., smoothstep(-.1, .5, vg)), isBase); if (isBase > .5 && T != 1) { nn = sn; gRough = .8; } }
        if (kind != 0 && style != 2 && T != 1 && v > 0.) { float b = (1. - smoothstep(.07, .07 + aa.y, abs(v - gf + .14))) * step(1.5, lv); wall = mix(wall, stone, b * .9); } // string course over the ground floor
        if (kind != 0 && dist < 90. && v > 0.) { float k_ = 1. - smoothstep(50., 90., dist), run = smoothstep(.38, .72, vn(vec2(u.x * 9.5 + seed * 3., v * .45))) * .7 + .3 * vn(vec2(u.x * 31., v * .8)); // rain runs off ledges and eaves in streaks, and splashes dirt on the foot of the wall
          float d1 = gf - .21 - v, d2 = topd_ - v, w_ = 0.; if (style != 2 && lv > 1.5 && d1 > 0.) w_ += exp(-d1 * 2.1) * .42; if (d2 > 0.) w_ += exp(-d2 * 1.15) * .5; wall *= mix(vec3(1.), vec3(.50, .47, .43), min(w_ * run * (az ? .45 : 1.), .75) * k_);
          float sp = 1. - smoothstep(.05, .45 + .75 * grime, vg); wall *= mix(vec3(1.), vec3(.60, .55, .48), sp * (.55 + .35 * run) * k_); wall *= 1. - .34 * (1. - smoothstep(.0, .14, vg)) * k_; }
        if (win) {
          float ar_ = arc(x, hi.x, rise), ao_ = arc(x, hi.x + frameW, rise), sur = bx(p, lo - frameW, hi + vec2(frameW, frameW * 1.25), aa) * (1. - smoothstep(-aa.y, aa.y, p.y + ao_ - hi.y - frameW * 1.25)), hole = bx(p, lo, hi, aa) * (1. - smoothstep(-aa.y, aa.y, p.y + ar_ - hi.y)); if (style != 2 && f > .5 && lo.y > .3) sur = max(sur, bx(p, vec2(lo.x - frameW - .06, lo.y - .13), vec2(hi.x + frameW + .06, lo.y), aa)); // sill
          if (lo.y > .3 && dist < 80.) { vec2 q_ = vec2((x - lo.x + frameW) / (hi.x - lo.x + 2. * frameW), (lo.y - .12 - y) / (.7 + r3)); vec4 w_ = wear(12., vec2(q_.x * .5 + r1 * .5, q_.y), gx * .4, gy * .8); wall = mix(wall, wall * w_.rgb * 1.3, w_.a * (.25 + .6 * r2) * (1. - smoothstep(50., 80., dist))); 
            float e_ = abs(x) - (max(-lo.x, hi.x) + frameW + .02), dn_ = lo.y - .13 - y; if (dn_ > 0. && dist < 45.) wall *= 1. - (.16 + .3 * r2) * exp(-e_ * e_ * 340.) * exp(-dn_ * (1.3 + 2. * r3)) * (1. - smoothstep(25., 45., dist)); } // run-off under the sill, darkest below its two ends
          vec3 sc = paintB ? bandC * 1.35 : T == 5 ? vec3(.74, .72, .67) : stone * 1.03; wall = mix(wall, sc, sur * step(.01, frameW)); if (sur > .5 && frameW > 0.) { gRough = .8; nn = sn * .6; }
          if (hole > .001) {
            vec3 V = normalize(uEye - vWp); vec3 vt = vec3(dot(V, Tn), V.y, max(dot(V, N), .08)); float dep = shop ? .28 : style == 2 ? .16 : T == 1 ? .26 : .2; vec2 q = p - vt.xy / vt.z * dep * (1. - smoothstep(30., 70., dist)); // the pane sits back in the wall
            float aq_ = arc(q.x, hi.x, rise), top_ = hi.y - aq_; bool side = q.x < lo.x || q.x > hi.x || q.y > top_ || (q.y < lo.y && lo.y > -1.); vec3 c; 
            if (side) { c = (style == 2 ? wall : stone) * (q.y > top_ ? .45 : .72); gRough = .85; nn = vec2(0.); }
            else {
              vec2 w = hi - lo, m = p; float fr; vec3 paint = style == 2 ? vec3(.12, .12, .13) : rs2 < .6 ? vec3(.86, .85, .8) : rs2 < .8 ? vec3(.05, .15, .1) : vec3(.2, .09, .05); float glassy = 1.;
              float fw = .055, ex = min(q.x - lo.x, hi.x - q.x), ey = min(top_ - q.y, lo.y > -1. ? q.y - lo.y : 9.); fr = 1. - smoothstep(fw - aa.x, fw + aa.x, min(ex, ey)); 
              if (shop) { float k = mod(q.x + bay, bay * .42); fr = max(fr, (1. - smoothstep(.03, .03 + aa.x, abs(q.x)))); fr = max(fr, (1. - smoothstep(.03, .03 + aa.y, abs(q.y - 2.15)))); if (r1 > .4 && vg < .1) fr = 1.; paint = rs2 < .3 ? vec3(.04, .09, .07) : rs2 < .6 ? vec3(.10, .05, .03) : rs2 < .8 ? vec3(.03, .05, .1) : vec3(.6, .57, .5); }
              else if (gate) { fr = 1.; float s_ = fract(rs2 < .5 ? q.x * 7. : q.y * 9.); paint = (rs < .3 ? vec3(.07, .16, .12) : rs < .55 ? vec3(.33, .34, .33) : rs < .75 ? vec3(.26, .08, .05) : vec3(.52, .50, .45)) * (.72 + .28 * smoothstep(.0, .14, min(s_, 1. - s_))) * (1. - .5 * (1. - smoothstep(.012, .012 + aa.x, abs(q.x)))); }
              else if (door && T == 5) { fr = max(max(1. - smoothstep(.07, .07 + aa.x, ex), 1. - smoothstep(.04, .04 + aa.x, abs(q.x))), max(1. - smoothstep(.05, .05 + aa.y, abs(q.y - 2.1)), step(q.y - g, .22))); paint = rs < .6 ? vec3(.58, .59, .58) : vec3(.20, .13, .08); }
              else if (door) { fr = 1.; vec2 d = vec2(abs(q.x) - .31, mod(q.y - g, .82) - .41); float pan = smoothstep(.0, .02, max(abs(d.x) - .2, abs(d.y) - .3)); paint = (rs < .3 ? vec3(.05, .17, .1) : rs < .5 ? vec3(.3, .05, .04) : rs < .7 ? vec3(.04, .1, .2) : rs < .85 ? vec3(.21, .1, .05) : vec3(.55, .53, .48)) * (.75 + .3 * pan) * (1. - .6 * (1. - smoothstep(.015, .015 + aa.x, abs(q.x)))); if (q.y > 2.25) { fr = 0.; } if (style == 4) paint = vec3(.16, .3, .24) * (.8 + .2 * step(.5, fract(q.x * 5.))); }
              else { fr = max(fr, (1. - smoothstep(.034, .034 + aa.x, abs(mull > 1.5 ? mod(q.x + .5, 1.) - .5 : q.x)))); float bars = style == 2 ? 9. : (w.y > 2. ? w.y * .28 : w.y * .34); fr = max(fr, (1. - smoothstep(.02, .02 + aa.y, abs(mod(hi.y - q.y, bars)) )) * step(.1, hi.y - q.y) * step(style == 2 ? 9. : 0., 1.)); }
              if (((T == 2 && f < .5) || f < -.5) && !door && !gate && !shop) { float b_ = max(1. - smoothstep(.012, .012 + aa.x, abs(mod(q.x, .13) - .065)), 1. - smoothstep(.014, .014 + aa.y, abs(mod(q.y, .52) - .26))); fr = max(fr, b_ * (1. - smoothstep(.03, .1, px))); paint = mix(paint, vec3(.03, .032, .035), b_); } // iron bars
              float shut = (style < 1 || style == 1) && f > .5 && T != 4 && T != 2 ? step(T == 1 ? .72 : .8, r2) : 0.; float roll = style == 2 ? step(hi.y - w.y * r2 * .9, q.y) * step(.35, r3) : 0.;
              vec3 room = mix(vec3(.03, .034, .04), vec3(.085, .075, .065), r3) * (1. - .5 * smoothstep(lo.y, hi.y, q.y)); float cur = f > .5 || !shop ? step(.42, r3) * smoothstep(.02, .06, abs(q.x) - .5 * w.x * (.35 + .5 * r1) * step(.6, r2)) : 0.; room = mix(room, vec3(.5, .48, .43) * (.55 + .12 * sin(q.x * 60.)), cur * .85 * float(!shop)); if (!shop && f > .5) { float lace = step(.62, r1) * (1. - smoothstep(lo.y + w.y * .62, lo.y + w.y * .62 + .02, q.y)) * (.72 + .28 * step(.42, h21(floor(q * 46.)))); room = mix(room, vec3(.62, .60, .55) * (.8 + .16 * sin(q.x * 34. + r2 * 9.)), lace * .9); }
              vec3 inside = vec3(0.); float shopOn = 1.;
              if (shop) { float cat = floor(vS.z / 16.), var_ = step(.5, hs(floor(bi / 2.), seed, 17.).x), w_ = hi.x - lo.x, sl_ = (r3 - .5) * max(0., 3.5 - w_); vec2 e0 = vec2(0., 1.6), b_ = vec2(q.x + sl_, q.y - g), pb = (b_ - vt.xy / vt.z * 2.3 - e0) * .66 + e0, pf = (b_ - vt.xy / vt.z * .32 - e0) * .933 + e0; vec2 ub = clamp(vec2(.5 - pb.x / 3.6, 1. - pb.y / 2.7), .012, .988), uf = vec2(.5 - pf.x / 3.6, 1. - pf.y / 2.7); float ly = cat * 2. + var_; vec2 k_ = vec2(1. / 3.6, 1. / 2.7); inside = textureGrad(tBack, vec3(ub, ly), gx * k_ * .7, gy * k_ * .7).rgb; vec4 fr_ = textureGrad(tFront, vec3(clamp(uf, .004, .996), ly), gx * k_, gy * k_); fr_.a *= step(0., uf.x) * step(uf.x, 1.) * step(0., uf.y); inside = mix(inside * .9, fr_.rgb, fr_.a); shopOn = mix(1., step(.16, h21(cell + 2.2)), smoothstep(.3, .7, uNight)); room = vec3(.012); }
              c = room; gRough = .04; gMetal = 0.; nn = (vec2(h21(cell + floor(q.x > 0. ? 1. : 0.)), r2) - .5) * .035; 
              float on = step(.56, h21(cell + 2.2)) * smoothstep(.25, .7, uNight + r1 * .25 - .12); litCol = shop ? inside * mix(.52, 1.0, uNight) * (.12 + .88 * shopOn) : mix(vec3(1., .62, .28), vec3(1., .82, .58), r2) * (.55 + .9 * r3) * on * (.62 + .25 * sin(q.x * 60.) * cur) * uNight; 
              { vec3 Rv = reflect(-V, N) + Tn * nn.x * 1.6 + vec3(0., nn.y * 1.6, 0.); float tt = 10. / max(dot(Rv, N), .12), hy = vg + Rv.y * tt, hx = u.x + dot(Rv, Tn) * tt, id = floor(hx / 8.), rf = 9. + 7. * h21(vec2(id, 4.)); vec2 ww = abs(vec2(fract(hx / 2.6), fract(hy / 3.1)) - .5); float skyM = smoothstep(-.5, .5, hy - rf) , F = .11 + .89 * pow(1. - clamp(dot(V, N), 0., 1.), 5.); vec3 opp = mix(vec3(.62, .54, .38), mix(vec3(.6, .36, .26), vec3(.62, .62, .58), h21(vec2(id, 9.))), h21(vec2(id, 2.))) * (1. - .42 * (1. - smoothstep(.2, .36, max(ww.x * 1.2, ww.y)))) * (.4 + .6 * smoothstep(0., 8., hy)); gSp = mix(.08, 2.1, skyM); refl = opp * (uFogCol2 * .55) * F * (1. - skyM) * 1.9;
              #ifdef STREET
                float k_ = uProbe > .5 ? 0. : stNear(vWp); if (k_ > 0.) { vec3 w_ = normalize(Rv + Tn * (vn(q * 2.1 + r1 * 9.) - .5) * .022 + vec3(0., (vn(q.yx * 2.7 + r2 * 7.) - .5) * .018, 0.)); refl = mix(refl, stMirror(vWp, w_, shop ? 0. : .5) * F, k_); gSp *= 1. - k_; } // the real street, a little wavy as old glass is
              #endif
              }
              if (shut > .5) { c = (rs < .5 ? vec3(.06, .19, .13) : vec3(.3, .32, .3)) * (.7 + .3 * smoothstep(.2, .5, abs(fract(q.y * 14.) - .5))); gRough = .6; litCol *= 0.; nn = vec2(0., (fract(q.y * 14.) - .5) * near * .6); }
              if (T == 6 && !shop && !gate || (T == 0 && kind == 1 && f > .5 && r3 > .955)) { fr = 0.; refl = vec3(0.); litCol = vec3(0.); gRough = .92; nn = vec2(0.); float ed = smoothstep(0., .1, min(ex, ey));
                if (T == 0) { c = mix(far, vec3(dot(far, vec3(.33))), .2) * .80; } else if (brick) { vec2 b_ = q / vec2(.40, .20); b_.x += .5 * mod(floor(b_.y), 2.); vec2 j_ = abs(fract(b_) - .5); float m_ = smoothstep(.44, .475, max(j_.x + .03, j_.y)) * (1. - .75 * smoothstep(.006, .025, px)); vec3 k_ = rs2 < .5 ? vec3(.40, .385, .36) : vec3(.42, .20, .12); c = mix(k_ * (.75 + .4 * h21(floor(b_) + seed)), vec3(.46, .44, .40), m_) * (.7 + .4 * grime); nn = vec2(0., (fract(b_.y) - .5) * m_ * near); } else if (r1 > .5) { float s_ = fract(q.y * 5.3 + .1 * sin(q.x * 3.)); c = vec3(.30, .23, .16) * (.7 + .5 * h21(vec2(floor(q.y * 5.3), bi))) * (.5 + .5 * smoothstep(0., .1, min(s_, 1. - s_))); } else c = vec3(.022, .021, .02) + vec3(.05, .046, .04) * smoothstep(.5, .62, fbm(q * 1.4 + seed + bi)) * step(q.y, lo.y + .9); c *= mix(.6, 1., ed); }
              if (roll > .5) { c = vec3(.62, .61, .58) * (.8 + .2 * step(.3, fract(q.y * 18.))); gRough = .7; litCol *= 0.; }
              if (shop && dist < 60.) { float dr = step(.4, r1) * step(abs(q.x), .52); fr = max(fr, dr * max((1. - smoothstep(.05, .05 + aa.x, abs(abs(q.x) - .5))), (1. - smoothstep(.05, .05 + aa.y, q.y - g - .1)))); if (r1 > .4 && abs(q.x) < .5) { float hd = bx(vec2(q.x - .36, q.y - g), vec2(-.018, .85), vec2(.018, 1.35), aa); fr = max(fr, hd); paint = mix(paint, vec3(.7, .68, .62), hd); } }
              if (fr > .01) { c = mix(c, paint * (.82 + .25 * vn(q * 14.)), fr); gRough = mix(gRough, .5, fr); litCol *= 1. - fr; refl *= 1. - fr; gSp = mix(gSp, .8, fr); }
              float shd = smoothstep(.0, .35, top_ - q.y + .02) * smoothstep(-.02, .14, ex); c *= mix(.45, 1., shd); litCol *= mix(.6, 1., shd); 
              gMetal = 0.;
            }
            wall = mix(wall, c, hole); litCol *= hole; refl *= hole; if (hole < .5) gSp = 1.; if (hole < .5) { gRough = .85; }
          }
          far = mix(far * (1. - isBase * .1), mix(vec3(.11, .12, .13), stone, .3), .27); wall = mix(wall, far, fade); gRough = mix(gRough, .7, fade); if (fade > .5) { litCol = vec3(1., .68, .34) * step(.55, h21(cell + 2.2)) * float(T != 6) * smoothstep(.25, .7, uNight + r1 * .25 - .12) * uNight * .22 * step(abs(x), bay * .3) * step(.5, y) * step(y, 2.6); }
        }
        float topd = topd_; wall *= mix(.8, 1., smoothstep(0., .5, abs(v - topd - .2))); // shade under the eaves
        gCol = wall; gGlow = litCol + refl * (1. - fade); gAO = mix(.60, 1., smoothstep(0., 2.2, vg));
      }
      gN = normalize(vec3(nn, 1.));`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `{ vec3 n_ = vNw * faceDirection, b_; if (gF.x < 5.) n_ = gF; b_ = cross(n_, gT); normal = normalize((viewMatrix * vec4(normalize(gT * gN.x + b_ * gN.y + n_ * gN.z), 0.)).xyz); }`);
  }, 'building');
}

/** The Tagus. */
export function waterMaterial() {
  return wire(new THREE.MeshStandardMaterial({ color: '#2b5560', roughness: .1, metalness: 0 }), (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      vec2 wv(vec2 p, float t) { vec2 g = vec2(0.); float a = 1., f = .06; vec2 d = vec2(.8, .6); for (int i = 0; i < 9; i++) { float ph = dot(d, p) * f + t * sqrt(f * 9.8) * .55; float c = cos(ph + sin(ph * .7 + float(i))); g += d * c * a * f; d = mat2(.62, .78, -.78, .62) * d; f *= 1.62; a *= .60; } return g; }`)
      .replace('#include <map_fragment>', `float wd = length(vWp - uEye); vec2 wg = wv(vWp.xz, uTime) * mix(1.15, .28, smoothstep(60., 1400., wd)); diffuseColor.rgb *= .8 + .25 * sin(vWp.x * .003 + vWp.z * .005);`)
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(normalize(vec3(-wg.x, 1., -wg.y)), 0.)).xyz);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.09, .3, smoothstep(80., 1500., wd));');
  }, 'water');
}
