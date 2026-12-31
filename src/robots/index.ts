import { Group, type Mesh } from "three";
import { type Random, seeded } from "../random.ts";
import type { P3 } from "./build.ts";
import { type Drawing, drawing } from "./drawing.ts";
import { Heron, type HeronPlace, sleepers } from "./heron.ts";
import { type Look, plain, type Shade } from "./look.ts";
import { Metals } from "./metal.ts";
import { type CleanerPlace, Feeder, type FeederPlace, FloorPolisher, GlassCleaner, type PolisherPlace } from "./tools.ts";

export type { P3 } from "./build.ts";
export { Heron, type HeronPlace } from "./heron.ts";
export type { Look, Point, Shade } from "./look.ts";
export { type CleanerPlace, Feeder, type FeederPlace, FloorPolisher, GlassCleaner, type PolisherPlace } from "./tools.ts";

export const ROBOTS = ["heron", "cleaner", "feeder", "polisher"] as const;
export type RobotKind = (typeof ROBOTS)[number];
export const ROBOT_NAMES: Record<RobotKind, readonly [english: string, japanese: string]> = {
  heron: ["Heron, a walker on three legs", "サギ型ロボット（三本足）"],
  cleaner: ["Glass cleaner", "ガラスみがきロボット"],
  feeder: ["Feeder on a rail", "レールのえさやりロボット"],
  polisher: ["Floor polisher", "床みがきロボット"],
};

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

/** Robots that look after a place where nobody lives. Add `group` to a scene and call `update` for every picture. */
export class Robots {
  readonly group = new Group();
  readonly herons: readonly Heron[];
  private metals: Metals;
  private others: readonly { group: Group; update(step: number): void }[];
  constructor(options: RobotsOptions) {
    const { count = 3, seed = 1, random = seeded(seed), herons, asleep = [], cleaners = [], feeders = [], polishers = [], look = () => null, shade = plain } = options;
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

export const createRobots = (options: RobotsOptions = {}) => new Robots(options);
