import type { Clothes } from "./names.ts";
import { Color } from "three";
import { addShoes, cloth, type Model, neck, skirt, type Top, top, trousers } from "./cloth.ts";
import { bone, LOWER, step, UPPER } from "./measure.ts";
import { pick, type Random } from "./random.ts";
import { around, girth, type Stitch, type Trim, type Wardrobe } from "./shell.ts";
import { LEATHER_KIND } from "./surface.ts";

const { min, max, abs, sin, cos, hypot, PI } = Math;

const PLAIN = [
  "#23272f",
  "#3d4654",
  "#747a82",
  "#85322e",
  "#2d4d70",
  "#cdc6b8",
  "#53604a",
  "#b48b58",
  "#7d5060",
  "#e6e3dc",
  "#35485a",
  "#a9bccb",
  "#c58f86",
  "#6f7f5c",
  "#d9b25f",
  "#41695f",
] as const;
const BRIGHT = ["#d8473a", "#f0b429", "#2f7fc4", "#3f9d63", "#e77b3c", "#8a5bb0", "#ef8fa8", "#46b3b8", "#f3efe4", "#27457a"] as const;
const SHIRTS = ["#eceae4", "#cfd6de", "#9db1c6", "#dccbb4", "#30343b", "#b3675a", "#c9d7c4"] as const;
const TROUSERS = ["#1e222a", "#2d3a50", "#3d3c3a", "#66604f", "#17191d", "#7b7365", "#c0b193", "#4a5240"] as const;
const DENIM = ["#33496a", "#4a6788", "#25344c", "#6d8aa8"] as const;
const SHOES = ["#17130f", "#3f2d20", "#dcdad4", "#1c1e24", "#7a7f86", "#6b3f2a"] as const;
const TRAINERS = ["#e4e2dc", "#c8443a", "#2d6fb0", "#24272d", "#8f959b"] as const;

const LONG = UPPER + LOWER - 0.012;
const OPEN: readonly Clothes[] = ["jacket", "blazer", "coat", "vest"];

/** What there is to wear for somebody, the usual things more than once. */
function choice(age: string, woman: boolean, seated: boolean): readonly Clothes[] {
  if (age === "child")
    return [
      "tshirt",
      "tshirt",
      "striped",
      "striped",
      "hoodie",
      "hoodie",
      "sweater",
      ...(seated ? [] : (["dungarees", "vest", ...(woman ? (["dress", "dress"] as const) : [])] as const)),
    ];
  const all: Clothes[] = woman
    ? ["tshirt", "striped", "shirt", "sweater", "sweater", "hoodie", "jacket", "blazer"]
    : ["tshirt", "tshirt", "polo", "polo", "shirt", "shirt", "sweater", "hoodie", "jacket", "blazer", "vest"];
  if (!seated) all.push("coat", ...(woman ? (["dress", "dress", "skirt", "skirt"] as const) : []));
  return age === "elder" ? all.filter((one) => one !== "hoodie" && one !== "tshirt") : all;
}

const inFront = ({ z }: Stitch) => z - 0.02;
const button = (colour: Color, y: number, r = 0.0036): Trim => ({ colour, inside: [inFront, (at) => r - hypot(at.x, at.y - y)] });
/** Rings round the trunk and the arms. */
const stripes = (colour: Color, sleeve: number, fine: boolean): Trim[] =>
  Array.from({ length: fine ? 7 : 4 }, (_, i) => {
    const from = 0.79 - i * (fine ? 0.043 : 0.08);
    const measure = ({ x, y, z }: Stitch) => (abs(x) > 0.112 && y > 0.6 ? 0.78 - cuff(x, y, z, min(sleeve, UPPER)) : y);
    return { colour, inside: [(at: Stitch) => from - measure(at), (at: Stitch) => measure(at) - from + (fine ? 0.02 : 0.037)] };
  });

/** Who gets dressed, and in what. */
export interface Dressing {
  clothes?: Clothes;
  colour?: string;
  seated?: boolean;
}

