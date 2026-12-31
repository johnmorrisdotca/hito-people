import { Group } from "three";
import { type Random, seeded } from "../random.ts";
import { keeperGeometry } from "./build.ts";
import { KEEPER_DOES, Keeper, type KeeperPlace } from "./keeper.ts";
import { type Look, plain, type Shade } from "./look.ts";
import type { KeeperLook } from "./skin.ts";

export { KEEPER_DOES, KEEPER_DOES_NAMES, KEEPER_HEIGHT, type KeeperDoes, type KeeperPlace } from "./keeper.ts";
export type { Look, Point, Shade } from "./look.ts";
export type { KeeperLook } from "./skin.ts";

/**
 * What these beings are called, in English and Japanese.
 *
 * @example
 * ```ts
 * import { KEEPER_NAME } from "@johnmorrisdotca/hito-people/aliens";
 *
 * console.log(KEEPER_NAME[0]);
 * ```
 */
export const KEEPER_NAME = ["The Keepers", "守り手"] as const;
/**
 * The colours of their three houses.
 *
 * @example
 * ```ts
 * import { KEEPER_HOUSES } from "@johnmorrisdotca/hito-people/aliens";
 *
 * console.log(KEEPER_HOUSES.length);
 * ```
 */
export const KEEPER_HOUSES: readonly KeeperLook[] = [
  { dark: "#38427a", pale: "#b9a6bd", glow: "#66f0ff" },
  { dark: "#1f4a52", pale: "#a9bfae", glow: "#8dffc8", blush: "#4a9a8c" },
  { dark: "#4a2540", pale: "#cfa99c", glow: "#ffc06a", blush: "#b0607a" },
];

/**
 * What `createKeepers` can be told. Everything has a default.
 *
 * @example
 * ```ts
 * import { createKeepers, type KeepersOptions } from "@johnmorrisdotca/hito-people/aliens";
 *
 * const options: KeepersOptions = { count: 5, seed: 2 };
 * console.log((await createKeepers(options)).keepers.length);
 * ```
 */
export interface KeepersOptions {
  /** How many, in a loose half circle that faces +z. Not used when `places` says where each one stands. */
  count?: number;
  places?: readonly KeeperPlace[];
  /** What they look at, and hold a hand out to when it is near. */
  look?: Look;
  seed?: number;
  random?: Random;
  shade?: Shade;
}

function halfCircle(count: number, random: Random): KeeperPlace[] {
  return Array.from({ length: count }, (_, i) => {
    const side = (i - (count - 1) / 2) * 0.62;
    const across = 0.9 + count * 0.42;
    return {
      at: [Math.sin(side) * across, 0, -Math.cos(side) * across + across + random() * 0.4],
      turn: -side * 0.5 + (random() - 0.5) * 0.4,
      does: KEEPER_DOES[i % 2],
      height: 2.1 + random() * 0.5,
      seed: random() * 20,
      ...KEEPER_HOUSES[Math.floor(random() * KEEPER_HOUSES.length)],
    } satisfies KeeperPlace;
  });
}

/**
 * A group of Keepers. `createKeepers` makes it. Add `group` to a scene and call `update` for every picture.
 *
 * @param keepers - The beings in it.
 *
 * @example
 * ```ts
 * import { createKeepers, type Keepers } from "@johnmorrisdotca/hito-people/aliens";
 *
 * const keepers: Keepers = await createKeepers();
 * keepers.update(0, 1 / 60);
 * keepers.dispose();
 * ```
 */
export class Keepers {
  readonly group = new Group();
  readonly keepers: readonly Keeper[];
  constructor(keepers: readonly Keeper[]) {
    this.keepers = keepers;
    for (const keeper of keepers) this.group.add(keeper.group);
  }
  /** `time` is in seconds since the start, `step` since the last call. */
  update(_time: number, step: number) {
    for (const keeper of this.keepers) keeper.update(Math.min(step, 0.1));
  }
  dispose() {
    for (const keeper of this.keepers) keeper.dispose();
  }
}

/**
 * Makes a group of Keepers: tall, slow beings from the floor of another sea.
 *
 * @param options - How many there are, or where each one stands, and what they look at.
 * @returns The group, once its shape is made.
 *
 * @example
 * ```ts
 * import { createKeepers } from "@johnmorrisdotca/hito-people/aliens";
 *
 * const keepers = await createKeepers({ count: 2, seed: 3 });
 * keepers.update(0, 1 / 60);
 * console.log(keepers.keepers.length);
 * ```
 */
export async function createKeepers({ count = 3, places, look = () => null, seed = 1, random = seeded(seed), shade = plain }: KeepersOptions = {}) {
  const shape = await keeperGeometry();
  return new Keepers((places ?? halfCircle(count, random)).map((place) => new Keeper(shape, place, look, shade)));
}
