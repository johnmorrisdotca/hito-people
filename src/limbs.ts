import { Quaternion, Vector3 } from "three";
import type { Bones } from "./poses.ts";
import { type BoneName, BONES, JOINTS } from "./rig.ts";

/** `.L` is the figure's own left, towards +x. */
export type Side = "L" | "R";
export const SIDES: readonly Side[] = ["L", "R"];
/** 1 for the left, -1 for the right. */
export const outward = (side: Side) => (side === "L" ? 1 : -1);

const between = (from: BoneName, to: BoneName) => {
  const [a, b] = [JOINTS[BONES.indexOf(from)], JOINTS[BONES.indexOf(to)]];
  return new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
};

/** An arm or a leg: two bones, as they lie when the figure is at rest. */
interface Limb {
  upper: BoneName;
  lower: BoneName;
  upperWay: Vector3;
  lowerWay: Vector3;
  upperLength: number;
  lowerLength: number;
}
const limb = (upper: BoneName, lower: BoneName, end: BoneName): Limb => {
  const [first, second] = [between(upper, lower), between(lower, end)];
  return { upper, lower, upperLength: first.length(), lowerLength: second.length(), upperWay: first.normalize(), lowerWay: second.normalize() };
};
export const ARMS: Record<Side, Limb> = { L: limb("upperarm01.L", "lowerarm01.L", "wrist.L"), R: limb("upperarm01.R", "lowerarm01.R", "wrist.R") };
export const LEGS: Record<Side, Limb> = { L: limb("upperleg01.L", "lowerleg01.L", "foot.L"), R: limb("upperleg01.R", "lowerleg01.R", "foot.R") };

const turned = new Vector3();
const swing = new Quaternion();
const undo = new Quaternion();

/** Lays the two bones of a limb along two directions (unit vectors in the space of the bone they hang from). */
export function layLimb(bones: Bones, { upper, lower, upperWay, lowerWay }: Limb, first: Vector3, second: Vector3) {
  const root = bones[upper].quaternion.setFromUnitVectors(upperWay, first);
  turned.copy(lowerWay).applyQuaternion(root);
  swing.setFromUnitVectors(turned, second);
  undo.copy(root).invert();
  bones[lower].quaternion.copy(undo).multiply(swing).multiply(root);
}

const way = new Vector3();
const side = new Vector3();

/** The two directions that bring the end of a limb to `target` (seen from its first joint), with the joint in the middle bending towards `bend`. */
export function reach({ upperLength: a, lowerLength: b }: Limb, target: Vector3, bend: Vector3, first: Vector3, second: Vector3) {
  const far = Math.min(Math.max(target.length(), Math.abs(a - b) + 1e-4), (a + b) * 0.9995);
  way.copy(target).normalize();
  side.copy(bend).addScaledVector(way, -bend.dot(way)).normalize();
  const cosine = (a * a + far * far - b * b) / (2 * a * far);
  const sine = Math.sqrt(Math.max(0, 1 - cosine * cosine));
  first.copy(way).multiplyScalar(cosine).addScaledVector(side, sine);
  second.copy(way).multiplyScalar(far).addScaledVector(first, -a).normalize();
}
