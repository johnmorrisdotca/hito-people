import { Color } from "three";
import type { Body } from "./body.ts";
import type { Random } from "./random.ts";
import { type Face, shapeFace } from "./faces.ts";
import { bone, bump, curve, downArm, middleOfLeg, step } from "./measure.ts";
import { BONES, FACE_BONES } from "./rig.ts";
import { around, type Bare, bareFigure, findNormals, girth, type Piece, type Stitch, type Trim, type Wardrobe } from "./shell.ts";
import { LEATHER_KIND } from "./surface.ts";

const { min, max, abs, sin, cos, hypot, exp, PI } = Math;
/**
 * The two builds a figure can have.
 *
 * @example
 * ```ts
 * import { BUILDS } from "@johnmorrisdotca/hito-people";
 *
 * console.log(BUILDS.join(", "));
 * ```
 */
export const BUILDS = ["man", "woman"] as const;
/**
 * One of the builds in `BUILDS`.
 *
 * @example
 * ```ts
 * import { type Build, createPerson } from "@johnmorrisdotca/hito-people";
 *
 * const build: Build = "woman";
 * console.log((await createPerson({ build })).height);
 * ```
 */
export type Build = (typeof BUILDS)[number];

/** What somebody is like under their clothes. */
export interface Figure {
  build: Build;
  /** From -1, thin, over 0 to about 1.5, heavy. */
  weight: number;
  face: Face;
}

/** The undressed figure of one person, and what the clothes need to know about each of its points. */
export class Model {
  readonly bare: Bare;
  readonly arm: Float32Array;
  readonly head: Float32Array;
  readonly down: Float32Array;
  readonly figure: Figure;
  /** Where the points were on the middling figure: what is lips on one face is lips on every face. */
  readonly was: Float32Array;
  /** The points that were evened out, and how much. */
  private readonly even = new Map<number, number>();

  /** With `lively`, the face hangs on bones of its own. */
  constructor(body: Body, far: boolean, figure: Figure, random: Random, lively = false) {
    const bare = bareFigure(body, far);
    this.bare = bare;
    this.figure = figure;
    const part = (which: RegExp) => {
      const counts = BONES.map((name) => which.test(name));
      return Float32Array.from({ length: bare.count }, (_, point) =>
        [0, 1, 2, 3].reduce((sum, slot) => sum + (counts[bare.skinIndex[point * 4 + slot]] ? bare.skinWeight[point * 4 + slot] : 0), 0),
      );
    };
    this.arm = part(/arm|wrist/);
    this.head = part(/head|neck/);
    this.down = Float32Array.from({ length: bare.count }, (_, point) => downArm(...this.at(point)).down);
    this.was = bare.position.slice();
    if (lively) this.loosen();
    this.shape(random);
  }

  /** The place of a point on the middling figure. */
  before(point: number): [number, number, number] {
    return [this.was[point * 3], this.was[point * 3 + 1], this.was[point * 3 + 2]];
  }

  /** Lets the corners of the mouth and the jaw move by themselves. */
  private loosen() {
    const { bare, head } = this;
    const [smile, jaw] = [BONES.length + FACE_BONES.indexOf("smile"), BONES.length + FACE_BONES.indexOf("jaw")];
    for (let point = 0; point < bare.count; point++) {
      const [x, y, z] = this.at(point);
      if (head[point] < 0.5 || z < 0.02 || y > 0.92 || y < 0.845) continue;
      const corner =
        0.9 * bump(abs(x), 0.0145, 0.0075) * bump(y, 0.8868, 0.0075) * step(0.06, 0.075, z) +
        0.3 * bump(abs(x), 0.027, 0.011) * bump(y, 0.9, 0.011) * step(0.04, 0.06, z);
      // the lower lip looks up where the lips meet, and the upper one down
      const lower = abs(y - 0.8866) < 0.0022 ? (bare.normal[point * 3 + 1] > 0 ? 1 : 0) : y < 0.8866 ? 1 : 0;
      const under = lower * step(0.012, 0.05, z) * step(0.848, 0.866, y) * (1 - 0.75 * bump(abs(x), 0.016, 0.004) * bump(y, 0.8862, 0.005));
      const shares = [
        [smile, corner],
        [jaw, under * (1 - corner)],
      ].filter(([, share]) => share > 0.004);
      for (const [which, share] of shares) {
        let slot = 0;
        for (let other = 1; other < 4; other++) if (bare.skinWeight[point * 4 + other] < bare.skinWeight[point * 4 + slot]) slot = other;
        bare.skinWeight[point * 4 + slot] = 0;
        const rest = [0, 1, 2, 3].reduce((sum, other) => sum + bare.skinWeight[point * 4 + other], 0) || 1;
        for (let other = 0; other < 4; other++) bare.skinWeight[point * 4 + other] *= (1 - share) / rest;
        bare.skinIndex[point * 4 + slot] = which;
        bare.skinWeight[point * 4 + slot] = share;
      }
    }
  }

