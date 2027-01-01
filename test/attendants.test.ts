import { Box3, type Group, Vector3 } from "three";
import { expect, test } from "vitest";
import { ATTENDANT_DOES, ATTENDANT_DOES_NAMES, ATTENDANT_HEIGHT, type AttendantPlace, createAttendants } from "../src/robots/index.ts";

const ROUND = [
  [0, 0, 0],
  [6, 0, 0],
  [6, 0, 6],
  [0, 0, 6],
] as const;
const run = (group: { update(time: number, step: number): void }, seconds: number, step = 0.1, each?: () => void) => {
  for (let time = 0; time < seconds; time += step) {
    group.update(time, step);
    each?.();
  }
};
// torso, head, hip, then thigh, shin and foot of each side, then upper arm, forearm and hand
const part = (body: Group, which: number) => body.children[which].getWorldPosition(new Vector3());

test("the same seed gives the same attendants, as tall as they say", async () => {
  const [one, same, other] = [await createAttendants({ seed: 4 }), await createAttendants({ seed: 4 }), await createAttendants({ count: 2 })];
  expect(one.attendants.map(({ place }) => place)).toEqual(same.attendants.map(({ place }) => place));
  expect(other.attendants).toHaveLength(2);
  for (const height of [undefined, 1.2]) {
    const { group } = await createAttendants({ places: [{ at: [0, 0, 0], turn: 0, does: "watch", height }] });
    const box = new Box3().setFromObject(group, true);
    expect(box.min.y).toBeCloseTo(0, 1);
    expect(Math.abs(box.max.y - (height ?? ATTENDANT_HEIGHT))).toBeLessThan(0.05);
  }
});

test("every one of them moves and stays whole, whatever it does", async () => {
  const places = ATTENDANT_DOES.map((does, i): AttendantPlace => ({ at: [i, 0, 0], turn: 0, does, path: ROUND, seed: i + 1 }));
  const group = await createAttendants({ places, look: () => new Vector3(2, 1.4, 2) });
  const pose = () => group.attendants.map((one) => one.group.children.map((thing) => thing.quaternion.toArray()));
  const before = pose();
  run(group, 40);
  group.group.updateMatrixWorld(true);
  group.group.traverse((thing) => expect(thing.matrixWorld.elements.every(Number.isFinite)).toBe(true));
  const after = pose();
  for (const i of places.keys()) expect(after[i]).not.toEqual(before[i]);
  for (const does of ATTENDANT_DOES) expect(ATTENDANT_DOES_NAMES[does][1]).toMatch(/[\u3040-\u30ff]/);
});

test("walks with feet that stay where they are put down, at any size", async () => {
  // a round so wide that it is nearly straight
  const path = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [Math.sin((i * Math.PI) / 4) * 60, 0, Math.cos((i * Math.PI) / 4) * 60] as const);
  for (const height of [1.96, 1.2]) {
    const group = await createAttendants({ places: [{ at: [0, 0, 0], turn: 0, does: "walk", path, height }] });
    const body = group.attendants[0].group;
    let last: Vector3[] = [];
    let still = 0;
    const start = body.position.clone();
    run(group, 6, 1 / 30, () => {
      const feet = [5, 8].map((foot) => part(body, foot));
      const slides = feet.map((foot, i) => (last[i] ? foot.distanceTo(last[i]) : 0));
      if (Math.min(...slides) < 0.004) still++;
      last = feet;
    });
    expect(body.position.distanceTo(start)).toBeGreaterThan(2);
    expect(still).toBeGreaterThan(150);
  }
});

test("shows the way with one hand, and lowers it again", async () => {
  const group = await createAttendants({ places: [{ at: [0, 0, 0], turn: 0, does: "show" }], look: { x: 0, y: 1.5, z: 4 } });
  const body = group.attendants[0].group;
  const reach: number[] = [];
  run(group, 40, 0.1, () => reach.push(Math.max(part(body, 11).z, part(body, 14).z)));
  expect(Math.max(...reach)).toBeGreaterThan(0.4);
  expect(Math.min(...reach)).toBeLessThan(0.3);
});

test("takes the scene's own light and colour, and gives everything back", async () => {
  let left = 0;
  const keys = new Set<string>();
  const group = await createAttendants({
    count: 1,
    shell: "#88aa99",
    random: () => 0.4,
    shade: (material, { key }) => {
      keys.add(key);
      left++;
      material.addEventListener("dispose", () => left--);
      return material;
    },
  });
  expect([...keys].sort()).toEqual(["hito-robot-lens", "hito-robot-metal"]);
  group.dispose();
  expect(left).toBe(0);
});
