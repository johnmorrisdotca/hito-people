import { type BufferGeometry, Color } from "three";
import type { Body } from "./body.ts";
import { addShoes, BUILDS, type Build, cloth, LOWER, Model, neck, skirt, step, type Top, top, trousers, UPPER } from "./cloth.ts";
import { addFace, addHair, type Haircut, paintSkin } from "./head.ts";
import { pick, type Random } from "./random.ts";
import { Wardrobe } from "./shell.ts";
import { type Job, type Uniform, uniform } from "./uniforms.ts";

const { min, max, abs } = Math;

/** What a figure wears. `silhouette` is for people seen dark against a bright window: only their outline counts. */
export const OUTFITS = ["everyday", "shorts", "swimsuit", "wetsuit", "uniform", "silhouette"] as const;
export type Outfit = (typeof OUTFITS)[number];

export const OUTFIT_NAMES: Record<Outfit, readonly [english: string, japanese: string]> = {
  everyday: ["Everyday clothes", "普段着"],
  shorts: ["Swim shorts", "海水パンツ"],
  swimsuit: ["Swimsuit", "水着"],
  wetsuit: ["Wetsuit", "ウェットスーツ"],
  uniform: ["Uniform", "制服"],
  silhouette: ["Silhouette", "シルエット"],
};

export interface Look {
  outfit: Outfit;
  /** Left out, chance picks one; swim shorts are for a man and a swimsuit for a woman unless you say so. */
  build?: Build;
  /** For the outfit `uniform`: which design, and what the wearer does, which gives it its second colour. */
  uniform?: Uniform;
  job?: Job;
  /** The colour of the swimwear or of the jacket; left out, chance picks one. */
  colour?: string;
  skin?: string;
  hair?: string;
  haircut?: Haircut;
  /** For somebody who sits: no skirt and no long coat. */
  seated?: boolean;
  /** Uses the light version of the shape, for people further away. */
  far?: boolean;
}

export const SKIN = ["#f0c3a0", "#e8b795", "#d9a47c", "#c98f63", "#b57a50", "#8a5636", "#6b4029"] as const;
export const HAIR = ["#15100d", "#241812", "#2a1a12", "#3a251a", "#5a3a20", "#7a4a2a", "#c9a05c", "#565351"] as const;
const TOPS = ["#22262e", "#3a4250", "#6b6f76", "#8a2f2c", "#2c4a6e", "#c9c2b4", "#4d5a43", "#b08a52", "#15171b", "#7a4a58", "#e4e2dc", "#31404a"] as const;
const SHIRTS = ["#e8e6e0", "#c8ccd2", "#8fa3b8", "#d8c8b0", "#2a2d33", "#a85a4a"] as const;
const TROUSERS = ["#1c2028", "#2b3447", "#3b3a38", "#5b5348", "#14161a", "#6f6a60", "#3d5475"] as const;
const SHOES = ["#15120f", "#3a2a1e", "#d8d6d0", "#1a1c22", "#7a7f86"] as const;

function everyday(wardrobe: Wardrobe, model: Model, look: Look, build: Build, skin: Color, random: Random) {
  const { bare, arm, down } = model;
  const colour = new Color(look.colour ?? pick(TOPS, random));
  const below = new Color(pick(TROUSERS, random));
  const shoe = new Color(pick(SHOES, random));
  const style = random();
  const woman = build === "woman";
  const long = UPPER + LOWER - 0.012;
  const dressed = woman && random() < 0.34 && !look.seated;
  const jacket = !dressed && style < 0.4;
  const coat = !dressed && style >= 0.4 && style < 0.56 && !look.seated;
  const sleeve = jacket || coat || style > 0.74 ? long : 0.085 + random() * 0.02;
  const hem = dressed ? 0.585 : jacket || coat ? 0.47 : 0.485;
  const flowing = random() < 0.5 ? colour : below;
  const shirt: Top = { colour, sleeve, hem, open: random() * 0.014, bulk: 0.006 + (sleeve === long ? 0.003 : 0), front: -1, trims: dressed ? [{ colour: flowing, inside: [({ x, y }) => (abs(x) > 0.112 ? -1 : 0.604 - y)] }] : [] };
  if (jacket) {
    wardrobe.wear(bare, top(model, { ...shirt, colour: new Color(pick(SHIRTS, random)), sleeve: 0.03, hem: 0.49, bulk: 0.005 }));
    wardrobe.wear(bare, top(model, { ...shirt, open: -0.006, bulk: 0.014, front: 0.012 }));
  } else wardrobe.wear(bare, top(model, coat ? { ...shirt, open: -0.014, bulk: 0.014 } : shirt));
  if (coat) skirt(wardrobe, model, colour, 0.6, 0.36 + random() * 0.03, 0.012);
  const bareLegs = dressed && random() < 0.5;
  if (dressed) {
    skirt(wardrobe, model, flowing, 0.605, 0.27 + random() * 0.07, 0.02 + random() * 0.02);
    if (!bareLegs) wardrobe.wear(bare, { ...trousers(model, new Color("#17181c"), 0.05, 0.5, 0), out: () => 0.0012, least: 0.0008, smooth: 0, rim: false });
  } else wardrobe.wear(bare, trousers(model, below, 0.05, jacket || coat ? 0.5 : 0.515, 0.033 + random() * 0.008));
  addShoes(wardrobe, model, shoe, coat || (dressed && !bareLegs));
  const covered = (point: number) => {
    const [, y, z] = model.at(point);
    if (arm[point] > 0.5) return down[point] < sleeve - 0.03;
    if (y > 0.51) return neck(0.034, y, z) > 0;
    return y < 0.034 || !bareLegs || y > 0.5;
  };
  wardrobe.skin(bare, covered, paintSkin(model, skin, woman));
}

