import type { Bones } from "./poses.ts";

const { sin, min, max, floor, abs } = Math;

/** @internal What a face does at one moment. */
export interface Expression {
  /** Seconds, and the owner's own number, so that nobody blinks in step. */
  time: number;
  phase: number;
  /** Where the eyes go from straight ahead: to the figure's left and down, in radians. */
  yaw?: number;
  pitch?: number;
  /** From 0 to 1. */
  talks?: number;
  smiles?: number;
}

/** Always the same number for the same place in time, so that every display shows the same face. */
const chance = (which: number, phase: number, salt: number) => {
  const value = sin(which * 127.1 + phase * 311.7 + salt * 74.7) * 43758.5453;
  return value - floor(value);
};
const smooth = (part: number) => part * part * (3 - 2 * part);

/** How far the lids are down, from 0 to 1: a blink every few seconds, now and then two. */
export function blink(time: number, phase: number): number {
  const every = 3.1 + 1.6 * chance(0, phase, 1);
  const turn = floor(time / every);
  const at = time - turn * every - (0.3 + chance(turn, phase, 2) * (every - 1.2));
  const once = (since: number) => (since < 0 || since > 0.26 ? 0 : since < 0.08 ? since / 0.08 : since < 0.11 ? 1 : 1 - (since - 0.11) / 0.15);
  const twice = chance(turn, phase, 3) < 0.18 ? once(at - 0.32) : 0;
  return smooth(max(once(at), twice));
}

/** Eyes never keep still: they jump a little from point to point. */
function jumps(time: number, phase: number): [yaw: number, pitch: number] {
  const every = 0.7 + 0.5 * chance(0, phase, 4);
  const turn = floor(time / every);
  const part = smooth(min(1, (time - turn * every) / 0.05));
  const at = (which: number, salt: number, wide: number) => (chance(which, phase, salt) - 0.5) * wide * (chance(which, phase, salt + 9) < 0.25 ? 2.2 : 1);
  return [at(turn - 1, 5, 0.17) * (1 - part) + at(turn, 5, 0.17) * part, at(turn - 1, 6, 0.09) * (1 - part) + at(turn, 6, 0.09) * part];
}

/** @internal Moves the eyes, the lids and the mouth of a figure close by. Others have no such bones, and nothing happens. */
export function moveFace(bones: Bones, { time, phase, yaw = 0, pitch = 0, talks = 0, smiles = 0 }: Expression) {
  const { "eye.L": left, "eye.R": right, lids, smile, jaw } = bones;
  if (!left || !right || !lids || !smile || !jaw) return;
  const [aside, down] = jumps(time, phase);
  const [turn, nod] = [max(-0.52, min(0.52, yaw + aside)), max(-0.3, min(0.38, pitch + down))];
  left.rotation.set(nod, turn, 0, "YXZ");
  right.rotation.set(nod, turn, 0, "YXZ");
  const shut = blink(time, phase);
  const rest = 0.7 * nod + 0.1 * smiles + 0.09 * chance(1, phase, 7);
  lids.rotation.x = rest + (0.6 - rest) * shut;
  const wide = max(0, min(1, smiles));
  smile.position.y = smile.userData.y ??= smile.position.y;
  smile.position.y += 0.0024 * wide;
  smile.scale.set(1 + 0.11 * wide, 1, 1);
  // syllables, words and pauses for breath
  const words = max(0, sin(time * 2.1 + phase * 3) + 0.75);
  jaw.rotation.x = talks * min(1, words) * 0.085 * (0.25 + 0.75 * abs(sin(time * 8.3 + phase + 1.2 * sin(time * 3.7)))) + 0.012 * wide;
}
