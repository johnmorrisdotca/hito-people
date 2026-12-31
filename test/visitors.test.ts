import type { Quaternion } from "three";
import { describe, expect, test } from "vitest";
import { createVisitors, type VisitorOptions, type Visitors } from "../src/index.ts";
import { isFree } from "../src/floor.ts";

const HALL: VisitorOptions = {
  count: 9,
  seed: 5,
  outfit: "silhouette",
  areas: [
    [
      [-6, 0],
      [6, 0],
      [6, 5],
      [-6, 5],
    ],
  ],
  glass: [
    [
      [-6, -0.3],
      [6, -0.3],
    ],
  ],
};
const STEP = 1 / 30;
/** Lets them live for a while, and calls `look` at every step. */
function live(people: Visitors, seconds: number, look?: (time: number) => void, from = 0) {
  for (let time = from; time < from + seconds; time += STEP) {
    people.update(time);
    look?.(time);
  }
}
const places = (people: Visitors) => people.people.map(({ x, z }) => [x, z]);

describe("visitors in a hall", () => {
  test("stroll, stop and look without leaving the floor or freezing", async () => {
    const people = await createVisitors({ ...HALL, avoid: [{ x: 0, z: 2.5, r: 0.4 }] });
    expect(people.people).toHaveLength(9);
    const start = places(people);
    const went = people.people.map(() => 0);
    const turned = people.people.map(() => 0);
    const last = people.people.map(({ x, z }) => ({ x, z, bones: [] as Quaternion[] }));
    live(people, 60, () => {
      for (const [i, one] of people.people.entries()) {
        if (!Number.isFinite(one.x + one.z)) throw new Error(`Number ${i} is nowhere`);
        if (!isFree({ ...HALL, glass: [] }, one.x, one.z, 0)) throw new Error(`Number ${i} left the floor`);
        const step = Math.hypot(one.x - last[i].x, one.z - last[i].z);
        expect(step).toBeLessThan(1.6 * STEP);
        went[i] += step;
        const now: Quaternion[] = [];
        one.root.traverse((thing) => {
          if (thing.name === "head" || thing.name.startsWith("lowerarm")) now.push(thing.quaternion.clone());
        });
        for (const [k, bone] of now.entries()) turned[i] += last[i].bones[k]?.angleTo(bone) ?? 0;
        last[i] = { x: one.x, z: one.z, bones: now };
      }
    });
    expect(places(people)).not.toEqual(start);
    for (const [i, far] of went.entries()) expect(far, `how far number ${i} walked`).toBeGreaterThan(1);
    for (const [i, much] of turned.entries()) expect(much, `how much number ${i} moved`).toBeGreaterThan(5);
  });

  test("do the same on every screen", async () => {
    const [one, two] = [await createVisitors(HALL), await createVisitors(HALL)];
    live(one, 12);
    // another screen, with another number of pictures a second
    for (let time = 0; time < 12; time += 1 / 97) two.update(time);
    one.update(12);
    two.update(12);
    for (const [i, [x, z]] of places(one).entries()) expect(Math.hypot(x - two.people[i].x, z - two.people[i].z)).toBeLessThan(0.05);
  });

  test("come in and leave by the doors, and ride the walkway", async () => {
    const people = await createVisitors({
      ...HALL,
      count: 12,
      seed: 2,
      near: false,
      shadows: true,
      doors: [
        [-6.5, 4],
        [6.5, 4],
      ],
      walkways: [{ from: [-5, 4.4], to: [5, 4.4], speed: 0.6 }],
    });
    let [away, riding] = [false, false];
    live(people, 100, () => {
      away ||= people.people.some((one) => !one.root.visible);
      riding ||= people.people.some((one) => Math.abs(one.z - 4.4) < 0.15 && Math.abs(one.x) < 3);
    });
    expect(away).toBe(true);
    expect(riding).toBe(true);
  });

  test("a hidden visitor is not drawn, and a long pause does no harm", async () => {
    const people = await createVisitors({ ...HALL, count: 2, unit: 2, facing: 1 });
    people.update(0);
    people.people[0].hidden = true;
    people.update(0.1);
    expect(people.people[0].root.visible).toBe(false);
    expect(people.people[1].root.visible).toBe(true);
    expect(people.people[0].radius).toBeCloseTo(0.56);
    const [x] = [people.people[1].x];
    people.update(5000);
    expect(Math.abs(people.people[1].x - x)).toBeLessThan(0.1);
    people.dispose();
    expect(people.people).toHaveLength(0);
  });
});

describe("visitors on a belt", () => {
  const BELT: VisitorOptions = {
    count: 10,
    seed: 3,
    outfit: "silhouette",
    areas: [
      [
        [-0.6, 0],
        [0.6, 0],
        [0.6, 24],
        [-0.6, 24],
      ],
    ],
    round: 24,
    ahead: 0.4,
    glass: [
      [
        [-1.6, 0],
        [-1.6, 24],
      ],
      [
        [1.6, 0],
        [1.6, 24],
      ],
    ],
  };

  test("some stroll on and the others stand, all on the belt", async () => {
    const people = await createVisitors({ ...BELT, place: (x, z) => ({ x, z: -z, y: 0.2, turn: Math.PI }) });
    const start = places(people);
    live(people, 40, () => {
      for (const one of people.people) {
        expect(Math.abs(one.x)).toBeLessThan(0.6);
        expect(one.root.position.y).toBe(0.2);
        expect(one.root.position.z).toBeLessThanOrEqual(0.3);
        expect(one.root.position.z).toBeGreaterThanOrEqual(-24.3);
      }
    });
    const far = people.people.map((one, i) => one.z - start[i][1]);
    expect(far.filter((much) => much > 8).length).toBeGreaterThan(1);
    expect(far.filter((much) => Math.abs(much) < 1.5).length).toBeGreaterThan(1);
  });
});
