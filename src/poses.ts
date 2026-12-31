import type { Pose } from "./names.ts";
import { type Bone, Vector3 } from "three";
import { GESTURES, HANG } from "./gestures.ts";
import { ARMS, type Footing, hipRoom, layLimb, placeLeg } from "./limbs.ts";
import { BONES, type BoneName, type FaceBoneName, JOINTS } from "./rig.ts";

/** @internal Whether a pose rests on a seat, so that no skirt or long coat goes with it. */
export const isSeated = (pose: Pose) => pose === "sit" || pose === "recline" || pose === "ride" || pose === "lie";

/**
 * The bones of a figure by name. Only figures close by have the bones of the face.
 *
 * @example
 * ```ts
 * import { type Bones, createPerson } from "@johnmorrisdotca/hito-people";
 *
 * const bones: Bones = (await createPerson()).bones;
 * console.log(bones.head.name);
 * ```
 */
export type Bones = Record<BoneName, Bone> & Partial<Record<FaceBoneName, Bone>>;

/**
 * One moment of a movement.
 *
 * @example
 * ```ts
 * import { type Moment } from "@johnmorrisdotca/hito-people";
 *
 * const moment: Moment = { time: 2, phase: 0, walked: 1.4 };
 * console.log(moment.time);
 * ```
 */
export interface Moment {
  /** Seconds since the start. */
  time: number;
  /** This figure's own place in its rhythm, 0 to 2π, so that no two move alike. */
  phase: number;
  /** For walkers: how far they have come, in parts of their own height. */
  walked?: number;
}

const { sin, abs, min, max, PI } = Math;
const ROOT = JOINTS[BONES.indexOf("root")];
const SIDES = [
  { side: ".L", turn: 1, half: 0 },
  { side: ".R", turn: -1, half: PI },
] as const;
/** The length of a step, in parts of a person's height. */
const STEP = 0.38;
/** The part of the time that each foot is on the ground. */
const GROUND = 0.6;
/** A foot lands less far in front than it leaves behind, because the heel can rise. */
const BEHIND = 0.035;

const ACROSS = new Vector3(1, 0, 0);
const [first, second] = [new Vector3(), new Vector3()];

type Turn = (bone: BoneName, x: number, y?: number, z?: number) => void;

function swim(turn: Turn, now: number, fast: boolean) {
  const kick = now * (fast ? 4.6 : 3.4);
  for (const { side, turn: out, half } of SIDES) {
    turn(`upperleg01${side}`, 0.06 + 0.2 * sin(kick + half), 0, out * 0.03);
    turn(`lowerleg01${side}`, 0.2 + 0.22 * sin(kick + half - 1));
    turn(`foot${side}`, 1.15 + 0.25 * sin(kick + half - 1.6));
    if (fast) {
      const open = 0.5 + 0.5 * sin(now * 1.7);
      turn(`upperarm01${side}`, -0.35 - 0.4 * open, 0, out * (2.1 - open * 1.35));
      turn(`lowerarm01${side}`, -0.7 * (1 - abs(open - 0.5)), 0, out * 0.35 * open);
    } else {
      const reach = max(0, sin(now * 0.5 + (out > 0 ? 0 : 1)));
      turn(`upperarm01${side}`, -0.1 - 0.5 * reach, 0, out * (-0.42 + 0.5 * reach));
      turn(`lowerarm01${side}`, -0.25 - 0.3 * reach, 0, out * 0.1);
    }
  }
  turn("spine03", -0.05 + 0.03 * sin(kick));
  turn("neck01", fast ? -0.35 : -0.18, 0.25 * sin(now * 0.23));
  turn("head", fast ? -0.3 : -0.1, 0.2 * sin(now * 0.23));
}

