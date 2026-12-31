/**
 * The twenty bones of a figure. `.L` is the figure's own left, which is +x when it faces +z.
 *
 * @example
 * ```ts
 * import { BONES } from "@johnmorrisdotca/hito-people";
 *
 * console.log(BONES.length);
 * ```
 */
export const BONES = [
  "root",
  "spine05",
  "spine03",
  "spine01",
  "neck01",
  "head",
  "shoulder01.L",
  "upperarm01.L",
  "lowerarm01.L",
  "wrist.L",
  "upperleg01.L",
  "lowerleg01.L",
  "foot.L",
  "shoulder01.R",
  "upperarm01.R",
  "lowerarm01.R",
  "wrist.R",
  "upperleg01.R",
  "lowerleg01.R",
  "foot.R",
] as const;
/**
 * One of the bones in `BONES`.
 *
 * @example
 * ```ts
 * import { type BoneName, BONES } from "@johnmorrisdotca/hito-people";
 *
 * const bone: BoneName = "wrist.R";
 * console.log(BONES.indexOf(bone));
 * ```
 */
export type BoneName = (typeof BONES)[number];

/**
 * For each bone, the number of the bone it hangs from; -1 for the root.
 *
 * @example
 * ```ts
 * import { BONES, PARENTS } from "@johnmorrisdotca/hito-people";
 *
 * console.log(BONES[PARENTS[BONES.indexOf("head")]!]);
 * ```
 */
export const PARENTS: readonly number[] = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 0, 10, 11, 3, 13, 14, 15, 0, 17, 18];

type Place = readonly [x: number, y: number, z: number];

// Where the joints are, as parts of the figure's height with the feet at 0. Measured for this package on slices through the mesh: the middle of the limb
// where it bends (elbow, knee, ankle) or is thinnest (wrist), and the middle of the trunk, moved back to where the spine runs.
const MIDDLE: readonly Place[] = [
  [0, 0.53, 0.002],
  [0, 0.55, 0.006],
  [0, 0.63, 0.014],
  [0, 0.745, 0.004],
  [0, 0.842, 0.004],
  [0, 0.898, 0.012],
];
const LEFT: readonly Place[] = [
  [0.03, 0.822, 0.012],
  [0.099, 0.804, 0.009],
  [0.187, 0.7, 0.014],
  [0.25, 0.641, 0.1],
  [0.06, 0.515, 0.009],
  [0.092, 0.283, 0.014],
  [0.131, 0.046, -0.002],
];

/**
 * Where each bone turns, in the same order as `BONES`, for a figure one unit tall.
 *
 * @example
 * ```ts
 * import { BONES, JOINTS } from "@johnmorrisdotca/hito-people";
 *
 * console.log(JOINTS[BONES.indexOf("head")]);
 * ```
 */
export const JOINTS: readonly Place[] = [...MIDDLE, ...LEFT, ...LEFT.map(([x, y, z]): Place => [-x, y, z])];

/** @internal Bones of the face, which only figures close by have. They follow the head; `eye.L` stands for the place of both eyes. */
export const FACE_BONES = ["eye.L", "eye.R", "lids", "smile", "jaw"] as const;
export type FaceBoneName = (typeof FACE_BONES)[number];
/** @internal Where the jaw turns: in front of the ear. */
export const JAW: Place = [0, 0.912, 0.022];
