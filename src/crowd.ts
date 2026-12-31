import { Group, Quaternion, Vector3 } from "three";
import type { Bone, BufferGeometry, Material, Mesh, SkinnedMesh } from "three";
import { type Body, loadBody } from "./body.ts";
import { addPhone, type Shade } from "./gear.ts";
import { ARMS, layLimb, outward, SIDES } from "./limbs.ts";
import { dress, type Outfit } from "./looks.ts";
import { materialFor, onBones } from "./person.ts";
import { applyPose, type Bones, type Pose } from "./poses.ts";
import { type Random, seeded } from "./random.ts";

export interface Someone {
  x: number;
  z: number;
  /** The height of the ground, or of the seat for `sit` and `recline` (0.45 when left out). */
  y?: number;
  /** Which way they face: 0 is +z. Walkers face where they go. */
  turn?: number;
  pose: Pose;
  /** In metres. Left out, chance gives 1.56 to 1.86. */
  height?: number;
  /** For walkers: where they are going. They stroll there and start again. */
  to?: readonly [x: number, z: number];
  /** For walkers: metres a second. */
  pace?: number;
  /** Close to the camera, so drawn with every detail. */
  near?: boolean;
  /** Called after every movement with the bone of the hand that holds something: the left for `wrist`, the right for all else. */
  hand?: (bone: Bone) => void;
}

export interface CrowdOptions {
  seed?: number;
  random?: Random;
  outfit?: Outfit;
  shade?: Shade;
  /** How many different people there are, close by and further away. More looks take more memory. */
  looks?: { near?: number; far?: number };
}

interface Member extends Someone {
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

/** Many people who share a few looks and one material, so that a hundred cost little more than their bones. */
export class Crowd {
  readonly group = new Group();
  private readonly members: Member[] = [];
  private readonly looks: Record<"near" | "far" | "nearSeat" | "farSeat", BufferGeometry[]> = { near: [], far: [], nearSeat: [], farSeat: [] };
  private readonly most: { near: number; far: number };
  private readonly random: Random;
  private readonly outfit: Outfit;
  private readonly material: Material;
  private readonly shape: Body;

  constructor(shape: Body, options: CrowdOptions = {}) {
    this.shape = shape;
    this.random = options.random ?? seeded(options.seed ?? 1);
    this.outfit = options.outfit ?? "everyday";
    this.material = materialFor(this.outfit, options.shade);
    this.most = { near: Math.max(1, options.looks?.near ?? 6), far: Math.max(1, options.looks?.far ?? 12) };
    this.group.name = "people";
  }

  get size() {
    return this.members.length;
  }

  private look(kind: "near" | "far", seated: boolean): BufferGeometry {
    const looks = this.looks[seated ? (`${kind}Seat` as const) : kind];
    if (looks.length >= this.most[kind]) return looks[this.members.length % looks.length];
    const made = dress(this.shape, { outfit: this.outfit, far: kind === "far", seated }, this.random);
    looks.push(made);
    return made;
  }

  add(someone: Someone) {
    const size = someone.height ?? 1.56 + this.random() * 0.3;
    const { mesh, bones } = onBones(this.look(someone.near ? "near" : "far", someone.pose === "sit" || someone.pose === "recline"), this.material);
    mesh.scale.setScalar(size);
    if (someone.pose === "phone") addPhone(bones, size);
    const root = new Group();
    root.add(mesh);
    const seat = someone.pose === "sit" || someone.pose === "recline" ? 0.45 : 0;
    root.position.set(someone.x, someone.y ?? seat, someone.z);
    root.rotation.y = someone.turn ?? 0;
    let way = 0;
    if (someone.to) {
      const [dx, dz] = [someone.to[0] - someone.x, someone.to[1] - someone.z];
      way = Math.hypot(dx, dz);
      root.rotation.y = Math.atan2(dx, dz);
    }
    const member: Member = { ...someone, root, body: mesh, bones, phase: this.random() * Math.PI * 2, gone: this.random() * way, way, size, fear: 0, fright: 0, awayX: 0, awayZ: 0 };
    this.members.push(member);
    this.group.add(root);
    this.place(member, 0);
  }

  private place(member: Member, time: number) {
    if (member.to && member.way > 0) {
      const part = member.gone / member.way;
      member.root.position.x = member.x + (member.to[0] - member.x) * part;
      member.root.position.z = member.z + (member.to[1] - member.z) * part;
    }
    member.body.position.y = applyPose(member.bones, member.pose, { time, phase: member.phase, walked: member.gone / member.size }) * member.size;
    if (member.fear > 0) this.flinch(member, time);
    if (!member.hand) return;
    member.root.updateWorldMatrix(true, true);
    member.hand(member.bones[member.pose === "wrist" ? "wrist.L" : "wrist.R"]);
  }

  /** Something frightening is here, in the crowd's own space, now: whoever stands within `reach` metres steps back from it with both arms up, and walkers hurry. Call it for as long as it lasts; it passes in about a second. */
  scare(at: { x: number; y: number; z: number }, reach: number) {
    for (const member of this.members) {
      if (member.pose === "sit" || member.pose === "recline") continue;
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
    const { bones, fear, size, root, phase } = member;
    if (member.way > 0) return;
    const back = fear * 1.7;
    root.position.x = member.x + member.awayX * back;
    root.position.z = member.z + member.awayZ * back;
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
    for (const member of this.members) {
      member.fear += (member.fright - member.fear) * Math.min(1, step * (member.fright > member.fear ? 5 : 1.6));
      member.fright = Math.max(0, member.fright - step * 2);
      if (member.way > 0) member.gone = (member.gone + step * (member.pace ?? 1.25) * (1 + 1.2 * member.fear)) % member.way;
      this.place(member, time);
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
    this.group.clear();
    for (const looks of Object.values(this.looks)) looks.length = 0;
  }
}

/** Loads the figure and makes an empty crowd to add people to. */
export const createCrowd = async (options?: CrowdOptions): Promise<Crowd> => new Crowd(await loadBody(), options);
