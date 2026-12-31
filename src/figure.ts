import { Quaternion, Vector3 } from "three";
import { mix, smooth, turnBetween } from "./feet.ts";
import { moveFace } from "./face-moves.ts";
import { type Floor, laps } from "./floor.ts";
import { type ArmShape, GESTURES, type Gesture, HANG } from "./gestures.ts";
import { ARMS, layLimb, outward, placeLeg, reach, SIDES, type Side } from "./limbs.ts";
import { BONES, JOINTS } from "./rig.ts";
import type { Someone } from "./visitor.ts";
import type { VisitorOptions } from "./visitors.ts";

const { sin, cos, min, max, abs, hypot } = Math;
const ROOT = JOINTS[BONES.indexOf("root")];
const SHOULDER = JOINTS[BONES.indexOf("upperarm01.L")];
const UP = new Vector3(0, 1, 0);
const [bend, first, second, other] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
const [turnA, turnB] = [new Quaternion(), new Quaternion()];

/** @internal Puts one person's bones where they belong between the last two moments. */
export function placeBones(one: Someone, part: number, time: number, floor: Floor & Pick<VisitorOptions, "place">, unit: number) {
  const { bones, last, now, tall } = one;
  const at = (name: "x" | "z" | "hip" | "sway" | "yaw" | "pitch" | "gesture") => mix(last[name], now[name], part);
  const [x, z] = [at("x"), at("z")];
  const heading = last.heading + turnBetween(last.heading, now.heading) * part;
  const lap = laps(floor, z);
  const placed = floor.place?.(x, z - lap) ?? { x: x * unit, z: (z - lap) * unit };
  one.root.position.set(placed.x, placed.y ?? 0, placed.z);
  one.root.rotation.y = heading + (placed.turn ?? 0);
  const sway = at("sway");
  const drop = at("hip");
  bones.root.position.set(ROOT[0] + sway, ROOT[1] + drop, ROOT[2]);

  let stepping = 0;
  for (const side of SIDES) {
    const [a, b] = [last.feet[side], now.feet[side]];
    const [offX, offZ] = [(mix(a.x, b.x, part) - x) / tall, (mix(a.z, b.z, part) - z) / tall];
    const ahead = offX * sin(heading) + offZ * cos(heading);
    stepping += outward(side) * ahead;
    placeLeg(
      bones,
      side,
      {
        ahead,
        beside: offX * cos(heading) - offZ * sin(heading),
        lift: mix(a.lift, b.lift, part) / tall,
        pitch: mix(a.pitch, b.pitch, part),
        turn: turnBetween(heading, a.heading + turnBetween(a.heading, b.heading) * part),
      },
      sway,
      drop,
    );
  }

  const breath = sin(time * 1.5 + one.phase);
  const [yaw, pitch] = [at("yaw"), at("pitch")];
  const twist = max(-0.2, min(0.2, stepping * 0.4));
  bones.spine05.rotation.set(0.015, twist * 0.5, -sway * 3.2);
  bones.spine03.rotation.set(0.012 * breath + 0.02, yaw * 0.12, sway * 2.4);
  bones.spine01.rotation.set(-0.008 * breath + min(0, pitch) * 0.12, yaw * 0.16, sway * 0.8);
  bones.neck01.rotation.set(pitch * 0.35, yaw * 0.3, 0);
  bones.head.rotation.set(pitch * 0.5, yaw * 0.42, 0.05 * sin(time * 0.31 + one.phase));

  const cheerful = one.look === "friend" || one.gesture === "point" || one.dances ? 0.85 : 0.3 + 0.3 * sin(time * 0.21 + one.phase * 5);
  one.smiles += (cheerful - one.smiles) * 0.04;
  moveFace(bones, { time, phase: one.phase, yaw: one.wantYaw - yaw, pitch: one.wantPitch - pitch, talks: one.gesture === "talk" ? 1 : 0, smiles: one.smiles });

  const change = smooth(min(1, at("gesture")));
  for (const side of SIDES) {
    const out = outward(side);
    shapeArm(one, side, one.before, stepping, time);
    turnA.copy(bones[`upperarm01.${side}`].quaternion);
    turnB.copy(bones[`lowerarm01.${side}`].quaternion);
    shapeArm(one, side, one.gesture, stepping, time);
    bones[`upperarm01.${side}`].quaternion.slerp(turnA, 1 - change);
    bones[`lowerarm01.${side}`].quaternion.slerp(turnB, 1 - change);
    bones[`shoulder01.${side}`].rotation.set(0, 0, out * -0.1 + 0.006 * breath * out);
  }
  one.phone.visible = (one.gesture === "film" || one.gesture === "text") && change > 0.55;
}

