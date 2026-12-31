import { Color } from "three";
import type { Model } from "./cloth.ts";
import { eyeOf, type Face, shapeFace } from "./faces.ts";
import { bone, bump, step } from "./measure.ts";
import { pick, type Random } from "./random.ts";
import { BONES, FACE_BONES, type FaceBoneName } from "./rig.ts";
import type { Wardrobe } from "./shell.ts";
import { HAIR_KIND, LEATHER_KIND, SKIN_KIND } from "./surface.ts";

const { min, max, abs, sin, cos, hypot, exp, PI } = Math;
const IRIS = ["#2a1a10", "#3a2414", "#4a3018", "#5b3a1c", "#4c6650", "#4f6f8c", "#6a7f8a"] as const;
const faceBone = (name: FaceBoneName) => BONES.length + FACE_BONES.indexOf(name);
const SKULL = [[bone("head"), 1]] as const;

/** How far forward the face comes at a place round the brows, from the points around it. */
function onFace({ bare }: Model): (x: number, y: number) => number {
  const front: [number, number, number][] = [];
  for (let point = 0; point < bare.count; point++) {
    const [x, y, z] = bare.position.subarray(point * 3, point * 3 + 3);
    if (y > 0.92 && y < 0.97 && z > 0.05 && bare.normal[point * 3 + 2] > 0.2) front.push([x, y, z]);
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

/** Eyes that can turn, lids that can close, and brows. */
export function addFace(wardrobe: Wardrobe, model: Model, hair: Color, skin: Color, random: Random) {
  const { face } = model.figure;
  const { woman, age } = face;
  const dark = skin.r + skin.g + skin.b < 0.75;
  const iris = new Color(dark ? pick(IRIS.slice(0, 3), random) : pick(IRIS, random));
  const [white, black] = [new Color("#dcd7d0"), new Color("#070606")];
  const pink = white.clone().lerp(new Color("#c98a7c"), 0.35);
  const rings = [
    [0, black],
    [0.2, black],
    [0.215, iris.clone().multiplyScalar(0.8)],
    [0.36, iris.clone().multiplyScalar(1.7)],
    [0.48, iris.clone().multiplyScalar(1.1)],
    [0.52, iris.clone().multiplyScalar(0.3)],
    [0.57, white],
    [0.85, white],
    [1.15, pink],
    [1.9, pink],
  ].map(([angle, colour]) => ({ angle: angle as number, colour: colour as Color }));
  const depth = onFace(model);
  const {
    at: [ex, ey, ez],
    size,
  } = eyeOf(face);
  const lid = skin.clone().lerp(new Color("#7a3226"), 0.16).multiplyScalar(0.86);
  const lash = new Color("#0d0908");
  const lids = [[faceBone("lids"), 1]] as const;
  const brow = age === "elder" ? hair.clone().lerp(new Color("#4a4643"), 0.3) : hair.clone().lerp(new Color("#1a120e"), 0.45);
  const thick = (woman ? 0.0017 : age === "child" ? 0.0019 : 0.0029) * (1 - 0.18 * face.brow);
  for (const side of [1, -1]) {
    wardrobe.ball(side * ex, ey, ez, size, rings, [[faceBone(side > 0 ? "eye.L" : "eye.R"), 1]]);
    // The upper lid is a shell round the eyeball. Most of it is out of sight behind the brow until it comes down.
    const rows = 9;
    wardrobe.sheet(
      rows,
      15,
      false,
      (row, column, into) => {
        const turn = (column / 14 - 0.5) * 2.5;
        const lashes = row < 2;
        // the edge of the lid goes up in the middle
        const up = 0.33 - 0.12 * (turn / 1.25) ** 2 + (row < 1 ? -0.05 : (row - 1) * 0.19);
        const r = size * (lashes ? 1.075 : 1.055);
        into.copy(lashes ? lash : lid);
        const out = row === 0 ? r * (woman ? 1.13 : 1.05) : r;
        return {
          x: side * ex + out * sin(turn) * cos(up),
          y: ey + out * sin(up),
          z: ez + out * cos(turn) * cos(up),
          weights: lids,
          grain: [column / 14, row / 8, 0, 0.2],
        };
      },
      SKIN_KIND,
    );
    const [rowsOfBrow, along] = [5, 17];
    wardrobe.sheet(
      rowsOfBrow,
      along,
      false,
      (row, column, into) => {
        const part = column / (along - 1);
        const across = row / (rowsOfBrow - 1);
        const wide = thick * (1.15 - 0.75 * part ** 2);
        const [x, y] = shapeFace(
          face,
          side * (0.0085 + 0.0245 * part),
          0.9392 + 0.0042 * sin(PI * min(1, part * 0.8 + 0.06)) - 0.0012 * part + (0.5 - across) * 2 * wide + 0.0011 * face.brow,
          0.082,
        );
        into.copy(brow);
        const edge = max(abs(across - 0.5) * 2, step(0.75, 1, part), step(0.14, 0, part));
        return {
          x,
          y,
          z: depth(x, y) + 0.0009 * sin(PI * across) + 0.0002,
          weights: SKULL,
          grain: [part * 34 + across * 6, across * 2, side, 0.2 + 0.6 * edge ** 2],
        };
      },
      HAIR_KIND,
    );
  }
  // the dark behind the lips and the teeth, for when the mouth opens
  wardrobe.sheet(
    2,
    5,
    false,
    (row, column, into) => {
      const across = (column / 4 - 0.5) * 2;
      into.set("#1c0807");
      const [x, y, z] = shapeFace(face, across * 0.01, 0.8955 - row * 0.022, 0.0835 - 0.006 * across ** 2);
      return { x, y, z: z - 0.009, weights: SKULL, grain: [0, 0, 0, 0] };
    },
    SKIN_KIND,
  );
  wardrobe.sheet(
    2,
    9,
    false,
    (row, column, into) => {
      const across = (column / 8 - 0.5) * 2;
      into.set("#cfc8ba");
      const [x, y, z] = shapeFace(face, across * 0.008, 0.8898 - row * 0.0034, 0.0835 - 0.0055 * across ** 2);
      return { x, y, z: z - 0.0034, weights: SKULL, grain: [0, 0, 0, 1] };
    },
    SKIN_KIND,
  );
}

/** Eyes and brows for somebody further away: a few dark triangles, so that nobody has an empty face. */
export function hintFace(wardrobe: Wardrobe, model: Model, hair: Color) {
  const { face } = model.figure;
  const [eye, brow] = [new Color("#1d1512"), hair.clone().multiplyScalar(0.6)];
  for (const side of [1, -1]) {
    for (const [colour, y, high] of [
      [eye, 0.9272, 0.0034],
      [brow, 0.9405, 0.0016],
    ] as const) {
      wardrobe.sheet(
        2,
        4,
        false,
        (row, column, into) => {
          const across = column / 3;
          into.copy(colour);
          const [x, py, z] = shapeFace(
            face,
            side * (0.0125 + 0.0145 * across),
            y + (row ? -1 : 1) * high * (column % 3 ? 1 : 0.35),
            0.0815 - 0.007 * across ** 2,
          );
          return { x, y: py, z: z + 0.0035, weights: SKULL, grain: [0, 0, 0, 0] };
        },
        SKIN_KIND,
      );
    }
  }
}

/** Skin is warmer where the blood is near: cheeks, nose, ears, knuckles, knees and elbows. The lips have a colour of their own, and the years leave lines. */
export function paintSkin(model: Model, skin: Color) {
  const { woman, age, cheeks: full }: Face = model.figure.face;
  const warm = skin.clone().lerp(new Color("#b8382c"), 0.55);
  const made = woman && age !== "child";
  const mouth = skin.clone().lerp(new Color(made ? "#9c2a34" : "#94453c"), made ? 0.5 : 0.36);
  const inner = new Color("#2a0d0c");
  const shade = skin.clone().multiplyScalar(0.62);
  const old = age === "elder" ? 1 : 0;
  return (point: number, into: Color): number => {
    const [x, y, z] = model.before(point);
    into.copy(skin);
    if (model.head[point] < 0.5) return 0;
    const wide = abs(x);
    const cheeks = z > 0.045 ? bump(wide, 0.031, 0.014) * bump(y, 0.907, 0.013) : 0;
    const nose = z > 0.092 ? bump(x, 0, 0.011) * bump(y, 0.908, 0.008) : 0;
    into.lerp(warm, (0.26 + 0.1 * full + (age === "child" ? 0.05 : 0)) * cheeks + 0.24 * nose + (wide > 0.047 ? 0.22 : 0));
    let moist = 0.1 * nose;
    if (z > 0.07) {
      const lips = step(1.12, 0.9, hypot(x / 0.0138, (y - 0.8863) / (0.0063 * (1 - 0.35 * abs(x / 0.0135)))));
      into.lerp(mouth, lips);
      moist = max(moist, 0.75 * lips);
      // the inside of the mouth is dark
      if (model.bare.normal[point * 3 + 2] < 0.1 && wide < 0.017 && abs(y - 0.8863) < 0.012) into.lerp(inner, 0.92);
      // the line between the lips, and the corners
      into.lerp(inner, 0.6 * bump(y, 0.8862, 0.0007) * step(0.0155, 0.012, wide));
      // the groove from the nose to the mouth
      const groove = bump(wide, 0.0135 + (0.9035 - y) * 0.42, 0.0022) * step(0.884, 0.89, y) * step(0.909, 0.903, y);
      into.lerp(shade, groove * (0.12 + 0.35 * old));
    }
    if (z > 0.05) {
      // the lids and the hollow under the brow
      into.lerp(shade, (0.3 + 0.08 * old) * bump(wide, 0.0195, 0.0105) * bump(y, 0.9292, 0.0062));
      into.lerp(shade, (0.1 + 0.28 * old) * bump(wide, 0.0205, 0.008) * bump(y, 0.9185, 0.0022));
      if (old) into.lerp(shade, 0.22 * step(0.05, 0.03, wide) * max(bump(y, 0.9515, 0.0012), bump(y, 0.9575, 0.0012)));
    }
    if (z < 0.05 && !model.arm[point]) into.lerp(shade, 0.3 * bump(y, 0.862, 0.01) * step(0, 0.03, z));
    // under the chin
    into.lerp(shade, 0.22 * step(0.868, 0.86, y) * step(0.045, 0.06, z));
    return moist;
  };
}

/** Glasses: two rims, a bridge and the sides that go to the ears. */
export function addGlasses(wardrobe: Wardrobe, model: Model, colour: Color) {
  const {
    at: [ex, ey, ez],
    size,
  } = eyeOf(model.figure.face);
  const z = ez + size + 0.006;
  const rim = (points: readonly (readonly [number, number, number])[], thick: number) => {
    wardrobe.sheet(
      points.length,
      5,
      true,
      (row, column, into) => {
        const [from, to] = [points[max(0, row - 1)], points[min(points.length - 1, row + 1)]];
        const way = to.map((value, axis) => value - from[axis]);
        const long = hypot(...way) || 1;
        const turn = (column / 5) * 2 * PI;
        into.copy(colour);
        // across the wire, in the plane of the lens and out of it
        const flat = [-way[1] / long, way[0] / long, 0];
        const upright = abs(way[2]) / long > 0.8;
        const [px, py, pz] = points[row];
        return {
          x: px + thick * (upright ? cos(turn) : flat[0] * cos(turn)),
          y: py + thick * (upright ? sin(turn) : flat[1] * cos(turn)),
          z: pz + (upright ? 0 : thick * sin(turn)),
          weights: SKULL,
        };
      },
      LEATHER_KIND,
    );
  };
  for (const side of [1, -1]) {
    rim(
      Array.from({ length: 25 }, (_, i) => {
        const turn = (i / 24) * 2 * PI;
        const [c, s] = [cos(turn), sin(turn)];
        return [
          side * ex + 0.0148 * Math.sign(c) * abs(c) ** 0.8,
          ey - 0.0005 + 0.0112 * Math.sign(s) * abs(s) ** 0.8,
          z - 0.09 * abs(c) * (c * side > 0 ? 0.02 : 0),
        ] as const;
      }),
      0.0009,
    );
    rim(
      [
        [side * (ex + 0.0145), ey + 0.003, z],
        [side * (ex + 0.0195), ey + 0.0035, z - 0.004],
        [side * 0.0505, ey + 0.004, 0.045],
        [side * 0.0535, ey + 0.002, 0.02],
      ],
      0.0009,
    );
  }
  rim(
    [
      [ex - 0.0145, ey + 0.002, z],
      [0, ey + 0.0042, z + 0.001],
      [-ex + 0.0145, ey + 0.002, z],
    ],
    0.0008,
  );
}
