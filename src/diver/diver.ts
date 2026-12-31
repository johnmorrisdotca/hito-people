import type { Stroke } from "../names.ts";
import { Color, DoubleSide, Group, MathUtils, MeshStandardMaterial, Vector3 } from "three";
import type { BufferGeometry, Mesh, Object3D, SkinnedMesh } from "three";
import { type Body, loadBody } from "../body.ts";
import type { Shade } from "../gear.ts";
import { outward, SIDES } from "../limbs.ts";
import { SKIN } from "../looks.ts";
import { makeBones, onBones } from "../person.ts";
import type { Bones } from "../poses.ts";
import { pick, type Random, seeded } from "../random.ts";
import type { BoneName } from "../rig.ts";
import { addComputer, addFins, addHoses, addLamp, addMask, addTank, addWeights, materials } from "./gear.ts";
import type { Fin } from "./parts.ts";
import { cloth, jacket, weightBelt, wetsuit } from "./suit.ts";

const { sin, cos, max, PI } = Math;
const { lerp, smoothstep } = MathUtils;

/**
 * What a diver can do with the arms.
 *
 * @example
 * ```ts
 * import { DIVER_ARMS } from "@johnmorrisdotca/hito-people";
 *
 * console.log(DIVER_ARMS.join(", "));
 * ```
 */
export const DIVER_ARMS = ["back", "folded", "lamp"] as const;
/**
 * Along the body, folded in front, or the right hand holding a lamp out.
 *
 * @example
 * ```ts
 * import { type DiverArms } from "@johnmorrisdotca/hito-people";
 *
 * const arms: DiverArms = "folded";
 * console.log(arms);
 * ```
 */
export type DiverArms = (typeof DIVER_ARMS)[number];

/**
 * What `createDiver` can be told. Everything has a default.
 *
 * @example
 * ```ts
 * import { createDiver, type DiverOptions } from "@johnmorrisdotca/hito-people";
 *
 * const options: DiverOptions = { fins: "#e0a32c", height: 1.8 };
 * console.log((await createDiver(options)).height);
 * ```
 */
export interface DiverOptions {
  /** In the units of your scene; metres unless you choose otherwise. */
  height?: number;
  /** The colour of the suit, and of the panels on it. */
  suit?: string;
  accent?: string;
  /** The colour of the fins and the mask. */
  fins?: string;
  tank?: string;
  skin?: string;
  /** A lamp in the right hand. */
  lamp?: boolean;
  seed?: number;
  random?: Random;
  /** Adds a scene's own light, such as water. */
  shade?: Shade;
}

/**
 * What a diver does at one moment.
 *
 * @example
 * ```ts
 * import { createDiver, type DiverMoment } from "@johnmorrisdotca/hito-people";
 *
 * const moment: DiverMoment = { time: 3, stroke: "frog", kick: Math.PI, power: 0.6 };
 * const diver = await createDiver();
 * diver.pose(moment);
 * ```
 */
export interface DiverMoment {
  /** Seconds since the start. */
  time: number;
  stroke: Stroke;
  /** Runs on with the legs, in radians; 2π is one round. */
  kick: number;
  /** From 0 while gliding to 1 for a full kick. */
  power?: number;
  /** How far through a breath, from 0 to 1. Bubbles come out from `BREATH.from` to `BREATH.to`. */
  air?: number;
  /** Where the head looks, in radians: up, and to the left. */
  up?: number;
  side?: number;
  arms?: DiverArms;
}

/**
 * How long a breath takes in seconds, and the part of it that goes out.
 *
 * @example
 * ```ts
 * import { BREATH } from "@johnmorrisdotca/hito-people";
 *
 * console.log(BREATH.seconds);
 * ```
 */
export const BREATH = { seconds: 5.6, from: 0.42, to: 0.84 } as const;

/**
 * A scuba diver: suit, hood, mask, regulator, buoyancy jacket, tank and long fins. Put `root` where the diver is: the head points along +x, and the back is up.
 * `swim` moves everything from the time alone; `pose` lets you say what the legs, the lungs and the head do.
 *
 * @param shape - The figure, from `loadBody`.
 * @param options - The colours, the height and the lamp.
 *
 * @example
 * ```ts
 * import { Diver, loadBody } from "@johnmorrisdotca/hito-people";
 *
 * const diver = new Diver(await loadBody(), { seed: 2 });
 * diver.swim(1.5);
 * console.log(diver.mouth.length() > 0);
 * ```
 */