function tread(turn: Turn, now: number) {
  const kick = now * 2.6;
  for (const { side, turn: out, half } of SIDES) {
    turn(`upperleg01${side}`, -0.42 + 0.42 * sin(kick + half), 0, out * 0.16);
    turn(`lowerleg01${side}`, 0.75 + 0.5 * sin(kick + half - 1.1));
    turn(`foot${side}`, 0.7);
    turn(`upperarm01${side}`, -0.55, out * 0.45 * sin(now * 1.9), out * (-0.12 + 0.1 * sin(now * 3.8)));
    turn(`lowerarm01${side}`, -0.35, out * 0.3 * sin(now * 1.9 - 0.6), out * 0.1);
  }
  turn("spine03", 0.05);
}

/** Where a foot is while its owner walks, `part` of the way (0 to 1) from one landing to the next. On the ground it goes back exactly as fast as the body goes on. */
function footfall(part: number, out: number): Footing {
  const far = STEP * GROUND;
  const beside = out * 0.05;
  if (part < GROUND) {
    const ahead = far * (1 - (2 * part) / GROUND) - BEHIND;
    return { ahead, beside, lift: 0, pitch: ahead < -0.05 ? min(1, (-0.05 - ahead) / 0.13) * 0.78 : -0.3 * max(0, 1 - part / 0.07) };
  }
  const on = (part - GROUND) / (1 - GROUND);
  const eased = on * on * (3 - 2 * on);
  return { ahead: far * (2 * eased - 1) - BEHIND, beside, lift: 0.03 * sin(PI * on), pitch: 0.78 - 1.08 * min(1, eased * 1.2) };
}

function walk(bones: Bones, turn: Turn, now: number, walked: number): number {
  const round = walked / (2 * STEP);
  const feet = { L: footfall(round - Math.floor(round), 1), R: footfall(round + 0.5 - Math.floor(round + 0.5), -1) };
  const sway = 0.013 * sin(2 * PI * round);
  // The hips ride as high as both legs allow, with the corners taken off.
  const [left, right] = [hipRoom("L", feet.L, sway), hipRoom("R", feet.R, sway)];
  const drop = min(-0.006, (left + right - Math.hypot(left - right, 0.012)) / 2);
  bones.root.position.set(ROOT[0] + sway, ROOT[1] + drop, ROOT[2]);
  placeLeg(bones, "L", feet.L, sway, drop);
  placeLeg(bones, "R", feet.R, sway, drop);
  const swing = (feet.L.ahead - feet.R.ahead) * 1.05;
  for (const { side, turn: out } of SIDES) {
    turn(`upperarm01${side}`, 0.2 + out * swing * 1.1, 0, out * -0.7);
    turn(`lowerarm01${side}`, -0.05 + out * swing * 0.4);
  }
  turn("spine05", 0.02, swing * 0.2, -sway * 3);
  turn("spine03", 0.02, -swing * 0.32, sway * 3);
  turn("head", -0.02, 0.25 * sin(now * 0.21));
  return 0;
}

function sit(turn: Turn, now: number, phase: number, pose: "sit" | "recline" | "ride"): number {
  // a car seat is low: the legs go forward instead of down, and the back leans a little
  const car = pose === "ride";
  const lean = { sit: -0.1, recline: -0.62, ride: -0.36 }[pose];
  for (const { side, turn: out } of SIDES) {
    turn(`upperleg01${side}`, car ? -1.62 : -1.42, out * 0.1, out * 0.02);
    turn(`lowerleg01${side}`, (car ? 0.72 : 1.36) + out * 0.06 * sin(phase));
    turn(`foot${side}`, 0.05);
    turn(`upperarm01${side}`, -0.12, 0, out * -0.66);
    turn(`lowerarm01${side}`, -0.28, out * -0.5);
  }
  turn("spine05", lean);
  turn("spine03", -0.03 + 0.012 * sin(now * 1.3), 0.05 * sin(now * 0.11));
  turn("head", (pose === "sit" ? 0.04 : 0.1) + 0.04 * sin(now * 0.19), 0.28 * sin(now * 0.13));
  return -0.475; // the seat of the trousers comes down to where the feet were
}

