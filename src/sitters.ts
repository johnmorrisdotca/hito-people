import { Quaternion, Vector3 } from "three";
import { mix, smooth } from "./feet.ts";
import type { ArmShape } from "./gestures.ts";
import { ARMS, layLimb, outward, SIDES, type Side } from "./limbs.ts";
import type { Pose } from "./names.ts";
import type { Bones } from "./poses.ts";
import { pick, type Random } from "./random.ts";

const { sin, min, max } = Math;

/** The poses that get small movements on top. */
const KINDS: Partial<Record<Pose, keyof typeof HANDS>> = { sit: "sit", recline: "recline", ride: "ride", lean: "lean", stand: "stand", watch: "stand" };

/** What somebody who sits or leans does with their arms, besides resting them. */
const ACTS = {
  rest: {},
  talk: {
    R: [
      [0.22, -1, 0.3],
      [-0.1, 0.25, 1],
    ],
  },
  tell: {
    L: [
      [0.22, -1, 0.34],
      [-0.05, 0.3, 1],
    ],
    R: [
      [0.22, -1, 0.28],
      [-0.12, 0.35, 1],
    ],
  },
  point: {
    R: [
      [0.05, 0.02, 1],
      [0.02, 0.1, 1],
    ],
  },
  chin: {
    R: [
      [-0.02, -0.8, 0.62],
      [-0.2, 0.95, 0.24],
    ],
  },
  drink: {
    R: [
      [0.3, -0.9, 0.42],
      [-0.5, 0.86, 0.3],
    ],
  },
  hair: {
    L: [
      [0.6, 0.1, 0.7],
      [-0.6, 0.74, -0.32],
    ],
  },
  crossed: {
    L: [
      [0.24, -1, 0.2],
      [-0.92, 0.1, 0.42],
    ],
    R: [
      [0.24, -1, 0.14],
      [-0.92, -0.06, 0.5],
    ],
  },
} as const satisfies Record<string, Partial<Record<Side, ArmShape>>>;
type Act = keyof typeof ACTS;
const HANDS: Record<"sit" | "recline" | "ride" | "lean" | "stand", readonly Act[]> = {
  sit: ["talk", "tell", "point", "chin", "drink", "hair", "crossed"],
  recline: ["talk", "point", "drink", "hair", "crossed"],
  // no elbows out: there is a door beside them
  ride: ["talk", "point", "drink", "crossed"],
  lean: ["talk", "point", "chin", "hair"],
  stand: ["talk", "tell", "point", "chin", "hair", "crossed", "drink"],
};
const ACROSS = new Vector3(1, 0, 0);
const [first, second] = [new Vector3(), new Vector3()];
const rest = { upper: new Quaternion(), lower: new Quaternion() };

/** @internal The small movements of somebody whose feet stay where they are, on a seat, at a railing or in a boat: a hand that comes up and goes down again, a turn of the head, a lean forward. */
export class Sitter {
  private act: Act = "rest";
  /** How far the hands are up, from 0 to 1, and whether they are on their way down. */
  private up = 0;
  private down = true;
  private until: number;
  private yaw = 0;
  private pitch = 0;
  private wantYaw = 0;
  private wantPitch = 0;
  private bow = 0;
  private wantBow = 0;
  private readonly random: Random;
  private readonly kind: keyof typeof HANDS;

  private constructor(pose: Pose, random: Random) {
    this.random = random;
    this.kind = KINDS[pose] ?? "sit";
    this.until = random() * 4;
  }

  /** Nothing for poses that have a movement of their own. */
  static for(pose: Pose, random: Random): Sitter | undefined {
    return KINDS[pose] && new Sitter(pose, random);
  }

  /** Where the eyes go before the head does, and whether the mouth moves. */
  get face() {
    const talks = (this.act === "talk" || this.act === "tell") && !this.down ? 1 : 0;
    return { yaw: this.wantYaw - this.yaw, pitch: this.wantPitch - this.pitch, talks, smiles: talks || this.act === "point" ? 0.8 : 0.3 };
  }

  /** Moves on by `step` seconds and adds the movements to a figure that already has its pose. */
  update(bones: Bones, time: number, phase: number, step: number) {
    const { random, kind } = this;
    this.until -= step;
    this.up = max(0, min(1, this.up + (this.down ? -step : step) / 0.7));
    if (this.until <= 0) {
      if (this.down && this.up === 0 && random() < 0.6) {
        this.act = pick(HANDS[kind], random);
        this.down = false;
        this.until = this.act === "crossed" || this.act === "chin" ? 3 + random() * 3 : 1.8 + random() * 2.2;
      } else {
        this.down = true;
        this.until = 1.2 + random() * 3;
      }
      const beside = random() < 0.4 || this.act === "talk" || this.act === "tell";
      this.wantYaw = beside && this.act !== "point" ? (random() < 0.5 ? -1 : 1) * (0.5 + random() * 0.45) : (random() - 0.5) * 0.7;
      this.wantPitch = (random() - 0.6) * 0.3;
      this.wantBow = kind === "sit" ? (this.act === "chin" && !this.down ? 0.3 : random() < 0.35 ? 0.2 + random() * 0.12 : 0) : 0;
    }
    const ease = min(1, step * 4.5);
    this.yaw = mix(this.yaw, this.wantYaw, ease);
    this.pitch = mix(this.pitch, this.wantPitch, ease);
    this.bow = mix(this.bow, this.wantBow, min(1, step * 2.2));
    bones.spine05.rotation.x += this.bow;
    bones.spine01.rotation.y += this.yaw * 0.25;
    bones.neck01.rotation.y += this.yaw * 0.3;
    bones.head.rotation.y = bones.head.rotation.y * 0.3 + this.yaw * 0.5;
    bones.head.rotation.x += this.pitch - this.bow * 0.7;
    if (this.up > 0) this.hands(bones, time, phase);
  }

  private hands(bones: Bones, time: number, phase: number) {
    const shapes: Partial<Record<Side, ArmShape>> = ACTS[this.act];
    const tilt = bones.spine05.rotation.x + bones.spine03.rotation.x + bones.spine01.rotation.x;
    const part = smooth(this.up);
    for (const side of SIDES) {
      const shape = shapes[side];
      if (!shape) continue;
      const out = outward(side);
      const [upper, lower] = shape;
      first.set(upper[0] * out, upper[1], upper[2]);
      second.set(lower[0] * out, lower[1], lower[2]);
      if (this.act === "talk" || this.act === "tell") {
        second.y += 0.35 * sin(time * 3.1 + phase + out);
        second.x += 0.22 * sin(time * 2.3 + phase);
      } else if (this.act === "point") {
        first.x += sin(this.yaw);
        second.x += sin(this.yaw);
      }
      const [above, below] = [bones[`upperarm01.${side}`].quaternion, bones[`lowerarm01.${side}`].quaternion];
      rest.upper.copy(above);
      rest.lower.copy(below);
      layLimb(bones, ARMS[side], first.normalize().applyAxisAngle(ACROSS, -tilt), second.normalize().applyAxisAngle(ACROSS, -tilt));
      above.slerp(rest.upper, 1 - part);
      below.slerp(rest.lower, 1 - part);
    }
  }
}
