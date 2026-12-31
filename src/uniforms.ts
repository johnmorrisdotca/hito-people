import { Color } from "three";
import { addShoes, type Model, neck, skirt, top, trousers } from "./cloth.ts";
import { bone, downArm, LOWER, step, UPPER } from "./measure.ts";
import { pick, type Random } from "./random.ts";
import { around, girth, type Stitch, type Trim, type Wardrobe } from "./shell.ts";

const { min, max, abs, sin, cos, PI } = Math;

/** Designs of our own: three for the crews of starships, and two for a cruise ship. */
export const UNIFORMS = ["garden", "thunder", "harbour", "officer", "deck"] as const;
export type Uniform = (typeof UNIFORMS)[number];
export const UNIFORM_NAMES: Record<Uniform, readonly [english: string, japanese: string]> = {
  garden: ["Wrapped jacket", "作務衣風の上着"],
  thunder: ["Jacket with a bolt", "稲妻の上着"],
  harbour: ["Tunic with waves", "青海波の上衣"],
  officer: ["Ship's officer in white", "船の士官（白服）"],
  deck: ["Deck crew", "甲板員"],
};

export const JOBS = ["pilot", "engineer", "gardener", "medic", "host"] as const;
export type Job = (typeof JOBS)[number];
export const JOB_NAMES: Record<Job, readonly [english: string, japanese: string]> = {
  pilot: ["Pilot", "操縦士"],
  engineer: ["Engineer", "技師"],
  gardener: ["Gardener", "庭師"],
  medic: ["Medic", "医師"],
  host: ["Host", "案内係"],
};
const JOB_COLOURS: Record<Job, string> = { pilot: "#2f6fc4", engineer: "#e08a1e", gardener: "#3f9a4c", medic: "#d8485a", host: "#8a55b5" };

interface Design {
  jacket: string;
  trousers: string;
  shoes: string;
  /** How far down the arm the sleeve goes: 1 is the wrist. */
  sleeve: number;
  hem: number;
  /** How far down the trousers go. */
  long: number;
  cap?: { crown: string; band: string; peak: string };
  /** A sash or belt, in the colour of the job or in one of its own. */
  belt?: { from: number; to: number; colour?: string };
  /** The band along the hem of a long jacket. */
  edge?: string;
  trims: (job: Color) => readonly Trim[];
}

const [cream, navy, gold, white] = ["#f2ecdc", "#16233f", "#e0ab34", "#f4f4f1"].map((colour) => new Color(colour));
const ARM = UPPER + LOWER;
const [front, trunk]: Trim["inside"] = [({ z }) => z - 0.02, ({ x, y, z }) => (abs(x) > 0.112 && downArm(x, y, z).down > 0 ? -1 : 1)];
/** A ring round both sleeves, between two places on the way down the arm (0 is the shoulder, 1 the wrist). */
const sleeves = (colour: Color, from: number, to: number): Trim => {
  const down = ({ x, y, z }: Stitch) => (abs(x) > 0.1 ? downArm(x, y, z).down : 0);
  return { colour, inside: [(at) => down(at) - ARM * from, (at) => ARM * to - down(at)] };
};
const collar = (colour: Color, wide: number): Trim => ({ colour, inside: [({ y, z }) => wide - neck(0, y, z), ({ x }) => 0.056 - abs(x)] });

const DESIGNS: Record<Uniform, Design> = {
  garden: {
    jacket: "#ddd5c2",
    trousers: "#2c4a38",
    shoes: "#3a2a1e",
    sleeve: 0.86,
    hem: 0.455,
    long: 0.05,
    belt: { from: 0.625, to: 0.59, colour: "#2c4a38" },
    edge: "job",
    // the left side lies over the right, down to the belt
    trims: (job) => [{ colour: job, inside: [front, trunk, ({ x, y }) => x - 0.058 + (0.84 - y) * 0.46, ({ x, y }) => 0.032 - (0.84 - y) * 0.46 + 0.052 - x] }, collar(job, 0.016), sleeves(job, 0.76, 2)],
  },
  thunder: {
    jacket: "#343a48",
    trousers: "#1d212b",
    shoes: "#14161a",
    sleeve: 1,
    hem: 0.5,
    long: 0.05,
    trims: (job) => {
      // one bolt from the shoulder to the hip, with two sharp corners
      const line = ({ x, y, z }: Stitch) => {
        const down = (0.83 - y) / 0.33;
        const middle = down < 0.42 ? 0.088 - down * 0.25 : down < 0.56 ? -0.017 + (down - 0.42) * 0.43 : 0.043 - (down - 0.56) * 0.3;
        return (z > 0.012 ? x : -x) - middle;
      };
      return [{ colour: job, inside: [trunk, (at) => line(at) + 0.012, (at) => 0.012 - line(at)] }, collar(cream, 0.012), sleeves(job, 0.24, 0.3), sleeves(job, 0.33, 0.35)];
    },
  },
  harbour: {
    jacket: "#2a6f7a",
    trousers: "#e6dfcd",
    shoes: "#5a4030",
    sleeve: 0.62,
    hem: 0.42,
    long: 0.05,
    belt: { from: 0.64, to: 0.588 },
    edge: "#f2ecdc",
    // two waves round the chest and the back
    trims: () => {
      const wave = (high: number, wide: number): Trim => {
        const line = ({ x, y }: Stitch) => y - high - 0.009 * sin(x * 105);
        return { colour: cream, inside: [trunk, line, (at) => wide - line(at)] };
      };
      return [wave(0.74, 0.013), wave(0.714, 0.007), collar(cream, 0.012), sleeves(cream, 0.55, 2)];
    },
  },
  officer: {
    jacket: "#f4f4f1",
    trousers: "#f1f1ee",
    shoes: "#f0f0ec",
    sleeve: 0.34,
    hem: 0.5,
    long: 0.05,
    cap: { crown: "#f6f6f3", band: "#16233f", peak: "#0d1018" },
    // dark boards on the shoulders, with three gold bars
    trims: () => {
      const board: Trim["inside"] = [({ y }) => y - 0.79, ({ z }) => z + 0.03, ({ z }) => 0.022 - z];
      const bars = [0.074, 0.085, 0.096].map((bar): Trim => ({ colour: gold, inside: [...board, ({ x }) => abs(x) - bar, ({ x }) => bar + 0.006 - abs(x)] }));
      return [{ colour: navy, inside: [...board, ({ x }) => abs(x) - 0.058, ({ x }) => 0.108 - abs(x)] }, ...bars];
    },
    belt: { from: 0.522, to: 0.508, colour: "#16233f" },
  },
  deck: {
    jacket: "#1c3a66",
    trousers: "#cdbd97",
    shoes: "#ecebe6",
    sleeve: 0.34,
    hem: 0.5,
    long: 0.3,
    cap: { crown: "#1c3a66", band: "#1c3a66", peak: "#f0efea" },
    trims: () => [{ colour: white, inside: [trunk, ({ y }) => y - 0.7, ({ y }) => 0.72 - y] }, collar(white, 0.016), sleeves(white, 0.28, 2)],
  },
};

