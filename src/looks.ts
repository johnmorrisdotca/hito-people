import type { Age, Clothes, Job, Outfit, Uniform } from "./names.ts";
import { type BufferGeometry, Color } from "three";
import type { Body } from "./body.ts";
import { BUILDS, type Build, cloth, Model, neck, trousers } from "./cloth.ts";
import { everyday } from "./clothes.ts";
import { eyeOf, someFace } from "./faces.ts";
import { addBeard, addHair, type Beard, type Haircut } from "./hair.ts";
import { addFace, addGlasses, hintFace, paintSkin } from "./head.ts";
import { creases, LOWER, step, UPPER } from "./measure.ts";
import { pick, type Random } from "./random.ts";
import { Wardrobe } from "./shell.ts";
import { uniform } from "./uniforms.ts";

const { min, max, abs } = Math;

/**
 * How a figure looks. What you leave out is left to chance.
 *
 * @example
 * ```ts
 * import { createPerson, type Look } from "@johnmorrisdotca/hito-people";
 *
 * const look: Partial<Look> = { outfit: "uniform", uniform: "officer", job: "pilot" };
 * console.log((await createPerson(look)).height);
 * ```
 */
export interface Look {
  outfit: Outfit;
  /** Left out, chance picks one; swim shorts are for a man and a swimsuit for a woman unless you say so. */
  build?: Build;
  /** `child` for a child's face, limbs and clothes; most others are adults, and some are old. */
  age?: Age;
  /** From -1, thin, over 0 to 1.5, heavy. */
  weight?: number;
  /** For the outfit `everyday`. */
  clothes?: Clothes;
  /** For the outfit `uniform`: which design, and what the wearer does, which gives it its second colour. */
  uniform?: Uniform;
  job?: Job;
  /** The colour of the swimwear or of the jacket; left out, chance picks one. */
  colour?: string;
  skin?: string;
  hair?: string;
  haircut?: Haircut;
  beard?: Beard;
  glasses?: boolean;
  /** For somebody who sits: no skirt and no long coat. */
  seated?: boolean;
  /** Uses the light version of the shape, for people further away. */
  far?: boolean;
}

/**
 * The skin colours that chance picks from.
 *
 * @example
 * ```ts
 * import { SKIN } from "@johnmorrisdotca/hito-people";
 *
 * console.log(SKIN.length);
 * ```
 */
export const SKIN = ["#f2cbad", "#eabb9b", "#dda983", "#cc9468", "#b57c52", "#8f5b3a", "#6f432c", "#563222"] as const;
/**
 * The hair colours that chance picks from.
 *
 * @example
 * ```ts
 * import { HAIR } from "@johnmorrisdotca/hito-people";
 *
 * console.log(HAIR.length);
 * ```
 */
export const HAIR = ["#14100d", "#1b1411", "#241812", "#33211a", "#4a2f20", "#694529", "#8a5a34", "#a8472a", "#c39a5c", "#d8bd86"] as const;
const SWIMWEAR = ["#1f5fa8", "#17284a", "#b8322e", "#1c1d22", "#1f8a84", "#e0a32c", "#d5637c", "#3f7d4e"] as const;
/** Hair turns grey with the years. */
const GREY = ["#6d6a67", "#8f8c88", "#b9b6b1", "#d9d6d0", "#4c4a48"] as const;
const CUTS: Record<"man" | "woman" | "boy" | "girl" | "grandfather" | "grandmother", readonly Haircut[]> = {
  man: ["short", "short", "short", "parted", "parted", "quiff", "cropped", "cropped", "curly", "balding"],
  woman: ["long", "long", "wavy", "wavy", "bob", "bob", "ponytail", "ponytail", "bun", "curly", "short"],
  boy: ["short", "short", "bowl", "parted", "cropped", "curly"],
  girl: ["pigtails", "pigtails", "ponytail", "bob", "long", "wavy", "bun"],
  grandfather: ["balding", "balding", "parted", "short", "cropped"],
  grandmother: ["bob", "short", "curly", "curly", "bun"],
};