/** On the back, with the head up on a rest behind and the feet towards +z. 0 is the height of the lounger. */
function lie(bones: Bones, turn: Turn, now: number, phase: number): number {
  const breath = 0.012 * sin(now * 1.2);
  turn("root", -PI / 2);
  turn("spine05", 0.5);
  turn("spine03", 0.08 + breath);
  turn("head", 0.12 + 0.05 * sin(now * 0.17), 0.3 * sin(now * 0.11));
  // now and then a knee comes up or goes down, and the arms go behind the head
  const slow = (pace: number, from: number) => min(1, max(0, 0.5 + 3 * sin(now * pace + phase * from)));
  const [bent, behind] = [slow(0.16, 5), slow(0.11, 9)];
  for (const { side, turn: out } of SIDES) {
    const up = out > 0 ? 0.02 + 0.85 * bent : 0.02 + 0.6 * slow(0.13, 3);
    turn(`upperleg01${side}`, -up, 0, out * -0.03);
    turn(`lowerleg01${side}`, up * 1.75);
    turn(`foot${side}`, 0.4 + up * 0.26);
    // by way of the side, not through the body
    first.set(0.4 + 0.6 * behind + 0.8 * behind * (1 - behind), -1 + 1.55 * behind, 0.05 + 0.2 * behind);
    second.set(-0.35 - 0.4 * behind + 3.2 * behind * (1 - behind), -1 + 1.6 * behind, 0.42 - 0.77 * behind);
    first.x *= out;
    second.x *= out;
    layLimb(bones, ARMS[out > 0 ? "L" : "R"], first.normalize(), second.normalize());
  }
  return 0.075 - ROOT[1];
}

/** Forearms on a railing, whose top is 0.63 of the figure's height above the ground, 0.16 in front of it. */
function lean(bones: Bones, turn: Turn, now: number, phase: number) {
  const sway = 0.012 * sin(now * 0.37);
  const back = 0.07;
  const drop = -0.012;
  bones.root.position.set(ROOT[0] + sway, ROOT[1] + drop, ROOT[2] - back);
  const cross = phase % 1 < 0.4 ? 0.05 : 0;
  placeLeg(bones, "L", { ahead: back - 0.02, beside: 0.055, lift: 0, pitch: 0, turn: 0.12 }, sway, drop);
  placeLeg(bones, "R", { ahead: back + 0.02 + cross, beside: -0.055, lift: 0, pitch: 0, turn: -0.12 }, sway, drop);
  const tilt = 0.44 + 0.02 * sin(now * 0.9);
  turn("spine05", tilt);
  turn("spine01", 0.06);
  turn("neck01", -0.2);
  turn("head", -0.16 + 0.05 * sin(now * 0.21), 0.42 * sin(now * 0.13));
  for (const side of ["L", "R"] as const) {
    const out = side === "L" ? 1 : -1;
    first
      .set(out * 0.3, -1, 0.62)
      .normalize()
      .applyAxisAngle(ACROSS, -tilt - 0.06);
    second
      .set(out * -0.62, side === "L" ? 0.03 : 0.09, 0.62)
      .normalize()
      .applyAxisAngle(ACROSS, -tilt - 0.06);
    layLimb(bones, ARMS[side], first, second);
  }
}

function stand(bones: Bones, turn: Turn, now: number, sway: number) {
  for (const { side, turn: out } of SIDES) {
    turn(`shoulder01${side}`, 0, 0, out * -0.1);
    const [upper, lower] = HANG;
    layLimb(
      bones,
      ARMS[out > 0 ? "L" : "R"],
      first.set(upper[0] * out, upper[1], upper[2] + sway * 0.6).normalize(),
      second.set(lower[0] * out, lower[1], lower[2] + sway).normalize(),
    );
    turn(`upperleg01${side}`, 0, 0, out * -0.045);
    turn(`lowerleg01${side}`, 0.02);
  }
  turn("spine03", sway * 0.4, sway * 1.4, sway);
  turn("head", -0.12 + 0.05 * sin(now * 0.23), 0.32 * sin(now * 0.17));
}

