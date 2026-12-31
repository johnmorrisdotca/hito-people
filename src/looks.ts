import { type BufferGeometry, Color } from "three";
import type { Body } from "./body.ts";
import { pick, type Random } from "./random.ts";
import { BONES, type BoneName, JOINTS } from "./rig.ts";
import { around, type Bare, bareFigure, findNormals, girth, type Piece, type Stitch, Wardrobe } from "./shell.ts";

const { min, max, abs, sin, cos, hypot, exp, PI } = Math;

/** What a figure wears. `silhouette` is for people seen dark against a bright window: only their outline counts. */
export const OUTFITS = ["everyday", "shorts", "swimsuit", "wetsuit", "silhouette"] as const;
export type Outfit = (typeof OUTFITS)[number];

export const OUTFIT_NAMES: Record<Outfit, readonly [english: string, japanese: string]> = {
  everyday: ["Everyday clothes", "普段着"],
  shorts: ["Swim shorts", "海水パンツ"],
  swimsuit: ["Swimsuit", "水着"],
  wetsuit: ["Wetsuit", "ウェットスーツ"],
  silhouette: ["Silhouette", "シルエット"],
};

export const BUILDS = ["man", "woman"] as const;
export type Build = (typeof BUILDS)[number];

export interface Look {
  outfit: Outfit;
  /** Left out, chance picks one; swim shorts are for a man and a swimsuit for a woman unless you say so. */
  build?: Build;
  /** The colour of the swimwear or of the jacket; left out, chance picks one. */
  colour?: string;
  skin?: string;
  hair?: string;
  haircut?: Haircut;
  /** For somebody who sits: no skirt and no long coat. */
  seated?: boolean;
  /** Uses the light version of the shape, for people further away. */
  far?: boolean;
}

export const SKIN = ["#f0c3a0", "#e8b795", "#d9a47c", "#c98f63", "#b57a50", "#8a5636", "#6b4029"] as const;
export const HAIR = ["#15100d", "#241812", "#2a1a12", "#3a251a", "#5a3a20", "#7a4a2a", "#c9a05c", "#565351"] as const;
const TOPS = ["#22262e", "#3a4250", "#6b6f76", "#8a2f2c", "#2c4a6e", "#c9c2b4", "#4d5a43", "#b08a52", "#15171b", "#7a4a58", "#e4e2dc", "#31404a"] as const;
const SHIRTS = ["#e8e6e0", "#c8ccd2", "#8fa3b8", "#d8c8b0", "#2a2d33", "#a85a4a"] as const;
const TROUSERS = ["#1c2028", "#2b3447", "#3b3a38", "#5b5348", "#14161a", "#6f6a60", "#3d5475"] as const;
const SHOES = ["#15120f", "#3a2a1e", "#d8d6d0", "#1a1c22", "#7a7f86"] as const;
const IRIS = ["#2a1a10", "#3a2414", "#4a3018", "#3f5a4a", "#48637a"] as const;

const bone = (name: BoneName) => BONES.indexOf(name);
const joint = (name: BoneName) => JOINTS[bone(name)];
const step = (from: number, to: number, value: number) => {
  const part = max(0, min(1, (value - from) / (to - from)));
  return part * part * (3 - 2 * part);
};
const bump = (value: number, middle: number, wide: number) => exp(-(((value - middle) / wide) ** 2));
/** Reads a height out of a short list of [where, height]. */
const curve = (points: readonly (readonly [number, number])[], at: number) => {
  for (let i = 1; i < points.length; i++) {
    const [[fromAt, from], [toAt, to]] = [points[i - 1], points[i]];
    if (at <= toAt) return from + (to - from) * max(0, (at - fromAt) / (toAt - fromAt));
  }
  return points[points.length - 1][1];
};

