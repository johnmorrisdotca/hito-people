/**
 * A source of chance: numbers from 0 up to 1.
 *
 * @example
 * ```ts
 * import { type Random, seeded } from "@johnmorrisdotca/hito-people";
 *
 * const random: Random = seeded(5);
 * console.log(random() < 1);
 * ```
 */
export type Random = () => number;

/**
 * Chance that repeats: the same seed gives the same people on every screen.
 *
 * @param seed - Any whole number.
 * @returns A source of chance that starts from there.
 *
 * @example
 * ```ts
 * import { seeded } from "@johnmorrisdotca/hito-people";
 *
 * console.log(seeded(3)() === seeded(3)());
 * ```
 */
export function seeded(seed: number): Random {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

export const pick = <T>(list: readonly T[], random: Random): T => list[Math.floor(random() * list.length)] as T;
