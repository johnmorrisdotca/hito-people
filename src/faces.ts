import type { Random } from "./random.ts";

const { min, max, abs, exp, hypot, sign } = Math;
const step = (from: number, to: number, value: number) => {
  const part = max(0, min(1, (value - from) / (to - from)));
  return part * part * (3 - 2 * part);
};
const bump = (value: number, middle: number, wide: number) => exp(-(((value - middle) / wide) ** 2));

/** How old somebody looks. */
export const AGES = ["child", "adult", "elder"] as const;
export type Age = (typeof AGES)[number];

/** Where the mesh has its eyes, for the figure's own left. */
const EYE = [0.0195, 0.9275, 0.0752] as const;
const EYE_SIZE = 0.0084;

/** One person's face: how far each part is from the middling face, around 0. */
export interface Face {
  age: Age;
  woman: boolean;
  wide: number;
  jaw: number;
  chin: number;
  cheeks: number;
  nose: number;
  noseWide: number;
  bridge: number;
  lips: number;
  mouth: number;
  eyes: number;
  apart: number;
  slant: number;
  brow: number;
  ears: number;
  /** How much they smile when nothing happens, from about -0.2 to 1. */
  smile: number;
  /** How far the lids are open when at ease, around 1. */
  awake: number;
}

/** Nobody has the same face. */
export function someFace(age: Age, woman: boolean, random: Random): Face {
  // most are near the middle, a few are not
  const some = () => random() + random() - 1;
  return {
    age, woman, wide: some(), jaw: some() + (woman ? -0.7 : 0.6), chin: some() + (woman ? -0.3 : 0.35), cheeks: some(), nose: some(), noseWide: some(), bridge: some(), lips: some() + (woman ? 0.45 : -0.1),
    mouth: some(), eyes: some() + (woman ? 0.45 : 0), apart: some(), slant: some(), brow: some() + (woman ? 0.3 : -0.4), ears: some(), smile: max(-0.15, 0.3 + 0.5 * some()), awake: 1 + 0.12 * some() - (age === "elder" ? 0.1 : 0),
  };
}

