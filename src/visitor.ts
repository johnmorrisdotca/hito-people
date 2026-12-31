import type { BufferGeometry, Material, Object3D, SkinnedMesh } from "three";
import { Group } from "three";
import { Feet, type Walker } from "./feet.ts";
import type { Spot, Walkway } from "./floor.ts";
import { addPhone } from "./gear.ts";
import type { Gesture } from "./gestures.ts";
import { type Footing, SIDES, type Side } from "./limbs.ts";
import { onBones } from "./person.ts";
import type { Bones } from "./poses.ts";
import type { Random } from "./random.ts";

const { sin, cos, PI } = Math;
/** @internal The people think and step thirty times a second, whatever the screen does, so that every display shows the same. */
export const TICK = 1 / 30;

/**
 * One visitor, for a camera that steps round people.
 *
 * @example
 * ```ts
 * import { createVisitors, type Visitor } from "@johnmorrisdotca/hito-people";
 *
 * const visitors = await createVisitors({
 *   count: 6,
 *   areas: [[[-5, 0], [5, 0], [5, 4], [-5, 4]]],
 *   glass: [[[-5, 0], [5, 0]]],
 * });
 * const nearest: Visitor | undefined = visitors.people.find((person) => person.z < 1);
 * if (nearest) nearest.hidden = true;
 * ```
 */
export interface Visitor {
  /** Where they are in your scene. */
  readonly root: Group;
  /** Where they are on the floor, in metres, before `place`. On a floor with `round`, z runs on. */
  readonly x: number;
  readonly z: number;
  /** In metres. */
  readonly height: number;
  /** How much floor they take up, in your scene's units. */
  readonly radius: number;
  /** Set it to leave somebody out of the picture, for example when they are right in front of the camera. They walk on meanwhile. */
  hidden: boolean;
}

/** @internal */
export interface Party {
  members: Someone[];
  state: "go" | "stay" | "ride" | "away";
  /** Seconds left in this state. */
  left: number;
  x: number;
  z: number;
  walkway?: Walkway;
  leaving: boolean;
  /** What the party looks at: an animal behind the glass, drifting along it. */
  eye: { x: number; y: number; z: number; vx: number; vz: number; left: number };
  pointing: number;
  /** On a belt: walks on, or stands. */
  strolls: boolean;
}

interface Snapshot {
  x: number;
  z: number;
  heading: number;
  hip: number;
  sway: number;
  yaw: number;
  pitch: number;
  gesture: number;
  feet: Record<Side, { x: number; z: number; heading: number; lift: number; pitch: number }>;
}
const snapshot = (): Snapshot => {
  const foot = () => ({ x: 0, z: 0, heading: 0, lift: 0, pitch: 0 });
  return { x: 0, z: 0, heading: 0, hip: 0, sway: 0, yaw: 0, pitch: 0, gesture: 1, feet: { L: foot(), R: foot() } };
};

/** @internal */
export class Someone implements Visitor, Walker {
  readonly root = new Group();
  readonly bones: Bones;
  readonly mesh: SkinnedMesh;
  readonly tall: number;
  readonly child: boolean;
  readonly pace: number;
  readonly phase: number;
  readonly phone: Object3D;
  readonly feet: Feet;
  readonly unit: number;
  hidden = false;
  x = 0;
  z = 0;
  heading = 0;
  vx = 0;
  vz = 0;
  groundX = 0;
  groundZ = 0;
  // where they stand in their party: beside it, and how far back from the front
  slot: Spot = [0, 0];
  /** Who holds this child's hand. */
  parent?: Someone;
  hand: Side = "L";
  gesture: Gesture = "hang";
  before: Gesture = "hang";
  changed = 1;
  until = 0;
  look: "eye" | "friend" | "ahead" | "phone" = "eye";
  yaw = 0;
  pitch = 0;
  /** Where they want to look. */
  wantYaw = 0;
  wantPitch = 0;
  /** From 0 to 1. */
  smiles = 0;
  yawSpeed = 0;
  pitchSpeed = 0;
  hip = 0;
  sway = 0;
  lean = 1;
  leanLeft = 0;
  /** Whether the last thing they did was to stand and look. */
  quiet = false;
  /** What they do more often than others. */
  fond?: Gesture;
  /** Moves to the beat of the music. */
  dances = false;
  last = snapshot();
  now = snapshot();

  constructor(geometry: BufferGeometry, material: Material, tall: number, child: boolean, unit: number, random: Random) {
    const { mesh, bones } = onBones(geometry, material);
    this.mesh = mesh;
    this.bones = bones;
    this.tall = tall;
    this.child = child;
    this.unit = unit;
    this.pace = child ? 0.95 : 0.68 + random() * 0.38;
    this.phase = random() * PI * 2;
    const broad = child ? 0.98 : 0.92 + random() * 0.16;
    mesh.scale.set(tall * unit * broad, tall * unit, tall * unit * broad);
    // the smaller the child, the larger the head
    if (child) bones.head.scale.setScalar(1.19 + 0.3 * Math.max(0, 1.34 - tall));
    addPhone(bones, tall);
    this.phone = bones["wrist.R"].children[0];
    this.phone.visible = false;
    this.root.add(mesh);
    this.feet = new Feet(this);
  }

  get height() {
    return this.tall;
  }
  get radius() {
    return 0.28 * this.unit;
  }

  gestureTo(gesture: Gesture) {
    if (gesture === this.gesture) return;
    this.before = this.gesture;
    this.gesture = gesture;
    this.changed = 0;
  }

  /** Remembers this moment, so that pictures between two ticks are drawn between two moments. */
  keep() {
    const { last } = this;
    this.last = this.now;
    this.now = last;
    const { feet, now } = this;
    Object.assign(now, {
      x: this.x,
      z: this.z,
      heading: this.heading,
      hip: this.hip,
      sway: this.sway,
      yaw: this.yaw,
      pitch: this.pitch,
      gesture: this.changed,
    });
    for (const side of SIDES) {
      const { x, z, heading, lift, pitch } = feet[side];
      Object.assign(now.feet[side], { x, z, heading, lift, pitch });
    }
  }
}

/** @internal How far a party in single file reaches back from its first member. */
export const long = (party: Party) => party.members[party.members.length - 1].slot[1];

/** @internal Who they talk to and walk with. */
export function friendOf(party: Party, one: Someone): Someone | undefined {
  return one.parent ?? party.members.find((member) => member !== one);
}

/** @internal Where a foot is, seen from its owner, in parts of their height. */
export function footing({ feet, x, z, tall, heading }: Someone, side: Side): Footing {
  const foot = feet[side];
  const [offX, offZ] = [(foot.x - x) / tall, (foot.z - z) / tall];
  return { ahead: offX * sin(heading) + offZ * cos(heading), beside: offX * cos(heading) - offZ * sin(heading), lift: foot.lift / tall, pitch: foot.pitch };
}