function swimwear(wardrobe: Wardrobe, model: Model, look: Look, skin: Color, woman: boolean) {
  const { bare, arm, down, head } = model;
  const suit = new Color(look.colour ?? "#1f5fa8");
  const panel = suit.clone().multiplyScalar(0.55);
  const fine = bare.count > 5000;
  const long = UPPER + LOWER - 0.006;
  const body = paintSkin(model, skin, woman);
  if (look.outfit === "wetsuit") {
    const covers = (point: number) => {
      const [, y, z] = model.at(point);
      if (arm[point] > 0.5) return long - down[point];
      return min(neck(-0.012, y, z), y - 0.058);
    };
    wardrobe.wear(bare, {
      covers,
      out: () => 0.0035,
      least: 0.002,
      smooth: fine ? 5 : 0,
      rim: true,
      paint: ({ x, y, z }, into) => into.copy(suit).lerp(panel, max(step(0.082, 0.092, abs(x)) * step(0.44, 0.46, y) * step(0.79, 0.77, y), step(0.32, 0.31, y) * step(0.23, 0.24, y) * step(0.02, 0.03, z))),
    });
    wardrobe.skin(bare, (point) => covers(point) > 0.02, body);
  } else if (look.outfit === "shorts") {
    wardrobe.wear(bare, { ...trousers(model, suit, 0.335, 0.565, 0.05), paint: (at, into) => cloth(at.y > 0.552 ? panel : suit, at, into, 0.03) });
    wardrobe.skin(bare, (point) => arm[point] < 0.5 && model.at(point)[1] < 0.54 && model.at(point)[1] > 0.37, body);
  } else {
    const covers = (point: number) => {
      const [x, y, z] = model.at(point);
      if (arm[point] > 0.6 || head[point] > 0.6) return -1;
      const strap = min(0.011 - abs(abs(x) - 0.052), 0.86 - y);
      const front = z > 0.015 ? 0.768 + 0.25 * max(0, abs(x) - 0.02) : 0.745;
      return min(max(strap, min(front - y, 0.092 - abs(x) + max(0, 0.72 - y))), y - 0.452 - abs(x) * 0.62);
    };
    wardrobe.wear(bare, { covers, out: () => 0.0022, least: 0.0016, smooth: fine ? 4 : 0, rim: true, paint: (_, into) => into.copy(suit) });
    wardrobe.skin(bare, (point) => covers(point) > 0.02, body);
  }
}

/** Makes a dressed figure, one unit tall: its shape, its colours and how it hangs on the bones. */
export function dress(body: Body, look: Look, random: Random): BufferGeometry {
  const build = look.build ?? (look.outfit === "shorts" ? "man" : look.outfit === "swimsuit" ? "woman" : pick(BUILDS, random));
  const woman = build === "woman";
  const skin = new Color(look.skin ?? pick(SKIN, random));
  const hair = new Color(look.hair ?? pick(HAIR, random));
  const cut = look.haircut ?? pick(woman ? look.outfit === "uniform" ? (["bob", "ponytail", "short"] as const) : (["long", "long", "bob", "bob", "ponytail", "bun", "short"] as const) : (["short", "short", "short", "cropped"] as const), random);
  const model = new Model(body, look.far ?? false, build, random);
  const wardrobe = new Wardrobe();
  if (look.outfit === "everyday" || look.outfit === "silhouette") everyday(wardrobe, model, look, build, skin, random);
  else if (look.outfit === "uniform") uniform(wardrobe, model, look, paintSkin(model, skin, woman), random);
  else swimwear(wardrobe, model, look, skin, woman);
  addHair(wardrobe, model, cut, hair);
  if (!look.far && look.outfit !== "silhouette") addFace(wardrobe, model, hair, skin, random, woman);
  return wardrobe.finish();
}
