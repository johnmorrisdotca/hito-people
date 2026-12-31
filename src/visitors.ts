import { Group, Quaternion, Vector3 } from "three";
import type { BufferGeometry, Material, Mesh, Object3D, SkinnedMesh } from "three";
import { type Body, loadBody } from "./body.ts";
import { Feet, mix, smooth, turnBetween, type Walker } from "./feet.ts";
import { alongGlass, between, type Floor, isClear, isFree, laps, nearestGlass, type Spot, type Walkway } from "./floor.ts";
import { addPhone, type Shade } from "./gear.ts";
import { type ArmShape, GESTURES, type Gesture, HANG } from "./gestures.ts";
import { ARMS, type Footing, hipRoom, layLimb, outward, placeLeg, reach, type Side, SIDES } from "./limbs.ts";
import { dress, type Outfit } from "./looks.ts";
import { materialFor, onBones } from "./person.ts";
import type { Bones } from "./poses.ts";
import { pick, type Random, seeded } from "./random.ts";
import { BONES, JOINTS } from "./rig.ts";

const { sin, cos, atan2, hypot, min, max, abs, PI } = Math;
/** The people think and step thirty times a second, whatever the screen does, so that every display shows the same. */
const TICK = 1 / 30;
/** After a pause longer than this many seconds they go on from where they were. */
const LONGEST = 3;

/** Where a place on the floor is in your scene, and how far the floor's own directions are turned there. */
export interface Placed {
  x: number;
  z: number;
  y?: number;
  turn?: number;
}

export interface VisitorOptions extends Floor {
  count: number;
  /** Your scene's units in a metre. */
  unit?: number;
  /** For a floor that isn't flat and straight, such as a bent tunnel: gets metres on the floor, gives a place in your scene. */
  place?: (x: number, z: number) => Placed;
  /** For a belt that carries everybody, on a floor with `round`: the share of the parties, from 0 to 1, that stroll on towards +z, on the left. The others stand on the right and look about. Your `place` adds the belt's own way. */
  ahead?: number;
  /** The direction people rest in, 0 being +z. They turn their heads and shoulders to what they see from there, not their backs to it. Without it they face the glass; on a belt it is 0. */
  facing?: number;
  outfit?: Outfit;
  /** Draws everybody with every detail. The light shape is enough for silhouettes and for people a few metres away. */
  near?: boolean;
  shadows?: boolean;
  seed?: number;
  random?: Random;
  shade?: Shade;
}

/** One visitor, for a camera that steps round people. */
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

interface Party {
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

const ROOT = JOINTS[BONES.indexOf("root")];
const SHOULDER = JOINTS[BONES.indexOf("upperarm01.L")];
const UP = new Vector3(0, 1, 0);

class Someone implements Visitor, Walker {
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
  yawSpeed = 0;
  pitchSpeed = 0;
  hip = 0;
  sway = 0;
  lean = 1;
  leanLeft = 0;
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
    if (child) bones.head.scale.setScalar(1.24);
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
    Object.assign(now, { x: this.x, z: this.z, heading: this.heading, hip: this.hip, sway: this.sway, yaw: this.yaw, pitch: this.pitch, gesture: this.changed });
    for (const side of SIDES) {
      const { x, z, heading, lift, pitch } = feet[side];
      Object.assign(now.feet[side], { x, z, heading, lift, pitch });
    }
  }
}

/** How far a party in single file reaches back from its first member. */
const long = (party: Party) => party.members[party.members.length - 1].slot[1];

const [bend, first, second, other] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
const [turnA, turnB] = [new Quaternion(), new Quaternion()];

/** Visitors who stroll through a hall, stop at the glass, follow the animals with their eyes, point, film, talk and walk on. */
export class Visitors {
  readonly group = new Group();
  readonly people: readonly Visitor[];
  private readonly everyone: Someone[] = [];
  private readonly parties: Party[] = [];
  private readonly floor: VisitorOptions;
  private readonly random: Random;
  private readonly material: Material;
  private readonly shapes: BufferGeometry[] = [];
  private readonly unit: number;
  /** On a belt: where those who stroll and those who stand keep to, and where it starts. */
  private readonly belt?: { left: number; right: number; start: number; round: number };
  private readonly facing?: number;
  private clock?: number;
  private seconds = 0;

