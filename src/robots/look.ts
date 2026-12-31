import type { Material } from "three";
import { Vector3 } from "three";

/** A point in the space of the group, in metres. */
export interface Point {
  x: number;
  y: number;
  z: number;
}
/** What they look at: a fixed point, or a function that is given their eyes and answers with the thing nearest to them, or with nothing. */
export type Look = Point | ((eyes: Point) => Point | null | undefined);
/** Lets a scene add its own light to every material, such as water. It gets a material and gives back the one to use. */
export type Shade = <M extends Material>(material: M, about: { /** the same for materials that may share a shader */ key: string }) => M;

export const plain: Shade = (material) => material;
/** What `eyes` see now. */
export function seen(look: Look, eyes: Point): Vector3 | null {
  const point = typeof look === "function" ? look(eyes) : look;
  return point ? new Vector3(point.x, point.y, point.z) : null;
}
