// The surface of the landmark models: their colour comes from the vertices, this adds what stone does outdoors. Grain, joints between the blocks, soot where no rain comes, pale runs where it does.
// Only light, dull colours count as stone; bronze, iron, roof tiles and painted walls get a little unevenness and nothing else.
import { propMat } from './env.js'; import { TEX } from './materials.js';
/** joint: -1 painted walls, 0 smooth carved stone or plaster, up to 1 clearly visible courses of blocks, 2 rough masonry of field stones.
    dirt: how much soot and rain runs, 1 for old stone, less for plaster and new buildings. */
export function stoneMaterial(tex, joint = 0, dirt = 1) {
  return propMat({ roughness: .85, metalness: 0 }, (s) => {
    s.uniforms.tCol = { value: tex.col }; s.uniforms.tNrm = { value: tex.nrm }; s.uniforms.uJoint = { value: joint }; s.uniforms.uDirt = { value: dirt };
    let f = s.fragmentShader; const put = (a, b) => { if (!f.includes(a)) console.warn('stone: the shader has changed near', a); f = f.replace(a, b); };
    put('#include <common>', '#include <common>\nuniform float uJoint, uDirt;' + TEX.replace('uniform sampler2D tNoise;', f.includes('uniform sampler2D tNoise') ? '' : 'uniform sampler2D tNoise;'));
    put('#include <color_fragment>', /* glsl */`#include <color_fragment>
      vec3 sX = dFdx(vWp), sY = dFdy(vWp), sN = normalize(cross(sX, sY)), sA = abs(sN), sT = sA.x > sA.z ? vec3(0., 0., 1.) : vec3(1., 0., 0.), sB = sA.y > .72 ? vec3(0., 0., 1.) : vec3(0., 1., 0.); if (sA.y > .72) sT = vec3(1., 0., 0.); vec2 sW = vec2(0.); float sR = 0.;
      { vec3 c0 = diffuseColor.rgb; float hi = max(c0.r, max(c0.g, c0.b)), lum = dot(c0, vec3(.3, .6, .1)), st = smoothstep(.17, .33, lum) * smoothstep(.62, .42, (hi - min(c0.r, min(c0.g, c0.b))) / max(hi, .01)), wall = 1. - smoothstep(.6, .8, sA.y), far = length(vWp - uEye), near = 1. - smoothstep(18., 70., far);
        vec2 u = vec2(dot(vWp, sT), dot(vWp, sB)), gx = vec2(dot(sX, sT), dot(sX, sB)), gy = vec2(dot(sY, sT), dot(sY, sB)); st *= step(-.5, uJoint); float rough = step(1.5, uJoint), sz = mix(1.7, 3., rough), ly = mix(8., 9., rough);
        vec3 t = textureGrad(tCol, vec3(u / sz, ly), gx / sz, gy / sz).rgb; float g = dot(t, vec3(.3, .55, .15)) * mix(1.8, 3., rough); t = mix(vec3(g), t * mix(1.8, 3., rough), .22);
        float big = fbm(vec2(u.x * .16 + 3., u.y * .11)), soot = smoothstep(.46, .84, fbm(vec2(u.x * 1.3 + vWp.y * .07, u.y * .42)) + .26 * clamp(-sN.y, 0., 1.) + .12 * (big - .5)), run_ = smoothstep(.45, .85, vn(vec2(u.x * 4.1, u.y * .3 + 5.)) * .6 + vn(vec2(u.x * 11.3, u.y * .7)) * .4) * smoothstep(.3, .6, vn(vec2(u.x * .37 + 9., u.y * .13))) * wall;
        vec3 c = c0 * mix(vec3(1.), t, .85) * (.88 + .24 * big); c *= mix(vec3(1.), vec3(.66, .635, .6), soot * .8 * uDirt) * mix(vec3(1.), vec3(.84, .82, .79), run_ * .9 * uDirt); c *= mix(vec3(1.), vec3(.86, .85, .8), smoothstep(.62, 1., sN.y) * .8);
        if (uJoint > .01 && rough < .5) { float ch = .52, row = floor(vWp.y / ch), w = 1.15 + .35 * fract(sin(row * 12.98) * 43758.5), bx = u.x / w + .5 * mod(row, 2.) + .37 * fract(row * .618), id = floor(bx); vec2 e = vec2((.5 - abs(fract(bx) - .5)) * w, (.5 - abs(fract(vWp.y / ch) - .5)) * ch), px = vec2(length(vec2(gx.x, gy.x)), length(vec2(dFdx(vWp.y), dFdy(vWp.y)))) + 1e-4;
          float l = max(1. - smoothstep(.006, .012 + px.x, e.x), 1. - smoothstep(.006, .012 + px.y, e.y)) * min(1., .016 / max(px.x, px.y) + .1), b = h21(vec2(id, row)); c *= mix(vec3(1.), vec3(.9 + .2 * b) * mix(vec3(1.), vec3(1.03, 1., .95), step(.6, fract(b * 7.3))), uJoint * wall); c *= 1. - .5 * l * uJoint * wall; }
        diffuseColor.rgb = mix(c0 * (.88 + .22 * big) * (.92 + .14 * vn(u * 5.)), c, st); sW = (textureGrad(tNrm, vec3(u / sz, ly), gx / sz, gy / sz).rg * 2. - 1.) * near * st * mix(.5, 1.1, rough); sR = st; }`);
    put('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + (viewMatrix * vec4(sT * sW.x + sB * sW.y, 0.)).xyz);');
    put('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .72, .42) * uNight * .42 * (.55 + .45 * exp(-max(vWp.y - 60., 0.) * .02));');
    s.fragmentShader = f;
  }, 'mark');
}
