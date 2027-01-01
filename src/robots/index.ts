import { Group, type Mesh } from "three";
import { type Random, seeded } from "../random.ts";
import { Attendant, type AttendantPlace } from "./attendant.ts";
import { bodyParts } from "./body.ts";
import type { P3 } from "./build.ts";
import { type Drawing, drawing } from "./drawing.ts";
import { Heron, type HeronPlace, sleepers } from "./heron.ts";
import { type Look, plain, type Shade } from "./look.ts";
import { Metals } from "./metal.ts";
import { type CleanerPlace, Feeder, type FeederPlace, FloorPolisher, GlassCleaner, type PolisherPlace } from "./tools.ts";

export { ATTENDANT_DOES, ATTENDANT_DOES_NAMES, ATTENDANT_HEIGHT, type AttendantDoes, type AttendantPlace } from "./attendant.ts";
export type { HeronPlace } from "./heron.ts";
export type { Look, Point, Shade } from "./look.ts";
export type { CleanerPlace, FeederPlace, PolisherPlace } from "./tools.ts";

/**
 * The kinds of robots. `createAttendants` makes the attendants, and `createRobots` all the others.
 *
 * @example
 * ```ts
 * import { ROBOTS } from "@johnmorrisdotca/hito-people/robots";
 *
 * console.log(ROBOTS.join(", "));
 * ```
 */
export const ROBOTS = ["heron", "cleaner", "feeder", "polisher", "attendant"] as const;
/**
 * One of the kinds in `ROBOTS`.
 *
 * @example
 * ```ts
 * import { ROBOT_NAMES, type RobotKind } from "@johnmorrisdotca/hito-people/robots";
 *
 * const kind: RobotKind = "cleaner";
 * console.log(ROBOT_NAMES[kind][0]);
 * ```
 */
export type RobotKind = (typeof ROBOTS)[number];
/**
 * The name of every kind of robot, in English and Japanese.
 *
 * @example
 * ```ts
 * import { ROBOT_NAMES } from "@johnmorrisdotca/hito-people/robots";
 *
 * console.log(ROBOT_NAMES.polisher[0]);
 * ```
 */
export const ROBOT_NAMES: Record<RobotKind, readonly [english: string, japanese: string]> = {
  heron: ["Heron, a walker on three legs", "サギ型ロボット（三本足）"],
  cleaner: ["Glass cleaner", "ガラスみがきロボット"],
  feeder: ["Feeder on a rail", "レールのえさやりロボット"],
  polisher: ["Floor polisher", "床みがきロボット"],
  attendant: ["Attendant, in the shape of a person", "案内ロボット（人の形）"],
};

/**
 * What `createRobots` can be told. Everything has a default.
 *
 * @example
 * ```ts
 * import { createRobots, type RobotsOptions } from "@johnmorrisdotca/hito-people/robots";
 *
 * const options: RobotsOptions = {
 *   count: 0,
 *   polishers: [{ path: [[0, 0, 0], [2, 0, 0], [2, 0, 2], [0, 0, 2]], seconds: 40 }],
 * };
 * console.log(createRobots(options).group.children.length);
 * ```
 */
export interface RobotsOptions {
  /** How many herons, in a loose row that faces +z. Not used when `herons` says where each one stands. */
  count?: number;
  herons?: readonly HeronPlace[];
  /** Herons that are switched off; many of them cost little. */
  asleep?: readonly { at: P3; turn: number }[];
  cleaners?: readonly CleanerPlace[];
  feeders?: readonly FeederPlace[];
  polishers?: readonly PolisherPlace[];
  /** What the herons look at. */
  look?: Look;
  /** The colour of the painted shells. */
  shell?: string;
  seed?: number;
  random?: Random;
  shade?: Shade;
}

const row = (count: number, random: Random): HeronPlace[] =>
  Array.from({ length: count }, (_, i) => ({
    at: [(i - (count - 1) / 2) * 1.35, 0, (random() - 0.5) * 0.9],
    turn: (random() - 0.5) * 1.2,
    does: (["look", "carry", "touch"] as const)[i % 3],
    seed: 1 + random() * 9,
  }));

/**
 * Robots that look after a place where nobody lives. Add `group` to a scene and call `update` for every picture.
 *
 * @param options - Which robots there are, where they work and what they look at.
 *
 * @example
 * ```ts
 * import { Robots } from "@johnmorrisdotca/hito-people/robots";
 *
 * const robots = new Robots({ count: 1 });
 * robots.update(0, 1 / 60);
 * robots.dispose();
 * ```
 */
