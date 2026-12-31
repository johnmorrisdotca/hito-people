import { Color } from "three";
import type { Model } from "./cloth.ts";
import { bone, bump, curve, step } from "./measure.ts";
import { around, girth, type Stitch, type Wardrobe } from "./shell.ts";
import { type Grain, HAIR_KIND } from "./surface.ts";

const { min, max, abs, sin, cos, atan2, hypot, PI } = Math;

/**
 * The haircuts.
 *
 * @example
 * ```ts
 * import { HAIRCUTS } from "@johnmorrisdotca/hito-people";
 *
 * console.log(HAIRCUTS.length);
 * ```
 */
export const HAIRCUTS = [
  "short",
  "cropped",
  "parted",
  "quiff",
  "curly",
  "afro",
  "balding",
  "bowl",
  "bob",
  "long",
  "wavy",
  "ponytail",
  "pigtails",
  "bun",
] as const;
/**
 * One of the haircuts in `HAIRCUTS`.
 *
 * @example
 * ```ts
 * import { createPerson, type Haircut } from "@johnmorrisdotca/hito-people";
 *
 * const haircut: Haircut = "ponytail";
 * console.log((await createPerson({ haircut })).height);
 * ```
 */
export type Haircut = (typeof HAIRCUTS)[number];

/** How the hair lies: from the crown to all sides, over from a parting, or back from the forehead. */
type Flow = "crown" | "fall" | "parting" | "back" | "curls";
interface Cut {
  flow: Flow;
  /** How far it stands off the head. */
  out: (at: Stitch) => number;
  /** Moves the line of the hair up (above 0) or down. */
  line?: (x: number, y: number, z: number) => number;
}
const PARTING = 0.021;
/** The top of the head, from 0 at the ears to 1. */
const top = (y: number) => step(0.95, 0.99, y);
const front = (z: number) => step(0.02, 0.07, z);
const lumps = (at: Stitch, small: number) =>
  sin(at.x * small + 1.7 * sin(at.y * small * 0.7)) *
  sin(at.y * small * 1.1 + 2 * sin(at.z * small * 0.6)) *
  sin(at.z * small * 0.9 + 1.3 * sin(at.x * small * 0.8));
const tied: Cut = { flow: "back", out: (at) => 0.0055 + 0.003 * top(at.y) + 0.0006 * sin(at.x * 420) };
const falling: Cut = {
  flow: "fall",
  out: (at) =>
    0.0095 +
    0.004 * top(at.y) -
    0.0045 * bump(at.x, PARTING, 0.004) * top(at.y) * step(-0.04, 0, at.z) +
    0.0011 * sin(atan2(at.x, at.z) * 23) * step(0.995, 0.97, at.y),
  line: (_, y, z) => (z < 0.03 && y < 0.93 ? -0.004 : 0),
};

const CUTS: Record<Haircut, Cut> = {
  short: {
    flow: "crown",
    out: (at) => 0.0048 + 0.0072 * top(at.y) + 0.0022 * front(at.z) + 0.0024 * lumps(at, 120),
    line: (x, y, z) => front(z) * (0.0035 * lumps({ x, y, z, inside: 0 }, 130) + 0.003 * step(0.03, 0.01, abs(x + 0.01))),
  },
  cropped: { flow: "crown", out: () => 0.0028 },
  parted: {
    flow: "parting",
    out: (at) =>
      0.005 +
      (at.x < PARTING ? 0.011 : 0.006) * top(at.y) -
      0.0065 * bump(at.x, PARTING, 0.0035) * top(at.y) * step(-0.03, 0.02, at.z) +
      0.0012 * sin(at.z * 210 + at.x * 40) * top(at.y),
  },
  quiff: {
    flow: "back",
    out: (at) =>
      0.0035 +
      0.0065 * top(at.y) +
      0.016 * step(0.955, 0.985, at.y) * step(0.02, 0.075, at.z) * step(0.05, 0.02, abs(at.x)) +
      0.0014 * sin(at.x * 260) * top(at.y),
  },
  curly: { flow: "curls", out: (at) => 0.0125 + 0.009 * top(at.y) + 0.0045 * lumps(at, 190) },
  afro: { flow: "curls", out: (at) => 0.027 + 0.013 * top(at.y) + 0.0025 * lumps(at, 150) },
  balding: {
    flow: "crown",
    out: () => 0.0045,
    line: (x, y, z) => -max(0, 0.05 * step(0.955, 0.972, y - 0.12 * max(0, -z - 0.02))) - 0.02 * step(0.02, 0.05, z) * step(0.05, 0.03, abs(x)),
  },
  bowl: { flow: "crown", out: (at) => 0.0105 + 0.0035 * top(at.y) + 0.003 * step(0.96, 0.94, at.y) + 0.0008 * lumps(at, 90) },
  bob: falling,
  long: falling,
  wavy: { ...falling, out: (at) => falling.out(at) + 0.003 + 0.002 * lumps(at, 110) },
  ponytail: tied,
  pigtails: { ...tied, out: (at) => 0.0055 + 0.0025 * top(at.y) - 0.004 * bump(at.x, 0, 0.003) * top(at.y) },
  bun: tied,
};

