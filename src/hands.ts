import { BONES, JOINTS } from "./rig.ts";

// The hand as it lies at rest: along the fingers, across towards the thumb, and out of the palm. Measured on the mesh; the right hand mirrors it.
const ALONG = [0.512, -0.698, 0.501] as const;
const ACROSS = [-0.499, 0.234, 0.835] as const;
const PALM = [-0.699, -0.677, -0.228] as const;
const WRIST = JOINTS[BONES.indexOf("wrist.L")];
/** Where the fingers begin, from the wrist, and how long they are. */
const KNUCKLES = 0.05;
const FINGERS = 0.056;

/** The mesh spreads its fingers stiffly. This lets them bend and close a little, as a hand does when it hangs. */
export function relaxHands(position: Float32Array, curl = 0.95) {
  for (let i = 0; i < position.length; i += 3) {
    const side = position[i] < 0 ? -1 : 1;
    const from = [position[i] * side - WRIST[0], position[i + 1] - WRIST[1], position[i + 2] - WRIST[2]];
    if (from[0] < -0.03 || Math.hypot(...from) > 0.14) continue;
    const measure = (way: readonly number[]) => from.reduce((sum, value, axis) => sum + value * way[axis], 0);
    let [along, across, palm] = [measure(ALONG), measure(ACROSS), measure(PALM)];
    const thumb =
      Math.max(0, Math.min(1, (across - 0.03) / 0.018)) * Math.max(0, Math.min(1, (0.064 - along) / 0.004)) * Math.max(0, Math.min(1, (along - 0.012) / 0.02));
    if (thumb > 0) {
      palm += thumb * (across - 0.03) * 0.55;
      along += thumb * (across - 0.03) * 0.25;
      across -= thumb * (across - 0.03) * 0.5;
    } else if (along > KNUCKLES) {
      const part = (along - KNUCKLES) / FINGERS;
      const turn = curl * part;
      // along an arc instead of straight on
      const r = FINGERS / curl;
      along = KNUCKLES + Math.sin(turn) * (r - palm);
      palm = r - Math.cos(turn) * (r - palm);
      across = 0.02 + (across - 0.02) * (1 - 0.32 * Math.min(1, part));
    } else continue;
    for (let axis = 0; axis < 3; axis++)
      position[i + axis] = (WRIST[axis] + along * ALONG[axis] + across * ACROSS[axis] + palm * PALM[axis]) * (axis === 0 ? side : 1);
  }
}