  at(point: number): [number, number, number] {
    return [this.bare.position[point * 3], this.bare.position[point * 3 + 1], this.bare.position[point * 3 + 2]];
  }

  /** Evens out the front of the chest over a distance: a little under clothes, and more for a flat chest. */
  private flatten(wide: number) {
    const { position, normal, count } = this.bare;
    const much = (x: number, y: number) => step(0.6, 0.66, y) * (1 - step(0.78, 0.81, y)) * (1 - step(0.078, 0.095, abs(x)));
    const cells = new Map<string, [number, number, number]>();
    for (let point = 0; point < count; point++) {
      const [x, y, z] = this.at(point);
      if (z > 0.03 && y > 0.56 && y < 0.84 && this.arm[point] < 0.5 && normal[point * 3 + 2] > 0.1)
        cells.set(`${Math.round(x / 0.006)},${Math.round(y / 0.006)}`, [x, y, z]);
    }
    const front = [...cells.values()];
    for (let point = 0; point < count; point++) {
      const [x, y, z] = this.at(point);
      const share = z > 0.03 && this.arm[point] < 0.5 ? much(x, y) : 0;
      if (!share) continue;
      let [sum, total] = [0, 1e-9];
      for (const [px, py, pz] of front) {
        const apart = ((px - x) ** 2 + (py - y) ** 2) / (wide * wide);
        if (apart > 7) continue;
        const pull = exp(-apart);
        sum += pull * pz;
        total += pull;
      }
      position[point * 3 + 2] += (sum / total - z) * share;
      this.even.set(point, share);
    }
  }