/** The hairline: the neck, behind the ear and over it, in front of it, the temple and the forehead. */
const LINE = [
  [-0.03, 0.876],
  [0.0, 0.878],
  [0.012, 0.9],
  [0.017, 0.934],
  [0.034, 0.936],
  [0.04, 0.915],
  [0.044, 0.935],
  [0.058, 0.954],
  [0.074, 0.966],
  [0.095, 0.969],
] as const;
const SKULL = [[bone("head"), 1]] as const;

/** Where a place lies across the strands and along them. */
function strands(flow: Flow, x: number, y: number, z: number, thin: number): Grain {
  if (flow === "curls") return [x * 230 + 3 * sin(y * 190), y * 520 + 4 * sin(x * 210 + z * 90), z * 230 + 3 * sin(x * 170), thin];
  if (flow === "parting") return [z * 520 + abs(x) * 70 + 2.4 * sin(y * 70), hypot(x - PARTING, y - 0.98) * 100, 0, thin];
  if (flow === "back") {
    const turn = atan2(x, y - 0.92);
    return [cos(turn) * 40, (z - y) * 70, sin(turn) * 40, thin];
  }
  // round the crown, a little to the back, or down from the parting
  const turn = flow === "fall" ? atan2(x - PARTING * 0.6, z) : atan2(x, (z + 0.02) * 0.94 + (y - 0.93) * 0.34) + (y - 0.9) * 2.4;
  return [cos(turn) * 38, hypot(x, y - 0.99, z + 0.02) * 110, sin(turn) * 38, thin];
}

/** Hair of many strands: a cap that follows the head, with whatever hangs from it. */
export function addHair(wardrobe: Wardrobe, model: Model, name: Haircut, colour: Color) {
  const { bare, head, figure } = model;
  const cut = CUTS[name];
  const { age, woman, brow } = figure.face;
  // hair goes back with the years, and starts lower on a child
  const recedes = woman || age === "child" ? -0.002 : 0.0016 + 0.002 * brow + (age === "elder" ? 0.004 : 0);
  const covers = (point: number) => {
    if (head[point] < 0.5) return -1;
    const [x, y, z] = model.before(point);
    const temple = recedes * (1 + 1.5 * bump(abs(x), 0.034, 0.012)) * step(0.05, 0.07, z);
    return y - curve(LINE, z) - temple + (cut.line?.(x, y, z) ?? 0);
  };
  const fine = bare.count > 5000;
  const feather = name === "cropped" ? 0.012 : 0.0065;
  wardrobe.wear(bare, {
    kind: HAIR_KIND,
    covers,
    out: (at) => 0.0008 + (cut.out(at) - 0.0008) * step(0, 0.022, at.inside),
    least: 0.0007,
    smooth: fine ? 2 : 0,
    paint: (at, into) => into.copy(colour).multiplyScalar(0.82 + 0.2 * step(0.9, 0.99, at.y)),
    // only a figure close by shows the strands of its hairline
    grain: (at) => strands(cut.flow, at.x, at.y, at.z, fine ? 0.8 * step(feather, 0, at.inside) : 0),
  });
  const hang = { wardrobe, model, colour, fine };
  if (name === "bob" || name === "long" || name === "wavy") curtain(hang, name);
  if (name === "bowl" || (name === "bob" && age === "child")) fringe(hang);
  if (name === "ponytail") tail(hang, [0, 0.956, -0.03], [0, -0.13, -0.022], 0.0145);
  if (name === "pigtails") for (const side of [1, -1]) tail(hang, [side * 0.056, 0.93, -0.006], [side * 0.022, -0.088, 0.006], 0.0125);
  if (name === "bun") {
    wardrobe.sheet(
      9,
      12,
      true,
      (row, column, into) => {
        const [down, turn] = [(row / 8) * PI, (column / 12) * 2 * PI];
        into.copy(colour).multiplyScalar(0.95);
        const r = 0.0225 * sin(down) + 1e-4;
        return { x: cos(turn) * r, y: 0.977 + 0.021 * cos(down), z: -0.029 + sin(turn) * r, weights: SKULL, grain: [down * 14 + turn * 3, turn * 5, 0, 0] };
      },
      HAIR_KIND,
    );
  }
}