  constructor(shape: Body, options: VisitorOptions) {
    this.floor = options;
    this.unit = options.unit ?? 1;
    this.random = options.random ?? seeded(options.seed ?? 1);
    const { random } = this;
    const { round, ahead } = options;
    if (round && ahead !== undefined) {
      const [across, along] = [options.areas[0].map((at) => at[0]), options.areas[0].map((at) => at[1])];
      const [low, high] = [min(...across), max(...across)];
      const edge = min(0.27, (high - low) / 3);
      this.belt = { left: high - edge, right: low + edge, start: min(...along), round };
    }
    this.facing = options.facing ?? (this.belt ? 0 : undefined);
    const outfit = options.outfit ?? "everyday";
    this.material = materialFor(outfit, options.shade);
    this.group.name = "people";
    const looks = min(options.count, options.near ? 6 : 12);
    for (let i = 0; i < looks; i++) this.shapes.push(dress(shape, { outfit, far: !options.near }, random));
    let left = options.count;
    while (left > 0) {
      const chance = random();
      const adults = left > 1 && chance > 0.32 ? 2 : 1;
      const children = left > adults && chance > 0.62 ? min(left - adults, random() < 0.3 ? 2 : 1) : 0;
      this.invite(adults, children, options.shadows ?? false);
      left -= adults + children;
    }
    this.people = this.everyone;
    for (const one of this.everyone) {
      one.keep();
      one.keep();
    }
    this.draw(1);
  }

  private invite(adults: number, children: number, shadows: boolean) {
    const { random } = this;
    const members: Someone[] = [];
    for (let i = 0; i < adults + children; i++) {
      const child = i >= adults;
      const one = new Someone(pick(this.shapes, random), this.material, child ? 0.98 + random() * 0.32 : 1.56 + random() * 0.3, child, this.unit, random);
      one.mesh.castShadow = shadows;
      one.mesh.receiveShadow = shadows;
      // side by side, children at the outside with a hand to hold
      const beside = child ? (i === adults ? -0.5 : (adults - 1) * 0.62 + 0.5) : i * 0.62;
      one.slot = [beside, child ? 0.12 : random() * 0.16];
      if (child) {
        one.parent = members[i === adults ? 0 : adults - 1];
        one.hand = i === adults ? "L" : "R";
      }
      members.push(one);
      this.everyone.push(one);
      this.group.add(one.root);
    }
    const ahead = this.floor.ahead ?? 0;
    const party: Party = { members, state: "stay", left: 1 + random() * 16, x: 0, z: 0, leaving: false, eye: { x: 0, y: 2, z: 0, vx: 0, vz: 0, left: 0 }, pointing: 0, strolls: this.belt !== undefined && (this.parties.length * ahead) % 1 >= 1 - ahead };
    if (this.belt) for (const [i, one] of members.entries()) one.slot = [0, i * (party.strolls ? 0.8 : 0.62)];
    this.parties.push(party);
    [party.x, party.z] = this.spot(party, false);
    const glass = nearestGlass(this.floor, party.x, party.z);
    const heading = this.facing ?? atan2(glass.x - party.x, glass.z - party.z);
    for (const one of members) {
      const [x, z] = this.slotOf(party, one, heading);
      Object.assign(one, { x, z, heading: heading + (random() - 0.5) * 0.4 });
      Object.assign(one.feet, new Feet(one));
    }
  }