/** Moves one place of the middling head to where this person has it. */
export function shapeFace(face: Face, x: number, y: number, z: number): [x: number, y: number, z: number] {
  const { age } = face;
  const child = age === "child" ? 1 : 0;
  const old = age === "elder" ? 1 : 0;
  // nothing below the neck moves
  const head = step(0.838, 0.866, y);
  if (!head) return [x, y, z];
  const side = sign(x);
  const front = step(0.02, 0.07, z);
  let [px, py, pz] = [abs(x), y, z];
  const low = step(0.915, 0.868, y);

  px *= 1 + head * (0.045 * face.wide + 0.02 * child);
  // the jaw, broad or narrow, and rounder on a child
  px *= 1 + low * front * (0.085 * face.jaw - 0.05 * child) * step(0.012, 0.03, abs(x));
  px += 0.0024 * face.jaw * bump(y, 0.876, 0.012) * bump(abs(x), 0.032, 0.012);
  // the chin
  const chin = bump(abs(x), 0, 0.02) * bump(y, 0.868, 0.013) * step(0.05, 0.08, z);
  py -= 0.0048 * face.chin * chin;
  pz += chin * (0.0034 * face.chin - 0.0035 * child);
  // cheeks: full on a child, hollow with age
  const cheek = bump(abs(x), 0.034, 0.014) * bump(y, 0.9 + 0.006 * child, 0.015) * front;
  const full = 0.0017 * face.cheeks + 0.0018 * child - 0.0014 * old;
  px += cheek * full;
  pz += cheek * full;
  const bone = bump(abs(x), 0.036, 0.009) * bump(y, 0.916, 0.008) * front;
  px += bone * 0.0009 * (face.woman ? 1 : 0.4);
  pz += bone * 0.0009 * (face.woman ? 1 : 0.6);
  // the nose
  const nose = bump(abs(x), 0, 0.0115) * step(0.082, 0.094, z);
  const tip = nose * bump(y, 0.907, 0.0085);
  pz += tip * (0.0042 * face.nose - 0.0052 * child + 0.0012 * old);
  py += tip * (0.0022 * face.nose + 0.0018 * child - 0.0014 * old);
  pz += nose * bump(y, 0.922, 0.008) * (0.003 * face.bridge - 0.0024 * child);
  px *= 1 + bump(y, 0.9055, 0.007) * bump(abs(x), 0.0075, 0.007) * step(0.075, 0.086, z) * (0.22 * face.noseWide - 0.12 * child - (face.woman ? 0.06 : 0));
  // the mouth
  const mouth = bump(y, 0.8863, 0.0085) * step(0.074, 0.084, z);
  px *= 1 + mouth * bump(abs(x), 0.011, 0.01) * (0.11 * face.mouth - 0.12 * child - (face.woman ? 0.04 : 0));
  const lip = bump(abs(x), 0, 0.012) * step(0.084, 0.09, z);
  pz += lip * (bump(y, 0.8903, 0.003) + bump(y, 0.8825, 0.0032)) * (0.0009 * face.lips - 0.0008 * old);
  py += lip * (bump(y, 0.8905, 0.003) - bump(y, 0.882, 0.0034)) * (0.0008 * face.lips - 0.0006 * old);
  // corners up, and the cheeks with them
  const smile = 0.0011 * face.smile;
  py += smile * 1.5 * bump(abs(x), 0.0145, 0.006) * bump(y, 0.8865, 0.006) * front;
  px += smile * bump(abs(x), 0.0145, 0.006) * bump(y, 0.8865, 0.007) * front;
  // the forehead: round and high on a child; the ridge over the eyes stands out on a man
  pz += bump(y, 0.965, 0.016) * bump(abs(x), 0, 0.034) * front * (0.0042 * child + (face.woman ? 0.0012 : 0));
  pz += bump(y, 0.9405, 0.006) * bump(abs(x), 0.016, 0.014) * front * (face.woman || child ? -0.0014 : 0.0026);
  // ears
  if (abs(x) > 0.05 && y < 0.945 && y > 0.895 && z < 0.035) px += (abs(x) - 0.05) * (0.25 * face.ears + 0.12 * child);

  // the eyes: wider, further apart, slanted
  const [ex, ey] = [EYE[0], EYE[1]];
  const off = hypot(px - ex, (py - ey) * 1.25);
  const around = exp(-((off / 0.0135) ** 4)) * step(0.05, 0.065, z);
  const large = 1 + around * eyeScale(face);
  const [dx, dy] = [px - ex, py - ey];
  px = ex + dx * (1 + (large - 1) * 0.8);
  py = ey + dy * large * (1 + around * (child ? 0.12 : -0.04)) + around * dx * 0.07 * face.slant;
  px += around * 0.0014 * face.apart;

  // a child's features sit low, with a short face under them
  if (child) {
    py += head * 0.17 * max(0, ey - y) * step(0.0, 0.05, z);
    py -= head * 0.004 * step(0.985, 0.93, y) * step(0.88, 0.91, y) * front;
  }
  return [side * px, py, pz];
}

const eyeScale = (face: Face) => 0.1 + 0.05 * face.eyes + (face.age === "child" ? 0.2 : face.woman ? 0.05 : 0);

/** The middle of the figure's left eye, and how large the eyeball is. */
export function eyeOf(face: Face): { at: [x: number, y: number, z: number]; size: number } {
  const size = EYE_SIZE * (1 + eyeScale(face) * 0.62);
  const [x, y, z] = shapeFace(face, ...EYE);
  // a larger ball starts further back, so that its front stays behind the lids
  return { at: [x, y, z - (size - EYE_SIZE) * 0.72], size };
}