const [SHOULDER, ELBOW, WRIST] = [joint("upperarm01.L"), joint("lowerarm01.L"), joint("wrist.L")];
const UPPER = hypot(...ELBOW.map((value, axis) => value - SHOULDER[axis]));
const LOWER = hypot(...WRIST.map((value, axis) => value - ELBOW[axis]));

/** How far down the arm a place is, counted from the shoulder, and the middle of the arm there. */
function downArm(x: number, y: number, z: number): { down: number; middle: [number, number, number] } {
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
class Model {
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
const cloth = (colour: Color, { x, y, z }: Stitch, into: Color, much = 0.05) => into.copy(colour).multiplyScalar(1 - much + much * sin(y * 95 + x * 40) * sin(x * 70 + z * 50));

/** The line round the neck where a top ends, further down for a larger `open`. */
const neck = (open: number, y: number, z: number) => 0.852 - open - y - 0.415 * z;

interface Top {
  colour: Color;
  /** How far down the arm the sleeve goes. */
  sleeve: number;
  hem: number;
  open: number;
  bulk: number;
  /** How far apart the front is, for a jacket that isn't closed; below 0 for a closed front. */
  front: number;
}

function top(model: Model, { colour, sleeve, hem, open, bulk, front }: Top): Piece {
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
  };
}

function trousers(model: Model, colour: Color, long: number, waist: number, wide: number): Piece {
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
function addShoes(wardrobe: Wardrobe, model: Model, colour: Color, boots: boolean) {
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

export const HAIRCUTS = ["short", "cropped", "bob", "long", "ponytail", "bun"] as const;
export type Haircut = (typeof HAIRCUTS)[number];

function addHair(wardrobe: Wardrobe, model: Model, cut: Haircut, colour: Color) {
  const { bare, head } = model;
  const strand = (turn: number, y: number, into: Color) => into.copy(colour).multiplyScalar(0.86 + 0.14 * sin(turn * 61 + 3 * sin(y * 40)) + 0.1 * sin(turn * 23));
  const thick = { short: 0.011, cropped: 0.004, bob: 0.012, long: 0.012, ponytail: 0.006, bun: 0.006 }[cut];
  // The hairline: the forehead, the temple, in front of the ear, over it and behind it, and the neck.
  const line = [[-0.03, 0.876], [0.0, 0.878], [0.012, 0.9], [0.017, 0.934], [0.034, 0.936], [0.04, 0.915], [0.044, 0.935], [0.058, 0.954], [0.074, 0.966], [0.095, 0.969]] as const;
  const inside = (point: number) => {
    const [x, y, z] = model.at(point);
    return head[point] < 0.5 ? -1 : y - curve(line, z) - 0.002 * sin(x * 260);
  };
  wardrobe.wear(bare, {
    covers: inside,
    out: (at) => min(thick, 0.0015 + at.inside * 0.45) + (cut === "short" ? 0.002 * sin(at.x * 150 + at.z * 60) * step(0, 0.02, at.inside) : 0),
    least: 0.0012,
    smooth: bare.count > 5000 ? 6 : 1,
    paint: (at, into) => strand(Math.atan2(at.x, at.z - 0.03) + at.z * 4, at.y, into),
  });
  const [skull, upper] = [bone("head"), bone("spine01")];
  if (cut === "bob" || cut === "long") {
    const size = girth(bare, (point) => head[point] > 0.5 && bare.position[point * 3 + 1] > 0.9);
    const end = cut === "bob" ? 0.868 : 0.775;
    const [rows, columns] = bare.count > 5000 ? [16, 41] : [6, 13];
    wardrobe.sheet(rows, columns, false, (row, column, into) => {
      const down = row / (rows - 1);
      const y = 0.966 + (end - 0.966) * down;
      const turn = PI + (column / (columns - 1) - 0.5) * 2 * (2.02 - 0.32 * step(0.2, 1, down));
      const [x, z] = around(size(max(0.93, y)), turn, 0.004 + 0.0095 * step(0, 0.3, down) - 0.008 * step(0.9, 0.84, y) + 0.0014 * sin(turn * 37), 2.1);
      strand(turn, y, into);
      const loose = step(0.87, 0.78, y) * 0.75;
      const back = step(0.88, 0.8, y) * 0.012 * -cos(turn);
      return { x, y: y - 0.006 * abs(sin(turn * 9)) * step(0.9, 1, down), z: z - back, weights: [[skull, 1 - loose], [upper, loose]] };
    });
  } else if (cut === "ponytail" || cut === "bun") {
    const rows = 9;
    const tail = cut === "ponytail";
    wardrobe.sheet(rows, 10, true, (row, column, into) => {
      const down = row / (rows - 1);
      const turn = (column / 10) * 2 * PI;
      strand(turn, down, into);
      const r = tail ? 0.006 + 0.011 * sin(PI * min(1, 0.12 + down * 0.9)) ** 0.8 : 0.021 * sin(PI * down) + 1e-4;
      const [cy, cz] = tail ? [0.952 - 0.115 * down, -0.026 - 0.03 * sin(PI * min(1, 0.15 + down * 0.7))] : [0.978 - 0.042 * (1 - cos(PI * down)) * 0.5, -0.026];
      const loose = tail ? step(0.4, 1, down) * 0.4 : 0;
      return { x: cos(turn) * r, y: cy, z: cz + sin(turn) * r, weights: [[skull, 1 - loose], [upper, loose]] };
    });
  }
}

/** How far forward the face comes at a place, from the points around it. */
function onFace({ bare }: Model): (x: number, y: number) => number {
  const front: [number, number, number][] = [];
  for (let point = 0; point < bare.count; point++) {
    const [x, y, z] = bare.position.subarray(point * 3, point * 3 + 3);
    if (y > 0.87 && z > 0.06 && bare.normal[point * 3 + 2] > 0.2) front.push([x, y, z]);
  }
  return (x, y) => {
    let [sum, total] = [0, 0];
    for (const [px, py, pz] of front) {
      const pull = exp(-((px - x) ** 2 + (py - y) ** 2) / 0.0000045);
      sum += pull * pz;
      total += pull;
    }
    return total > 1e-9 ? sum / total : 0.085;
  };
}

function addFace(wardrobe: Wardrobe, model: Model, hair: Color, skin: Color, random: Random, woman: boolean) {
  const skull = [[bone("head"), 1]] as const;
  const iris = new Color(pick(IRIS, random));
  const [white, black] = [new Color("#e6e1da"), new Color("#0a0808")];
  const rings = [[0, black], [0.2, black], [0.21, iris], [0.5, iris.clone().multiplyScalar(1.25)], [0.53, iris.clone().multiplyScalar(0.4)], [0.58, white], [1.1, white], [1.9, white]].map(([angle, colour]) => ({ angle: angle as number, colour: colour as Color }));
  const face = onFace(model);
  const brow = hair.clone().lerp(new Color("#1a120e"), 0.35).lerp(skin, 0.12);
  const thick = woman ? 0.0011 : 0.0018;
  for (const side of [1, -1]) {
    wardrobe.ball(side * 0.0195, 0.9275, 0.0752, 0.0084, rings, skull);
    wardrobe.sheet(3, 11, false, (row, column, into) => {
      const along = column / 10;
      const x = side * (0.0095 + 0.0225 * along);
      const y = 0.9385 + 0.0036 * sin(PI * min(1, along * 0.85 + 0.08)) + (1 - row) * thick * (1 - 0.75 * along ** 2);
      into.copy(brow);
      return { x, y, z: face(x, y) + (row === 1 ? 0.0014 : 0.0002), weights: skull };
    });
  }
}

/** Skin is warmer where the blood is near: cheeks, nose, ears, knuckles, knees and elbows. */
function paintSkin(model: Model, skin: Color, woman: boolean) {
  const warm = new Color("#c4483a");
  const mouth = skin.clone().lerp(new Color(woman ? "#a8323a" : "#9a4a42"), woman ? 0.42 : 0.3);
  return (point: number, into: Color) => {
    const [x, y, z] = model.at(point);
    into.copy(skin);
    if (model.head[point] < 0.5) return;
    const cheeks = z > 0.05 ? bump(abs(x), 0.03, 0.013) * bump(y, 0.908, 0.012) : 0;
    const nose = z > 0.095 ? bump(x, 0, 0.009) * bump(y, 0.909, 0.007) : 0;
    into.lerp(warm, 0.1 * cheeks + 0.09 * nose + (abs(x) > 0.047 ? 0.08 : 0));
    if (z > 0.08) into.lerp(mouth, step(1.15, 0.85, hypot(x / 0.0135, (y - 0.8863) / (0.0062 * (1 - 0.3 * abs(x / 0.0135))))));
    if (z > 0.066) into.multiplyScalar(1 - 0.16 * bump(abs(x), 0.0195, 0.009) * bump(y, 0.9285, 0.006));
  };
}

function skirt(wardrobe: Wardrobe, model: Model, colour: Color, from: number, to: number, flare: number) {
  const { bare, arm } = model;
  const size = girth(bare, (point) => arm[point] < 0.4);
  const [rows, columns] = bare.count > 5000 ? [18, 56] : [6, 18];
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
    cloth(colour, { x, y, z, inside: 0 }, into, 0.04);
    const legs = step(0.55, 0.4, y) * 0.92;
    const share = step(-0.07, 0.07, x);
    return { x, y, z, weights: [[hips, 1 - legs], [left, legs * share], [right, legs * (1 - share)]] };
  });
}

function everyday(wardrobe: Wardrobe, model: Model, look: Look, build: Build, skin: Color, random: Random) {
  const { bare, arm, down } = model;
  const colour = new Color(look.colour ?? pick(TOPS, random));
  const below = new Color(pick(TROUSERS, random));
  const shoe = new Color(pick(SHOES, random));
  const style = random();
  const woman = build === "woman";
  const long = UPPER + LOWER - 0.012;
  const dressed = woman && random() < 0.34 && !look.seated;
  const jacket = !dressed && style < 0.4;
  const coat = !dressed && style >= 0.4 && style < 0.56 && !look.seated;
  const sleeve = jacket || coat || style > 0.74 ? long : 0.085 + random() * 0.02;
  const hem = dressed ? 0.585 : jacket || coat ? 0.47 : 0.485;
  const shirt: Top = { colour, sleeve, hem, open: random() * 0.014, bulk: 0.006 + (sleeve === long ? 0.003 : 0), front: -1 };
  if (jacket) {
    wardrobe.wear(bare, top(model, { ...shirt, colour: new Color(pick(SHIRTS, random)), sleeve: 0.03, hem: 0.49, bulk: 0.005 }));
    wardrobe.wear(bare, top(model, { ...shirt, open: -0.006, bulk: 0.014, front: 0.012 }));
  } else wardrobe.wear(bare, top(model, coat ? { ...shirt, open: -0.014, bulk: 0.014 } : shirt));
  if (coat) skirt(wardrobe, model, colour, 0.6, 0.36 + random() * 0.03, 0.012);
  const bareLegs = dressed && random() < 0.5;
  if (dressed) {
    skirt(wardrobe, model, random() < 0.5 ? colour : below, 0.605, 0.27 + random() * 0.07, 0.02 + random() * 0.02);
    if (!bareLegs) wardrobe.wear(bare, { ...trousers(model, new Color("#17181c"), 0.05, 0.5, 0), out: () => 0.0012, least: 0.0008, smooth: 0, rim: false });
  } else wardrobe.wear(bare, trousers(model, below, 0.05, jacket || coat ? 0.5 : 0.515, 0.033 + random() * 0.008));
  addShoes(wardrobe, model, shoe, coat || (dressed && !bareLegs));
  const covered = (point: number) => {
    const [, y, z] = model.at(point);
    if (arm[point] > 0.5) return down[point] < sleeve - 0.03;
    if (y > 0.51) return neck(0.034, y, z) > 0;
    return y < 0.034 || !bareLegs || y > 0.5;
  };
  wardrobe.skin(bare, covered, paintSkin(model, skin, woman));
}

function swimwear(wardrobe: Wardrobe, model: Model, look: Look, skin: Color, woman: boolean) {
  const { bare, arm, down, head } = model;
  const suit = new Color(look.colour ?? "#1f5fa8");
  const panel = suit.clone().multiplyScalar(0.55);
  const fine = bare.count > 5000;
  const long = UPPER + LOWER - 0.006;
  const body = paintSkin(model, skin, woman);
  if (look.outfit === "wetsuit") {
    const covers = (point: number) => {
      const [, y, z] = model.at(point);
      if (arm[point] > 0.5) return long - down[point];
      return min(neck(-0.012, y, z), y - 0.058);
    };
    wardrobe.wear(bare, {
      covers,
      out: () => 0.0035,
      least: 0.002,
      smooth: fine ? 5 : 0,
      rim: true,
      paint: ({ x, y, z }, into) => into.copy(suit).lerp(panel, max(step(0.082, 0.092, abs(x)) * step(0.44, 0.46, y) * step(0.79, 0.77, y), step(0.32, 0.31, y) * step(0.23, 0.24, y) * step(0.02, 0.03, z))),
    });
    wardrobe.skin(bare, (point) => covers(point) > 0.02, body);
  } else if (look.outfit === "shorts") {
    wardrobe.wear(bare, { ...trousers(model, suit, 0.335, 0.565, 0.05), paint: (at, into) => cloth(at.y > 0.552 ? panel : suit, at, into, 0.03) });
    wardrobe.skin(bare, (point) => arm[point] < 0.5 && model.at(point)[1] < 0.54 && model.at(point)[1] > 0.37, body);
  } else {
    const covers = (point: number) => {
      const [x, y, z] = model.at(point);
      if (arm[point] > 0.6 || head[point] > 0.6) return -1;
      const strap = min(0.011 - abs(abs(x) - 0.052), 0.86 - y);
      const front = z > 0.015 ? 0.768 + 0.25 * max(0, abs(x) - 0.02) : 0.745;
      return min(max(strap, min(front - y, 0.092 - abs(x) + max(0, 0.72 - y))), y - 0.452 - abs(x) * 0.62);
    };
    wardrobe.wear(bare, { covers, out: () => 0.0022, least: 0.0016, smooth: fine ? 4 : 0, rim: true, paint: (_, into) => into.copy(suit) });
    wardrobe.skin(bare, (point) => covers(point) > 0.02, body);
  }
}

/** Makes a dressed figure, one unit tall: its shape, its colours and how it hangs on the bones. */
export function dress(body: Body, look: Look, random: Random): BufferGeometry {
  const build = look.build ?? (look.outfit === "shorts" ? "man" : look.outfit === "swimsuit" ? "woman" : pick(BUILDS, random));
  const woman = build === "woman";
  const skin = new Color(look.skin ?? pick(SKIN, random));
  const hair = new Color(look.hair ?? pick(HAIR, random));
  const cut = look.haircut ?? pick(woman ? (["long", "long", "bob", "bob", "ponytail", "bun", "short"] as const) : (["short", "short", "short", "cropped"] as const), random);
  const model = new Model(body, look.far ?? false, build, random);
  const wardrobe = new Wardrobe();
  if (look.outfit === "everyday" || look.outfit === "silhouette") everyday(wardrobe, model, look, build, skin, random);
  else swimwear(wardrobe, model, look, skin, woman);
  addHair(wardrobe, model, cut, hair);
  if (!look.far && look.outfit !== "silhouette") addFace(wardrobe, model, hair, skin, random, woman);
  return wardrobe.finish();
}