export class Diver {
  readonly root = new Group();
  readonly bones: Bones;
  readonly height: number;
  /** Where the air comes out, in the world, after the last movement. */
  readonly mouth = new Vector3();
  /** The lamp, if there is one. It shines along its own +z. */
  readonly lamp?: Object3D;
  private readonly fins: Record<"L" | "R", Fin>;
  private readonly regulator: Group;
  private readonly layHoses: () => void;
  private readonly phase: number;
  private readonly skins: SkinnedMesh[] = [];

  constructor(shape: Body, options: DiverOptions = {}) {
    const random = options.random ?? seeded(options.seed ?? 1);
    const shade: Shade = options.shade ?? ((material) => material);
    this.height = options.height ?? 1.75;
    this.phase = random() * PI * 2;
    const body = new Group();
    // lies face down, with the hips at the root
    body.matrixAutoUpdate = false;
    body.matrix.set(0, 1, 0, -0.52, 0, 0, -1, 0.02, -1, 0, 0, 0, 0, 0, 0, 1);
    this.root.name = "diver";
    this.root.scale.setScalar(this.height);
    this.root.add(body);

    const joined = makeBones();
    const { bones } = joined;
    this.bones = bones;
    const colours = {
      suit: new Color(options.suit ?? "#1b222c"),
      accent: new Color(options.accent ?? "#2a6fb0"),
      skin: new Color(options.skin ?? pick(SKIN, random)),
    };
    const wear = (geometry: BufferGeometry, roughness: number, key: string, double = false) => {
      const material = shade(new MeshStandardMaterial({ vertexColors: true, roughness, ...(double && { side: DoubleSide }) }), { key: `hito-diver-${key}` });
      const { mesh } = onBones(geometry, material, joined);
      mesh.frustumCulled = false;
      this.skins.push(mesh);
      body.add(mesh);
    };
    const cut = cloth(shape);
    wear(wetsuit(cut, colours), 0.72, "suit");
    wear(jacket(cut, colours.accent), 0.82, "jacket", true);
    wear(weightBelt(cut), 0.6, "belt", true);
    body.add(bones.root);

    const made = materials({ fins: options.fins ?? "#e3b71c", tank: options.tank ?? "#d9dde0" }, shade);
    addWeights(bones, made);
    addTank(bones, made);
    addComputer(bones, made);
    this.regulator = addMask(bones, made);
    this.fins = addFins(bones, made);
    if (options.lamp) this.lamp = addLamp(bones, made);
    this.layHoses = addHoses(bones, this.regulator, made);
    this.swim(0);
  }

  /** Where the legs and the lungs are at `time`, in seconds, for a diver who keeps swimming. */
  swim(time: number, { stroke = "flutter", arms = this.lamp ? "lamp" : "folded" }: { stroke?: Stroke; arms?: DiverArms } = {}) {
    const pace = stroke === "frog" ? 2.2 : 3.1;
    this.pose({
      time: time + this.phase,
      stroke,
      arms,
      kick: time * pace + this.phase,
      power: 0.8,
      air: (time / BREATH.seconds + this.phase / (2 * PI)) % 1,
      side: 0.25 * sin(time * 0.31 + this.phase),
    });
  }

