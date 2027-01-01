import type * as THREE from "three";
import { at, type Bit, block, hoop, orb, type P3, rod, stiff } from "./build.ts";
import type { Metals } from "./metal.ts";
import { ball, carve, chain, type Dist, egg, either, limb, net } from "./shape.ts";

/**
 * The attendant: a machine in the shape of a person, tall and narrow. There is no face, only dark glass under a pale
 * cowl, with a row of small lights that turns towards whatever it looks at.
 * One is 1.96 m tall in this drawing, stands at the origin and looks towards +z.
 */
export interface Body {
  torso: THREE.Group;
  head: THREE.Group;
  hip: THREE.Group;
  thigh: THREE.Group;
  shin: THREE.Group;
  foot: THREE.Group;
  upper: THREE.Group;
  fore: THREE.Group;
  hand: THREE.Group;
}
/** Thigh, shin, upper arm and forearm, in metres. */
export const THIGH = 0.47,
  SHIN = 0.46,
  UPPER = 0.3,
  FORE = 0.28;
/** The colour of its lights. */
export const BLUE = "#8fe0ff";

const sym =
  (f: Dist): Dist =>
  (x, y, z) =>
    f(Math.abs(x), y, z);
const chestCore = either(
  0.05,
  egg([0, 0.505, -0.004], [0.138, 0.088, 0.086]),
  egg([0, 0.4, 0.012], [0.108, 0.125, 0.078]),
  sym(limb([0.08, 0.548, -0.004], [0.158, 0.55, -0.004], 0.046, 0.04)),
);
// room for the shoulders, the neck and the waist
const armpit = sym(ball([0.225, 0.545, 0], 0.064)),
  collar = limb([0, 0.6, -0.004], [0, 0.72, -0.004], 0.052),
  waist = egg([0, 0.262, 0.02], [0.098, 0.075, 0.11]);
const chest: Dist = (x, y, z) => carve(carve(carve(chestCore(x, y, z), armpit(x, y, z), 0.012), collar(x, y, z), 0.012), waist(x, y, z), 0.02);
const cowlCore = either(
    0.04,
    egg([0, 0.098, -0.022], [0.076, 0.112, 0.1]),
    egg([0, 0.04, 0.022], [0.052, 0.062, 0.066]),
    egg([0, 0.15, -0.07], [0.05, 0.06, 0.072]),
  ),
  opening = egg([0, 0.078, 0.118], [0.056, 0.088, 0.074]);
const cowl: Dist = (x, y, z) => carve(cowlCore(x, y, z), opening(x, y, z), 0.01);
const face = either(0.02, egg([0, 0.092, -0.012], [0.068, 0.1, 0.082]), egg([0, 0.05, 0.012], [0.046, 0.06, 0.062]));
/** A cover for a limb, open down the back, where the rods show. */
const cover = (points: readonly (readonly [number, number, number, number])[], k: number, narrow: number, y0: number, y1: number, w: number): Dist => {
  const whole = chain(points, k);
  return (x, y, z) => carve(whole(x * narrow, y, z), Math.max(Math.abs(x) - w, z + 0.012, y0 - y, y - y1), 0.008);
};
const thigh = cover(
  [
    [0, 0.085, 0.004, 0.05],
    [0, 0.19, 0.012, 0.055],
    [0, 0.3, 0.006, 0.046],
    [0, 0.395, 0.002, 0.036],
  ],
  0.012,
  1.12,
  0.12,
  0.37,
  0.015,
);
const shin = cover(
  [
    [0, 0.075, 0.01, 0.038],
    [0, 0.16, -0.008, 0.044],
    [0, 0.28, 0, 0.031],
    [0, 0.385, 0.004, 0.024],
  ],
  0.012,
  1.1,
  0.1,
  0.34,
  0.011,
);
const upper = cover(
  [
    [0, 0.055, 0, 0.036],
    [0, 0.13, 0.004, 0.036],
    [0, 0.235, 0, 0.026],
  ],
  0.01,
  1,
  0.08,
  0.22,
  0.009,
);
const fore = cover(
  [
    [0, 0.045, 0, 0.028],
    [0, 0.1, 0.002, 0.031],
    [0, 0.235, 0, 0.019],
  ],
  0.01,
  1,
  0.07,
  0.21,
  0.007,
);
const shoe = either(0.03, egg([0, -0.03, 0.055], [0.038, 0.03, 0.085]), egg([0, -0.018, -0.02], [0.032, 0.036, 0.042]));
const foot: Dist = (x, y, z) => Math.max(shoe(x, y, z), -0.05 - y);
const pelvisCore = either(0.04, egg([0, 0.02, 0.004], [0.088, 0.055, 0.07]), egg([0, -0.03, 0.012], [0.046, 0.055, 0.055])),
  socket = sym(ball([0.112, -0.01, 0], 0.062));
const pelvis: Dist = (x, y, z) => carve(pelvisCore(x, y, z), socket(x, y, z), 0.01);

