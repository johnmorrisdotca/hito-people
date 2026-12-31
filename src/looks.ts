import { BufferAttribute, BufferGeometry, Color, Uint16BufferAttribute } from "three";
import type { Body } from "./body.ts";
import { pick, type Random } from "./random.ts";
import { BONES } from "./rig.ts";

/** What a figure wears. `silhouette` is for people seen dark against a bright window: only their outline counts. */
export const OUTFITS = ["everyday", "shorts", "swimsuit", "wetsuit", "silhouette"] as const;
export type Outfit = (typeof OUTFITS)[number];

export const OUTFIT_NAMES: Record<Outfit, readonly [english: string, japanese: string]> = {
  everyday: ["Everyday clothes", "普段着"],
  shorts: ["Swim shorts", "海水パンツ"],
  swimsuit: ["Swimsuit", "水着"],
  wetsuit: ["Wetsuit", "ウェットスーツ"],
  silhouette: ["Silhouette", "シルエット"],
};

export interface Look {
  outfit: Outfit;
  /** The colour of the swimwear or of the jacket; left out, chance picks one. */
  colour?: string;
  skin?: string;
  hair?: string;
  /** Uses the light version of the shape, for people further away. */
  far?: boolean;
}

export const SKIN = ["#f0c3a0", "#e8b795", "#d9a47c", "#c98f63", "#b57a50", "#8a5636", "#6b4029"] as const;
export const HAIR = ["#15100d", "#241812", "#2a1a12", "#3a251a", "#5a3a20", "#7a4a2a", "#c9a05c", "#565351"] as const;
const TOPS = ["#22262e", "#3a4250", "#6b6f76", "#8a2f2c", "#2c4a6e", "#c9c2b4", "#4d5a43", "#b08a52", "#15171b", "#7a4a58", "#e4e2dc", "#31404a"] as const;
const TROUSERS = ["#1c2028", "#2b3447", "#3b3a38", "#5b5348", "#14161a", "#6f6a60"] as const;
const SHOES = ["#15120f", "#3a2a1e", "#d8d6d0", "#1a1c22"] as const;

/** One point of the figure, and what a look does with it: paint it, and push it outwards by `out`. */
interface Point {
  bone: string;
  x: number;
  y: number;
  z: number;
  paint: Color;
  out: number;
}
type Dresser = (point: Point) => void;

function swimwear(look: Look, random: Random): Dresser {
  const skin = new Color(look.skin ?? pick(SKIN, random));
  const hair = new Color(look.hair ?? pick(HAIR, random));
  const suit = new Color(look.colour ?? "#1f5fa8");
  const panel = suit.clone().multiplyScalar(0.6);
  const covered = (bone: string, x: number, y: number) => {
    if (look.outfit === "wetsuit") return !/wrist|foot|head|neck/.test(bone);
    if (/arm|wrist/.test(bone)) return false;
    return look.outfit === "swimsuit" ? y < 0.8 && x < 0.11 && y > 0.44 + x * 0.5 : y < 0.575 && y > 0.36;
  };
  return (point) => {
    const { bone, y, z } = point;
    const x = Math.abs(point.x);
    point.paint.copy(skin);
    if (covered(bone, x, y)) {
      point.paint.copy(look.outfit === "wetsuit" && y > 0.62 && y < 0.8 ? panel : suit);
      point.out = look.outfit === "shorts" ? 0.006 : 0.002;
    }
    if (bone === "head" && (y > 0.965 || (z < 0.025 && y > 0.895))) {
      point.paint.copy(hair);
      point.out = 0.004;
    }
  };
}