export function everyday(wardrobe: Wardrobe, model: Model, look: Dressing, paint: (point: number, into: Color) => number, random: Random) {
  const { bare, arm, down, figure } = model;
  const { age, woman } = figure.face;
  const child = age === "child";
  // what is too small to see from further away is left out there
  const fine = bare.count > 5000;
  const style = look.clothes ?? pick(choice(age, woman, look.seated ?? false), random);
  const colour = new Color(look.colour ?? pick(child ? BRIGHT : PLAIN, random));
  const second = new Color(pick(child ? BRIGHT : SHIRTS, random));
  const under = new Color(pick(SHIRTS, random));
  const denim = random() < 0.42 || style === "dungarees";
  const below = new Color(pick(denim ? DENIM : TROUSERS, random));
  const dark = colour.clone().multiplyScalar(0.55);
  const short = 0.085 + random() * 0.025;
  const summer = (style === "tshirt" || style === "striped" || style === "polo") && random() < (child ? 0.6 : 0.3);

  const open = OPEN.includes(style);
  const skirted = style === "dress" || style === "skirt" || style === "coat";
  const sleeve =
    {
      tshirt: short,
      striped: random() < 0.5 ? LONG : short,
      polo: 0.092,
      shirt: random() < 0.3 ? 0.19 : LONG,
      dress: random() < 0.5 ? 0.06 : 0.2,
      skirt: random() < 0.5 ? LONG : short,
      vest: 0.022,
      dungarees: short,
    }[style as string] ?? LONG;
  const tucked = style === "dress" || style === "skirt" || style === "dungarees" || ((style === "shirt" || style === "polo") && random() < 0.45);
  const hem = tucked
    ? 0.575
    : style === "coat"
      ? 0.47
      : style === "blazer"
        ? 0.462
        : style === "sweater" || style === "hoodie" || style === "vest"
          ? 0.505
          : 0.488;
  const fit = style === "sweater" || style === "hoodie" || style === "vest" ? 0.1 : woman ? 0.75 : child ? 0.3 : 0.45;
  const bulk = style === "hoodie" ? 0.0085 : style === "sweater" ? 0.0075 : 0.0048;
  const collared = style === "shirt" || style === "polo";

  const plain: Top = { colour, sleeve, hem, open: collared ? 0.004 : random() * 0.016, bulk, front: -1, fit };
  const band = (from: number, to: number, paintedIn: Color): Trim => ({
    colour: paintedIn,
    inside: [({ x, y }) => (abs(x) > 0.112 && y > 0.6 ? -1 : from - y), ({ y }) => y - to],
  });
  const cuffs = (paintedIn: Color, wide: number): Trim => ({ colour: paintedIn, inside: [({ x, y, z }) => cuff(x, y, z, sleeve) - (sleeve - wide)] });
  const trims: Trim[] = [];
  if (style === "striped")
    trims.push(
      ...stripes(
        second.getHSL({ h: 0, s: 0, l: 0 }).l > 0.5 === colour.getHSL({ h: 0, s: 0, l: 0 }).l > 0.5
          ? new Color(colour).lerp(new Color("#ffffff"), 0.75)
          : second,
        sleeve,
        fine,
      ),
    );
  if (style === "tshirt" && random() < (child ? 0.65 : 0.25))
    trims.push({
      colour: second,
      inside: [inFront, child && random() < 0.6 ? ({ x, y }) => 0.026 - hypot(x, y - 0.71) : ({ x, y }) => min(0.032 - abs(x), 0.013 - abs(y - 0.718))],
    });
  if (style === "sweater" || style === "hoodie") trims.push(band(hem + 0.022, 0, dark), cuffs(dark, 0.018));
  if (style === "hoodie")
    trims.push({
      colour: colour.clone().multiplyScalar(0.8),
      inside: [inFront, ({ x, y }) => min(0.05 - abs(x) - max(0, y - 0.56) * 0.5, 0.59 - y, y - 0.535)],
    });
  if (collared) {
    trims.push({ colour: colour.clone().multiplyScalar(0.88), inside: [inFront, ({ x }) => 0.0065 - abs(x), ({ y }) => y - (style === "polo" ? 0.755 : 0)] });
    for (let y = 0.8; y > (style === "polo" ? 0.76 : hem + 0.02); y -= 0.045)
      trims.push(button(colour.r + colour.g + colour.b > 1.6 ? new Color("#8d8a84") : new Color("#e8e5de"), y));
  }
  if (!fine && style !== "striped") trims.length = 0;
  const waist = tucked ? 0.592 : 0.515;

  if (open) {
    wardrobe.wear(
      bare,
      top(model, {
        colour: under,
        sleeve: 0.03,
        hem: 0.49,
        bulk: 0.004,
        open: style === "blazer" ? 0.004 : 0.01,
        front: -1,
        fit: fit + 0.2,
        trims: style === "blazer" && fine ? [0.8, 0.755, 0.71, 0.665].map((y) => button(new Color("#b9b5ac"), y, 0.003)) : [],
      }),
    );
    if (style === "vest") wardrobe.wear(bare, top(model, { ...plain, colour: under, sleeve: LONG, bulk: 0.005 }));
    const lapel: Trim = { colour: dark, inside: [({ z }) => z - 0.012, ({ x, y }) => 0.012 + max(0, y - 0.62) * 0.16 + 0.017 * step(0.64, 0.72, y) - abs(x)] };
    const edges =
      style === "blazer" || style === "coat"
        ? [lapel]
        : style === "vest"
          ? [0.78, 0.72, 0.66, 0.6, 0.54].map((y) => ({ colour: dark, inside: [(at: Stitch) => 0.0022 - abs(at.y - y)] }))
          : [band(hem + 0.02, 0, dark), cuffs(dark, 0.016)];
    wardrobe.wear(
      bare,
      top(model, {
        ...plain,
        open: style === "blazer" ? -0.004 : -0.01,
        bulk: style === "vest" ? 0.015 : style === "coat" ? 0.0125 : 0.0105,
        front: style === "blazer" ? 0.006 : 0.011,
        trims: fine ? edges : [],
      }),
    );
  } else wardrobe.wear(bare, top(model, { ...plain, trims }));
  if (collared || style === "blazer") collar(wardrobe, model, style === "blazer" ? under : style === "polo" ? dark : colour, 0.013, 0.02);
  if (style === "coat" || style === "blazer") collar(wardrobe, model, style === "coat" ? colour : dark, 0.012, 0.026, 0.007);
  if (style === "hoodie") hood(wardrobe, model, colour);

  if (style === "coat") skirt(wardrobe, model, colour, 0.606, 0.34 + random() * 0.05, 0.012, undefined, undefined, 0.0125, 0.3);
  const bareLegs = summer || ((style === "dress" || style === "skirt") && random() < 0.55);
  const knee = 0.3 + random() * 0.03;
  let legs = 0.05;
  if (style === "dress" || style === "skirt") {
    skirt(
      wardrobe,
      model,
      style === "dress" ? colour : below,
      0.605,
      (child ? 0.3 : 0.2) + random() * 0.11,
      0.012 + random() * 0.03,
      undefined,
      style === "dress" ? { colour: dark, to: 0.59 } : undefined,
      0.0065,
    );
    legs = bareLegs ? 0.5 : 0.045;
    const tights = new Color(pick(["#17181c", "#2a2c33", "#6b5148"], random));
    if (!bareLegs)
      wardrobe.wear(bare, {
        ...trousers(model, tights, 0.045, 0.5, 0),
        out: () => 0.0012,
        least: 0.0008,
        smooth: 0,
        rim: false,
        grain: (at) => [at.x * 30, at.y * 30, at.z * 30, 0],
      });
  } else {
    legs = summer ? knee : 0.05;
    const slim = woman && !summer && random() < 0.5;
    const wide = summer ? 0.05 : slim ? 0.022 : 0.029 + random() * 0.011;
    const belt = tucked && style !== "dungarees" ? [band(waist, waist - 0.017, new Color(pick(["#2a1c14", "#15130f", "#5a3c26"], random)))] : [];
    // a seam down the side, and turned-up ends on some jeans
    const seams: Trim[] =
      denim && fine ? [{ colour: below.clone().multiplyScalar(0.78), inside: [(at) => 0.0022 - abs(at.z - 0.004), (at) => abs(at.x) - 0.075] }] : [];
    if (denim && random() < 0.4 && fine) seams.push(band(legs + 0.028, 0, below.clone().lerp(new Color("#b9c6d3"), 0.45)));
    wardrobe.wear(bare, trousers(model, below, legs, waist, wide, [...seams, ...belt]));
  }
  if (style === "dungarees") bib(wardrobe, model, below);
  const shoe = new Color(pick(child || denim || summer ? TRAINERS : SHOES, random));
  addShoes(wardrobe, model, shoe, style === "coat" || (skirted && !bareLegs && random() < 0.5));
  const covered = (point: number) => {
    const [, y, z] = model.at(point);
    if (arm[point] > 0.5) return down[point] < sleeve - 0.03 || (style === "vest" && down[point] < LONG - 0.03);
    if (y > 0.51) return neck(0.034, y, z) > 0;
    return y < 0.034 || y > min(0.5, legs + 0.02);
  };
  wardrobe.skin(bare, covered, paint);
  if (!child && !look.seated && random() < 0.16) bag(wardrobe, model, new Color(pick(["#4a3222", "#1c1d21", "#7b6a4e", "#7f3b34"], random)));
  else if (!look.seated && random() < (child ? 0.35 : 0.12)) backpack(wardrobe, model, new Color(pick(BRIGHT, random)));
}

