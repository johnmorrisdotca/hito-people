import { type Side, SIDES, outward } from "./limbs.ts";

const { sin, cos, hypot, min, max, abs, PI } = Math;
export const mix = (a: number, b: number, part: number) => a + (b - a) * part;
export const smooth = (part: number) => part * part * (3 - 2 * part);
/** The short way round from one direction to another. */
export const turnBetween = (from: number, to: number) => {
  const turn = (to - from) % (2 * PI);
  return turn > PI ? turn - 2 * PI : turn < -PI ? turn + 2 * PI : turn;
};

interface Foot {
  x: number;
  z: number;
  heading: number;
  /** Off the ground, in metres. */
  lift: number;
  /** Heel up is above 0, toes up is below 0. */
  pitch: number;
  /** While it swings: how far through the step, from 0 to 1. Standing still, 1. */
  part: number;
  fromX: number;
  fromZ: number;
  fromHeading: number;
}

export interface Walker {
  x: number;
  z: number;
  heading: number;
  /** Metres a second. */
  vx: number;
  vz: number;
  height: number;
  /** The speed of the ground itself, on a moving walkway. */
  groundX: number;
  groundZ: number;
}

/**
 * A pair of feet that never slide. Each stands where it was put down until its turn comes, and then steps to where the body will be.
 * That holds for walking, for stopping, for turning on the spot and for a moving walkway alike.
 */
export class Feet {
  readonly L: Foot;
  readonly R: Foot;
  private rest = 0;
  private long = 0.45;

  constructor(body: Walker) {
    const make = (side: Side): Foot => {
      const [x, z] = this.home(body, side, 0);
      return { x, z, heading: body.heading, lift: 0, pitch: 0, part: 1, fromX: x, fromZ: z, fromHeading: body.heading };
    };
    this.L = make("L");
    this.R = make("R");
  }

  private home(body: Walker, side: Side, ahead: number): [number, number] {
    const wide = outward(side) * 0.052 * body.height;
    return [body.x + cos(body.heading) * wide + sin(body.heading) * ahead, body.z - sin(body.heading) * wide + cos(body.heading) * ahead];
  }

  tick(body: Walker, step: number) {
    // The body's speed over the ground it walks on.
    const [vx, vz] = [body.vx - body.groundX, body.vz - body.groundZ];
    const speed = hypot(vx, vz);
    const walking = speed > 0.12;
    const stride = body.height * min(0.42, 0.15 + 0.19 * speed);
    this.rest = max(0, this.rest - step);
    for (const side of SIDES) {
      const foot = this[side];
      foot.x += body.groundX * step;
      foot.z += body.groundZ * step;
      foot.fromX += body.groundX * step;
      foot.fromZ += body.groundZ * step;
      if (foot.part < 1) {
        foot.part = min(1, foot.part + step / this.long);
        const left = (1 - foot.part) * this.long;
        const [homeX, homeZ] = this.home(body, side, 0);
        const lead = walking ? (stride * 0.5) / speed : 0;
        const [toX, toZ] = [homeX + vx * (left + lead), homeZ + vz * (left + lead)];
        const part = smooth(foot.part);
        foot.x = mix(foot.fromX, toX, part);
        foot.z = mix(foot.fromZ, toZ, part);
        foot.heading = foot.fromHeading + turnBetween(foot.fromHeading, body.heading) * part;
        const big = min(1, 0.35 + speed);
        foot.lift = sin(PI * foot.part) * 0.03 * body.height * big;
        foot.pitch = (walking ? mix(0.78, -0.3, smooth(min(1, foot.part * 1.25))) : 0.25 * sin(PI * foot.part)) * big;
        if (foot.part === 1) {
          foot.lift = 0;
          this.rest = walking ? this.long * 0.12 : 0.12;
        }
      } else {
        // The heel comes up as the body passes over the foot.
        const passed = ((body.x - foot.x) * vx + (body.z - foot.z) * vz) / (speed || 1) / body.height;
        const heel = walking ? min(1, max(0, (passed - 0.05) / 0.13)) * 0.78 : 0;
        foot.pitch += (heel - foot.pitch) * min(1, step * 14);
      }
    }
    if (this.L.part < 1 || this.R.part < 1) return;
    const behind = (side: Side) => ((body.x - this[side].x) * vx + (body.z - this[side].z) * vz) / (speed || 1) / body.height;
    const last: Side = behind("L") > behind("R") ? "L" : "R";
    if (this.rest > 0 && !(walking && behind(last) > 0.2)) return;
    const off = (side: Side) => {
      const [x, z] = this.home(body, side, 0);
      return hypot(this[side].x - x, this[side].z - z) / body.height + abs(turnBetween(this[side].heading, body.heading)) * 0.09;
    };
    if (walking) this.lift(last, min(0.6, stride / speed));
    else {
      const worst: Side = off("L") > off("R") ? "L" : "R";
      if (off(worst) > 0.036) this.lift(worst, 0.42);
    }
  }

  private lift(side: Side, long: number) {
    const foot = this[side];
    this.long = long;
    foot.part = 0;
    foot.fromX = foot.x;
    foot.fromZ = foot.z;
    foot.fromHeading = foot.heading;
  }
}