  /** A free place near the glass, away from the other parties. */
  private spot(party: Party, walking: boolean): [number, number] {
    const { floor, random, belt } = this;
    if (belt) {
      const x = party.strolls ? belt.left : belt.right;
      let [best, room] = [belt.start, Number.NEGATIVE_INFINITY];
      for (let tries = 0; tries < 24; tries++) {
        const z = belt.start + random() * belt.round;
        // the free length in front of the party and behind it, with those in the same file
        let free = belt.round;
        for (const one of this.parties) {
          if (one === party || one.strolls !== party.strolls) continue;
          const gap = between(floor, z, one.z);
          free = min(free, gap > 0 ? gap - long(one) : -gap - long(party));
        }
        if (free > room) [best, room] = [z, free];
        if (room > 1.2 + random() * 2) break;
      }
      return [x, best];
    }
    let kept: [number, number] | undefined;
    for (let tries = 0; tries < 60; tries++) {
      const glass = alongGlass(floor, random());
      const back = 0.7 + random() ** 1.4 * 2.2;
      const across = random() < 0.5 ? 1 : -1;
      const [x, z] = [glass.x - glass.alongZ * back * across, glass.z + glass.alongX * back * across];
      if (!isFree(floor, x, z, 0.45)) continue;
      if (walking && !isClear(floor, [party.x, party.z], [x, z])) continue;
      kept ??= [x, z];
      const near = this.parties.some((one) => one !== party && one.state !== "away" && hypot(one.x - x, one.z - z) < 1.1 + 0.35 * (one.members.length + party.members.length));
      const far = walking && hypot(party.x - x, party.z - z) > 9 && random() < 0.7;
      if (!near && !far) return [x, z];
    }
    return kept ?? (walking ? [party.x, party.z] : this.anywhere());
  }

  private anywhere(): [number, number] {
    const [outline] = this.floor.areas;
    const middle = outline.reduce(([x, z], [px, pz]) => [x + px / outline.length, z + pz / outline.length], [0, 0]);
    return [middle[0], middle[1]];
  }

  private slotOf(party: Party, one: Someone, heading: number): [number, number] {
    if (this.belt) return [party.x + one.slot[0], party.z - one.slot[1]];
    const wide = one.slot[0] - (party.members.length - 1) * 0.2;
    const back = one.slot[1];
    let [x, z] = [party.x + cos(heading) * wide - sin(heading) * back, party.z - sin(heading) * wide - cos(heading) * back];
    if (!isFree(this.floor, x, z)) [x, z] = [mix(party.x, x, 0.4), mix(party.z, z, 0.4)];
    return [x, z];
  }

  private think(party: Party) {
    const { floor, random } = this;
    party.left -= TICK;
    party.pointing = max(0, party.pointing - TICK);
    const leader = party.members[0];
    const { eye } = party;
    eye.left -= TICK;
    eye.x += eye.vx * TICK;
    eye.z += eye.vz * TICK;
    if (eye.left <= 0 && this.belt) {
      // Something ahead, to one side or the other, or overhead: what can be seen without turning round.
      const line = pick(floor.glass, random);
      const glass = nearestGlass({ ...floor, glass: line ? [line] : [] }, leader.x, leader.z);
      const way = party.strolls ? this.strolling(party) : 0;
      Object.assign(eye, { x: glass.x + (glass.x - leader.x) * 0.6, z: leader.z + way * 2 + 0.3 + random() * 3.2, y: 1 + random() ** 1.3 * 3.2, vx: 0, vz: way + (random() - 0.5) * 0.9, left: 3 + random() * 5 });
    } else if (eye.left <= 0) {
      const glass = nearestGlass(floor, leader.x, leader.z);
      const [side, speed] = [(random() - 0.5) * 5, (random() - 0.5) * 1.1];
      const behind = 1.5 / max(glass.far, 0.3);
      Object.assign(eye, { x: glass.x + (glass.x - leader.x) * behind + glass.alongX * side, z: glass.z + (glass.z - leader.z) * behind + glass.alongZ * side, y: 1 + random() ** 1.5 * 3.4, vx: glass.alongX * speed, vz: glass.alongZ * speed, left: 3 + random() * 6 });
    }
    if (this.belt) {
      if (party.strolls) party.z += this.strolling(party) * TICK;
      return;
    }
    if (party.state === "stay" && party.left <= 0) {
      if (floor.doors?.length && random() < 0.22) {
        const door = floor.doors.filter((at) => isClear(floor, [party.x, party.z], at));
        if (door.length) {
          [party.x, party.z] = pick(door, random);
          party.leaving = true;
          party.state = "go";
          party.left = 40;
          return;
        }
      }
      const walkway = floor.walkways?.length && random() < 0.45 ? pick(floor.walkways, random) : undefined;
      party.walkway = walkway;
      [party.x, party.z] = walkway ? walkway.from : this.spot(party, true);
      party.state = "go";
      party.left = 40;
    } else if (party.state === "go") {
      const there = party.members.every((one) => {
        const [x, z] = this.goal(party, one);
        return hypot(one.x - x, one.z - z) < 0.22;
      });
      if (!there && party.left > 0) return;
      if (party.walkway) {
        party.state = "ride";
        party.left = hypot(party.walkway.to[0] - party.x, party.walkway.to[1] - party.z) / party.walkway.speed;
      } else if (party.leaving) {
        party.state = "away";
        party.left = 3 + random() * 12;
      } else {
        party.state = "stay";
        party.left = 9 + random() * 20;
      }
    } else if (party.state === "ride") {
      const { from, to, speed } = party.walkway as Walkway;
      const long = hypot(to[0] - from[0], to[1] - from[1]) || 1;
      party.x += ((to[0] - from[0]) / long) * speed * TICK;
      party.z += ((to[1] - from[1]) / long) * speed * TICK;
      if (party.left > 0) return;
      party.walkway = undefined;
      party.state = "stay";
      party.left = 0;
    } else if (party.state === "away" && party.left <= 0) {
      const door = pick(floor.doors ?? [[party.x, party.z] as Spot], random);
      [party.x, party.z] = door;
      for (const one of party.members) {
        [one.x, one.z] = [door[0] + (random() - 0.5) * 0.3, door[1] + (random() - 0.5) * 0.3];
        Object.assign(one.feet, new Feet(one));
        one.keep();
        one.keep();
      }
      party.leaving = false;
      [party.x, party.z] = this.spot(party, true);
      party.state = "go";
      party.left = 40;
    }
  }