function shapeArm(one: Someone, side: Side, gesture: Gesture, stepping: number, time: number) {
  const out = outward(side);
  const pointing = gesture === "point" && side === (one.yaw > 0.15 ? "L" : "R");
  const [upper, lower]: ArmShape = pointing ? HANG : GESTURES[gesture][side];
  first.set(upper[0] * out, upper[1], upper[2]);
  second.set(lower[0] * out, lower[1], lower[2]);
  if (gesture === "hang" || gesture === "point" || gesture === "text" || gesture === "talk" || gesture === "touch" || gesture === "hair") {
    // each arm goes with the other side's leg
    if (upper === HANG[0]) {
      first.z -= stepping * out * 1.1;
      second.z -= stepping * out * 1.5 - abs(stepping) * 0.25;
    }
  }
  if (pointing) {
    first.set(sin(one.yaw * 0.8), sin(-one.pitch * 0.9) - 0.06, cos(one.yaw * 0.8)).addScaledVector(UP, 0.03 * sin(time * 1.7));
    second.copy(first).addScaledVector(UP, 0.08);
  } else if (gesture === "talk" && side === "R") {
    second.y += 0.35 * sin(time * 3.1 + one.phase) * (0.6 + 0.4 * sin(time * 1.3));
    second.x += 0.25 * sin(time * 2.3 + one.phase);
  }
  if (gesture === "cheer") {
    const wave = 0.24 * sin(time * 3.3 + one.phase);
    first.x += wave;
    second.addScaledVector(UP, 0.3 * sin(time * 6.6 + one.phase)).x += wave * 1.4;
  } else if (gesture === "clap") second.x += out * 0.24 * (0.5 + 0.5 * sin(time * 12 + one.phase));
  layLimb(one.bones, ARMS[side], first.normalize(), second.normalize());
}

/** @internal Brings a child's hand and the hand of the grown-up beside it together, as long as they are close enough. */
export function holdHands(child: Someone, parent: Someone) {
  const free = (one: Someone, side: Side) =>
    one.gesture === "hang" ||
    (side === "L" && (one.gesture === "talk" || one.gesture === "text")) ||
    (one.gesture === "point" && (one.yaw > 0.15 ? "L" : "R") !== side);
  const theirs: Side = child.hand === "L" ? "R" : "L";
  if (!free(child, child.hand) || !free(parent, theirs)) return;
  const shoulderOf = (one: Someone, side: Side, into: Vector3) => {
    const { heading, x, z } = one.now;
    const wide = outward(side) * SHOULDER[0] * one.tall;
    return into.set(x + cos(heading) * wide, SHOULDER[1] * one.tall, z - sin(heading) * wide);
  };
  const [small, big] = [shoulderOf(child, child.hand, new Vector3()), shoulderOf(parent, theirs, new Vector3())];
  const apart = hypot(small.x - big.x, small.z - big.z);
  if (apart > 0.62 || abs(turnBetween(child.now.heading, parent.now.heading)) > 0.9) return;
  const meet = new Vector3().lerpVectors(small, big, 0.5);
  meet.y = max(big.y - 0.27 * parent.tall, small.y - 0.12 * child.tall);
  for (const [one, side, shoulder] of [
    [child, child.hand, small],
    [parent, theirs, big],
  ] as const) {
    other.copy(meet).sub(shoulder).applyAxisAngle(UP, -one.now.heading).divideScalar(one.tall);
    reach(ARMS[side], other, bend.set(outward(side) * 0.4, -0.5, -0.8), first, second);
    layLimb(one.bones, ARMS[side], first, second);
  }
}
