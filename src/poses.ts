import type { Bone } from "three";
import type { BoneName } from "./rig.ts";

/** Everything a figure can do. English and Japanese names are in `POSE_NAMES`. */
export const POSES = ["stand", "watch", "point", "phone", "cheer", "walk", "sit", "recline", "swim", "snorkel", "tread"] as const;
export type Pose = (typeof POSES)[number];

export const POSE_NAMES: Record<Pose, readonly [english: string, japanese: string]> = {
  stand: ["Standing", "立つ"],
  watch: ["Watching", "眺める"],
  point: ["Pointing", "指をさす"],
  phone: ["Filming with a phone", "スマホで撮る"],
  cheer: ["Cheering", "盛り上がる"],
  walk: ["Walking", "歩く"],
  sit: ["Sitting", "座る"],
  recline: ["Leaning back in a seat", "席でくつろぐ"],
  swim: ["Swimming", "泳ぐ"],
  snorkel: ["Snorkelling", "シュノーケリング"],
  tread: ["Treading water", "立ち泳ぎ"],
};

export type Bones = Record<BoneName, Bone>;

export interface Moment {
  /** Seconds since the start. */
  time: number;
  /** This figure's own place in its rhythm, 0 to 2π, so that no two move alike. */
  phase: number;
  /** For walkers: how far they have come, in parts of their own height. */
  walked?: number;
}

const { sin, cos, abs, max, PI } = Math;
const SIDES = [
  { side: ".L", turn: 1, half: 0 },
  { side: ".R", turn: -1, half: PI },
] as const;
/** A step with each foot, in parts of a person's height. */
const STRIDE = 0.72;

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

function walk(turn: Turn, now: number, walked: number): number {
  const step = (walked / STRIDE) * PI;
  for (const { side, turn: out, half } of SIDES) {
    const swing = sin(step + half);
    turn(`upperleg01${side}`, -0.42 * swing - 0.04, 0, out * -0.05);
    turn(`lowerleg01${side}`, 0.12 + 0.85 * max(0, cos(step + half)) ** 1.5);
    turn(`foot${side}`, -0.12 * swing);
    turn(`upperarm01${side}`, 0.42 * swing, 0, out * -0.68);
    turn(`lowerarm01${side}`, -0.35 + 0.18 * swing);
  }
  turn("spine03", 0.04, 0.07 * sin(step));
  turn("head", -0.02, 0.25 * sin(now * 0.21));
  return abs(cos(step)) * 0.022 - 0.007;
}

function sit(turn: Turn, now: number, phase: number, back: boolean): number {
  for (const { side, turn: out } of SIDES) {
    turn(`upperleg01${side}`, -1.42, out * 0.1, out * 0.02);
    turn(`lowerleg01${side}`, 1.36 + out * 0.06 * sin(phase));
    turn(`foot${side}`, 0.05);
    turn(`upperarm01${side}`, -0.12, 0, out * -0.66);
    turn(`lowerarm01${side}`, -0.28, out * -0.5);
  }
  turn("spine05", back ? -0.62 : -0.1);
  turn("spine03", -0.03 + 0.012 * sin(now * 1.3), 0.05 * sin(now * 0.11));
  turn("head", (back ? 0.1 : 0.04) + 0.04 * sin(now * 0.19), 0.28 * sin(now * 0.13));
  return -0.475; // the seat of the trousers comes down to where the feet were
}

function stand(turn: Turn, now: number, sway: number) {
  for (const { side, turn: out } of SIDES) {
    turn(`upperarm01${side}`, 0.03, 0, out * -0.68);
    turn(`lowerarm01${side}`, -0.22);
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
 * Bends a figure's bones into a pose at one moment. It returns how far the whole figure should be lifted, in parts of its height:
 * a little at each step, and down by the length of the legs for somebody who sits, so that 0 is then the height of the seat.
 */
export function applyPose(bones: Bones, pose: Pose, { time, phase, walked = 0 }: Moment): number {
  for (const bone of Object.values(bones)) bone.rotation.set(0, 0, 0);
  const turn: Turn = (bone, x, y = 0, z = 0) => void bones[bone].rotation.set(x, y, z);
  const now = time + phase * 3;
  if (pose === "swim" || pose === "snorkel") swim(turn, now, pose === "swim");
  else if (pose === "tread") tread(turn, now);
  else if (pose === "walk") return walk(turn, now, walked);
  else if (pose === "sit" || pose === "recline") return sit(turn, now, phase, pose === "recline");
  else {
    stand(turn, now, 0.022 * sin(now * 0.45));
    if (pose === "watch") turn("head", -0.18 + 0.05 * sin(now * 0.23), 0.32 * sin(now * 0.17));
    if (pose === "cheer") return cheer(turn, time, phase);
    if (pose === "point") {
      turn("upperarm01.R", -0.35, 0, -1.7 + 0.1 * sin(now * 0.5));
      turn("lowerarm01.R", -0.35, 0, -0.3);
    }
    if (pose === "phone") {
      for (const { side, turn: out } of SIDES) {
        turn(`upperarm01${side}`, -1.35, out * 0.15, out * -0.32);
        turn(`lowerarm01${side}`, -0.75, out * -0.5);
      }
    }
  }
  return 0;
}
