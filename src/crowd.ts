import type { Bone, BufferGeometry, Material, Mesh, SkinnedMesh } from "three";
import { Group, Quaternion, Vector3 } from "three";
import { type Body, loadBody } from "./body.ts";
import { Bystanders } from "./bystanders.ts";
import { Feet } from "./feet.ts";
import { addPhone, type Shade } from "./gear.ts";
import type { Gesture } from "./gestures.ts";
import { ARMS, layLimb, outward, SIDES } from "./limbs.ts";
import { dress, type Look } from "./looks.ts";
import { moveFace } from "./face-moves.ts";
import { materialFor, onBones } from "./person.ts";
import type { Outfit, Pose } from "./names.ts";
import { applyPose, type Bones, isSeated } from "./poses.ts";
import { type Random, seeded } from "./random.ts";
import { Sitter } from "./sitters.ts";
import { Someone as Standing } from "./visitor.ts";

/**
 * One person in a crowd: where they are and what they are there for.
 *
 * @example
 * ```ts
 * import { createCrowd, type Someone } from "@johnmorrisdotca/hito-people";
 *
 * const reader: Someone = { x: 2, z: 1, y: 0.45, pose: "sit", height: 1.7 };
 * const crowd = await createCrowd();
 * crowd.add(reader);
 * crowd.update(0, 1 / 60);
 * ```
 */
export interface Someone {
  x: number;
  z: number;
  /** The height of the ground, or of the seat for `sit`, `recline`, `ride` and `lie` (0.45 when left out). */
  y?: number;
  /** Which way they face: 0 is +z. Walkers face where they go. */
  turn?: number;
  /**
   * What they are there for. Nobody keeps it up: somebody who stands (`stand`, `watch`, `point`, `phone`, `touch`, `cheer`) also looks round, talks to who is next to them,
   * shifts their weight and takes a few steps, and `point`, `phone`, `touch` and `cheer` only say what they do most often. Only `palm` and `wrist` hold still.
   */
  pose: Pose;
  /** In metres. Left out, chance gives 1.56 to 1.86. Below 1.36 it is a child. */
  height?: number;
  /** For walkers: where they are going. They stroll there and start again. */
  to?: readonly [x: number, z: number];
  /** For walkers: metres a second. */
  pace?: number;
  /** How far from their place those who stand may stroll, in metres: 0.55 when left out, and 0 keeps their feet where they are, under an umbrella for example. */
  room?: number;
  /** Close to the camera, so drawn with every detail. */
  near?: boolean;
  /** How this one looks, where chance shall not decide it: a uniform, for example. They share the crowd's material, so keep swimwear and street clothes in crowds of their own. */
  look?: Partial<Look>;
  /** Called after every movement with the bone of the hand that holds something: the left for `wrist`, the right for all else. */
  hand?: (bone: Bone) => void;
}

/**
 * What `createCrowd` can be told. Everything has a default.
 *
 * @example
 * ```ts
 * import { createCrowd, type CrowdOptions } from "@johnmorrisdotca/hito-people";
 *
 * const options: CrowdOptions = { seed: 9, looks: { near: 6, far: 10 } };
 * console.log((await createCrowd(options)).group.children.length);
 * ```
 */
export interface CrowdOptions {
  seed?: number;
  random?: Random;
  outfit?: Outfit;
  shade?: Shade;
  /** How many different people there are, close by and further away. More looks take more memory. */
  looks?: { near?: number; far?: number };
}

/** Whoever is smaller, in metres, is a child. */
const CHILD = 1.36;
/** What those who stand like to do. */
const FOND: Partial<Record<Pose, Gesture | "none">> = { stand: "none", watch: "none", point: "point", phone: "film", touch: "touch", cheer: "cheer" };

interface Member extends Someone {
  /** Somebody who stands about, and somebody who sits or leans. */
  standing?: Standing;
  sitter?: Sitter;
  root: Group;
  body: SkinnedMesh;
  bones: Bones;
  phase: number;
  gone: number;
  way: number;
  size: number;
  /** How frightened, from 0 to 1, how much more is to come, and which way they back off. */
  fear: number;
  fright: number;
  awayX: number;
  awayZ: number;
}

const [up, over] = [new Vector3(), new Vector3()];
const [before, below] = [new Quaternion(), new Quaternion()];

/**
 * Many people who share a few looks and one material, so that a hundred cost little more than their bones.
 *
 * @param shape - The figure, from `loadBody`.
 * @param options - What the crowd wears and how many different people there are.
 *
 * @example
 * ```ts
 * import { Crowd, loadBody } from "@johnmorrisdotca/hito-people";
 *
 * const crowd = new Crowd(await loadBody(), { outfit: "swimsuit" });
 * crowd.add({ x: 0, z: 0, pose: "tread" });
 * crowd.update(0, 1 / 60);
 * ```
 */
