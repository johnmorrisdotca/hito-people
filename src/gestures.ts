import type { Side } from "./limbs.ts";

/** Directions of the upper arm and the forearm, written for the left arm: +x is outwards, +y up, +z ahead. The right arm mirrors them. */
export type ArmShape = readonly [upper: readonly [number, number, number], lower: readonly [number, number, number]];

export const HANG: ArmShape = [[0.3, -1, -0.05], [0.09, -1, 0.2]];

/** What the arms do while somebody stands and looks. `phone` says who needs a phone in the hand. */
export const GESTURES = {
  hang: { L: HANG, R: HANG },
  crossed: { L: [[0.24, -1, 0.2], [-0.92, 0.1, 0.42]], R: [[0.24, -1, 0.14], [-0.92, -0.06, 0.5]] },
  behind: { L: [[0.26, -1, -0.34], [-0.62, -0.75, -0.2]], R: [[0.26, -1, -0.34], [-0.62, -0.66, -0.26]] },
  pockets: { L: [[0.3, -1, -0.16], [-0.16, -1, 0.34]], R: [[0.3, -1, -0.16], [-0.16, -1, 0.34]] },
  chin: { L: [[0.16, -1, 0.26], [-0.95, 0.02, 0.4]], R: [[-0.02, -1, 0.42], [-0.22, 0.95, 0.42]] },
  film: { L: [[0.14, -0.8, 0.62], [-0.34, 0.5, 0.84]], R: [[0.14, -0.8, 0.62], [-0.34, 0.5, 0.84]], phone: true },
  text: { L: HANG, R: [[0.1, -1, 0.2], [-0.32, 0.22, 0.9]], phone: true },
  talk: { L: HANG, R: [[0.2, -1, 0.12], [-0.1, 0.1, 1]] },
  point: { L: HANG, R: HANG },
} as const satisfies Record<string, Record<Side, ArmShape> & { phone?: boolean }>;
export type Gesture = keyof typeof GESTURES;