  /** How fast a party strolls along the belt: at its slowest member's pace, or behind those in front. */
  private strolling(party: Party): number {
    let gap = Number.POSITIVE_INFINITY;
    for (const next of this.parties) {
      if (next === party || !next.strolls) continue;
      const round = this.floor.round ?? 0;
      const on = (((next.z - party.z) % round) + round) % round;
      gap = min(gap, on - long(next));
    }
    return min(...party.members.map((one) => one.pace)) * max(0, min(1, (gap - 0.8) / 0.8));
  }

  /** Where somebody wants to be now. */
  private goal(party: Party, one: Someone): [number, number] {
    if (party.leaving) return [party.x, party.z];
    if (this.belt) return this.slotOf(party, one, 0);
    const { walkway } = party;
    if (walkway) {
      // one behind the other, to the side of the walkway
      const heading = atan2(walkway.to[0] - walkway.from[0], walkway.to[1] - walkway.from[1]);
      const back = party.members.indexOf(one) * 0.55;
      return [party.x - sin(heading) * back, party.z - cos(heading) * back];
    }
    const glass = nearestGlass(this.floor, party.x, party.z);
    return this.slotOf(party, one, atan2(glass.x - party.x, glass.z - party.z));
  }

  private move(party: Party, one: Someone) {
    const { floor, random } = this;
    const riding = party.state === "ride";
    const [goalX, goalZ] = this.goal(party, one);
    const [dx, dz] = [goalX - one.x, goalZ - one.z];
    const far = hypot(dx, dz);
    let [wantX, wantZ] = [0, 0];
    if (riding) {
      const { from, to, speed } = party.walkway as Walkway;
      const long = hypot(to[0] - from[0], to[1] - from[1]) || 1;
      one.groundX = ((to[0] - from[0]) / long) * speed;
      one.groundZ = ((to[1] - from[1]) / long) * speed;
      wantX = one.groundX + dx * 0.4;
      wantZ = one.groundZ + dz * 0.4;
    } else {
      one.groundX = one.groundZ = 0;
      const slowest = min(...party.members.map((member) => member.pace));
      const late = min(1.35, 0.9 + far * 0.08);
      const wait = party.state === "go" && one === party.members[0] && party.members.some((member) => hypot(member.x - one.x, member.z - one.z) > 2.2) ? 0.55 : 1;
      const steady = party.strolls ? this.strolling(party) : 0;
      const speed = steady > 0 ? steady : far < 0.1 ? 0 : min(slowest * late * wait, far * 1.1);
      if (party.strolls) [wantX, wantZ] = [dx * 0.8, steady + dz * 0.8];
      else if (far > 0) [wantX, wantZ] = [(dx / far) * speed, (dz / far) * speed];
      // people keep a little room, more so while they walk
      for (const next of this.everyone) {
        if (next === one || !next.root.visible) continue;
        const [awayX, awayZ] = [one.x - next.x, between(floor, next.z, one.z)];
        const apart = hypot(awayX, awayZ) || 0.01;
        const room = next.parent === one || one.parent === next ? 0.34 : this.belt ? 0.44 : 0.52;
        const reachOut = speed > 0.2 && !this.belt ? room + 0.35 : room;
        if (apart > reachOut) continue;
        const push = ((reachOut - apart) / reachOut) * (speed > 0.2 ? 1.1 : 0.5);
        // step aside to the same hand, so that two who meet pass each other
        wantX += (awayX / apart) * push + (awayZ / apart) * push * (speed > 0.2 ? 0.6 : 0);
        wantZ += (awayZ / apart) * push - (awayX / apart) * push * (speed > 0.2 ? 0.6 : 0);
      }
      for (const thing of floor.avoid ?? []) {
        const [awayX, awayZ] = [one.x - thing.x, one.z - thing.z];
        const apart = hypot(awayX, awayZ) || 0.01;
        const push = max(0, thing.r + 0.6 - apart) * 1.6;
        wantX += (awayX / apart) * push;
        wantZ += (awayZ / apart) * push;
      }
    }
    // nobody runs, whoever is in the way
    const most = 1.3 / max(1.3, hypot(wantX - one.groundX, wantZ - one.groundZ));
    wantX = one.groundX + (wantX - one.groundX) * most;
    wantZ = one.groundZ + (wantZ - one.groundZ) * most;
    const ease = min(1, TICK * 3.2);
    one.vx += (wantX - one.vx) * ease;
    one.vz += (wantZ - one.vz) * ease;
    const onFloor = isFree(floor, one.x, one.z, 0);
    const free = (x: number, z: number) => riding || party.leaving || !onFloor || isFree(floor, x, z, 0);
    if (free(one.x + one.vx * TICK, one.z)) one.x += one.vx * TICK;
    else one.vx = 0;
    if (free(one.x, one.z + one.vz * TICK)) one.z += one.vz * TICK;
    else one.vz = 0;

    const speed = hypot(one.vx - one.groundX, one.vz - one.groundZ);
    let facing = one.heading;
    if (speed > 0.22) facing = atan2(one.vx - one.groundX, one.vz - one.groundZ);
    else if (riding) facing = atan2(one.groundX, one.groundZ) + 0.5 * turnBetween(atan2(one.groundX, one.groundZ), atan2(party.eye.x - one.x, party.eye.z - one.z));
    else if (this.facing !== undefined) {
      const { facing: rest } = this;
      const friend = one.look === "friend" ? this.friend(party, one) : undefined;
      const toward = friend ?? party.eye;
      facing = rest + 0.5 * max(-1.5, min(1.5, turnBetween(rest, atan2(toward.x - one.x, toward.z - one.z))));
    } else if (far < 0.4) {
      const glass = nearestGlass(floor, one.x, one.z);
      facing = atan2(glass.x - one.x, glass.z - one.z);
      facing += 0.45 * max(-1, min(1, turnBetween(facing, atan2(party.eye.x - one.x, party.eye.z - one.z))));
      const friend = this.friend(party, one);
      if (one.look === "friend" && friend) facing += 0.4 * turnBetween(facing, atan2(friend.x - one.x, friend.z - one.z));
    }
    const turn = turnBetween(one.heading, facing);
    if (speed > 0.22 || abs(turn) > 0.3 || one.feet.L.part < 1 || one.feet.R.part < 1) one.heading += max(-2.6, min(2.6, turn * 3.2)) * TICK;
    one.feet.tick(one, TICK);
    this.behave(party, one, speed, random);
  }