export class Crowd {
  readonly group = new Group();
  private readonly members: Member[] = [];
  private readonly looks = new Map<string, BufferGeometry[]>();
  /** Looks that were asked for, by what they are. */
  private readonly own = new Map<string, BufferGeometry[]>();
  private readonly most: { near: number; far: number };
  private readonly random: Random;
  private readonly outfit: Outfit;
  private readonly material: Material;
  private readonly shape: Body;
  private readonly bystanders: Bystanders;

  constructor(shape: Body, options: CrowdOptions = {}) {
    this.shape = shape;
    this.random = options.random ?? seeded(options.seed ?? 1);
    this.bystanders = new Bystanders(this.random);
    this.outfit = options.outfit ?? "everyday";
    this.material = materialFor(this.outfit, options.shade);
    this.most = { near: Math.max(1, options.looks?.near ?? 6), far: Math.max(1, options.looks?.far ?? 12) };
    this.group.name = "people";
  }

  get size() {
    return this.members.length;
  }

  private look(kind: "near" | "far", seated: boolean, size: number, wish?: Partial<Look>): BufferGeometry {
    const age = size < CHILD ? "child" : undefined;
    if (wish) {
      const key = JSON.stringify([kind, seated, age, wish]);
      const known = this.own.get(key) ?? [];
      this.own.set(key, known);
      // two of a kind are enough for a crew
      if (known.length < 2) known.push(dress(this.shape, { outfit: this.outfit, far: kind === "far", seated, age, ...wish }, this.random));
      return known[this.members.length % known.length];
    }
    const key = `${kind} ${seated} ${age}`;
    const looks = this.looks.get(key) ?? [];
    this.looks.set(key, looks);
    if (looks.length >= this.most[kind]) return looks[this.members.length % looks.length];
    const made = dress(this.shape, { outfit: this.outfit, far: kind === "far", seated, age }, this.random);
    looks.push(made);
    return made;
  }

  add(someone: Someone) {
    const size = someone.height ?? 1.56 + this.random() * 0.3;
    const fond = someone.hand || someone.to ? undefined : FOND[someone.pose];
    if (fond) return this.stand(someone, size, fond === "none" ? undefined : fond);
    const { mesh, bones } = onBones(this.look(someone.near ? "near" : "far", isSeated(someone.pose), size, someone.look), this.material);
    mesh.scale.setScalar(size);
    if (someone.pose === "phone") addPhone(bones, size);
    const root = new Group();
    root.add(mesh);
    const seat = isSeated(someone.pose) ? 0.45 : 0;
    root.position.set(someone.x, someone.y ?? seat, someone.z);
    root.rotation.y = someone.turn ?? 0;
    let way = 0;
    if (someone.to) {
      const [dx, dz] = [someone.to[0] - someone.x, someone.to[1] - someone.z];
      way = Math.hypot(dx, dz);
      root.rotation.y = Math.atan2(dx, dz);
    }
    const sitter = someone.hand ? undefined : Sitter.for(someone.pose, this.random);
    const member: Member = {
      ...someone,
      sitter,
      root,
      body: mesh,
      bones,
      phase: this.random() * Math.PI * 2,
      gone: this.random() * way,
      way,
      size,
      fear: 0,
      fright: 0,
      awayX: 0,
      awayZ: 0,
    };
    this.members.push(member);
    this.group.add(root);
    this.place(member, 0);
  }

  private stand(someone: Someone, size: number, fond?: Gesture) {
    const standing = new Standing(this.look(someone.near ? "near" : "far", false, size, someone.look), this.material, size, size < CHILD, 1, this.random);
    Object.assign(standing, { x: someone.x, z: someone.z, heading: someone.turn ?? 0 });
    Object.assign(standing.feet, new Feet(standing));
    const { root, mesh, bones, phase } = standing;
    this.members.push({ ...someone, standing, root, body: mesh, bones, phase, gone: 0, way: 0, size, fear: 0, fright: 0, awayX: 0, awayZ: 0 });
    this.group.add(root);
    this.bystanders.add(standing, someone.y ?? 0, fond, someone.room);
  }

