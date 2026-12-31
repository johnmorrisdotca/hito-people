import { type Mesh, Vector3 } from "three";
import { expect, test, vi } from "vitest";
import { createKeepers, KEEPER_DOES, KEEPER_DOES_NAMES, KEEPER_HEIGHT, KEEPER_HOUSES, KEEPER_NAME, type KeeperPlace } from "../src/aliens/index.ts";
import { ball, carve, net } from "../src/aliens/shape.ts";

const pose = (group: { traverse(visit: (thing: { quaternion: { toArray(): number[] } }) => void): void }) => {
  const list: number[] = [];
  group.traverse((thing) => list.push(...thing.quaternion.toArray()));
  return list;
};
const run = (group: { update(time: number, step: number): void }, seconds: number) => {
  for (let time = 0; time < seconds; time += 0.1) group.update(time, 0.1);
};

test("the same seed gives the same Keepers, who stand on the floor", async () => {
  const [one, same, other] = await Promise.all([createKeepers({ count: 4, seed: 3 }), createKeepers({ count: 4, seed: 3 }), createKeepers({ seed: 8 })]);
  expect(one.keepers.map((keeper) => keeper.place)).toEqual(same.keepers.map((keeper) => keeper.place));
  expect(other.keepers).toHaveLength(3);
  expect(other.keepers[0].place).not.toEqual(one.keepers[0].place);
  const skin = one.keepers[0].group.children[0] as Mesh;
  skin.geometry.computeBoundingBox();
  const box = skin.geometry.boundingBox;
  expect(box?.min.y).toBeCloseTo(0, 1);
  expect(box?.max.y).toBeGreaterThan(KEEPER_HEIGHT - 0.2);
  expect(box?.max.y).toBeLessThan(KEEPER_HEIGHT + 0.05);
  expect(Array.from(skin.geometry.getAttribute("skinWeight").array).every(Number.isFinite)).toBe(true);
});

test("every one of them moves and stays whole, whatever it does", async () => {
  const places = KEEPER_DOES.map(
    (does, i): KeeperPlace => ({
      at: [i, 0, 0],
      turn: 0,
      does,
      to: does === "glide" ? [i, 0, 3] : undefined,
      tends: does === "tend" ? [i, 1.2, 0.6] : undefined,
      seed: i + 1,
    }),
  );
  const eyes = vi.fn(() => new Vector3(2, 1.7, 1));
  const group = await createKeepers({ places, look: eyes });
  const before = pose(group.group);
  run(group, 45);
  const after = pose(group.group);
  expect(after.every(Number.isFinite)).toBe(true);
  expect(after).not.toEqual(before);
  expect(eyes.mock.calls.length).toBeGreaterThan(100);
  for (const does of KEEPER_DOES) expect(KEEPER_DOES_NAMES[does][1]).toMatch(/[\u3040-\u30ff]/);
  expect(KEEPER_NAME).toHaveLength(2);
});

test("a glider goes there and comes back", async () => {
  const group = await createKeepers({ places: [{ at: [0, 0, 0], to: [0, 0, 4], turn: 0, does: "glide", seed: 0 }] });
  let far = 0;
  let last = 9;
  for (let time = 0; time < 70; time += 0.1) {
    group.update(time, 0.1);
    last = group.keepers[0].group.position.z;
    far = Math.max(far, last);
  }
  expect(far).toBeCloseTo(4, 1);
  expect(last).toBeLessThan(3.9);
});

test("takes the scene's own light and gives everything back", async () => {
  const keys = new Set<string>();
  let left = 0;
  const group = await createKeepers({
    count: 1,
    look: { x: 0, y: 1.7, z: 1 },
    random: () => 0.4,
    shade: (material, { key }) => {
      keys.add(key);
      left++;
      material.addEventListener("dispose", () => left--);
      return material;
    },
  });
  expect([...keys].sort()).toEqual(["hito-keeper-eye", "hito-keeper-lid", "hito-keeper-skin"]);
  group.dispose();
  expect(left).toBe(0);
  expect(KEEPER_HOUSES.length).toBe(3);
});

test("a net lies on the shape that it is laid over", async () => {
  const shell = await net((x, y, z) => carve(ball([0, 0, 0], 1)(x, y, z), ball([0, 1, 0], 0.5)(x, y, z), 0.05), [-1.2, -1.2, -1.2], [1.2, 1.2, 1.2], 0.12);
  const points = shell.getAttribute("position");
  for (let i = 0; i < points.count; i++) expect(Math.hypot(points.getX(i), points.getY(i), points.getZ(i))).toBeLessThan(1.05);
  expect(points.count).toBeGreaterThan(300);
});