function swimwear(wardrobe: Wardrobe, model: Model, look: Look, skin: Color, random: Random) {
  const { bare, arm, down, head } = model;
  const suit = new Color(look.colour ?? (look.outfit === "wetsuit" ? "#1f3a5c" : pick(SWIMWEAR, random)));
  const panel = suit.clone().multiplyScalar(0.55);
  const fine = bare.count > 5000;
  const long = UPPER + LOWER - 0.006;
  const body = paintSkin(model, skin);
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
      grain: (at) => creases(at.x, at.y, at.z, 0.12),
      smooth: fine ? 5 : 0,
      rim: true,
      paint: ({ x, y, z }, into) =>
        into
          .copy(suit)
          .lerp(
            panel,
            max(step(0.082, 0.092, abs(x)) * step(0.44, 0.46, y) * step(0.79, 0.77, y), step(0.32, 0.31, y) * step(0.23, 0.24, y) * step(0.02, 0.03, z)),
          ),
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
    wardrobe.wear(bare, {
      covers,
      out: () => 0.0022,
      least: 0.0016,
      grain: (at) => creases(at.x, at.y, at.z, 0.08),
      smooth: fine ? 4 : 0,
      rim: true,
      paint: (_, into) => into.copy(suit),
    });
    wardrobe.skin(bare, (point) => covers(point) > 0.02, body);
  }
}

/**
 * Makes a dressed figure, one unit tall: its shape, its colours and how it hangs on the bones.
 *
 * @param body - The figure, from `loadBody`.
 * @param look - What the figure wears and looks like.
 * @param random - Decides what `look` leaves out.
 * @returns The shape, with its colours and its weights on the bones.
 *
 * @example
 * ```ts
 * import { dress, loadBody, seeded } from "@johnmorrisdotca/hito-people";
 *
 * const shape = dress(await loadBody(), { outfit: "everyday", clothes: "hoodie" }, seeded(1));
 * console.log(shape.getAttribute("skinWeight").itemSize);
 * ```
 */
export function dress(body: Body, look: Look, random: Random): BufferGeometry {
  const build = look.build ?? (look.outfit === "shorts" ? "man" : look.outfit === "swimsuit" ? "woman" : pick(BUILDS, random));
  const woman = build === "woman";
  const working = look.outfit === "uniform";
  const age = look.age ?? (random() < (working ? 0 : 0.14) ? "elder" : "adult");
  const child = age === "child";
  const skin = new Color(look.skin ?? pick(SKIN, random));
  const dark = skin.r + skin.g + skin.b < 0.75;
  const grey = age === "elder" && random() < 0.88;
  const hair = new Color(look.hair ?? (grey ? pick(GREY, random) : pick(dark ? HAIR.slice(0, 4) : HAIR, random)));
  const cuts = CUTS[child ? (woman ? "girl" : "boy") : age === "elder" ? (woman ? "grandmother" : "grandfather") : build];
  const cut =
    look.haircut ??
    (working && woman
      ? pick(["bob", "ponytail", "bun", "short"] as const, random)
      : dark && random() < 0.5
        ? pick(woman ? (["afro", "curly", "bun"] as const) : (["cropped", "cropped", "curly"] as const), random)
        : pick(cuts, random));
  // most are of middling weight, some thin and some heavy
  const weight =
    look.weight ?? (child ? (random() - 0.55) * 0.9 : (random() + random() - 0.95) * (working ? 0.8 : 1.1) + (random() < 0.14 && !working ? 0.6 : 0));
  const lively = !look.far && look.outfit !== "silhouette";
  const model = new Model(body, look.far ?? false, { build, weight, face: someFace(age, woman, random) }, random, lively);
  const wardrobe = new Wardrobe();
  if (look.outfit === "everyday" || look.outfit === "silhouette") everyday(wardrobe, model, look, paintSkin(model, skin), random);
  else if (working) uniform(wardrobe, model, look, paintSkin(model, skin), random);
  else swimwear(wardrobe, model, look, skin, random);
  addHair(wardrobe, model, cut, hair);
  const beard = look.beard ?? (woman || child ? "none" : pick(["none", "none", "none", "stubble", "stubble", "full", "goatee", "moustache"] as const, random));
  addBeard(wardrobe, model, beard, hair);
  if (lively) addFace(wardrobe, model, hair, skin, random);
  else if (look.outfit !== "silhouette") hintFace(wardrobe, model, hair);
  const glasses = look.glasses ?? (look.outfit === "everyday" && random() < (age === "elder" ? 0.5 : child ? 0.08 : 0.2));
  if (glasses && !look.far) addGlasses(wardrobe, model, new Color(pick(["#17181b", "#3a2a20", "#8b8f94", "#5a2a2a"], random)));
  const geometry = wardrobe.finish();
  if (lively) geometry.userData.eye = eyeOf(model.figure.face).at;
  geometry.userData.child = child;
  return geometry;
}