  /** Nobody is built the same: broad or slim, thin or heavy, with a flat chest or not, with wide hips or not. */
  private shape(random: Random) {
    const { bare, arm, head, down, figure } = this;
    const { position } = bare;
    const { face, weight } = figure;
    const child = face.age === "child";
    const flat = figure.build === "man" || child;
    this.flatten(child ? 0.034 : flat ? 0.026 : 0.0135);
    const deep = (flat ? 0.86 : 0.82) + random() * 0.16;
    const waist = (flat ? 1.04 : 0.92) + random() * 0.06;
    const hips = (flat ? 0.89 : 0.97) + random() * 0.05;
    const heavy = max(0, weight);
    const [shoulderX, shoulderY, shoulderZ] = [0.099, 0.804, 0.009];
    for (let point = 0; point < bare.count; point++) {
      let [x, y, z] = this.at(point);
      const side = x < 0 ? -1 : 1;
      const trunk = (1 - arm[point]) * (1 - head[point]);
      const middle = curve(
        [
          [0.44, 0.012],
          [0.56, 0.02],
          [0.7, 0.036],
          [0.82, 0.012],
        ],
        y,
      );
      const full = 0.075 * bump(y, 0.62, 0.085) + 0.045 * bump(y, 0.5, 0.06) + 0.03 * bump(y, 0.73, 0.05);
      z = middle + (z - middle) * (1 + ((deep - 1) * step(0.44, 0.56, y) * (1 - step(0.78, 0.84, y)) + weight * full * 1.5) * trunk);
      x *= 1 + trunk * ((waist - 1) * bump(y, 0.65, 0.07) + (hips - 1) * bump(y, 0.52, 0.07) + weight * full);
      // a belly sits in front, lower on a man
      z +=
        trunk * step(0.02, 0.06, z) * step(0.1, 0.02, abs(x)) * (0.03 * heavy * bump(y, flat ? 0.605 : 0.585, 0.06) + (child ? 0.008 * bump(y, 0.6, 0.05) : 0));
      if (arm[point] > 0.02) {
        // The upper arm hangs nearly always: what lies on top of the shoulder in the mesh would stand out sideways then.
        const from = [abs(x) - shoulderX, y - shoulderY, z - shoulderZ];
        const far = hypot(...from);
        const over = max(0, (from[0] * 0.66 + from[1] * 0.75) / max(far, 1e-6));
        const near = 1 - 0.42 * over * step(0.1, 0.035, far) * step(0, 0.015, far);
        [x, y, z] = [side * (shoulderX + from[0] * near), shoulderY + from[1] * near, shoulderZ + from[2] * near];
        if (down[point] < 0.27) {
          const { middle: axis } = downArm(x, y, z);
          const thick =
            1 + (0.15 * weight + (flat && !child ? 0.05 : -0.05)) * step(0.02, 0.07, down[point]) * step(0.27, 0.2, down[point]) * min(1, arm[point]);
          [x, y, z] = [axis[0] + (x - axis[0]) * thick, axis[1] + (y - axis[1]) * thick, axis[2] + (z - axis[2]) * thick];
        }
      } else if (y < 0.5) {
        const [mx, mz] = [side * middleOfLeg(y, 0), middleOfLeg(y, 2)];
        const thick = 1 + 0.13 * weight * step(0.05, 0.12, y) * (0.5 + 0.5 * step(0.25, 0.4, y)) * step(0.5, 0.46, y);
        [x, z] = [mx + (x - mx) * thick, mz + (z - mz) * thick];
      }
      if (y > 0.838 && arm[point] < 0.02) {
        [x, y, z] = shapeFace(face, x, y, z);
        const throat = 1 + (flat && !child ? 0.07 : child ? -0.05 : -0.04) * step(0.838, 0.85, y) * step(0.872, 0.86, y);
        x *= throat;
        // a heavy face is broad below, and the neck is thick
        const low = step(0.915, 0.87, y) * weight * 0.055;
        x *= 1 + low;
        if (z > 0.02) z += heavy * 0.007 * bump(y, 0.862, 0.012) * bump(abs(x), 0, 0.03);
      }
      position.set([x, y, z], point * 3);
    }
    findNormals(bare);
    // The mesh is folded finely there; clothes need one clear way outwards.
    for (const [point, share] of this.even) {
      const [x, y] = this.at(point);
      const plain = [x * 4.5, (y - 0.7) * 1.2, 1];
      const long = hypot(...plain);
      for (let axis = 0; axis < 3; axis++) bare.normal[point * 3 + axis] += (plain[axis] / long - bare.normal[point * 3 + axis]) * share;
    }
  }
}

/** The colour of cloth: never quite even. */
export const cloth = (colour: Color, { x, y, z }: Stitch, into: Color, much = 0.05) =>
  into.copy(colour).multiplyScalar(1 - much + much * sin(y * 95 + x * 40) * sin(x * 70 + z * 50));

/** The line round the neck where a top ends, further down for a larger `open`. */
export const neck = (open: number, y: number, z: number) => 0.852 - open - y - 0.415 * z;
export interface Top {
  colour: Color;
  /** How far down the arm the sleeve goes. */
  sleeve: number;
  hem: number;
  open: number;
  bulk: number;
  trims?: readonly Trim[];
  /** How closely it follows the body, from 0, which hangs straight, to 1. */
  fit?: number;
  /** How far apart the front is, for a jacket that isn't closed; below 0 for a closed front. */
  front: number;
}