  pose({ time, stroke, kick, power = 1, air = 0, up = 0, side = 0, arms = "back" }: DiverMoment) {
    const { bones } = this;
    const turn = (bone: BoneName, x: number, y = 0, z = 0) => void bones[bone].rotation.set(x, y, z);
    const full = air < BREATH.from ? smoothstep(air, 0, BREATH.from) : 1 - smoothstep(air, BREATH.from, BREATH.to);
    for (const which of SIDES) {
      const out = outward(which);
      const half = out > 0 ? 0 : PI;
      const leg = (hip: number, wide: number, knee: number, ankle: number, toes = 0) => {
        turn(`upperleg01.${which}`, hip, 0, out * wide);
        turn(`lowerleg01.${which}`, knee);
        turn(`foot.${which}`, ankle, out * toes);
      };
      const fin = this.fins[which];
      if (stroke === "flutter") {
        const now = kick + half;
        leg(0.04 + 0.27 * power * sin(now), 0.035, 0.16 + power * (0.2 + 0.24 * sin(now - 1.15)), 1.18 + 0.16 * power * sin(now - 1.7));
        fin.flex(-0.75 * power * cos(now - 0.55) - 0.05, -0.55 * power * cos(now - 1.5));
      } else if (stroke === "frog") {
        const round = (((kick / (PI * 2)) % 1) + 1) % 1;
        const draw = smoothstep(round, 0, 0.3) * (1 - smoothstep(round, 0.34, 0.52));
        const wide = smoothstep(round, 0.28, 0.4) * (1 - smoothstep(round, 0.44, 0.6));
        const shut = smoothstep(round, 0.42, 0.58) * (1 - smoothstep(round, 0.7, 0.95));
        leg(
          lerp(0.02, -0.5, draw * power),
          0.06 + 0.34 * power * max(draw * 0.7, wide) - 0.03 * shut,
          lerp(0.62, 1.65, draw * power) - 0.42 * shut * power,
          lerp(0.95, 0.12, max(draw, wide) * power),
          0.75 * power * max(draw, wide),
        );
        fin.flex(-0.55 * power * wide + 0.25 * power * draw - 0.45 * power * shut, -0.3 * power * shut);
      } else {
        const now = time * 0.9 + half;
        leg(0.02 + 0.06 * sin(now), 0.1, 1.12 + 0.13 * sin(now - 0.8), 0.62 + 0.16 * sin(now * 1.3), 0.12 * sin(now * 0.7));
        fin.flex(-0.2 * cos(now), -0.12 * cos(now - 1));
      }
      const drift = 0.035 * sin(time * 0.7 + half);
      if (arms === "lamp" && which === "R") {
        turn("upperarm01.R", -1.25 + drift, 0, 0.3);
        turn("lowerarm01.R", -0.55 + drift, 0, -0.05);
        turn("wrist.R", 0);
      } else if (arms === "back") {
        turn(`upperarm01.${which}`, 0.16 + drift, 0, out * (-0.62 + 0.04 * sin(time * 0.5 + half)));
        turn(`lowerarm01.${which}`, -0.02 + drift, 0, out * -0.1);
        turn(`wrist.${which}`, 0.05);
      } else {
        turn(`upperarm01.${which}`, -0.62 + drift, out * -0.25, out * -0.5);
        turn(`lowerarm01.${which}`, -0.95 + drift, 0, out * -0.95);
        turn(`wrist.${which}`, -0.1, 0, out * -0.2);
      }
    }
    const roll = stroke === "flutter" ? 0.035 * power * sin(kick) : 0;
    turn("spine05", -0.03, 0, roll);
    turn("spine03", -0.09 - 0.012 * full, roll, -roll * 0.5);
    turn("spine01", -0.05 - 0.02 * full, -roll);
    bones.spine01.scale.set(1 + 0.01 * full, 1, 1 + 0.03 * full);
    turn("neck01", -0.34 - up * 0.5, side * 0.4, side * 0.1);
    turn("head", -0.38 - up * 0.5, side * 0.6);
    this.root.updateWorldMatrix(true, true);
    this.layHoses();
    this.regulator.localToWorld(this.mouth.set(0, -0.022, 0.004));
  }

  dispose() {
    this.root.removeFromParent();
    this.root.traverse((thing) => {
      const mesh = thing as Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry.dispose();
      for (const material of [mesh.material].flat()) material.dispose();
    });
    this.skins[0].skeleton.dispose();
  }
}

/**
 * Loads the figure and makes a scuba diver.
 *
 * @param options - The colours, the height and the lamp.
 * @returns The diver. Add its `root` to a scene.
 *
 * @example
 * ```ts
 * import { createDiver } from "@johnmorrisdotca/hito-people";
 *
 * const diver = await createDiver({ suit: "#1b222c", lamp: true });
 * diver.swim(2);
 * console.log(diver.height);
 * ```
 */
export const createDiver = async (options?: DiverOptions): Promise<Diver> => new Diver(await loadBody(), options);
