import type { Floor } from "./floor.ts";
import type { Shade } from "./gear.ts";
import type { Outfit } from "./names.ts";
import type { Random } from "./random.ts";

/**
 * Where a place on the floor is in your scene, and how far the floor's own directions are turned there.
 *
 * @example
 * ```ts
 * import { type Placed } from "@johnmorrisdotca/hito-people";
 *
 * const place = (x: number, z: number): Placed => ({ x, z: z - x * x * 0.02, turn: 0 });
 * console.log(place(5, 0).z);
 * ```
 */
export interface Placed {
  x: number;
  z: number;
  y?: number;
  turn?: number;
}

/**
 * What `createVisitors` can be told: the floor, how many people come, and how they look.
 *
 * @example
 * ```ts
 * import { createVisitors, type VisitorOptions } from "@johnmorrisdotca/hito-people";
 *
 * const options: VisitorOptions = {
 *   count: 12,
 *   outfit: "silhouette",
 *   areas: [[[-8, 0], [8, 0], [8, 3], [-8, 3]]],
 *   glass: [[[-8, 0], [8, 0]]],
 * };
 * console.log((await createVisitors(options)).people.length);
 * ```
 */
export interface VisitorOptions extends Floor {
  count: number;
  /** Your scene's units in a metre. */
  unit?: number;
  /** For a floor that isn't flat and straight, such as a bent tunnel: gets metres on the floor, gives a place in your scene. */
  place?: (x: number, z: number) => Placed;
  /** For a belt that carries everybody, on a floor with `round`: the share of the parties, from 0 to 1, that stroll on towards +z, on the left. The others stand on the right and look about. Your `place` adds the belt's own way. */
  ahead?: number;
  /** The direction people rest in, 0 being +z. They turn their heads and shoulders to what they see from there, not their backs to it. Without it they face the glass; on a belt it is 0. */
  facing?: number;
  outfit?: Outfit;
  /** Draws everybody with every detail. The light shape is enough for silhouettes and for people a few metres away. */
  near?: boolean;
  shadows?: boolean;
  seed?: number;
  random?: Random;
  shade?: Shade;
}