function cheer(turn: Turn, time: number, phase: number): number {
  const beat = abs(sin(time * 6.6 + (phase > 4 ? 0.3 : 0)));
  const wave = 0.22 * sin(time * 3.3 + phase * 0.4);
  const hands = phase % 1 < 0.45 ? SIDES.slice(1) : SIDES;
  for (const { side, turn: out } of hands) {
    turn(`upperarm01${side}`, -0.4, 0, out * 2.15 - wave);
    turn(`lowerarm01${side}`, -0.55 - 0.3 * beat, 0, out * 0.25);
  }
  turn("spine03", 0.04 * beat, wave * 0.3, wave * 0.3);
  return beat * 0.03;
}

/**
 * Bends a figure's bones into a pose at one moment.
 *
 * @param bones - The bones of the figure.
 * @param pose - What the figure does.
 * @param moment - The time, and the figure's own place in its rhythm.
 * @returns How far to lift the whole figure, in parts of its height: a little at each step, and down for somebody who sits or lies, so that 0 is then the height of the seat.
 *
 * @example
 * ```ts
 * import { applyPose, createPerson } from "@johnmorrisdotca/hito-people";
 *
 * const { bones } = await createPerson();
 * console.log(applyPose(bones, "sit", { time: 0, phase: 0 }) < 0);
 * ```
 */
export function applyPose(bones: Bones, pose: Pose, { time, phase, walked = 0 }: Moment): number {
  for (const bone of Object.values(bones)) bone.rotation.set(0, 0, 0);
  bones.root.position.set(...ROOT);
  const turn: Turn = (bone, x, y = 0, z = 0) => void bones[bone].rotation.set(x, y, z);
  const now = time + phase * 3;
  if (pose === "swim" || pose === "snorkel") swim(turn, now, pose === "swim");
  else if (pose === "tread") tread(turn, now);
  else if (pose === "walk") return walk(bones, turn, now, walked);
  else if (pose === "sit" || pose === "recline" || pose === "ride") return sit(turn, now, phase, pose);
  else if (pose === "lie") return lie(bones, turn, now, phase);
  else if (pose === "lean") lean(bones, turn, now, phase);
  else {
    stand(bones, turn, now, 0.022 * sin(now * 0.45));
    if (pose === "watch") turn("head", -0.18 + 0.05 * sin(now * 0.23), 0.32 * sin(now * 0.17));
    if (pose === "cheer") return cheer(turn, time, phase);
    if (pose === "point") {
      turn("upperarm01.R", -0.35, 0, -1.7 + 0.1 * sin(now * 0.5));
      turn("lowerarm01.R", -0.35, 0, -0.3);
    }
    if (pose === "palm") {
      turn("upperarm01.R", -0.62, 0, 0.62);
      turn("lowerarm01.R", -1.02, 0, 0.1);
      turn("wrist.R", 0, 1.35);
      turn("head", 0.16 + 0.02 * sin(now * 0.23), -0.18);
    }
    if (pose === "wrist") {
      turn("upperarm01.L", -1.05, 0, -0.55);
      turn("lowerarm01.L", -1.05, -0.9);
      turn("head", -0.05 + 0.02 * sin(now * 0.23), 0.12 + 0.1 * sin(now * 0.11));
    }
    if (pose === "phone" || pose === "touch") {
      for (const side of ["L", "R"] as const) {
        const [upper, lower] = GESTURES[pose === "phone" ? "film" : "touch"][side];
        const out = side === "L" ? 1 : -1;
        const drift = 0.03 * sin(now * 0.6);
        layLimb(
          bones,
          ARMS[side],
          first.set(upper[0] * out, upper[1] + drift, upper[2]).normalize(),
          second.set(lower[0] * out, lower[1] + drift, lower[2]).normalize(),
        );
      }
      turn("head", -0.06 + 0.02 * sin(now * 0.23), 0.06 * sin(now * 0.17));
    }
  }
  return 0;
}
