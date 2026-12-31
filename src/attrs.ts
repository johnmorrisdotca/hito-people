// What `<hito-people>`, its embed page and the code to copy have in common: the choices, and how they are written as attributes and in an address. No three.js here.
import {
  AGES,
  type Age,
  BACKGROUNDS,
  type Background,
  CLOTHES,
  type Clothes,
  JOBS,
  type Job,
  OUTFITS,
  type Outfit,
  POSES,
  type Pose,
  SCENES,
  type SceneName,
  UNIFORMS,
  type Uniform,
} from "./names.ts";

/**
 * What `<hito-people>` shows. Everything left out has a default, and `pose` to `height` are for the scene `person`.
 *
 * @example
 * ```ts
 * import { embedCode, type Options } from "@johnmorrisdotca/hito-people/embed";
 *
 * const options: Options = { scene: "person", pose: "walk", age: "child" };
 * console.log(embedCode(options, "html").includes("<hito-people"));
 * ```
 */
export interface Options {
  /** `visitors` when left out. */
  scene?: SceneName;
  /** The same number gives the same people, doing the same. 1 when left out. */
  seed?: number;
  pose?: Pose;
  outfit?: Outfit;
  age?: Age;
  /** Which everyday clothes. */
  clothes?: Clothes;
  /** Which uniform. It sets `outfit` to `uniform`. */
  uniform?: Uniform;
  /** The job, which gives a uniform its colour. */
  job?: Job;
  /** In metres. */
  height?: number;
  /** Shows a picture that stands still, until somebody presses Play. */
  paused?: boolean;
  /** Leaves out the element's own Pause button. Then your page must have one. */
  noButton?: boolean;
  /** `none` leaves out the room: the page shows through behind the people, who keep a soft shadow. */
  background?: Background;
  /** The spoken name of the picture. */
  label?: string;
}

/**
 * The attributes of `<hito-people>`.
 *
 * @example
 * ```ts
 * import { ATTRIBUTES } from "@johnmorrisdotca/hito-people/embed";
 *
 * console.log(ATTRIBUTES.join(", "));
 * ```
 */
export const ATTRIBUTES = [
  "scene",
  "seed",
  "pose",
  "outfit",
  "age",
  "clothes",
  "uniform",
  "job",
  "height",
  "paused",
  "no-button",
  "background",
  "label",
  "lang",
] as const;

const LISTS = { scene: SCENES, pose: POSES, outfit: OUTFITS, age: AGES, clothes: CLOTHES, uniform: UNIFORMS, job: JOBS, background: BACKGROUNDS } as const;

/** Reads the choices with a function that gives the text of each, or nothing. A word that is on no list is left out. */
function read(get: (name: string) => string | null): Options {
  const options: Record<string, unknown> = {};
  for (const [name, list] of Object.entries(LISTS)) {
    const asked = get(name);
    if ((list as readonly (string | null)[]).includes(asked)) options[name] = asked;
  }
  const seed = Math.floor(Number(get("seed")));
  if (seed >= 1) options.seed = Math.min(seed, 2 ** 31);
  const height = Number(get("height"));
  if (height > 0) options.height = Math.min(2.2, Math.max(0.8, height));
  for (const [name, attribute] of [
    ["paused", "paused"],
    ["noButton", "no-button"],
  ] as const) {
    const asked = get(attribute);
    if (asked !== null && asked !== "false") options[name] = true;
  }
  const label = get("label");
  if (label) options.label = label;
  return options;
}

/**
 * The choices an element's attributes make.
 *
 * @param element - The element, or anything with its `getAttribute`.
 * @returns The choices. An attribute that is missing, or has a word no list knows, is left out.
 *
 * @example
 * ```ts
 * import { optionsFromAttributes } from "@johnmorrisdotca/hito-people/embed";
 *
 * const element = { getAttribute: (name: string) => (name === "pose" ? "walk" : null) };
 * console.log(optionsFromAttributes(element));
 * ```
 */
export const optionsFromAttributes = (element: { getAttribute(name: string): string | null }): Options => read((name) => element.getAttribute(name));

/**
 * The choices an address makes, as in `embed.html?scene=diver&seed=2`.
 *
 * @param params - The part of the address after the question mark.
 * @returns The choices. A word that no list knows is left out.
 *
 * @example
 * ```ts
 * import { optionsFromParams } from "@johnmorrisdotca/hito-people/embed";
 *
 * console.log(optionsFromParams(new URLSearchParams("scene=diver&seed=2")));
 * ```
 */
export const optionsFromParams = (params: URLSearchParams): Options => read((name) => params.get(name));

/**
 * The choices as attributes, in a fixed order, with nothing for what is left out.
 *
 * @param options - The choices.
 * @returns The attributes by name. One that is only on or off is an empty text.
 *
 * @example
 * ```ts
 * import { attributesFromOptions } from "@johnmorrisdotca/hito-people/embed";
 *
 * console.log(attributesFromOptions({ scene: "person", noButton: true }));
 * ```
 */
export function attributesFromOptions(options: Options): Record<string, string> {
  const attributes: Record<string, string> = {};
  for (const name of ATTRIBUTES) {
    const value = options[(name === "no-button" ? "noButton" : name) as keyof Options];
    if (value !== undefined && value !== false) attributes[name] = value === true ? "" : String(value);
  }
  return attributes;
}

/**
 * The choices, written for an address.
 *
 * @param options - The choices.
 * @returns The parameters, for the part after the question mark.
 *
 * @example
 * ```ts
 * import { optionsToParams } from "@johnmorrisdotca/hito-people/embed";
 *
 * console.log(String(optionsToParams({ scene: "diver", seed: 2 })));
 * ```
 */
export const optionsToParams = (options: Options): URLSearchParams => new URLSearchParams(attributesFromOptions(options));
