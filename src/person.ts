import type { BufferGeometry, Material, Mesh } from "three";
import {
  BackSide,
  Bone,
  DoubleSide,
  Group,
  Matrix4,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Skeleton,
  SkinnedMesh,
  Sphere,
  Vector3,
} from "three";
import { type Body, loadBody } from "./body.ts";
import { moveFace } from "./face-moves.ts";
import { addPhone, addSnorkelGear, type Shade, swimRing } from "./gear.ts";
import { dress, type Look } from "./looks.ts";
import type { Outfit, Pose } from "./names.ts";
import { applyPose, type Bones, isSeated } from "./poses.ts";
import { type Random, seeded } from "./random.ts";
import { BONES, FACE_BONES, JAW, JOINTS, PARENTS } from "./rig.ts";
import { Sitter } from "./sitters.ts";
import { finely } from "./surface.ts";

/**
 * What `createPerson` can be told. Everything has a default.
 *
 * @example
 * ```ts
 * import { createPerson, type PersonOptions } from "@johnmorrisdotca/hito-people";
 *
 * const options: PersonOptions = { pose: "snorkel", outfit: "wetsuit", gear: true };
 * console.log((await createPerson(options)).height);
 * ```
 */
export interface PersonOptions extends Partial<Look> {
  pose?: Pose;
  /** In the units of your scene; metres unless you choose otherwise. */
  height?: number;
  /** Mask, snorkel and fins. */
  gear?: boolean;
  /** The colour of a swim ring round the chest. */
  ring?: string;
  /** Decides everything left to chance. The same number gives the same person. */
  seed?: number;
  /** Your own source of chance, instead of `seed`. */
  random?: Random;
  /** Adds a scene's own light, such as water. */
  shade?: Shade;
}

const plain: Shade = (material) => material;
const WATER_POSES: readonly Pose[] = ["swim", "snorkel", "tread"];
/** Every pose stays inside this, arms up and legs out, so a figure out of sight is not drawn. */
const ROOM = new Sphere(new Vector3(0, 0.55, 0), 0.95);

interface Joined {
  bones: Bones;
  list: Bone[];
  skeleton: Skeleton;
}

/** @internal The bones, joined up, for a figure one unit tall. With the place of an eye, it gets the bones of the face too. */
export function makeBones(eye?: readonly [x: number, y: number, z: number]): Joined {
  const list = BONES.map((name, number) => {
    const bone = new Bone();
    bone.name = name;
    const from = PARENTS[number] < 0 ? [0, 0, 0] : JOINTS[PARENTS[number]];
    const [x, y, z] = JOINTS[number];
    bone.position.set(x - from[0], y - from[1], z - from[2]);
    return bone;
  });
  for (const [number, parent] of PARENTS.entries()) if (parent >= 0) list[parent].add(list[number]);
  const names: string[] = [...BONES];
  if (eye) {
    const skull = BONES.indexOf("head");
    const [x, y, z] = eye;
    const places = { "eye.L": [x, y, z], "eye.R": [-x, y, z], lids: [0, y, z], smile: JAW, jaw: JAW } as const;
    for (const name of FACE_BONES) {
      const bone = new Bone();
      bone.name = name;
      const [px, py, pz] = places[name];
      bone.position.set(px - JOINTS[skull][0], py - JOINTS[skull][1], pz - JOINTS[skull][2]);
      list[skull].add(bone);
      list.push(bone);
      names.push(name);
    }
  }
  list[0].updateMatrixWorld(true);
  return { bones: Object.fromEntries(names.map((name, number) => [name, list[number]])) as unknown as Bones, list, skeleton: new Skeleton(list) };
}

/** @internal A dressed shape on bones of its own, or on `joined`, for a second layer over the first; the caller adds those to the scene. */
export function onBones(geometry: BufferGeometry, material: Material, joined?: Joined): { mesh: SkinnedMesh; bones: Bones } {
  const { bones, list, skeleton } = joined ?? makeBones(geometry.userData.eye);
  // a child's head is large for its body
  if (geometry.userData.child) bones.head.scale.setScalar(1.24);
  const mesh = new SkinnedMesh(geometry, material);
  if (!joined) mesh.add(list[0]);
  mesh.bind(skeleton, new Matrix4());
  mesh.boundingSphere = ROOM.clone();
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return { mesh, bones };
}