  private place(member: Member, time: number, step = 0) {
    if (member.standing) {
      member.body.position.y = 0;
      if (member.fear > 0.004) this.flinch(member, time);
      return;
    }
    if (member.to && member.way > 0) {
      const part = member.gone / member.way;
      member.root.position.x = member.x + (member.to[0] - member.x) * part;
      member.root.position.z = member.z + (member.to[1] - member.z) * part;
    }
    member.body.position.y = applyPose(member.bones, member.pose, { time, phase: member.phase, walked: member.gone / member.size }) * member.size;
    member.sitter?.update(member.bones, time, member.phase, step);
    moveFace(member.bones, { time, phase: member.phase, smiles: 0.4, ...member.sitter?.face });
    if (member.fear > 0) this.flinch(member, time);
    if (!member.hand) return;
    member.root.updateWorldMatrix(true, true);
    member.hand(member.bones[member.pose === "wrist" ? "wrist.L" : "wrist.R"]);
  }

  /** Something frightening is here, in the crowd's own space, now: whoever stands within `reach` metres steps back from it with both arms up, and walkers hurry. Call it for as long as it lasts; it passes in about a second. */
  scare(at: { x: number; y: number; z: number }, reach: number) {
    for (const member of this.members) {
      if (isSeated(member.pose) || member.pose === "lean") continue;
      const [x, z] = [member.root.position.x - at.x, member.root.position.z - at.z];
      // from the head up it is as near as it looks
      const above = Math.max(0, at.y - member.root.position.y - member.size);
      const far = Math.hypot(x, z, above);
      if (far > reach) continue;
      member.fright = Math.max(member.fright, Math.min(1, (1 - far / reach) * 1.7));
      if (member.fear > 0.05) continue;
      const long = Math.hypot(x, z) || 1;
      member.awayX = x / long;
      member.awayZ = z / long;
    }
  }

  private flinch(member: Member, time: number) {
    const { bones, fear, size, root, phase, standing } = member;
    const from = standing ?? member;
    if (member.way > 0) return;
    const back = fear * 1.7;
    root.position.x = from.x + member.awayX * back;
    root.position.z = from.z + member.awayZ * back;
    if (fear < 0.004) return;
    // the feet step while they go, and the arms fly up
    if (fear > 0.03 && fear < 0.97) member.body.position.y = applyPose(bones, "walk", { time, phase, walked: -back / size }) * size;
    bones.spine05.rotation.x -= 0.22 * fear;
    for (const side of SIDES) {
      const out = outward(side);
      up.set(0.55 * out, 0.62 + 0.1 * Math.sin(time * 9 + phase), 0.55).normalize();
      over.set(0.12 * out, 1, 0.1).normalize();
      before.copy(bones[`upperarm01.${side}`].quaternion);
      below.copy(bones[`lowerarm01.${side}`].quaternion);
      layLimb(bones, ARMS[side], up, over);
      bones[`upperarm01.${side}`].quaternion.slerp(before, 1 - fear);
      bones[`lowerarm01.${side}`].quaternion.slerp(below, 1 - fear);
    }
  }

  /** Moves everybody. `time` is in seconds since the start, `step` in seconds since the last call. */
  update(time: number, step: number) {
    this.bystanders.update(step);
    for (const member of this.members) {
      member.fear += (member.fright - member.fear) * Math.min(1, step * (member.fright > member.fear ? 5 : 1.6));
      member.fright = Math.max(0, member.fright - step * 2);
      if (member.way > 0) member.gone = (member.gone + step * (member.pace ?? 1.25) * (1 + 1.2 * member.fear)) % member.way;
      this.place(member, time, step);
    }
  }

  dispose() {
    this.group.removeFromParent();
    this.group.traverse((thing) => {
      const mesh = thing as Mesh;
      if (!mesh.isMesh) return;
      if ((mesh as SkinnedMesh).isSkinnedMesh) (mesh as SkinnedMesh).skeleton.dispose();
      mesh.geometry.dispose();
      for (const material of [mesh.material].flat()) material.dispose();
    });
    this.members.length = 0;
    this.bystanders.clear();
    this.group.clear();
    this.looks.clear();
    this.own.clear();
  }
}

/**
 * Loads the figure and makes an empty crowd. Add people to it with `add`.
 *
 * @param options - What the crowd wears and how many different people there are.
 * @returns The crowd, ready for people.
 *
 * @example
 * ```ts
 * import { createCrowd } from "@johnmorrisdotca/hito-people";
 *
 * const crowd = await createCrowd({ seed: 4 });
 * crowd.add({ x: 0, z: 0, pose: "watch" });
 * crowd.add({ x: 1, z: 0, pose: "walk", to: [6, 0] });
 * crowd.update(0, 1 / 60);
 * console.log(crowd.group.children.length);
 * ```
 */
export const createCrowd = async (options?: CrowdOptions): Promise<Crowd> => new Crowd(await loadBody(), options);