/** How far down the arm a place is, or something below every cuff where there is no arm. */
const cuff = (x: number, y: number, z: number, sleeve: number) => {
  if (abs(x) < 0.112 || y < 0.6) return -1;
  // the sleeve ends across the arm; near its end this is as good as the way along it
  const [ax, ay, az, long] = sleeve > UPPER ? [0.25 - 0.187, 0.641 - 0.7, 0.1 - 0.014, LOWER] : [0.187 - 0.099, 0.7 - 0.804, 0.014 - 0.009, UPPER];
  const from = sleeve > UPPER ? [0.187, 0.7, 0.014, UPPER] : [0.099, 0.804, 0.009, 0];
  return from[3] + ((abs(x) - from[0]) * ax + (y - from[1]) * ay + (z - from[2]) * az) / long;
};

const neckGirth = ({ bare, arm }: Model) =>
  girth(bare, (point) => arm[point] < 0.05 && abs(bare.position[point * 3]) < 0.041 && bare.position[point * 3 + 1] > 0.8);
/** The neck leans forward, so what goes round it is lower in front. */
const tilt = (z: number) => -0.415 * (z - 0.01);

/** A collar that stands up at the neck and falls over. */
function collar(wardrobe: Wardrobe, model: Model, colour: Color, high: number, fall: number, off = 0.002) {
  const ring = neckGirth(model)(0.86);
  const columns = model.bare.count > 5000 ? 41 : 17;
  const weights = [
    [bone("spine01"), 0.7],
    [bone("neck01"), 0.3],
  ] as const;
  // up on the inside, over, and down on the outside
  const rows = [
    [-0.006, 0, 0],
    [high * 0.8, 0.001, 0],
    [high, 0.003, 0.2],
    [high * 0.7, 0.0062, 0.5],
    [high - fall, 0.0125, 1],
    [high - fall - 0.001, 0.0105, 1],
  ] as const;
  wardrobe.sheet(rows.length, columns, false, (row, column, into) => {
    const across = (column / (columns - 1) - 0.5) * 2;
    const [up, out, over] = rows[row];
    // the points of the collar go further down
    const point = over * 0.013 * step(0.78, 1, abs(across));
    const turn = PI + across * (PI - 0.16 - 0.2 * over);
    const [x, z] = around(ring, turn, off + out + (over ? 0.004 * step(0.5, 0, abs(across)) : 0), 2);
    into.copy(colour).multiplyScalar(row < 2 ? 0.75 : 1);
    return { x, y: 0.845 + tilt(z) + up - point, z, weights };
  });
}

