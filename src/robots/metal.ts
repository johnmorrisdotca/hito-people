import * as THREE from "three";
import type { Shade } from "./look.ts";
import { NOISE } from "./noise.ts";

/** The colour of the working lights on the machines. */
export const AMBER = "#ffa53a";

/** Painted or bare metal that has worked for a long time: fine scratches, dust in the corners, thin joints. */
export function worn(color: string, rough: number, metal: number, o: { dirt?: number; joint?: number; clear?: number } = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: metal, clearcoat: o.clear ?? 0, clearcoatRoughness: 0.25 }),
    dirt = (o.dirt ?? 0.3).toFixed(2),
    joint = o.joint ? (1 / o.joint).toFixed(3) : "";
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vO;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvO = position;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vO; ${NOISE} float wear_;`)
      .replace(
        "#include <map_fragment>",
        `{ float a = n3(vO*3.1), b = n3(vO*vec3(60.,9.,60.)), c = n3(vO*19.); wear_ = a*.5 + b*.3 + c*.2; diffuseColor.rgb *= 1. - ${dirt}*smoothstep(.45,.85,wear_); ${joint ? `vec3 j = abs(fract(vO*${joint})-.5), w = fwidth(vO*${joint}); float l = 0.; vec3 n = abs(normalize(cross(dFdx(vO),dFdy(vO)))); if(n.x < .9) l = max(l, smoothstep(.496-w.x,.499,j.x)); if(n.y < .9) l = max(l, smoothstep(.496-w.y,.499,j.y)); if(n.z < .9) l = max(l, smoothstep(.496-w.z,.499,j.z)); diffuseColor.rgb *= 1.-.6*l*(1.-min(1.,max(w.x,max(w.y,w.z))*4.));` : ""} }`,
      )
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor*(.75+.6*wear_), .04, 1.);");
  };
  m.customProgramCacheKey = () => `worn${dirt}${joint}`;
  return m;
}

/** The materials that all robots of one group share. */
export class Metals {
  readonly shell: THREE.Material;
  readonly dark: THREE.Material;
  readonly steel: THREE.Material;
  readonly rubber: THREE.Material;
  readonly copper: THREE.Material;
  readonly lens: THREE.Material;
  private lights = new Map<string, THREE.MeshBasicMaterial>();
  constructor(shade: Shade, shell = "#d9dad4") {
    const made = {
      shell: shade(worn(shell, 0.3, 0, { dirt: 0.22, clear: 0.7 }), { key: "hito-robot-metal" }),
      dark: shade(worn("#23272c", 0.46, 0.55, { dirt: 0.3 }), { key: "hito-robot-metal" }),
      steel: shade(worn("#a4abb1", 0.28, 1, { dirt: 0.35 }), { key: "hito-robot-metal" }),
      rubber: shade(worn("#111214", 0.85, 0, { dirt: 0.2 }), { key: "hito-robot-metal" }),
      copper: shade(worn("#b06a3c", 0.32, 1, { dirt: 0.4 }), { key: "hito-robot-metal" }),
      lens: shade(
        new THREE.MeshPhysicalMaterial({ color: "#05070b", roughness: 0.04, clearcoat: 1, iridescence: 0.5, iridescenceIOR: 1.8, envMapIntensity: 2 }),
        { key: "hito-robot-lens" },
      ),
    };
    this.shell = made.shell;
    this.dark = made.dark;
    this.steel = made.steel;
    this.rubber = made.rubber;
    this.copper = made.copper;
    this.lens = made.lens;
  }
  /** A light, `power` times as bright as white paper. */
  light(power: number, color = AMBER) {
    const key = `${color} ${power}`,
      known = this.lights.get(key) ?? new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power) });
    this.lights.set(key, known);
    return known;
  }
  dispose() {
    for (const m of [this.shell, this.dark, this.steel, this.rubber, this.copper, this.lens, ...this.lights.values()]) m.dispose();
  }
}