function everyday(look: Look, random: Random): Dresser {
  const skin = new Color(look.skin ?? pick(SKIN, random));
  const hair = new Color(look.hair ?? pick(HAIR, random));
  const top = new Color(look.colour ?? pick(TOPS, random));
  const trousers = new Color(pick(TROUSERS, random));
  const shoes = new Color(pick(SHOES, random));
  const long = random() < 0.42;
  const coat = random() < 0.4;
  const bulk = 0.012 + random() * 0.014;
  const short = !coat && random() < 0.25;
  const hem = coat ? 0.45 : 0.475;
  return (point) => {
    const { bone, x, y, z } = point;
    const trunk = /root|spine|shoulder/.test(bone);
    const arm = /upperarm|lowerarm/.test(bone);
    const leg = /leg/.test(bone);
    point.paint.copy(skin);
    if ((trunk && y < 0.845) || (arm && !(short && bone.startsWith("lower"))) || (leg && y > hem)) {
      const fold = Math.sin(y * 95 + x * 40) * Math.sin(x * 70 + z * 50);
      point.paint.copy(top).multiplyScalar(0.93 + 0.09 * fold);
      const flare = arm ? 0 : Math.max(0, Math.min(1, (0.6 - y) / 0.12)) * (coat ? 0.012 : 0.004);
      point.out = bulk * (arm ? 0.6 : bone.startsWith("shoulder") ? 0.45 : 0.85) + flare + fold * 0.0014;
    } else if (leg) {
      point.paint.copy(trousers).multiplyScalar(0.97 + 0.03 * Math.sin(y * 46 + x * 90) * Math.sin(z * 70));
      point.out = 0.011 + (y < 0.2 ? 0.006 : 0);
    } else if (bone.startsWith("foot")) {
      point.paint.copy(shoes);
      point.out = 0.009;
    } else if ((bone === "head" && (y > 0.962 || (z < 0.03 && y > (long ? 0.86 : 0.905)) || (z < 0.055 && y > 0.945))) || (long && bone === "neck01" && z < 0.012)) {
      point.paint.copy(hair);
      point.out = (bone === "neck01" ? 0.034 : long ? 0.021 : 0.012) + 0.002 * Math.sin(x * 420);
    }
    // Cloth hangs from the shoulders and hips instead of following the body.
    if ((trunk && y < 0.8 && y > 0.4) || (leg && y > hem)) {
      const middle = leg ? x * 0.35 : 0;
      const across = x - middle;
      const deep = z + 0.002;
      const inside = Math.hypot(across / (coat ? 0.108 : 0.098), deep / 0.074);
      if (inside > 0.15 && inside < 1) {
        const push = 1 + (1 / inside - 1) * 0.8 * Math.max(0, Math.min(1, (0.79 - y) / 0.1));
        point.x = middle + across * push;
        point.z = deep * push - 0.002;
        point.out *= 0.8;
      }
    }
  };
}

/** Clothes and hair as for every day, all in one dark colour: they give the outline of a visitor, not of a mannequin. */
function silhouette(look: Look, random: Random): Dresser {
  const clothes = everyday(look, random);
  return (point) => {
    clothes(point);
    point.paint.set("#03060a");
  };
}

/** Makes a dressed figure, one unit tall: its shape, its colours and how it hangs on the bones. */
export function dress(body: Body, look: Look, random: Random): BufferGeometry {
  // The light version uses only some of the points, so they are numbered again.
  const renumbered = new Map<number, number>();
  const index = Array.from(look.far ? body.far : body.near, (point) => {
    const known = renumbered.get(point);
    if (known !== undefined) return known;
    renumbered.set(point, renumbered.size);
    return renumbered.size - 1;
  });
  const count = renumbered.size;
  const position = new Float32Array(count * 3);
  const colour = new Float32Array(count * 3);
  const skinIndex = new Uint16Array(count * 4);
  const skinWeight = new Float32Array(count * 4);
  for (const [from, to] of renumbered) {
    position.set(body.position.subarray(from * 3, from * 3 + 3), to * 3);
    skinIndex.set(body.skinIndex.subarray(from * 4, from * 4 + 4), to * 4);
    for (let slot = 0; slot < 4; slot++) skinWeight[to * 4 + slot] = body.skinWeight[from * 4 + slot] / 255;
  }
  const geometry = new BufferGeometry();
  geometry.setIndex(new Uint16BufferAttribute(index, 1));
  geometry.setAttribute("position", new BufferAttribute(position, 3));
  geometry.setAttribute("skinIndex", new BufferAttribute(skinIndex, 4));
  geometry.setAttribute("skinWeight", new BufferAttribute(skinWeight, 4));
  geometry.computeVertexNormals();
  const normal = geometry.getAttribute("normal").array;

  const dresser = look.outfit === "silhouette" ? silhouette(look, random) : look.outfit === "everyday" ? everyday(look, random) : swimwear(look, random);
  const point: Point = { bone: "", x: 0, y: 0, z: 0, paint: new Color(), out: 0 };
  for (let i = 0; i < count; i++) {
    point.bone = BONES[skinIndex[i * 4]];
    [point.x, point.y, point.z] = position.subarray(i * 3, i * 3 + 3);
    point.out = 0;
    dresser(point);
    position[i * 3] = point.x + normal[i * 3] * point.out;
    position[i * 3 + 1] = point.y + normal[i * 3 + 1] * point.out * 0.5;
    position[i * 3 + 2] = point.z + normal[i * 3 + 2] * point.out;
    point.paint.toArray(colour, i * 3);
  }
  geometry.setAttribute("color", new BufferAttribute(colour, 3));
  geometry.computeVertexNormals();
  return geometry;
}