/** @internal */
export function materialFor(outfit: Outfit, shade: Shade = plain): Material {
  if (outfit === "silhouette") return new MeshBasicMaterial({ color: "#03060a", side: DoubleSide });
  if (outfit === "everyday" || outfit === "uniform")
    return finely(
      shade(new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, shadowSide: BackSide, roughness: 0.82, envMapIntensity: 0.9 }), {
        key: "hito-person",
      }),
    );
  return finely(
    shade(
      new MeshPhysicalMaterial({
        vertexColors: true,
        side: DoubleSide,
        shadowSide: BackSide,
        roughness: 0.55,
        envMapIntensity: 0.6,
        clearcoat: 0.25,
        clearcoatRoughness: 0.4,
      }),
      { key: "hito-wet-person" },
    ),
  );
}

/**
 * One figure. Put `root` in your scene, and call `update` with the time for every picture.
 *
 * @param shape - The figure, from `loadBody`.
 * @param options - What the person does, wears and looks like.
 *
 * @example
 * ```ts
 * import { loadBody, Person } from "@johnmorrisdotca/hito-people";
 *
 * const person = new Person(await loadBody(), { pose: "lean" });
 * person.update(1);
 * console.log(person.root.name);
 * ```
 */
export class Person {
  readonly root = new Group();
  readonly bones: Bones;
  readonly height: number;
  pose: Pose;
  private readonly phase: number;
  private readonly body: SkinnedMesh;
  /** What they do on top of their pose, so that nobody keeps still. */
  private readonly sitter?: Sitter;
  private time = 0;

  constructor(shape: Body, options: PersonOptions = {}) {
    const random = options.random ?? seeded(options.seed ?? 1);
    const shade = options.shade ?? plain;
    this.pose = options.pose ?? "stand";
    this.height = options.height ?? 1.7;
    this.phase = random() * Math.PI * 2;
    const outfit = options.outfit ?? (WATER_POSES.includes(this.pose) ? "shorts" : "everyday");
    const { mesh, bones } = onBones(dress(shape, { seated: isSeated(this.pose), ...options, outfit }, random), materialFor(outfit, shade));
    this.bones = bones;
    this.body = mesh;
    mesh.scale.setScalar(this.height);
    this.root.name = "person";
    this.root.add(mesh);
    if (options.gear) addSnorkelGear(bones, random() < 0.5 ? "#f2c230" : "#1fb6d8", shade);
    if (options.ring) mesh.add(swimRing(options.ring, shade));
    if (this.pose === "phone") addPhone(bones, this.height);
    // chance of its own, so that it changes nothing about who comes next
    this.sitter = Sitter.for(this.pose, seeded(this.phase * 1e6));
    this.update(0);
  }

  /** Moves the figure to where it is at `time`, in seconds. Walkers step on the spot, or keep pace with `walked`, in the units of your scene. */
  update(time: number, walked = time * 1.25) {
    this.body.position.y = applyPose(this.bones, this.pose, { time, phase: this.phase, walked: walked / this.height }) * this.height;
    this.sitter?.update(this.bones, time, this.phase, Math.max(0, Math.min(1, time - this.time)));
    this.time = time;
    moveFace(this.bones, { time, phase: this.phase, smiles: 0.35 + 0.35 * Math.sin(time * 0.23 + this.phase), ...this.sitter?.face });
  }

  dispose() {
    this.root.removeFromParent();
    this.root.traverse((thing) => {
      const mesh = thing as Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry.dispose();
      for (const material of [mesh.material].flat()) material.dispose();
    });
    this.body.skeleton.dispose();
  }
}

/**
 * Loads the figure and makes one person who does one thing.
 *
 * @param options - What the person does, wears and looks like.
 * @returns The person. Add `root` to a scene.
 *
 * @example
 * ```ts
 * import { createPerson } from "@johnmorrisdotca/hito-people";
 *
 * const person = await createPerson({ pose: "walk", clothes: "hoodie", seed: 7 });
 * person.update(0.5);
 * console.log(person.height);
 * ```
 */
export const createPerson = async (options?: PersonOptions): Promise<Person> => new Person(await loadBody(), options);