interface Hang {
  wardrobe: Wardrobe;
  model: Model;
  colour: Color;
  fine: boolean;
}

/** Hair that falls down behind the face to the chin or over the shoulders. */
function curtain({ wardrobe, model: { bare, head }, colour, fine }: Hang, name: Haircut) {
  const upper = bone("spine01");
  const size = girth(bare, (point) => head[point] > 0.5 && bare.position[point * 3 + 1] > 0.9);
  // the ears are inside the hair, which goes straight down past them
  const sides = size(0.957).wide + 0.002;
  const end = name === "bob" ? 0.866 : name === "wavy" ? 0.8 : 0.775;
  const wave = name === "wavy" ? 1 : 0;
  const [rows, columns] = fine ? [22, 57] : [9, 21];
  wardrobe.sheet(
    rows,
    columns,
    false,
    (row, column, into) => {
      const down = row / (rows - 1);
      const across = (column / (columns - 1) - 0.5) * 2;
      // the crown at the back, lower beside the face
      const from = 0.99 - 0.028 * step(0.45, 1, abs(across));
      const y = from + (end - from) * down ** 1.15;
      const turn = PI + across * (2.08 - 0.3 * step(0.2, 0.8, down));
      const off =
        // it leaves the crown just above the cap, so that the two read as one head of hair
        0.0105 +
        0.0035 * top(y) -
        0.008 * step(0.5, 1, abs(across)) * step(0.3, 0, down) +
        0.0055 * step(0.05, 0.4, down) * (1 - 1.5 * step(0.82, 1, abs(across)) * step(0.7, 0.35, down)) +
        (name === "bob" ? 0.004 * bump(y, 0.89, 0.02) : 0) -
        0.009 * step(0.885, 0.83, y) +
        0.0013 * sin(turn * 23 + down * 3) +
        0.0008 * sin(turn * 51) +
        wave * 0.0042 * sin(down * 17 + turn * 5) * step(0.2, 0.5, down);
      const skull = size(max(0.93, y));
      const [x, z] = around({ ...skull, wide: min(skull.wide, sides) }, turn, off, 2.1);
      into.copy(colour).multiplyScalar(0.98 - 0.16 * down);
      const loose = step(0.87, 0.78, y) * 0.75;
      const back = step(0.9, 0.845, y) * 0.04 * max(0, -cos(turn));
      const thin = max(step(0.8, 1.02, down), step(0.93, 1.02, abs(across)) * 0.8, step(0.1, 0, down)) * (fine ? 1 : 0);
      return {
        x,
        y: y - 0.005 * abs(sin(turn * 9)) * step(0.9, 1, down),
        z: z - back,
        weights: [
          [SKULL[0][0], 1 - loose],
          [upper, loose],
        ],
        grain: [turn * 38 + wave * 2 * sin(down * 17), down * 9, 0, thin],
      };
    },
    HAIR_KIND,
  );
}

/** Hair that hangs over the forehead, down to the brows. */
function fringe({ wardrobe, model: { bare, head }, colour, fine }: Hang) {
  const size = girth(bare, (point) => head[point] > 0.5 && bare.position[point * 3 + 1] > 0.9);
  const [rows, columns] = fine ? [9, 33] : [4, 11];
  wardrobe.sheet(
    rows,
    columns,
    false,
    (row, column, into) => {
      const down = row / (rows - 1);
      const across = (column / (columns - 1) - 0.5) * 2;
      const y = 0.992 - (0.0425 - 0.004 * abs(across)) * down;
      const [x, z] = around(size(max(0.945, y)), across * 1.12, 0.004 + 0.008 * step(0, 0.3, down) - 0.006 * down + 0.0008 * sin(across * 40), 2.1);
      into.copy(colour).multiplyScalar(0.95);
      return { x, y, z, weights: SKULL, grain: [across * 48, down * 5, 3, fine ? max(step(0.72, 1.05, down), step(0.9, 1.05, abs(across))) : 0] };
    },
    HAIR_KIND,
  );
}