export function top(model: Model, { colour, sleeve, hem, open, bulk, front, trims, fit = 0.35 }: Top): Piece {
  const { arm, down } = model;
  return {
    covers: (point) => {
      const [x, y, z] = model.at(point);
      if (arm[point] > 0.5) return sleeve - down[point];
      const gap = front >= 0 ? max(abs(x) - front - max(0, y - 0.62) * 0.16, 0.012 - z) : 1;
      return min(max(neck(open, y, z), abs(x) - 0.06), y - hem, gap);
    },
    out: (at) =>
      bulk * (1 - 0.5 * step(0.075, 0.1, abs(at.x)) * step(0.7, 0.77, at.y)) * (abs(at.x) > 0.12 ? 0.6 : 1) +
      0.0012 * sin(at.y * 95 + at.x * 40) * sin(at.x * 70 + at.z * 50),
    hang: (at) => {
      const { x, y, z } = at;
      if (abs(x) > 0.105 || y > 0.8) {
        const { down: far, middle } = downArm(x, y, z);
        const thick = far > 0.03 ? (0.0225 - 0.006 * step(0.1, 0.28, far)) * (1 + 0.15 * model.figure.weight) * (1 - 0.15 * fit) : 0;
        const off = hypot(x - middle[0], y - middle[1], z - middle[2]);
        if (off > 0.004 && off < thick) {
          const push = thick / off;
          Object.assign(at, { x: middle[0] + (x - middle[0]) * push, y: middle[1] + (y - middle[1]) * push, z: middle[2] + (z - middle[2]) * push });
        }
        return;
      }
      // From the chest down cloth hangs straight, and doesn't follow the waist.
      const falls = step(0.76, 0.68, y);
      const inside = hypot(x / (0.092 - 0.012 * fit), (z - 0.022) / (0.06 - 0.008 * fit));
      if (inside > 0.15 && inside < 1) {
        const push = 1 + (1 / inside - 1) * (0.85 - 0.55 * fit) * falls;
        at.x = x * push;
        at.z = 0.022 + (z - 0.022) * push;
      }
    },
    least: max(bulk * 0.55, 0.0044),
    smooth: model.bare.count > 5000 ? 22 : 2,
    rim: true,
    paint: (at, into) => {
      const edge = at.y - hem < 0.012 && abs(at.x) < 0.13 ? 0.9 : 1;
      cloth(colour, at, into).multiplyScalar(edge);
    },
    trims,
  };
}

export function trousers(model: Model, colour: Color, long: number, waist: number, wide: number, trims?: readonly Trim[]): Piece {
  return {
    covers: (point) => {
      const [, y] = model.at(point);
      return model.arm[point] > 0.5 ? -1 : min(waist - y, y - long);
    },
    out: (at) => 0.003 + 0.003 * step(0.48, 0.44, at.y),
    hang: (at) => {
      const { x, y, z } = at;
      if (y > 0.45) return;
      const [mx, mz] = [middleOfLeg(y, 0) * (x < 0 ? -1 : 1), middleOfLeg(y, 2)];
      const thick = wide + 0.016 * step(0.25, 0.42, y);
      const off = hypot(x - mx, z - mz);
      if (off < 0.004 || off > thick) return;
      const push = 1 + (thick / off - 1) * 0.9 * step(0.45, 0.4, y);
      at.x = mx + (x - mx) * push;
      at.z = mz + (z - mz) * push;
    },
    least: 0.002,
    smooth: model.bare.count > 5000 ? 14 : 1,
    rim: true,
    paint: (at, into) => cloth(colour, at, into, 0.04),
    trims,
  };
}

