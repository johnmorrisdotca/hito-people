import { Color } from "three";
import type { Body } from "./body.ts";
import type { Random } from "./random.ts";
import { BONES, type BoneName, JOINTS } from "./rig.ts";
import { around, type Bare, bareFigure, findNormals, girth, type Piece, type Stitch, type Trim, type Wardrobe } from "./shell.ts";

const { min, max, abs, sin, cos, hypot, exp, PI } = Math;
export const BUILDS = ["man", "woman"] as const;
export type Build = (typeof BUILDS)[number];

export const bone = (name: BoneName) => BONES.indexOf(name);
const joint = (name: BoneName) => JOINTS[bone(name)];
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
  const past = (from: readonly number[], to: readonly number[], long: number) => point.reduce((sum, value, axis) => sum + ((value - from[axis]) * (to[axis] - from[axis])) / long, 0);
  const lower = past(ELBOW, WRIST, LOWER);
  const upper = min(UPPER, past(SHOULDER, ELBOW, UPPER));
  const [from, to, part] = lower > 0 ? [ELBOW, WRIST, lower / LOWER] : [SHOULDER, ELBOW, upper / UPPER];
  const [mx, my, mz] = from.map((value, axis) => value + (to[axis] - value) * part);
  return { down: lower > 0 ? UPPER + lower : upper, middle: [x < 0 ? -mx : mx, my, mz] };
}

/** The middle of a leg at a height. */
const LEG = [[0.046, joint("foot.L")], [0.283, joint("lowerleg01.L")], [0.515, joint("upperleg01.L")]] as const;
const middleOfLeg = (y: number, axis: 0 | 2) => curve(LEG.map(([at, place]) => [at, place[axis]] as const), max(0.046, y));

/** The undressed figure of one person, and what the clothes need to know about each of its points. */
export class Model {
  readonly bare: Bare;
  readonly arm: Float32Array;
  readonly head: Float32Array;
  readonly down: Float32Array;
  /** The points that were evened out, and how much. */
  private readonly even = new Map<number, number>();