  private friend(party: Party, one: Someone): Someone | undefined {
    return one.parent ?? party.members.find((member) => member !== one);
  }

  private behave(party: Party, one: Someone, speed: number, random: Random) {
    one.until -= TICK;
    one.changed = min(1, one.changed + TICK / 0.75);
    const walking = speed > 0.3;
    const friend = this.friend(party, one);
    if (walking) {
      if (one.gesture !== "hang" && one.gesture !== "pockets") one.gestureTo("hang");
      if (one.until <= 0) {
        one.until = 1.5 + random() * 3;
        one.look = random() < 0.5 ? "eye" : friend && random() < 0.4 ? "friend" : "ahead";
      }
    } else if (one.until <= 0) {
      const chance = random();
      one.until = 3 + random() * 6;
      one.look = "eye";
      if (party.pointing > 0) one.until = party.pointing;
      else if (chance < 0.2 && !one.parent) {
        one.gestureTo("point");
        one.until = party.pointing = 2.4 + random() * 1.8;
        party.eye.left = max(party.eye.left, one.until);
        // the others look where the finger goes
        for (const member of party.members) if (member !== one) member.until = min(member.until, 0.25 + random() * 0.5);
      } else if (chance < 0.34 && !one.child) {
        one.gestureTo("film");
        one.until += 4;
      } else if (chance < 0.4 && !one.child) {
        one.gestureTo("text");
        one.look = "phone";
      } else if (chance < 0.62 && friend) {
        one.gestureTo("talk");
        one.look = "friend";
        one.until = 2 + random() * 2.5;
        if (friend.gesture !== "film") {
          friend.look = "friend";
          friend.until = max(friend.until, one.until * 0.8);
        }
      } else one.gestureTo(pick(one.child ? (["hang", "hang", "behind"] as const) : (["hang", "crossed", "behind", "pockets", "chin", "hang"] as const), random));
    }
    // Eyes: a quick turn that settles, like a real glance.
    let [yaw, pitch] = [0, 0.04];
    const gaze = (x: number, y: number, z: number) => {
      yaw = turnBetween(one.heading, atan2(x - one.x, z - one.z));
      pitch = -atan2(y - one.tall * 0.93, max(0.5, hypot(x - one.x, z - one.z)));
    };
    if (one.look === "eye") gaze(party.eye.x, party.eye.y, party.eye.z);
    else if (one.look === "friend" && friend) {
      gaze(friend.x, friend.tall * 0.93, friend.z);
      pitch += 0.05 * sin(this.seconds * 5 + one.phase) * (sin(this.seconds * 0.9 + one.phase) > 0.2 ? 1 : 0);
    } else if (one.look === "phone") pitch = 0.55;
    yaw = abs(yaw) > 2 ? 0 : max(-1.25, min(1.25, yaw));
    pitch = max(-0.75, min(0.6, pitch));
    one.yawSpeed += ((yaw - one.yaw) * 34 - one.yawSpeed * 11) * TICK;
    one.pitchSpeed += ((pitch - one.pitch) * 34 - one.pitchSpeed * 11) * TICK;
    one.yaw += one.yawSpeed * TICK;
    one.pitch += one.pitchSpeed * TICK;

    // Weight: over the standing foot while walking, resting on one leg while standing.
    one.leanLeft -= TICK;
    if (one.leanLeft <= 0) {
      one.lean = one.lean > 0 ? -0.6 - random() * 0.4 : 0.6 + random() * 0.4;
      one.leanLeft = 4 + random() * 8;
    }
    const lifted = one.feet.L.part < 1 ? -1 : one.feet.R.part < 1 ? 1 : 0;
    const over = walking || lifted ? lifted * 0.014 : one.lean * 0.024;
    one.sway += (over - one.sway) * min(1, TICK * (walking ? 7 : 2.2));
    // The hips ride as high as the legs allow.
    let high = -0.006;
    for (const side of SIDES) high = min(high, hipRoom(side, this.footing(one, side), one.sway));
    one.hip += (max(-0.07, high) - one.hip) * min(1, TICK * 16);
  }