/** A shoe round each foot: slices from the heel to the toe, each with a flat sole. */
export function addShoes(wardrobe: Wardrobe, model: Model, colour: Color, boots: boolean) {
  const { bare } = model;
  const sole = new Color(colour).lerp(new Color("#d8d4ca"), colour.r > 0.3 ? 0.9 : 0.12);
  const [heel, toe] = [-0.036, 0.122];
  const slices = Array.from({ length: 9 }, () => ({ low: 1, high: 0 }));
  for (let point = 0; point < bare.count; point++) {
    const [x, y, z] = model.at(point);
    if (x < 0 || y > 0.03) continue;
    const slice = slices[max(0, min(8, Math.round(((z - heel) / (toe - heel)) * 8)))];
    slice.low = min(slice.low, x);
    slice.high = max(slice.high, x);
  }
  const known = slices.flatMap(({ low, high }, i) => (high > low ? [[i / 8, (low + high) / 2, (high - low) / 2] as const] : []));
  const middle = known.map(([at, x]) => [at, x] as const);
  const wide = known.map(([at, , half]) => [at, half] as const);
  const height = [
    [0, 0.034],
    [0.06, boots ? 0.07 : 0.05],
    [0.36, boots ? 0.075 : 0.054],
    [0.52, 0.046],
    [0.75, 0.033],
    [0.93, 0.027],
    [1, 0.012],
  ] as const;
  // Round the slice: along the sole from the inside, up the edge of the sole, and over the top. A place that is there twice changes colour cleanly.
  const over = bare.count > 5000 ? 13 : 5;
  const ring = [
    [-0.9, 0],
    [0.9, 0],
    [1, 0.003],
    [1, 0.012],
    ...Array.from({ length: over }, (_, i) => [cos((PI * i) / (over - 1)), Number.NaN]),
    [-1, 0.012],
    [-1, 0.003],
  ] as const;
  const rows = bare.count > 5000 ? 22 : 8;
  for (const side of [1, -1]) {
    const weights = [[bone(side > 0 ? "foot.L" : "foot.R"), 1]] as const;
    wardrobe.sheet(
      rows,
      ring.length,
      true,
      (row, column, into) => {
        const along = (1 - cos((PI * row) / (rows - 1))) / 2;
        // the other foot runs the other way round, so that outside stays outside
        const [across, up] = ring[side > 0 ? ring.length - 1 - column : column];
        const upper = Number.isNaN(up);
        const closed = sin(PI * min(1, max(0, along < 0.5 ? along / 0.2 : (1 - along) / 0.24)) * 0.5) ** 0.52;
        const half = (curve(wide, max(0.1, min(0.86, along))) + 0.005) * closed * (upper ? 1 : 1.05);
        const arch = upper ? sin(Math.acos(max(-1, min(1, across)))) ** 0.7 : 0;
        into.copy(upper ? colour : sole);
        return {
          x: side * (curve(middle, max(0.1, min(0.9, along))) + across * half),
          y: upper ? 0.012 + (curve(height, along) - 0.012) * arch : up,
          z: heel + (toe - heel) * along,
          weights,
        };
      },
      LEATHER_KIND,
    );
  }
}
/** A skirt, or the lower part of a coat, which is `open` by that angle to both sides of the front. */
export function skirt(
  wardrobe: Wardrobe,
  model: Model,
  colour: Color,
  from: number,
  to: number,
  flare: number,
  edge?: { colour: Color; from: number },
  waist?: { colour: Color; to: number },
  snug = 0.017,
  open = 0,
) {
  const { bare, arm } = model;
  const size = girth(bare, (point) => arm[point] < 0.4);
  const [rows, columns] = bare.count > 5000 ? [18, 56] : [10, 32];
  const [hips, left, right] = [bone("root"), bone("upperleg01.L"), bone("upperleg01.R")];
  wardrobe.sheet(rows, columns, !open, (row, column, into) => {
    const down = row / (rows - 1);
    const y = from + (to - from) * down;
    const turn = open + (column / (open ? columns - 1 : columns)) * 2 * (PI - open);
    // it never gets narrower on the way down
    const full = { ...size(from), wide: 0 };
    for (let at = from; at >= y - 1e-6; at -= 0.02) {
      const row = size(at);
      full.wide = max(full.wide, row.wide);
      full.front = max(full.front, row.front);
      full.back = min(full.back, row.back);
    }
    const [x, z] = around(full, turn, snug + (snug < 0.01 ? 0.003 : 0.017 - snug) * step(0, 0.3, down) + flare * down + 0.004 * down * sin(turn * 9), 2.3);
    cloth(edge && y < edge.from ? edge.colour : waist && y > waist.to ? waist.colour : colour, { x, y, z, inside: 0 }, into, 0.04);
    const legs = step(0.55, 0.4, y) * 0.92;
    const share = open ? step(-0.03, 0.03, x) : step(-0.07, 0.07, x);
    return {
      x,
      y,
      z,
      grain: [cos(turn) * 9, y * 9, sin(turn) * 9, (snug > 0.01 ? 0.22 : 0.45) * step(0, 0.35, down)],
      weights: [
        [hips, 1 - legs],
        [left, legs * share],
        [right, legs * (1 - share)],
      ],
    };
  });
}