/** The hood of a hoodie, lying on the back. */
function hood(wardrobe: Wardrobe, model: Model, colour: Color) {
  const ring = neckGirth(model)(0.86);
  const [columns, round] = model.bare.count > 5000 ? [37, 12] : [15, 6];
  const weights = [
    [bone("spine01"), 0.85],
    [bone("neck01"), 0.15],
  ] as const;
  wardrobe.sheet(columns, round, true, (row, column, into) => {
    const across = (row / (columns - 1) - 0.5) * 2;
    const turn = PI + across * (PI - 0.05);
    const behind = step(0.75, 0.1, abs(across));
    const r = 0.0085 + 0.0115 * behind;
    const [cx, cz] = around(ring, turn, 0.006 + r, 2);
    const angle = (column / round) * 2 * PI;
    const [dx, dz] = [sin(turn), cos(turn)];
    into.copy(colour).multiplyScalar(0.92);
    return {
      x: cx + dx * r * cos(angle),
      y: 0.848 + tilt(cz) - 0.017 * behind + r * sin(angle) * (1 + 0.9 * behind),
      z: cz + dz * r * cos(angle),
      weights,
      grain: [turn * 5, angle * 1.6, 0, 0.55],
    };
  });
}

/** The front of a pair of dungarees, with its straps. */
function bib(wardrobe: Wardrobe, model: Model, colour: Color) {
  const { arm, head } = model;
  const covers = (point: number) => {
    const [x, y, z] = model.at(point);
    if (arm[point] > 0.4 || head[point] > 0.5) return -1;
    const strap = min(0.0095 - abs(abs(x) - 0.046), y - 0.6);
    const panel = z > 0.012 ? min(0.054 - abs(x), 0.752 - y) : min(0.05 - abs(x), 0.66 - y);
    return min(max(strap, panel), y - 0.575);
  };
  wardrobe.wear(model.bare, {
    covers,
    out: () => 0.0105,
    least: 0.009,
    smooth: model.bare.count > 5000 ? 10 : 1,
    rim: true,
    paint: (at, into) => cloth(colour, at, into, 0.04),
    trims: [
      { colour: new Color("#d2c49a"), inside: [inFront, ({ x, y }) => 0.005 - hypot(abs(x) - 0.045, y - 0.742)] },
      { colour: colour.clone().multiplyScalar(0.8), inside: [inFront, ({ x, y }) => min(0.026 - abs(x), 0.712 - y, y - 0.665)] },
    ],
  });
}