/** A cap with a peak, over the hair. */
function cap(wardrobe: Wardrobe, model: Model, colours: NonNullable<Design["cap"]>) {
  const { bare, head } = model;
  const size = girth(bare, (point) => head[point] > 0.5 && model.at(point)[1] > 0.9);
  const [crown, ribbon, peak] = [colours.crown, colours.band, colours.peak].map((colour) => new Color(colour));
  const skull = [[bone("head"), 1]] as const;
  const columns = bare.count > 5000 ? 40 : 16;
  // Upwards: the band, twice where the colour changes, the crown that stands out over it, and the flat top.
  const rows = [[0.958, 0.014, 1], [0.976, 0.0145, 1], [0.976, 0.0147, 0], [0.994, 0.024, 0], [1.006, 0.025, 0], [1.016, 0.016, 0], [1.021, -0.03, 0], [1.022, -0.2, 0]] as const;
  const rim = size(0.965);
  wardrobe.sheet(rows.length, columns, true, (row, column, into) => {
    const [y, off, banded] = rows[row];
    const turn = (column / columns) * 2 * PI;
    into.copy(banded ? ribbon : crown);
    const [x, z] = off < -0.1 ? [0, (rim.front + rim.back) / 2] : around(rim, turn, off, 2.1);
    // the front stands up a little
    return { x, y: y + 0.007 * step(0.975, 1, y) * cos(turn) - 0.004 * cos(turn), z, weights: skull };
  });
  wardrobe.sheet(4, 15, false, (row, column, into) => {
    const turn = (column / 14 - 0.5) * 2.1;
    const out = row === 3 ? 0 : row / 2;
    const [x, z] = around(rim, turn, 0.013, 2.1);
    const far = 0.036 * out * cos(turn * 0.75) ** 0.5;
    into.copy(peak);
    return { x: x + sin(turn) * far * 0.4, y: 0.957 - far * 0.42 - (row === 3 ? 0.003 : 0), z: z + far, weights: skull };
  });
}

/** @internal Dresses somebody in a uniform. */
export function uniform(wardrobe: Wardrobe, model: Model, look: { uniform?: Uniform; job?: Job }, skin: (point: number, into: Color) => number, random: Random) {
  const { bare, arm, down } = model;
  const design = DESIGNS[look.uniform ?? pick(UNIFORMS, random)];
  const job = new Color(JOB_COLOURS[look.job ?? pick(JOBS, random)]);
  const sleeve = (UPPER + LOWER - 0.012) * design.sleeve;
  const jacket = new Color(design.jacket);
  const belt = design.belt && { ...design.belt, colour: design.belt.colour ? new Color(design.belt.colour) : job };
  const trims = [...design.trims(job), ...(belt ? [{ colour: belt.colour, inside: [trunk, ({ y }: Stitch) => belt.from - y, ({ y }: Stitch) => y - belt.to] }] : [])];
  wardrobe.wear(bare, top(model, { colour: jacket, sleeve, hem: max(0.47, design.hem), open: 0, bulk: 0.0095, front: -1, trims }));
  if (design.hem < 0.47) skirt(wardrobe, model, jacket, 0.6, design.hem, 0.006, { colour: design.edge === "job" ? job : new Color(design.edge), from: design.hem + 0.022 }, belt && { colour: belt.colour, to: belt.to });
  wardrobe.wear(bare, trousers(model, new Color(design.trousers), design.long, 0.515, 0.036));
  addShoes(wardrobe, model, new Color(design.shoes), false);
  if (design.cap) cap(wardrobe, model, design.cap);
  wardrobe.skin(bare, (point) => {
    const [, y, z] = model.at(point);
    if (arm[point] > 0.5) return down[point] < sleeve - 0.03;
    if (y > 0.51) return neck(0.034, y, z) > 0;
    return y < 0.034 || y > min(0.5, design.long + 0.02);
  }, skin);
}