  private footing({ feet, x, z, tall, heading }: Someone, side: Side): Footing {
    const foot = feet[side];
    const [offX, offZ] = [(foot.x - x) / tall, (foot.z - z) / tall];
    return { ahead: offX * sin(heading) + offZ * cos(heading), beside: offX * cos(heading) - offZ * sin(heading), lift: foot.lift / tall, pitch: foot.pitch };
  }

  /** Moves everybody on to `time`, in seconds. */
  update(time: number) {
    this.clock ??= time;
    if (time - this.clock > LONGEST || time < this.clock - TICK) this.clock = time - TICK;
    while (this.clock + TICK <= time) {
      this.clock += TICK;
      this.seconds += TICK;
      for (const party of this.parties) this.think(party);
      for (const party of this.parties) {
        for (const one of party.members) {
          if (party.state !== "away") this.move(party, one);
          one.keep();
        }
      }
    }
    this.draw((time - this.clock) / TICK);
  }

  private draw(part: number) {
    const time = this.seconds + (part - 1) * TICK;
    for (const party of this.parties) {
      for (const one of party.members) {
        one.root.visible = party.state !== "away" && !one.hidden;
        if (party.state !== "away") this.set(one, part, time);
      }
      for (const one of party.members) if (one.parent && one.root.visible) this.holdHands(one, one.parent);
    }
  }

