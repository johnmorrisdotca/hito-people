import type { Material } from "three";
import { Vector3 } from "three";

/**
 * A point in the space of the group, in metres.
 *
 * @example
 * ```ts
 * import { type Point } from "@johnmorrisdotca/hito-people/aliens";
 *
 * const fish: Point = { x: 0, y: 1.5, z: 4 };
 * console.log(fish.z);
 * ```
 */
export interface Point {
  x: number;
  y: number;
  z: number;
}
/**
 * What they look at: a fixed point, or a function that is given their eyes and answers with the thing nearest to them, or with nothing.
 *
 * @example
 * ```ts
 * import { createKeepers, type Look } from "@johnmorrisdotca/hito-people/aliens";
 *
 * const look: Look = (eyes) => (eyes.y > 2 ? { x: 0, y: 1, z: 3 } : null);
 * const keepers = await createKeepers({ look });
 * keepers.update(0, 1 / 60);
 * console.log(keepers.group.children.length);
 * ```
 */
export type Look = Point | ((eyes: Point) => Point | null | undefined);
/**
 * Lets a scene add its own light to every material, such as water. It gets a material and returns the one to use.
 *
 * @example
 * ```ts
 * import { createKeepers, type Shade } from "@johnmorrisdotca/hito-people/aliens";
 *
 * const shade: Shade = (material) => {
 *   material.dithering = true;
 *   return material;
 * };
 * console.log((await createKeepers({ shade })).keepers.length);
 * ```
 */
export type Shade = <M extends Material>(material: M, about: { /** the same for materials that may share a shader */ key: string }) => M;

export const plain: Shade = (material) => material;
/** What `eyes` see now. */
export function seen(look: Look, eyes: Point): Vector3 | null {
  const point = typeof look === "function" ? look(eyes) : look;
  return point ? new Vector3(point.x, point.y, point.z) : null;
}
