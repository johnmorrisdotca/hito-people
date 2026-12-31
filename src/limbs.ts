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

const HIP = JOINTS[BONES.indexOf("upperleg01.L")];
/** How high the ankle is above the ground, for a flat foot. */
const ANKLE = JOINTS[BONES.indexOf("foot.L")][1];
const LEG = LEGS.L.upperLength + LEGS.L.lowerLength;
const UP = new Vector3(0, 1, 0);
const ACROSS = new Vector3(1, 0, 0);
const target = new Vector3();
const bend = new Vector3();
const first = new Vector3();
const second = new Vector3();
const about = new Quaternion();

/** Where a foot is, seen from the middle of the body, in parts of its height. */
export interface Footing {
  /** How far in front of the body. */
  ahead: number;
  /** How far to the figure's left. */
  beside: number;
  /** How far off the ground. */
  lift: number;
  /** Heel up is above 0, toes up is below 0. The foot turns about the ball or the heel, which stays on the ground. */
  pitch: number;
  /** Which way it points, against the body. */
  turn?: number;
}

/** How far the hips can be above (or below) where they are at rest, so that a leg still reaches its foot. `sway` is how far they are to the left. */
export function hipRoom(side: Side, { ahead, beside, lift, pitch }: Footing, sway: number): number {
  const heel = Math.max(0, pitch);
  const flat = Math.hypot(beside - outward(side) * HIP[0] - sway, ahead + 0.075 * (1 - Math.cos(heel)) + 0.03 * Math.sin(heel));
  return ANKLE + lift + 0.075 * Math.sin(heel) + Math.sqrt(Math.max(0.05, (LEG * 0.997) ** 2 - flat * flat)) - HIP[1];
}

/** Bends a leg so that its foot is where it should be. `drop` is how far the hips are above where they are at rest. */
export function placeLeg(bones: Bones, side: Side, { ahead, beside, lift, pitch, turn = 0 }: Footing, sway: number, drop: number) {
  const heel = Math.max(0, pitch);
  const high = ANKLE + lift + 0.075 * Math.sin(heel) + 0.02 * Math.max(0, -pitch);
  target.set(beside - outward(side) * HIP[0] - sway, high - HIP[1] - drop, ahead + 0.075 * (1 - Math.cos(heel)) + 0.03 * Math.sin(heel));
  bend.set(Math.sin(turn) + outward(side) * 0.12, 0, Math.cos(turn));
  reach(LEGS[side], target, bend, first, second);
  layLimb(bones, LEGS[side], first, second);
  // the sole keeps its own angle to the ground
  bones[`foot.${side}`].quaternion
    .copy(bones[`upperleg01.${side}`].quaternion)
    .multiply(bones[`lowerleg01.${side}`].quaternion)
    .invert()
    .multiply(about.setFromAxisAngle(UP, turn))
    .multiply(about.setFromAxisAngle(ACROSS, pitch));
}
