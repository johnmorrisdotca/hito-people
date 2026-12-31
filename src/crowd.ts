import { Group } from "three";
import type { Bone, BufferGeometry, Material, Mesh, SkinnedMesh } from "three";
import { type Body, loadBody } from "./body.ts";
import { addPhone, type Shade } from "./gear.ts";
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
}

/** Many people who share a few looks and one material, so that a hundred cost little more than their bones. */
export class Crowd {
  readonly group = new Group();
  private readonly members: Member[] = [];
  private readonly looks: Record<"near" | "far", BufferGeometry[]> = { near: [], far: [] };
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

  private look(kind: "near" | "far"): BufferGeometry {
    const looks = this.looks[kind];
    if (looks.length >= this.most[kind]) return looks[Math.floor(this.random() * looks.length)];
    const made = dress(this.shape, { outfit: this.outfit, far: kind === "far" }, this.random);
    looks.push(made);
    return made;
  }

  add(someone: Someone) {
    const size = someone.height ?? 1.56 + this.random() * 0.3;
    const { mesh, bones } = onBones(this.look(someone.near ? "near" : "far"), this.material);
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
    const member: Member = { ...someone, root, body: mesh, bones, phase: this.random() * Math.PI * 2, gone: this.random() * way, way, size };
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
    if (!member.hand) return;
    member.root.updateWorldMatrix(true, true);
    member.hand(member.bones[member.pose === "wrist" ? "wrist.L" : "wrist.R"]);
  }

  /** Moves everybody. `time` is in seconds since the start, `step` in seconds since the last call. */
  update(time: number, step: number) {
    for (const member of this.members) {
      if (member.way > 0) member.gone = (member.gone + step * (member.pace ?? 1.25)) % member.way;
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
    this.looks.near.length = 0;
    this.looks.far.length = 0;
  }
}

/** Loads the figure and makes an empty crowd to add people to. */
export const createCrowd = async (options?: CrowdOptions): Promise<Crowd> => new Crowd(await loadBody(), options);