  /** Puts one person's bones where they belong between the last two moments. */
  private set(one: Someone, part: number, time: number) {
    const { bones, last, now, tall } = one;
    const at = (name: "x" | "z" | "hip" | "sway" | "yaw" | "pitch" | "gesture") => mix(last[name], now[name], part);
    const [x, z] = [at("x"), at("z")];
    const heading = last.heading + turnBetween(last.heading, now.heading) * part;
    const lap = laps(this.floor, z);
    const placed = this.floor.place?.(x, z - lap) ?? { x: x * this.unit, z: (z - lap) * this.unit };
    one.root.position.set(placed.x, placed.y ?? 0, placed.z);
    one.root.rotation.y = heading + (placed.turn ?? 0);
    const sway = at("sway");
    const drop = at("hip");
    bones.root.position.set(ROOT[0] + sway, ROOT[1] + drop, ROOT[2]);

    let stepping = 0;
    for (const side of SIDES) {
      const [a, b] = [last.feet[side], now.feet[side]];
      const [offX, offZ] = [(mix(a.x, b.x, part) - x) / tall, (mix(a.z, b.z, part) - z) / tall];
      const ahead = offX * sin(heading) + offZ * cos(heading);
      stepping += outward(side) * ahead;
      placeLeg(bones, side, { ahead, beside: offX * cos(heading) - offZ * sin(heading), lift: mix(a.lift, b.lift, part) / tall, pitch: mix(a.pitch, b.pitch, part), turn: turnBetween(heading, a.heading + turnBetween(a.heading, b.heading) * part) }, sway, drop);
    }

    const breath = sin(time * 1.5 + one.phase);
    const [yaw, pitch] = [at("yaw"), at("pitch")];
    const twist = max(-0.2, min(0.2, stepping * 0.4));
    bones.spine05.rotation.set(0.015, twist * 0.5, -sway * 3.2);
    bones.spine03.rotation.set(0.012 * breath + 0.02, yaw * 0.12, sway * 2.4);
    bones.spine01.rotation.set(-0.008 * breath + min(0, pitch) * 0.12, yaw * 0.16, sway * 0.8);
    bones.neck01.rotation.set(pitch * 0.35, yaw * 0.3, 0);
    bones.head.rotation.set(pitch * 0.5, yaw * 0.42, 0.05 * sin(time * 0.31 + one.phase));

    const change = smooth(min(1, at("gesture")));
    for (const side of SIDES) {
      const out = outward(side);
      this.shapeArm(one, side, one.before, stepping, time);
      turnA.copy(bones[`upperarm01.${side}`].quaternion);
      turnB.copy(bones[`lowerarm01.${side}`].quaternion);
      this.shapeArm(one, side, one.gesture, stepping, time);
      bones[`upperarm01.${side}`].quaternion.slerpQuaternions(turnA, bones[`upperarm01.${side}`].quaternion, change);
      bones[`lowerarm01.${side}`].quaternion.slerpQuaternions(turnB, bones[`lowerarm01.${side}`].quaternion, change);
      bones[`shoulder01.${side}`].rotation.set(0, 0, out * -0.03 + 0.006 * breath * out);
    }
    one.phone.visible = (one.gesture === "film" || one.gesture === "text") && change > 0.55;
  }

