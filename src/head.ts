import { Color } from "three";
import { bone, bump, curve, type Model, step } from "./cloth.ts";
import { pick, type Random } from "./random.ts";
import { around, girth, type Wardrobe } from "./shell.ts";

const { min, max, abs, sin, cos, hypot, exp, PI } = Math;
const IRIS = ["#2a1a10", "#3a2414", "#4a3018", "#3f5a4a", "#48637a"] as const;

export const HAIRCUTS = ["short", "cropped", "bob", "long", "ponytail", "bun"] as const;
export type Haircut = (typeof HAIRCUTS)[number];

export function addHair(wardrobe: Wardrobe, model: Model, cut: Haircut, colour: Color) {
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
    const end = cut === "bob" ? 0.868 : 0.79;
    const [rows, columns] = bare.count > 5000 ? [16, 41] : [9, 21];
    wardrobe.sheet(rows, columns, false, (row, column, into) => {
      const down = row / (rows - 1);
      const y = 0.966 + (end - 0.966) * down;
      const turn = PI + (column / (columns - 1) - 0.5) * 2 * (2.02 - 0.32 * step(0.2, 1, down));
      const [x, z] = around(size(max(0.93, y)), turn, 0.004 + 0.0095 * step(0, 0.3, down) - 0.008 * step(0.9, 0.84, y) + 0.0014 * sin(turn * 37), 2.1);
      strand(turn, y, into);
      const loose = step(0.87, 0.78, y) * 0.75;
      const back = step(0.89, 0.82, y) * 0.03 * max(0, -cos(turn));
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

export function addFace(wardrobe: Wardrobe, model: Model, hair: Color, skin: Color, random: Random, woman: boolean) {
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
export function paintSkin(model: Model, skin: Color, woman: boolean) {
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
