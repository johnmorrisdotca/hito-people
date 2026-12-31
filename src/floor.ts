/**
 * A place on the floor, in metres. With no `place` of your own these are your scene's x and z.
 *
 * @example
 * ```ts
 * import { type Spot } from "@johnmorrisdotca/hito-people";
 *
 * const door: Spot = [-7, 4];
 * console.log(door[0]);
 * ```
 */
export type Spot = readonly [x: number, z: number];

/**
 * A moving walkway. Riders step on at `from` and off at `to`.
 *
 * @example
 * ```ts
 * import { type Walkway } from "@johnmorrisdotca/hito-people";
 *
 * const walkway: Walkway = { from: [-5, 3], to: [5, 3], speed: 0.6 };
 * console.log(walkway.speed);
 * ```
 */
export interface Walkway {
  from: Spot;
  to: Spot;
  /** Metres a second. */
  speed: number;
}

/**
 * The hall that visitors walk about: where they may go, what they look at and where they come in.
 *
 * @example
 * ```ts
 * import { createVisitors, type Floor } from "@johnmorrisdotca/hito-people";
 *
 * const floor: Floor = {
 *   areas: [[[-6, 0], [6, 0], [6, 5], [-6, 5]]],
 *   glass: [[[-6, 0], [6, 0]]],
 *   avoid: [{ x: 0, z: 3, r: 0.5 }],
 *   doors: [[-7, 4]],
 * };
 * console.log((await createVisitors({ count: 8, ...floor })).people.length);
 * ```
 */
export interface Floor {
  /** Where people may walk: one or more outlines. Outlines that overlap join up. */
  areas: readonly (readonly Spot[])[];
  /** Round things to keep away from, such as pillars and benches. */
  avoid?: readonly { x: number; z: number; r: number }[];
  /** What there is to look at: the foot of each window, as a line of two or more places. */
  glass: readonly (readonly Spot[])[];
  /** Where people come in and leave, best just out of sight. Without doors everybody stays. */
  doors?: readonly Spot[];
  walkways?: readonly Walkway[];
  /** Metres. The floor closes on itself: z and z + round are the same place. For a strip that has no ends, such as the belt of a walk-through tunnel. */
  round?: number;
}

/** @internal How far `z` has run on past a floor that closes on itself. */
export function laps({ round, areas }: Floor, z: number): number {
  if (!round) return 0;
  const start = Math.min(...areas[0].map((at) => at[1]));
  return Math.floor((z - start) / round) * round;
}

/** @internal The short way from one z to another. */
export const between = ({ round }: Floor, from: number, to: number) => (round ? to - from - Math.round((to - from) / round) * round : to - from);

function insideOutline(outline: readonly Spot[], x: number, z: number): boolean {
  let inside = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [[ax, az], [bx, bz]] = [outline[i], outline[j]];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}

/** Whether somebody can stand here. */
export function isFree(floor: Floor, x: number, z: number, room = 0.2): boolean {
  z -= laps(floor, z);
  if (floor.avoid?.some((thing) => Math.hypot(thing.x - x, thing.z - z) < thing.r + room)) return false;
  return floor.areas.some((outline) => insideOutline(outline, x, z));
}

/** Whether somebody can walk here in a straight line. */
export function isClear(floor: Floor, from: Spot, to: Spot): boolean {
  const steps = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 0.25);
  for (let i = 1; i <= steps; i++) if (!isFree(floor, from[0] + ((to[0] - from[0]) * i) / steps, from[1] + ((to[1] - from[1]) * i) / steps)) return false;
  return true;
}

/** Whether somebody can walk out here: the way to a door is clear, but for the last two metres, which may be off the floor. */
export function isWayOut(floor: Floor, from: Spot, door: Spot): boolean {
  const far = Math.hypot(door[0] - from[0], door[1] - from[1]);
  if (far <= 2) return true;
  // as near to the door as the floor goes
  for (let short = 0; short <= 2; short += 0.25) {
    const part = 1 - short / far;
    const edge: Spot = [from[0] + (door[0] - from[0]) * part, from[1] + (door[1] - from[1]) * part];
    if (isFree(floor, edge[0], edge[1])) return isClear(floor, from, edge);
  }
  return false;
}

/** The nearest place on the glass, and which way the glass runs there. */
export function nearestGlass(floor: Floor, x: number, z: number): { x: number; z: number; alongX: number; alongZ: number; far: number } {
  const lap = laps(floor, z);
  z -= lap;
  let best = { x, z: z + 1, alongX: 1, alongZ: 0, far: Number.POSITIVE_INFINITY };
  for (const line of floor.glass) {
    for (let i = 1; i < line.length; i++) {
      const [[ax, az], [bx, bz]] = [line[i - 1], line[i]];
      const [dx, dz] = [bx - ax, bz - az];
      const long = Math.hypot(dx, dz) || 1;
      const part = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (long * long)));
      const [px, pz] = [ax + dx * part, az + dz * part];
      const far = Math.hypot(px - x, pz - z);
      if (far < best.far) best = { x: px, z: pz, alongX: dx / long, alongZ: dz / long, far };
    }
  }
  best.z += lap;
  return best;
}

/** A place along the glass, `part` of the way from 0 to 1 over all the windows together. */
export function alongGlass(floor: Floor, part: number): { x: number; z: number; alongX: number; alongZ: number } {
  const pieces = floor.glass.flatMap((line) =>
    line.slice(1).map((to, i) => ({ from: line[i], to, long: Math.hypot(to[0] - line[i][0], to[1] - line[i][1]) || 1e-6 })),
  );
  let left = part * pieces.reduce((sum, { long }) => sum + long, 0);
  for (const { from, to, long } of pieces) {
    if (left <= long)
      return {
        x: from[0] + ((to[0] - from[0]) * left) / long,
        z: from[1] + ((to[1] - from[1]) * left) / long,
        alongX: (to[0] - from[0]) / long,
        alongZ: (to[1] - from[1]) / long,
      };
    left -= long;
  }
  const last = pieces[pieces.length - 1];
  return { x: last?.to[0] ?? 0, z: last?.to[1] ?? 0, alongX: 1, alongZ: 0 };
}
