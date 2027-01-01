import * as THREE from "three";
import { NOISE } from "./noise.ts";

/**
 * The colours of a Wader.
 *
 * @example
 * ```ts
 * import { type WaderLook } from "@johnmorrisdotca/hito-people/aliens";
 *
 * const look: WaderLook = { back: "#3d5a4a", gill: "#d85a7a" };
 * console.log(look.back);
 * ```
 */
export interface WaderLook {
  /** The colour of the back, and of the front. */
  back?: string;
  belly?: string;
  /** The rings on the back. */
  mark?: string;
  /** The feathers on both sides of the head. */
  gill?: string;
  /** The colour of the lights in the skin. */
  glow?: string;
}
export const BACK = "#5a4a3a",
  BELLY = "#cdb08e";

export const coloursOf = (o: WaderLook, seed: number) => ({
  uT: { value: 0 },
  uSeed: { value: seed },
  uSwim: { value: 0 },
  uStir: { value: 0 },
  uBack: { value: new THREE.Color(o.back ?? BACK) },
  uBelly: { value: new THREE.Color(o.belly ?? BELLY) },
  uMark: { value: new THREE.Color(o.mark ?? "#1f6a70") },
  uGill: { value: new THREE.Color(o.gill ?? "#c8323c") },
  uGlow: { value: new THREE.Color(o.glow ?? "#7dffd8") },
});
export type Colours = ReturnType<typeof coloursOf>;

/** Wet, warty skin with rings on the back, lights that flare, and a tail that beats. */
export function waderSkin(u: Colours) {
  const m = new THREE.MeshPhysicalMaterial({ color: "#fff", roughness: 0.34, clearcoat: 0.9, clearcoatRoughness: 0.16, envMapIntensity: 0.9 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 tone; varying vec4 vTone; varying vec3 vRest; uniform float uT, uSeed, uSwim;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
vTone = tone; vRest = position; { float t = smoothstep(-.15,-1.2,position.z); transformed.x += t*(.20*sin(uT*mix(.8,4.2,uSwim) + position.z*3.4 + uSeed)*mix(.55,1.,uSwim) + .16*sin(uT*.31+uSeed)*(1.-uSwim)); float br = sin(uT*1.5+uSeed); transformed += normal*br*.0045*smoothstep(.2,.4,position.y)*smoothstep(.72,.55,position.y); transformed.z += .006*br*smoothstep(.72,.70,position.y)*smoothstep(.62,.68,position.y)*step(.05,position.z); }`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec4 vTone; varying vec3 vRest; uniform vec3 uBack, uBelly, uMark, uGlow, uGill; uniform float uStir, uT, uSeed; ${NOISE} float dots_, wart_;`,
      )
      .replace(
        "#include <map_fragment>",
        `{ vec3 p = vRest; float big = n3(p*7.+uSeed), mid = n3(p*21.+uSeed*2.), fine = n3(p*85.); float back = clamp(vTone.r + (big-.5)*.5 + (mid-.5)*.3, 0., 1.);
        vec3 c = mix(uBelly*.62*mix(vec3(1.),uGill*1.4+.35,.30*smoothstep(.4,.7,mid)), uBack, smoothstep(.12,.50,back)); float ring = abs(n3(p*vec3(9.,11.,9.)+uSeed*3.)-.5); c = mix(c, uMark, smoothstep(.10,.055,ring)*smoothstep(.18,.45,back)*.85); c = mix(c, uBack*.35, smoothstep(.62,.74,mid)*smoothstep(.15,.45,back)*.7); c *= .80+.4*fine; c = mix(c, uGill, vTone.g*.75);
        wart_ = 1.-smoothstep(.0,.42,cell(p*46.)); vec3 q = floor(p*30.), f = fract(p*30.); float h = h31(q+uSeed); dots_ = step(.86,h)*smoothstep(.42,.12,length(f-.5))*smoothstep(.4,.7,back)*(1.-vTone.g); c *= mix(.42,1.,vTone.a); diffuseColor.rgb = c; }`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        "#include <normal_fragment_maps>\nnormal = bump(normal, -vViewPosition, wart_*.8 + n3(vRest*vec3(120.,120.,60.))*.35, .0016);",
      )
      .replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\n totalEmissiveRadiance += uGlow*dots_*(.25+1.6*uStir)*(.6+.4*sin(uT*2.+vRest.y*9.+uSeed)); { float thin = pow(1.-abs(dot(normal, normalize(vViewPosition))), 3.); totalEmissiveRadiance += (uBelly*.5+uGill*.3)*thin*.10; }",
      );
  };
  m.customProgramCacheKey = () => "wader";
  return m;
}
/** The feathers of the gills: fine hairs that wave. */
export function gillMaterial(u: Colours) {
  const m = new THREE.MeshPhysicalMaterial({ color: "#fff", roughness: 0.45, side: THREE.DoubleSide, alphaTest: 0.35, clearcoat: 0.5 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vQ; uniform float uT, uSeed;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvQ = uv; { float a = fract(uv.x*.9999); transformed += normal*sin(uT*2.1 + uv.x*5. + uSeed)*.010*a; transformed.y += sin(uT*1.4+uv.x*3.+uSeed)*.010*a*abs(uv.y); }",
      );
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec2 vQ; uniform vec3 uGill, uGlow; uniform float uStir; ${NOISE}`)
      .replace(
        "#include <map_fragment>",
        "{ float a = abs(vQ.y), k = fract(vQ.x*13. - a*.55 + .06*n3(vec3(vQ*20.,1.))); float hair = smoothstep(mix(.40,.16,a), mix(.32,.08,a), abs(k-.5)); diffuseColor.a = max(hair, smoothstep(.10,.05,a))*step(a,.98); diffuseColor.rgb = uGill*mix(.55,1.35,a); }",
      )
      .replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\n totalEmissiveRadiance += uGill*.12 + uGlow*uStir*.25*smoothstep(.5,1.,abs(vQ.y));",
      );
  };
  m.customProgramCacheKey = () => "wadergill";
  return m;
}
/** A brown eye with a wide pupil that lies flat. */
export function waderEye() {
  const m = new THREE.MeshPhysicalMaterial({ color: "#fff", roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.5 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vE;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvE = normalize(position);");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vE; ${NOISE}`)
      .replace(
        "#include <map_fragment>",
        "{ float r = length(vE.xy); float pupil = smoothstep(.0,.05, length(vE.xy*vec2(.75,1.35)) - .36 - .03*sin(atan(vE.y,vE.x)*2.)); float ray = n3(vec3(atan(vE.y,vE.x)*9., r*4., 1.)); vec3 iris = mix(vec3(.05,.03,.02), vec3(.20,.12,.06), ray)*smoothstep(.86,.55,r); diffuseColor.rgb = mix(vec3(.004), iris + vec3(.02,.014,.01), pupil*step(0.,vE.z)); }",
      );
  };
  m.customProgramCacheKey = () => "wadereye";
  return m;
}
/** The lids, a little darker than the skin around them. */
export const lidMaterial = (o: WaderLook) =>
  new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(o.back ?? BACK).lerp(new THREE.Color(o.belly ?? BELLY), 0.25).multiplyScalar(0.8),
    roughness: 0.35,
    clearcoat: 0.9,
    side: THREE.DoubleSide,
  });
