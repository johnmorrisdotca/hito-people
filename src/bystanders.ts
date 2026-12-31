import { behave } from "./behave.ts";
import { turnBetween } from "./feet.ts";
import { placeBones } from "./figure.ts";
import type { Floor } from "./floor.ts";
import type { Gesture } from "./gestures.ts";
import type { Random } from "./random.ts";
import { friendOf, type Party, type Someone, TICK } from "./visitor.ts";
import type { VisitorOptions } from "./visitors.ts";

const { sin, cos, atan2, hypot, min, max, abs, PI } = Math;
/** After a pause they go on from where they were. */
const LONGEST = 3;
/** Two people closer than this belong together. */
const TOGETHER = 1.7;

interface Bystander {
  one: Someone;
  y: number;
  /** Where they belong, and which way they face there. */
  homeX: number;
  homeZ: number;
  turn: number;
  /** How far they may go from there without meeting anybody. */
  room: number;
  goalX: number;
  goalZ: number;
  /** Seconds until they go somewhere else. */
  left: number;
  floor: Floor & Pick<VisitorOptions, "place">;
}

/**
 * People who stand about in one place: they look round, talk, point, film for a moment, shift their weight and take a few steps.
 * Those who stand close to each other form a group, and look and talk together.
 */
export class Bystanders {
  private readonly all: Bystander[] = [];
  private readonly parties = new Map<Party, Bystander[]>();
  private readonly random: Random;
  private seconds = 0;
  private over = 0;

  constructor(random: Random) {
    this.random = random;
  }

  add(one: Someone, y: number, fond?: Gesture, mostRoom = 0.55) {
    const { random } = this;
    one.fond = fond;
    one.dances = fond === "cheer";
    one.until = random() * 3.5;
    one.gestureTo(random() < 0.5 ? "hang" : one.child ? "behind" : "crossed");
    one.changed = 1;
    const place = (x: number, z: number) => ({ x, z, y });
    const made: Bystander = {
      one,
      y,
      homeX: one.x,
      homeZ: one.z,
      turn: one.heading,
      room: mostRoom,
      goalX: one.x,
      goalZ: one.z,
      left: 0.5 + random() * 9,
      floor: { areas: [], glass: [], place },
    };
    let [party, near] = [undefined as Party | undefined, TOGETHER];
    for (const [other, members] of this.parties) {
      for (const member of members) {
        const apart = hypot(member.homeX - one.x, member.homeZ - one.z);
        if (abs(member.y - y) > 0.3) continue;
        // each keeps to their own half of the way between them
        const room = max(0, (apart - 0.5) / 2);
        made.room = min(made.room, room);
        member.room = min(member.room, room);
        if (members.length < 3 && apart < near) [party, near] = [other, apart];
      }
    }
    if (!party) {
      party = {
        members: [],
        state: "stay",
        left: 0,
        x: one.x,
        z: one.z,
        leaving: false,
        eye: { x: 0, y: 2, z: 0, vx: 0, vz: 0, left: 0 },
        pointing: 0,
        strolls: false,
      };
      this.parties.set(party, []);
    }
    party.members.push(one);
    this.parties.get(party)?.push(made);
    this.all.push(made);
    one.keep();
    one.keep();
    placeBones(one, 1, 0, made.floor, 1);
  }

  /** Something to look at in front of the group, which moves on. */
  private watch(party: Party, [first]: Bystander[]) {
    const { random } = this;
    const { eye } = party;
    party.pointing = max(0, party.pointing - TICK);
    eye.left -= TICK;
    eye.x += eye.vx * TICK;
    eye.z += eye.vz * TICK;
    if (eye.left > 0) return;
    const side = (random() - 0.5) * 2;
    const far = 3 + random() * 3;
    const way = first.turn + side;
    const speed = (random() - 0.5) * 1.4;
    Object.assign(eye, {
      x: first.homeX + sin(way) * far,
      z: first.homeZ + cos(way) * far,
      y: 1 + random() ** 1.4 * 3,
      vx: cos(first.turn) * speed,
      vz: -sin(first.turn) * speed,
      left: 2.5 + random() * 4.5,
    });
  }

  private move(party: Party, member: Bystander) {
    const { random } = this;
    const { one } = member;
    member.left -= TICK;
    if (member.left <= 0) {
      const [way, far] = [random() * 2 * PI, member.room * (0.5 + 0.5 * random())];
      member.goalX = member.homeX + sin(way) * far;
      member.goalZ = member.homeZ + cos(way) * far;
      member.left = 5 + random() * 9;
    }
    const [dx, dz] = [member.goalX - one.x, member.goalZ - one.z];
    const far = hypot(dx, dz);
    const speed = far < 0.03 ? 0 : min(0.55, 0.12 + far * 1.4);
    const ease = min(1, TICK * 4);
    one.vx += ((far ? dx / far : 0) * speed - one.vx) * ease;
    one.vz += ((far ? dz / far : 0) * speed - one.vz) * ease;
    one.x += one.vx * TICK;
    one.z += one.vz * TICK;
    let facing = member.turn + 0.5 * max(-1.3, min(1.3, turnBetween(member.turn, atan2(party.eye.x - one.x, party.eye.z - one.z))));
    const friend = one.look === "friend" ? friendOf(party, one) : undefined;
    if (friend) facing += 0.55 * turnBetween(facing, atan2(friend.x - one.x, friend.z - one.z));
    const turn = turnBetween(one.heading, facing);
    if (abs(turn) > 0.25 || one.feet.L.part < 1 || one.feet.R.part < 1) one.heading += max(-2.4, min(2.4, turn * 3)) * TICK;
    one.feet.tick(one, TICK);
    // short steps, with the hands where they were
    behave(party, one, min(0.29, hypot(one.vx, one.vz)), random, this.seconds);
  }

  update(step: number) {
    this.over = min(LONGEST, this.over + max(0, step));
    while (this.over >= TICK) {
      this.over -= TICK;
      this.seconds += TICK;
      for (const [party, members] of this.parties) {
        this.watch(party, members);
        for (const member of members) {
          this.move(party, member);
          member.one.keep();
        }
      }
    }
    const part = this.over / TICK;
    for (const { one, floor } of this.all) placeBones(one, part, this.seconds + (part - 1) * TICK, floor, 1);
  }

  clear() {
    this.all.length = 0;
    this.parties.clear();
  }
}