/** A tail from a tie. */
function tail({ wardrobe, colour, fine }: Hang, from: readonly number[], way: readonly number[], thick: number) {
  const [rows, columns] = fine ? [14, 14] : [7, 7];
  const upper = bone("spine01");
  const tie = new Color("#2b2d38");
  wardrobe.sheet(
    rows,
    columns,
    true,
    (row, column, into) => {
      const down = row / (rows - 1);
      const turn = (column / columns) * 2 * PI;
      const r = row < 2 ? thick * 0.42 : thick * (0.42 + 0.62 * sin(PI * min(1, 0.05 + down * 0.88)) ** 0.8) * (1 - 0.75 * step(0.8, 1, down));
      into.copy(row < 2 ? tie : colour);
      const loose = step(0.45, 1, down) * 0.35;
      const out = sin(PI * min(1, down * 0.62)) * thick * 1.5;
      return {
        x: from[0] + way[0] * down ** 0.7 + cos(turn) * r * (1 + 0.12 * sin(turn * 5)),
        y: from[1] + way[1] * down + out * 0.2,
        z: from[2] + way[2] * down - (from[0] ? 0 : out) + sin(turn) * r,
        weights: [
          [SKULL[0][0], 1 - loose],
          [upper, loose],
        ],
        grain: [cos(turn) * 10, down * 9, sin(turn) * 10, fine ? step(0.8, 1.05, down) : 0],
      };
    },
    HAIR_KIND,
  );
}

/**
 * The beards a man can have.
 *
 * @example
 * ```ts
 * import { BEARDS } from "@johnmorrisdotca/hito-people";
 *
 * console.log(BEARDS.join(", "));
 * ```
 */
export const BEARDS = ["none", "stubble", "moustache", "goatee", "full"] as const;
/**
 * One of the beards in `BEARDS`.
 *
 * @example
 * ```ts
 * import { type Beard, createPerson } from "@johnmorrisdotca/hito-people";
 *
 * const beard: Beard = "goatee";
 * console.log((await createPerson({ build: "man", beard })).height);
 * ```
 */
export type Beard = (typeof BEARDS)[number];

export function addBeard(wardrobe: Wardrobe, model: Model, beard: Beard, colour: Color) {
  if (beard === "none") return;
  const { bare, head } = model;
  const covers = (point: number) => {
    if (head[point] < 0.5) return -1;
    const [x, y, z] = model.before(point);
    if (z < 0.012 || y > 0.93) return -1;
    const wide = abs(x);
    const lips = (hypot(x / 0.0165, (y - 0.8858) / 0.0072) - 1) * 0.008;
    const upper = min(0.0175 - wide, 0.8995 - 0.2 * wide - y, y - 0.884);
    const chin = min(0.015 - wide, 0.8815 - y, y - 0.858, z - 0.06);
    // from the ear down to the corner of the mouth
    const cheek = min(
      curve(
        [
          [0.012, 0.918],
          [0.045, 0.902],
          [0.07, 0.889],
          [0.09, 0.884],
        ],
        z,
      ) - y,
      y -
        curve(
          [
            [0.012, 0.878],
            [0.05, 0.859],
            [0.09, 0.856],
          ],
          z,
        ),
      z - 0.02,
    );
    const all = beard === "moustache" ? upper : beard === "goatee" ? max(upper, chin) : max(upper, cheek);
    return min(all, lips);
  };
  const thick = { stubble: 0.0004, moustache: 0.0032, goatee: 0.0045, full: 0.0062 }[beard];
  wardrobe.wear(bare, {
    kind: HAIR_KIND,
    covers,
    out: (at) => 0.0003 + thick * step(0, 0.008, at.inside),
    least: 0.0002,
    paint: (_, into) => into.copy(colour).multiplyScalar(0.8),
    grain: (at) => [at.x * 520, at.y * 210, at.z * 420, beard === "stubble" ? 0.62 : 0.75 * step(0.005, 0, at.inside)],
  });
}