  private shapeArm(one: Someone, side: Side, gesture: Gesture, stepping: number, time: number) {
    const out = outward(side);
    const pointing = gesture === "point" && side === (one.yaw > 0.15 ? "L" : "R");
    const [upper, lower]: ArmShape = pointing ? HANG : GESTURES[gesture][side];
    first.set(upper[0] * out, upper[1], upper[2]);
    second.set(lower[0] * out, lower[1], lower[2]);
    if (gesture === "hang" || gesture === "point" || gesture === "text" || gesture === "talk") {
      // each arm goes with the other side's leg
      if (upper === HANG[0]) {
        first.z -= stepping * out * 1.1;
        second.z -= stepping * out * 1.5 - abs(stepping) * 0.25;
      }
    }
    if (pointing) {
      first.set(sin(one.yaw * 0.8), sin(-one.pitch * 0.9) - 0.06, cos(one.yaw * 0.8)).addScaledVector(UP, 0.03 * sin(time * 1.7));
      second.copy(first).addScaledVector(UP, 0.08);
    } else if (gesture === "talk" && side === "R") {
      second.y += 0.35 * sin(time * 3.1 + one.phase) * (0.6 + 0.4 * sin(time * 1.3));
      second.x += 0.25 * sin(time * 2.3 + one.phase);
    }
    layLimb(one.bones, ARMS[side], first.normalize(), second.normalize());
  }

  /** Brings a child's hand and the hand of the grown-up beside it together, as long as they are close enough. */
  private holdHands(child: Someone, parent: Someone) {
    const free = (one: Someone, side: Side) => one.gesture === "hang" || (side === "L" && (one.gesture === "talk" || one.gesture === "text")) || (one.gesture === "point" && (one.yaw > 0.15 ? "L" : "R") !== side);
    const theirs: Side = child.hand === "L" ? "R" : "L";
    if (!free(child, child.hand) || !free(parent, theirs)) return;
    const shoulderOf = (one: Someone, side: Side, into: Vector3) => {
      const { heading, x, z } = one.now;
      const wide = outward(side) * SHOULDER[0] * one.tall;
      return into.set(x + cos(heading) * wide, SHOULDER[1] * one.tall, z - sin(heading) * wide);
    };
    const [small, big] = [shoulderOf(child, child.hand, new Vector3()), shoulderOf(parent, theirs, new Vector3())];
    const apart = hypot(small.x - big.x, small.z - big.z);
    if (apart > 0.62 || abs(turnBetween(child.now.heading, parent.now.heading)) > 0.9) return;
    const meet = new Vector3().lerpVectors(small, big, 0.5);
    meet.y = max(big.y - 0.27 * parent.tall, small.y - 0.12 * child.tall);
    for (const [one, side, shoulder] of [[child, child.hand, small], [parent, theirs, big]] as const) {
      other.copy(meet).sub(shoulder).applyAxisAngle(UP, -one.now.heading).divideScalar(one.tall);
      reach(ARMS[side], other, bend.set(outward(side) * 0.4, -0.5, -0.8), first, second);
      layLimb(one.bones, ARMS[side], first, second);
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
    this.group.clear();
    this.everyone.length = 0;
    this.parties.length = 0;
  }
}

/** Loads the figure and fills a hall with visitors. */
export const createVisitors = async (options: VisitorOptions): Promise<Visitors> => new Visitors(await loadBody(), options);