const covers = async () => {
  const one = (f: Dist, a: P3, b: P3, s: number) => net(f, a, b, s, { crease: 3 });
  const along = (f: Dist, r: number, l: number) => one(f, [-r, 0, -r], [r, l, r], 0.011);
  return {
    chest: await one(chest, [-0.21, 0.25, -0.12], [0.21, 0.62, 0.12], 0.0125),
    cowl: await one(cowl, [-0.1, -0.04, -0.17], [0.1, 0.23, 0.12], 0.0085),
    face: await one(face, [-0.09, -0.03, -0.12], [0.09, 0.21, 0.1], 0.012),
    thigh: await along(thigh, 0.085, 0.46),
    shin: await along(shin, 0.072, 0.43),
    upper: await along(upper, 0.056, 0.29),
    fore: await along(fore, 0.05, 0.28),
    foot: await one(foot, [-0.05, -0.064, -0.075], [0.05, 0.03, 0.15], 0.0095),
    pelvis: await one(pelvis, [-0.12, -0.1, -0.09], [0.12, 0.1, 0.09], 0.0105),
  };
};
let shared: ReturnType<typeof covers> | null = null;

/** The parts of an attendant in these metals. The smooth covers are worked out once and kept. */
export async function bodyParts(metals: Metals): Promise<Body> {
  shared ??= covers();
  const c = await shared,
    { shell, dark, steel, copper, lens, rubber } = metals,
    light = metals.light(1.6, BLUE);
  const torso: Bit[] = [
    [c.chest, shell],
    [at(rod(0.034, 0.04, 0.32), 0, 0.03, -0.02), dark],
    [at(rod(0.028, 0.024, 0.2, 18), 0, 0.56, -0.006), dark],
    [at(hoop(0.055, 0.0035, 36), 0, 0.59, -0.004, Math.PI / 2), copper],
    [at(block(0.03, 0.3, 0.022, 0.008), 0, 0.38, -0.084), copper],
    [at(orb(0.0055, 2.6, 1, 0.6), 0.062, 0.515, 0.076), light],
  ];
  for (let i = 0; i < 9; i++)
    torso.push([at(hoop(0.046 - Math.abs(i - 4) * 0.0012, 0.0058, 26), 0, 0.055 + i * 0.025, -0.018, Math.PI / 2), i % 3 === 1 ? copper : dark]);
  for (let i = 0; i < 6; i++) torso.push([at(hoop(0.027, 0.0036, 22), 0, 0.61 + i * 0.02, -0.006, Math.PI / 2), i % 2 ? steel : dark]);
  for (const s of [-1, 1])
    torso.push(
      [at(orb(0.043, 1, 1, 1, 26), s * 0.206, 0.54, 0), dark],
      [at(hoop(0.0435, 0.0028, 32), s * 0.206, 0.54, 0, 0, Math.PI / 2 + s * 0.5), copper],
      [at(rod(0.0075, 0.0075, 0.26, 10), s * 0.052, 0.05, 0.026, -0.04, 0, s * -0.13), steel],
      [at(rod(0.011, 0.011, 0.13, 12), s * 0.054, 0.055, 0.026, -0.04, 0, s * -0.13), dark],
    );
  const head: Bit[] = [
    [c.cowl, shell],
    [c.face, lens],
    [at(rod(0.024, 0.026, 0.06, 18), 0, -0.045, -0.006), dark],
  ];
  for (let i = -2; i <= 2; i++)
    head.push([at(orb(i ? 0.0034 : 0.0062, i ? 1.5 : 1, 1, 0.5), Math.sin(i * 0.28) * 0.0655, 0.1, -0.012 + Math.cos(i * 0.28) * 0.0805), light]);
  const bone = (shape: THREE.BufferGeometry, len: number, r: number): Bit[] => [
    [orb(r, 1, 1, 1, 22), dark],
    [rod(r * 0.42, r * 0.38, len, 14), steel],
    [at(rod(r * 0.2, r * 0.2, len * 0.6, 8), 0, len * 0.22, -r * 0.72), copper],
    [at(hoop(r, r * 0.06, 26), 0, 0, 0, 0, Math.PI / 2), copper],
    [shape, shell],
  ];
  const hand: Bit[] = [
    [orb(0.017), dark],
    [at(orb(1, 0.025, 0.04, 0.012, 20), 0, 0.04, 0), shell],
  ];
  [0.04, 0.048, 0.046, 0.036].forEach((l, i) => {
    const x = -0.021 + i * 0.014;
    hand.push(
      [at(rod(0.0052, 0.0046, l, 8), x, 0.072, 0, 0.1), steel],
      [at(orb(0.0052, 1, 1, 1, 8), x, 0.072 + l, 0.004), dark],
      [at(rod(0.0046, 0.0032, l * 0.85, 8), x, 0.072 + l, 0.1 * l, 0.34), dark],
    );
  });
  hand.push([at(rod(0.0058, 0.0042, 0.046, 8), 0.022, 0.03, 0.006, 0.4, 0, -0.75), steel]);
  return {
    torso: stiff(torso),
    head: stiff(head),
    hip: stiff([
      [c.pelvis, shell],
      [at(rod(0.036, 0.036, 0.22, 22), 0.11, -0.01, 0, 0, 0, Math.PI / 2), dark],
    ]),
    thigh: stiff(bone(c.thigh, THIGH, 0.046)),
    shin: stiff(bone(c.shin, SHIN, 0.038)),
    foot: stiff([
      [c.foot, shell],
      [at(block(0.062, 0.012, 0.18, 0.005), 0, -0.057, 0.034), rubber],
      [at(orb(0.024), 0, 0, -0.004), dark],
    ]),
    upper: stiff(bone(c.upper, UPPER, 0.028)),
    fore: stiff(bone(c.fore, FORE, 0.024)),
    hand: stiff(hand),
  };
}