export class Robots {
  readonly group = new Group();
  readonly herons: readonly Heron[];
  private metals: Metals;
  private others: readonly { group: Group; update(step: number): void }[];
  constructor(options: RobotsOptions) {
    const {
      count = 3,
      seed = 1,
      random = seeded(seed),
      herons,
      asleep = [],
      cleaners = [],
      feeders = [],
      polishers = [],
      look = () => null,
      shade = plain,
    } = options;
    const metals = new Metals(shade, options.shell);
    this.metals = metals;
    const places = herons ?? row(count, random);
    const drawn: Drawing | null = places.length || asleep.length ? drawing(metals) : null;
    this.herons = drawn ? places.map((place) => new Heron(drawn, place, look)) : [];
    this.others = [
      ...cleaners.map((place) => new GlassCleaner(metals, place)),
      ...feeders.map((place) => new Feeder(metals, place)),
      ...polishers.map((place) => new FloorPolisher(metals, place)),
    ];
    for (const one of [...this.herons, ...this.others]) this.group.add(one.group);
    if (drawn && asleep.length) this.group.add(sleepers(metals, drawn, asleep));
  }
  /** `time` is in seconds since the start, `step` since the last call. */
  update(_time: number, step: number) {
    for (const one of [...this.herons, ...this.others]) one.update(Math.min(step, 0.1));
  }
  dispose() {
    this.group.traverse((thing) => (thing as Mesh).geometry?.dispose());
    this.metals.dispose();
  }
}

/**
 * Makes robots that look after a place.
 *
 * @param options - Which robots there are, where they work and what they look at.
 * @returns The robots, ready to add to a scene.
 *
 * @example
 * ```ts
 * import { createRobots } from "@johnmorrisdotca/hito-people/robots";
 *
 * const robots = createRobots({ count: 2 });
 * robots.update(0, 1 / 60);
 * console.log(robots.group.children.length);
 * ```
 */
export const createRobots = (options: RobotsOptions = {}) => new Robots(options);

/**
 * What `createAttendants` can be told. Everything has a default.
 *
 * @example
 * ```ts
 * import { type AttendantsOptions, createAttendants } from "@johnmorrisdotca/hito-people/robots";
 *
 * const options: AttendantsOptions = { count: 2, shell: "#c9d6dd" };
 * console.log((await createAttendants(options)).attendants.length);
 * ```
 */
export interface AttendantsOptions {
  /** How many, in a loose row that faces +z. Not used when `places` says where each one stands. */
  count?: number;
  places?: readonly AttendantPlace[];
  /** What they look at, and show with a hand. */
  look?: Look;
  /** The colour of the painted shells. */
  shell?: string;
  seed?: number;
  random?: Random;
  shade?: Shade;
}

const line = (count: number, random: Random): AttendantPlace[] =>
  Array.from({ length: count }, (_, i) => ({
    at: [(i - (count - 1) / 2) * 1.15, 0, (random() - 0.5) * 0.7],
    turn: (random() - 0.5) * 0.7,
    does: (["show", "watch"] as const)[i % 2],
    height: 1.9 + random() * 0.14,
    seed: 1 + random() * 9,
  }));

/**
 * A group of attendants. `createAttendants` makes it. Add `group` to a scene and call `update` for every picture.
 *
 * @param attendants - The robots in it.
 * @param metals - What they are made of.
 *
 * @example
 * ```ts
 * import { type Attendants, createAttendants } from "@johnmorrisdotca/hito-people/robots";
 *
 * const attendants: Attendants = await createAttendants();
 * attendants.update(0, 1 / 60);
 * attendants.dispose();
 * ```
 */
export class Attendants {
  readonly group = new Group();
  readonly attendants: readonly Attendant[];
  private metals: Metals;
  constructor(attendants: readonly Attendant[], metals: Metals) {
    this.attendants = attendants;
    this.metals = metals;
    for (const one of attendants) this.group.add(one.group);
  }
  /** `time` is in seconds since the start, `step` since the last call. */
  update(_time: number, step: number) {
    for (const one of this.attendants) one.update(Math.min(step, 0.1));
  }
  dispose() {
    this.group.traverse((thing) => (thing as Mesh).geometry?.dispose());
    this.metals.dispose();
  }
}

/**
 * Makes attendants: robots in the shape of a person, who stand by, show the way or walk a round.
 *
 * @param options - How many there are, or where each one stands, and what they look at.
 * @returns The group, once its shape is made.
 *
 * @example
 * ```ts
 * import { createAttendants } from "@johnmorrisdotca/hito-people/robots";
 *
 * const attendants = await createAttendants({ count: 2, seed: 3 });
 * attendants.update(0, 1 / 60);
 * console.log(attendants.attendants.length);
 * ```
 */
export async function createAttendants({
  count = 3,
  places,
  look = () => null,
  shell,
  seed = 1,
  random = seeded(seed),
  shade = plain,
}: AttendantsOptions = {}) {
  const metals = new Metals(shade, shell);
  const parts = await bodyParts(metals);
  return new Attendants(
    (places ?? line(count, random)).map((place) => new Attendant(parts, place, look)),
    metals,
  );
}