/** A bag at the hip, on a strap across the body. */
function bag(wardrobe: Wardrobe, model: Model, colour: Color) {
  const size = girth(model.bare, (point) => model.arm[point] < 0.4);
  const upper = [[bone("spine03"), 1]] as const;
  const hip = [[bone("root"), 1]] as const;
  const strap = (front: boolean) =>
    wardrobe.sheet(
      15,
      2,
      false,
      (row, column, into) => {
        const part = row / 14;
        const y = 0.838 - 0.29 * part;
        const x = -0.052 + 0.152 * part ** 0.85;
        const here = size(max(0.6, min(0.8, y)));
        const deep = front ? here.front : here.back;
        const bend = Math.sqrt(max(0, 1 - (x / (here.wide + 0.02)) ** 2));
        into.copy(colour).multiplyScalar(0.8);
        const middle = (here.front + here.back) / 2;
        const way = front ? 1 : -1;
        return {
          x: x + (column - 0.5) * 0.011,
          y: y + (column - 0.5) * 0.007,
          z: middle + (deep - middle) * bend + way * 0.0155,
          weights: part > 0.75 ? hip : upper,
        };
      },
      LEATHER_KIND,
    );
  strap(true);
  strap(false);
  box(wardrobe, colour, [size(0.52).wide + 0.026, 0.5, 0.012], [0.015, 0.042, 0.05], hip);
}

function backpack(wardrobe: Wardrobe, model: Model, colour: Color) {
  const size = girth(model.bare, (point) => model.arm[point] < 0.4);
  const weights = [[bone("spine03"), 1]] as const;
  box(wardrobe, colour, [0, 0.7, size(0.72).back - 0.036], [0.062, 0.088, 0.03], weights);
  box(wardrobe, colour.clone().multiplyScalar(0.8), [0, 0.668, size(0.72).back - 0.066], [0.045, 0.04, 0.012], weights);
  for (const side of [1, -1]) {
    wardrobe.sheet(17, 2, false, (row, column, into) => {
      const part = row / 16;
      const turn = PI * part;
      const y = part < 0.5 ? 0.76 + 0.073 * sin(turn) : 0.65 + 0.183 * sin(turn);
      const here = size(max(0.62, min(0.8, y)));
      into.copy(colour).multiplyScalar(0.45);
      const middle = (here.front + here.back) / 2;
      return {
        x: side * (0.052 + (column - 0.5) * 0.014 + 0.036 * step(0.6, 1, part)),
        y: y + 0.008,
        z: middle - (part < 0.5 ? middle - here.back : here.front - middle) * cos(turn) * (0.92 - 0.75 * step(0.8, 1, part)) - cos(turn) * 0.018,
        weights,
      };
    });
  }
}

/** A soft box. */
function box(
  wardrobe: Wardrobe,
  colour: Color,
  [x, y, z]: readonly [number, number, number],
  [wide, high, deep]: readonly [number, number, number],
  weights: readonly (readonly [number, number])[],
) {
  const round = (value: number) => Math.sign(value) * abs(value) ** 0.35;
  wardrobe.sheet(9, 16, true, (row, column, into) => {
    const [down, turn] = [(row / 8) * PI, (column / 16) * 2 * PI];
    into.copy(colour).multiplyScalar(0.9 + 0.1 * cos(down));
    return {
      x: x + wide * round(sin(turn)) * round(sin(down)),
      y: y + high * round(cos(down)),
      z: z + deep * round(cos(turn)) * round(sin(down)),
      weights,
      grain: [turn * 6, down * 6, 0, 0.3],
    };
  });
}