  constructor(body: Body, far: boolean, build: Build, random: Random) {
    const bare = bareFigure(body, far);
    this.bare = bare;
    const part = (which: RegExp) => {
      const counts = BONES.map((name) => which.test(name));
      return Float32Array.from({ length: bare.count }, (_, point) => [0, 1, 2, 3].reduce((sum, slot) => sum + (counts[bare.skinIndex[point * 4 + slot]] ? bare.skinWeight[point * 4 + slot] : 0), 0));
    };
    this.arm = part(/arm|wrist/);
    this.head = part(/head|neck/);
    this.down = Float32Array.from({ length: bare.count }, (_, point) => downArm(...this.at(point)).down);
    this.shape(build, random);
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
      if (z > 0.03 && y > 0.56 && y < 0.84 && this.arm[point] < 0.5 && normal[point * 3 + 2] > 0.1) cells.set(`${Math.round(x / 0.006)},${Math.round(y / 0.006)}`, [x, y, z]);
    }
    const front = [...cells.values()];
    for (let point = 0; point < count; point++) {
      const [x, y, z] = this.at(point);
      const share = z > 0.03 && this.arm[point] < 0.5 ? much(x, y) : 0;
      if (!share) continue;
      let [sum, total] = [0, 1e-9];
      for (const [px, py, pz] of front) {
        const pull = exp(-((px - x) ** 2 + (py - y) ** 2) / (wide * wide));
        sum += pull * pz;
        total += pull;
      }
      position[point * 3 + 2] += (sum / total - z) * share;
      this.even.set(point, share);
    }
  }

  /** Nobody is built the same: broad or slim, with a flat chest or not, with wide hips or not. */
  private shape(build: Build, random: Random) {
    const { bare, arm, head } = this;
    const { position } = bare;
    const man = build === "man";
    this.flatten(man ? 0.026 : 0.011);
    const deep = (man ? 0.86 : 0.82) + random() * 0.16;
    const waist = (man ? 1.04 : 0.94) + random() * 0.06;
    const hips = (man ? 0.9 : 0.97) + random() * 0.05;
    for (let point = 0; point < bare.count; point++) {
      const [x, y, z] = this.at(point);
      const trunk = (1 - arm[point]) * (1 - head[point]);
      const middle = curve([[0.44, 0.012], [0.56, 0.02], [0.7, 0.036], [0.82, 0.012]], y);
      position[point * 3 + 2] = middle + (z - middle) * (1 + (deep - 1) * trunk * step(0.44, 0.56, y) * (1 - step(0.78, 0.84, y)));
      position[point * 3] = x * (1 + trunk * ((waist - 1) * bump(y, 0.65, 0.07) + (hips - 1) * bump(y, 0.52, 0.07)));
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
export const cloth = (colour: Color, { x, y, z }: Stitch, into: Color, much = 0.05) => into.copy(colour).multiplyScalar(1 - much + much * sin(y * 95 + x * 40) * sin(x * 70 + z * 50));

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
  /** How far apart the front is, for a jacket that isn't closed; below 0 for a closed front. */
  front: number;
}

export function top(model: Model, { colour, sleeve, hem, open, bulk, front, trims }: Top): Piece {
  const { arm, down } = model;
  return {
    covers: (point) => {
      const [x, y, z] = model.at(point);
      if (arm[point] > 0.5) return sleeve - down[point];
      const gap = front >= 0 ? max(abs(x) - front - max(0, y - 0.62) * 0.16, 0.012 - z) : 1;
      return min(max(neck(open, y, z), abs(x) - 0.06), y - hem, gap);
    },
    out: (at) => bulk * (abs(at.x) > 0.12 ? 0.6 : 1) + 0.0012 * sin(at.y * 95 + at.x * 40) * sin(at.x * 70 + at.z * 50),
    hang: (at) => {
      const { x, y, z } = at;
      if (abs(x) > 0.105 || y > 0.8) {
        const { down: far, middle } = downArm(x, y, z);
        const thick = far > 0.03 ? 0.024 - 0.011 * step(0.08, 0.25, far) : 0;
        const off = hypot(x - middle[0], y - middle[1], z - middle[2]);
        if (off > 0.004 && off < thick) {
          const push = thick / off;
          Object.assign(at, { x: middle[0] + (x - middle[0]) * push, y: middle[1] + (y - middle[1]) * push, z: middle[2] + (z - middle[2]) * push });
        }
        return;
      }
      // From the chest down cloth hangs straight, and doesn't follow the waist.
      const falls = step(0.76, 0.68, y);
      const inside = hypot(x / 0.094, (z - 0.022) / 0.062);
      if (inside > 0.15 && inside < 1) {
        const push = 1 + (1 / inside - 1) * 0.85 * falls;
        at.x = x * push;
        at.z = 0.022 + (z - 0.022) * push;
      }
    },
    least: bulk * 0.5,
    smooth: model.bare.count > 5000 ? 22 : 2,
    rim: true,
    paint: (at, into) => {
      const edge = at.y - hem < 0.012 && abs(at.x) < 0.13 ? 0.9 : 1;
      cloth(colour, at, into).multiplyScalar(edge);
    },
    trims,
  };
}

export function trousers(model: Model, colour: Color, long: number, waist: number, wide: number): Piece {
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
  const height = [[0, 0.034], [0.06, boots ? 0.07 : 0.05], [0.36, boots ? 0.075 : 0.054], [0.52, 0.046], [0.75, 0.031], [0.93, 0.023], [1, 0.012]] as const;
  // Round the slice: along the sole from the inside, up the edge of the sole, and over the top. A place that is there twice changes colour cleanly.
  const over = bare.count > 5000 ? 13 : 5;
  const ring = [[-0.9, 0], [0.9, 0], [1, 0.003], [1, 0.012], ...Array.from({ length: over }, (_, i) => [cos((PI * i) / (over - 1)), Number.NaN]), [-1, 0.012], [-1, 0.003]] as const;
  const rows = bare.count > 5000 ? 22 : 8;
  for (const side of [1, -1]) {
    const weights = [[bone(side > 0 ? "foot.L" : "foot.R"), 1]] as const;
    wardrobe.sheet(rows, ring.length, true, (row, column, into) => {
      const along = (1 - cos((PI * row) / (rows - 1))) / 2;
      const [across, up] = ring[column];
      const upper = Number.isNaN(up);
      const closed = sin(PI * min(1, max(0, along < 0.5 ? along / 0.24 : (1 - along) / 0.4)) * 0.5) ** 0.7;
      const half = (curve(wide, max(0.1, min(0.86, along))) + 0.005) * closed * (upper ? 1 : 1.05);
      const arch = upper ? sin(Math.acos(max(-1, min(1, across)))) ** 0.7 : 0;
      into.copy(upper ? colour : sole);
      return { x: side * (curve(middle, max(0.1, min(0.9, along))) + across * half), y: upper ? 0.012 + (curve(height, along) - 0.012) * arch : up, z: heel + (toe - heel) * along, weights };
    });
  }
}
export function skirt(wardrobe: Wardrobe, model: Model, colour: Color, from: number, to: number, flare: number, edge?: { colour: Color; from: number }, waist?: { colour: Color; to: number }) {
  const { bare, arm } = model;
  const size = girth(bare, (point) => arm[point] < 0.4);
  const [rows, columns] = bare.count > 5000 ? [18, 56] : [10, 32];
  const [hips, left, right] = [bone("root"), bone("upperleg01.L"), bone("upperleg01.R")];
  wardrobe.sheet(rows, columns, true, (row, column, into) => {
    const down = row / (rows - 1);
    const y = from + (to - from) * down;
    const turn = (column / columns) * 2 * PI;
    // it never gets narrower on the way down
    const full = { ...size(from), wide: 0 };
    for (let at = from; at >= y - 1e-6; at -= 0.02) {
      const row = size(at);
      full.wide = max(full.wide, row.wide);
      full.front = max(full.front, row.front);
      full.back = min(full.back, row.back);
    }
    const [x, z] = around(full, turn, 0.017 + flare * down + 0.004 * down * sin(turn * 9), 2.3);
    cloth(edge && y < edge.from ? edge.colour : waist && y > waist.to ? waist.colour : colour, { x, y, z, inside: 0 }, into, 0.04);
    const legs = step(0.55, 0.4, y) * 0.92;
    const share = step(-0.07, 0.07, x);
    return { x, y, z, weights: [[hips, 1 - legs], [left, legs * share], [right, legs * (1 - share)]] };
  });
}
