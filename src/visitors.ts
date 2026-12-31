import { Group } from "three";
import type { BufferGeometry, Material, Mesh, SkinnedMesh } from "three";
import { behave } from "./behave.ts";
import { type Body, loadBody } from "./body.ts";
import type { Age } from "./faces.ts";
import { Feet, turnBetween } from "./feet.ts";
import { holdHands, placeBones } from "./figure.ts";
import { alongGlass, between, type Floor, isClear, isFree, isWayOut, nearestGlass, type Spot, type Walkway } from "./floor.ts";
import type { Shade } from "./gear.ts";
import { dress, type Outfit } from "./looks.ts";
import { materialFor } from "./person.ts";
import { pick, type Random, seeded } from "./random.ts";
import { friendOf, long, type Party, Someone, TICK, type Visitor } from "./visitor.ts";

const { sin, cos, atan2, hypot, min, max, abs } = Math;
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
  private readonly little: BufferGeometry[] = [];
  private readonly dress: (age?: Age) => BufferGeometry;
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
    this.dress = (age) => dress(shape, { outfit, age, far: !options.near }, random);
    const looks = min(options.count, options.near ? 10 : 14);
    for (let i = 0; i < looks; i++) this.shapes.push(this.dress());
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
      const shapes = child ? this.little : this.shapes;
      // a child for every third look of the grown-ups
      if (child && shapes.length * 3 < this.shapes.length) shapes.push(this.dress("child"));
      const one = new Someone(shapes[this.everyone.length % shapes.length], this.material, child ? 0.98 + random() * 0.32 : 1.56 + random() * 0.3, child, this.unit, random);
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
      // a walk worth taking, and now and then a long one
      const way = hypot(party.x - x, party.z - z);
      if (!near && !(walking && (way < 1.5 || (way > 9 && random() < 0.7)))) return [x, z];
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
    // beside the others, or else on their other side, or else close behind
    for (const part of [1, -1, 0.4, -0.4]) {
      const [x, z] = [party.x + cos(heading) * wide * part - sin(heading) * back, party.z - sin(heading) * wide * part - cos(heading) * back];
      if (isFree(this.floor, x, z)) return [x, z];
    }
    return [party.x, party.z];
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
        const door = floor.doors.filter((at) => isWayOut(floor, [party.x, party.z], at));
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
      const friend = one.look === "friend" ? friendOf(party, one) : undefined;
      const toward = friend ?? party.eye;
      facing = rest + 0.5 * max(-1.5, min(1.5, turnBetween(rest, atan2(toward.x - one.x, toward.z - one.z))));
    } else if (far < 0.4) {
      const glass = nearestGlass(floor, one.x, one.z);
      facing = atan2(glass.x - one.x, glass.z - one.z);
      facing += 0.45 * max(-1, min(1, turnBetween(facing, atan2(party.eye.x - one.x, party.eye.z - one.z))));
      const friend = friendOf(party, one);
      if (one.look === "friend" && friend) facing += 0.4 * turnBetween(facing, atan2(friend.x - one.x, friend.z - one.z));
    }
    const turn = turnBetween(one.heading, facing);
    if (speed > 0.22 || abs(turn) > 0.3 || one.feet.L.part < 1 || one.feet.R.part < 1) one.heading += max(-2.6, min(2.6, turn * 3.2)) * TICK;
    one.feet.tick(one, TICK);
    behave(party, one, speed, random, this.seconds);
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
        if (party.state !== "away") placeBones(one, part, time, this.floor, this.unit);
      }
      for (const one of party.members) if (one.parent && one.root.visible) holdHands(one, one.parent);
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
