import type { Material } from "three";

/** @internal What a point of a figure is made of. It tells the material how it shines and what its fine relief is. */
export const SKIN_KIND = 0;
export const CLOTH_KIND = 1;
export const HAIR_KIND = 2;
export const EYE_KIND = 3;
export const LEATHER_KIND = 4;

/**
 * @internal What goes with a point for the fine relief: three coordinates and an amount.
 * Skin: the place, and how moist it is. Cloth: the place, stretched along the folds, and how deep they are.
 * Hair: across the strands, along them, a free number, and how thin it gets, up to 1 where it ends. Eyes: the way out of the eyeball.
 */
export type Grain = readonly [x: number, y: number, z: number, amount: number];

const COMMON_VERTEX = `
attribute vec4 grain;
attribute float kind;
varying vec4 vGrain;
varying float vKind;
varying float vTall;`;

const COMMON_FRAGMENT = `
varying vec4 vGrain;
varying float vKind;
varying float vTall;
float hitoRelief;
vec2 hitoSlope;
float hitoRough;
float hitoHash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float hitoNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(
    mix(mix(hitoHash(i), hitoHash(i + vec3(1, 0, 0)), f.x), mix(hitoHash(i + vec3(0, 1, 0)), hitoHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hitoHash(i + vec3(0, 0, 1)), hitoHash(i + vec3(1, 0, 1)), f.x), mix(hitoHash(i + vec3(0, 1, 1)), hitoHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
// 1 where a pattern of this size can be drawn, 0 where it would only flicker
float hitoFold(vec3 q) {
  vec3 bent = q + 1.3 * vec3(hitoNoise(q * .37), hitoNoise(q * .41 + 7.), hitoNoise(q * .39 + 13.));
  float ridge = 1. - abs(2. * hitoNoise(bent) - 1.);
  return ridge * ridge * .7 + .3 * hitoNoise(bent * 1.7 + 5.);
}
float hitoClear(float wide) { return 1. - smoothstep(.25, .8, wide); }`;

const COLOUR = `
{
  hitoRelief = 0.;
  hitoSlope = vec2(0.);
  hitoRough = -1.;
  vec3 q = vGrain.xyz;
  vec3 wide = fwidth(q);
  float most = max(wide.x, max(wide.y, wide.z));
  if (vKind < .5) {
    float near = hitoClear(most * 90.);
    diffuseColor.rgb *= vec3(1.) + (hitoNoise(q * 26.) - .5) * vec3(.05, .09, .1);
    if (near > 0.) {
      float pores = hitoNoise(q * 420.) - .5;
      diffuseColor.rgb *= 1. + pores * .05 * near;
      hitoRelief = pores * .00006 * near;
    }
    hitoRough = mix(.56, .3, vGrain.w);
  } else if (vKind < 1.5) {
    float deep = vGrain.w * (1. - smoothstep(.1, .55, most));
    if (deep > .004) {
      float fold = hitoFold(q);
      // measured from point to point, not from block to block, so that a fold stays smooth
      hitoSlope = vec2(hitoFold(q + dFdx(q)) - fold, hitoFold(q + dFdy(q)) - fold) * deep * .0042;
      diffuseColor.rgb *= 1. + deep * .4 * (fold - .45);
    }
    float weave = hitoClear(most * 14.);
    if (weave > 0.) diffuseColor.rgb *= 1. + (hitoNoise(q * 13.) - .5) * .16 * weave;
    hitoRough = .86;
  } else if (vKind < 2.5) {
    float across = max(wide.x, wide.z);
    float strand = (hitoNoise(vec3(q.x, q.y * .35, q.z)) - .5) * hitoClear(across);
    float fine = (hitoNoise(vec3(q.x * 3.1, q.y * .5, q.z * 3.1 + 9.)) - .5) * hitoClear(across * 3.1);
    float thin = (hitoNoise(vec3(q.x * 7.3, q.y * .8, q.z * 7.3 + 4.)) - .5) * hitoClear(across * 7.3);
    if (vGrain.w > .001 && .5 + strand * .35 + fine * .6 + thin * .75 < vGrain.w * 1.12 - .06) discard;
    diffuseColor.rgb *= max(.25, 1. + strand * .8 + fine * .7 + thin * .5);
    hitoRelief = (strand * 1.5 + fine + thin * .5) * .0009;
    hitoRough = .5 - .12 * fine;
  } else if (vKind < 3.5) {
    float out_ = acos(clamp(q.z, -1., 1.));
    if (out_ > .2 && out_ < .52) {
      float ray = hitoNoise(vec3(atan(q.y, q.x) * 9., out_ * 7., 2.));
      diffuseColor.rgb *= .65 + .8 * ray;
    }
    // the upper lid throws a shadow
    diffuseColor.rgb *= 1. - .5 * smoothstep(.12, .62, q.y);
    hitoRough = .06;
  } else hitoRough = .42;
}`;

const ROUGH = `
if (hitoRough >= 0.) roughnessFactor = hitoRough;`;

const RELIEF = `
if (vKind < 2.5) {
  vec2 rise = (hitoSlope + vec2(dFdx(hitoRelief), dFdy(hitoRelief))) * vTall;
  vec3 at = -vViewPosition;
  vec3 dx = dFdx(at), dy = dFdy(at);
  vec3 r1 = cross(dy, normal), r2 = cross(normal, dx);
  float det = dot(dx, r1) * faceDirection;
  vec3 slope = sign(det) * (rise.x * r1 + rise.y * r2);
  float flat_ = abs(det);
  // steep edges of the figure would tip over
  slope *= min(1., 1.2 * flat_ / max(1e-12, length(slope)));
  normal = normalize(flat_ * normal - slope);
}`;

const after = (code: string, part: string, more: string) => code.replace(`#include <${part}>`, `#include <${part}>${more}`);

/** @internal Draws skin, cloth, hair and eyes finely, on top of whatever the scene has already added to the material. */
export function finely<M extends Material>(material: M): M {
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.vertexShader = after(
      after(shader.vertexShader, "common", COMMON_VERTEX),
      "uv_vertex",
      "\nvGrain = grain;\nvKind = kind;\nvTall = length(modelViewMatrix[1].xyz);",
    );
    let code = after(shader.fragmentShader, "common", COMMON_FRAGMENT);
    code = after(code, "color_fragment", COLOUR);
    code = after(code, "roughnessmap_fragment", ROUGH);
    shader.fragmentShader = after(code, "normal_fragment_maps", RELIEF);
  };
  material.customProgramCacheKey = () => `${key}|hito-fine`;
  return material;
}
