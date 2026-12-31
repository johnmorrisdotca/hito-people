import { BONES, type BoneName, JOINTS } from "./rig.ts";
import type { Grain } from "./surface.ts";

const { min, max, abs, hypot, exp } = Math;

export const bone = (name: BoneName) => BONES.indexOf(name);
export const joint = (name: BoneName) => JOINTS[bone(name)];
export const step = (from: number, to: number, value: number) => {
  const part = max(0, min(1, (value - from) / (to - from)));
  return part * part * (3 - 2 * part);
};
export const bump = (value: number, middle: number, wide: number) => exp(-(((value - middle) / wide) ** 2));
/** Reads a height out of a short list of [where, height]. */
export const curve = (points: readonly (readonly [number, number])[], at: number) => {
  for (let i = 1; i < points.length; i++) {
    const [[fromAt, from], [toAt, to]] = [points[i - 1], points[i]];
    if (at <= toAt) return from + (to - from) * max(0, (at - fromAt) / (toAt - fromAt));
  }
  return points[points.length - 1][1];
};

const [SHOULDER, ELBOW, WRIST] = [joint("upperarm01.L"), joint("lowerarm01.L"), joint("wrist.L")];
export const UPPER = hypot(...ELBOW.map((value, axis) => value - SHOULDER[axis]));
export const LOWER = hypot(...WRIST.map((value, axis) => value - ELBOW[axis]));

/** How far down the arm a place is, counted from the shoulder, and the middle of the arm there. */
export function downArm(x: number, y: number, z: number): { down: number; middle: [number, number, number] } {
  const point = [abs(x), y, z];
  const past = (from: readonly number[], to: readonly number[], long: number) =>
    point.reduce((sum, value, axis) => sum + ((value - from[axis]) * (to[axis] - from[axis])) / long, 0);
  const lower = past(ELBOW, WRIST, LOWER);
  const upper = min(UPPER, past(SHOULDER, ELBOW, UPPER));
  const [from, to, part] = lower > 0 ? [ELBOW, WRIST, lower / LOWER] : [SHOULDER, ELBOW, upper / UPPER];
  const [mx, my, mz] = from.map((value, axis) => value + (to[axis] - value) * part);
  return { down: lower > 0 ? UPPER + lower : upper, middle: [x < 0 ? -mx : mx, my, mz] };
}

/** The middle of a leg at a height. */
const LEG = [
  [0.046, joint("foot.L")],
  [0.283, joint("lowerleg01.L")],
  [0.515, joint("upperleg01.L")],
] as const;
export const middleOfLeg = (y: number, axis: 0 | 2) =>
  curve(
    LEG.map(([at, place]) => [at, place[axis]] as const),
    max(0.046, y),
  );

/** Where cloth creases, and which way: in rings round the elbow, the knee and the ankle, and slanting over the trunk. */
export function creases(x: number, y: number, z: number, deep = 1): Grain {
  if (abs(x) > 0.1 && y > 0.6) {
    const { down } = downArm(x, y, z);
    // one straight way from the shoulder to the wrist, or the pattern would jump at the elbow
    const along = ((abs(x) - SHOULDER[0]) * 0.665 + (y - SHOULDER[1]) * -0.717 + (z - SHOULDER[2]) * 0.4) * 34;
    const much = 0.14 + 0.8 * bump(down, UPPER, 0.045) + 0.35 * bump(down, 0.05, 0.03) + 0.4 * step(UPPER + 0.06, UPPER + LOWER, down);
    return [abs(x) * 30 + along * 0.665 + (x < 0 ? 50 : 0), y * 30 - along * 0.717, z * 30 + along * 0.4, much * deep * step(0.1, 0.112, abs(x))];
  }
  const legs = step(0.53, 0.47, y);
  const high = y > 0.5 ? y * 26 : 13 + (y - 0.5) * 60;
  const wide = 34 - 8 * legs;
  const trunk = (0.12 + 0.55 * bump(y, 0.6, 0.075) + 0.3 * bump(y, 0.72, 0.05) * step(0.03, 0.08, abs(x))) * step(0.1, 0.09, abs(x) * step(0.7, 0.74, y));
  const leg = 0.12 + 0.75 * bump(y, 0.283, 0.045) + 0.6 * step(0.14, 0.06, y) + 0.5 * bump(y, 0.47, 0.03);
  return [x * wide, high + abs(x) * 40 * (1 - legs), z * wide, (trunk + (leg - trunk) * legs) * deep];
}
