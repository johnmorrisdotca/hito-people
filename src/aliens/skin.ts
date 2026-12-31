import * as THREE from "three";
import { NOISE } from "./noise.ts";

/**
 * The colours of a Keeper.
 *
 * @example
 * ```ts
 * import { type KeeperLook } from "@johnmorrisdotca/hito-people/aliens";
 *
 * const look: KeeperLook = { dark: "#1f4a52", glow: "#8dffc8" };
 * console.log(look.glow);
 * ```
 */
export interface KeeperLook {
  /** The colour of the back, and of the front. */
  dark?: string;
  pale?: string;
  /** The colour of the lights in the skin. */
  glow?: string;
  /** A soft second colour where the skin turns away. */
  blush?: string;
}

export function skin(o: KeeperLook, seed: number) {
  const m = new THREE.MeshPhysicalMaterial({
    color: "#fff",
    roughness: 0.42,
    clearcoat: 0.55,
    clearcoatRoughness: 0.28,
    sheen: 0.5,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color(o.blush ?? "#7a5cc0"),
    envMapIntensity: 0.8,
  });
  const u = {
    uDark: { value: new THREE.Color(o.dark ?? "#38427a") },
    uPale: { value: new THREE.Color(o.pale ?? "#b9a6bd") },
    uGlow: { value: new THREE.Color(o.glow ?? "#66f0ff") },
    uStir: { value: 0 },
    uT: { value: 0 },
    uSeed: { value: seed },
  };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 tone; varying vec4 vTone; varying vec3 vRest; uniform float uT, uSeed;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>\n vTone = tone; vRest = position; { float t = smoothstep(1.15, 0., position.y), a = atan(position.x, position.z); float w = sin(a*3. + uT*1.1 + uSeed)*.6 + sin(a*7. - uT*1.7 + position.y*5.)*.4; vec2 o = normalize(position.xz + 1e-4); transformed.xz += o*w*.034*t*t; transformed.y += max(0., sin(a*9. + uT*2.6))*.020*smoothstep(.10,0.,position.y); transformed.xz *= 1. + .012*sin(uT*.9 + uSeed)*smoothstep(1.1,1.4,position.y)*smoothstep(1.7,1.5,position.y);
      float hood = smoothstep(-.05,-.45,position.z)*step(1.9,position.y); transformed.y += hood*.030*sin(uT*.8 + uSeed*2.); transformed.x += sign(position.x)*hood*.022*sin(uT*.8 + uSeed*2. + 1.); }`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec4 vTone; varying vec3 vRest; uniform vec3 uDark, uPale, uGlow; uniform float uStir, uT, uSeed; ${NOISE} float lights_, metal_;`,
      )
      .replace(
        "#include <map_fragment>",
        `{ vec3 p = vRest; float back = vTone.r, big = n3(p*5.+uSeed), mid = n3(p*17.+3.), fine = n3(p*vec3(70.,46.,70.)); back = clamp(back + (big-.5)*.55 + (mid-.5)*.25, 0., 1.); vec3 c = mix(uPale, uDark, smoothstep(.22,.92,back)*.92); c = mix(c, uDark*1.6 + vec3(.10,.03,.12), .35*smoothstep(.5,.75,mid)*(1.-back)); c *= .80 + .40*fine;
        float vein = smoothstep(.07,.0,abs(n3(p*vec3(9.,5.,9.)+7.)-.5)); c = mix(c, uDark*.8, vein*.30*(1.-back)); c = mix(c, mix(uGlow, uPale, .55), vTone.g*.38); { float my = p.y - 2.0155 + p.x*p.x*2.5; c = mix(c, uDark*.35, smoothstep(.0030,.0008,abs(my))*smoothstep(.032,.018,abs(p.x))*step(.12,p.z)*step(1.9,p.y)); } c *= mix(.40, 1., vTone.a); metal_ = vTone.b; float groove = smoothstep(.35,.5,abs(fract(p.y*95. + .8*sin(atan(p.x,p.z)*18.))-.5)); if(metal_ > .5) c = mix(vec3(.62,.40,.20), vec3(.16,.09,.05), groove*.75)*(.75+.5*mid); diffuseColor.rgb = c;
        // freckles of light, in rows along the body
        vec3 g = p*vec3(34.,30.,34.); vec3 q = floor(g), f = fract(g); float d = 1.; float on = 0.; for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) for(int z=-1;z<=1;z++){ vec3 e = vec3(x,y,z), id = q+e; float h = h31(id+uSeed); if(h < .72) continue; vec3 o = vec3(h31(id+3.),h31(id+5.),h31(id+9.))*.7+.15; float r = length(e+o-f)/(.16+.22*h31(id+11.)); d = min(d, r); }
        float a = atan(p.x, p.z), row = max(smoothstep(.72,.95,abs(sin(a*3.5+p.y*1.2))), smoothstep(1.85,2.0,p.y)); float wave = .5+.5*sin(p.y*7. - uT*2.2 + uSeed); lights_ = smoothstep(1.,.25,d)*row*(.35 + .5*pow(wave,3.) + uStir*(1.2+1.6*pow(.5+.5*sin(p.y*11.-uT*7.),2.)))*mix(.5,1.,back); lights_ += vTone.g*(.05+.22*uStir); if(metal_ > .5) lights_ = 0.; }`,
      )
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .30, metal_);")
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor = metal_;")
      .replace(
        "#include <normal_fragment_maps>",
        "#include <normal_fragment_maps>\n{ float h = n3(vRest*vec3(95.,60.,95.))*.6 + n3(vRest*vec3(38.,16.,38.))*.8; normal = bump(normal, -vViewPosition, h, .0022); }",
      )
      .replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\n totalEmissiveRadiance += uGlow*lights_*2.4; { float thin = pow(1.-abs(dot(normal, normalize(vViewPosition))), 2.5); totalEmissiveRadiance += (uPale*.5+uGlow*.5)*thin*.10*vTone.a; }",
      );
  };
  m.customProgramCacheKey = () => "keeper";
  return { m, u };
}
/** A dark wet eye with a gold ring and a wide, wavy pupil. */
export function eyeMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ color: "#0a0a10", roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.6 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vE;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvE = normalize(position);");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vE; ${NOISE}`)
      .replace(
        "#include <map_fragment>",
        `{ vec2 p = vE.xy; float r = length(p), a = atan(p.y,p.x); float pupil = smoothstep(.03,-.03, length(p*vec2(1.,2.1)) - .40); float fibre = n3(vec3(a*8., r*4., 1.))*.7+n3(vec3(a*26., r*8., 4.))*.3; vec3 iris = mix(vec3(.002,.004,.008), vec3(.010,.026,.040), fibre)*smoothstep(.86,.50,r)*step(0.,vE.z); diffuseColor.rgb = mix(vec3(.004,.005,.009) + iris, vec3(.001), pupil); }`,
      );
  };
  m.customProgramCacheKey = () => "keepereye";
  return m;
}
