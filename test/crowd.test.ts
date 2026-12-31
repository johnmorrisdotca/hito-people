import { type Bone, type SkinnedMesh, Vector3 } from "three";
import { expect, test } from "vitest";
import { createCrowd } from "../src/index.ts";

const places = (crowd: Awaited<ReturnType<typeof createCrowd>>) => crowd.group.children.map((one) => [one.position.x, one.position.y, one.position.z]);

test("everybody stands where they were put, and walkers go where they are sent", async () => {
  const crowd = await createCrowd({ seed: 3, looks: { near: 2, far: 2 } });
  crowd.add({ x: 1, z: 2, y: 0.5, pose: "cheer" });
  crowd.add({ x: 0, z: 0, pose: "sit" });
  crowd.add({ x: 0, z: 0, pose: "walk", to: [4, 0], pace: 1 });
  crowd.add({ x: 3, z: 0, pose: "phone", near: true, height: 1.8 });
  expect(crowd.size).toBe(4);
  const [before] = [places(crowd)];
  for (let time = 0; time < 1; time += 0.1) crowd.update(time, 0.1);
  const after = places(crowd);
  expect(after[0][1]).toBe(0.5);
  expect(Math.hypot(after[0][0] - 1, after[0][2] - 2)).toBeLessThan(0.6);
  expect(after[1]).toEqual([0, 0.45, 0]);
  expect(after[2]).not.toEqual(before[2]);
  expect(after[2][0]).toBeGreaterThanOrEqual(0);
  expect(after[2][0]).toBeLessThanOrEqual(4);
  expect(after[2][2]).toBe(0);
});

test("tells where a hand is, for something to hold", async () => {
  const crowd = await createCrowd();
  const hands: Vector3[] = [];
  const hand = (bone: Bone) => void hands.push(bone.getWorldPosition(new Vector3()));
  crowd.add({ x: 5, z: 0, pose: "palm", height: 1.7, hand });
  crowd.add({ x: -5, z: 0, pose: "wrist", height: 1.7, hand });
  hands.length = 0;
  crowd.update(1, 0.02);
  expect(hands).toHaveLength(2);
  // the right hand is on the figure's right, which is -x, and in front
  expect(hands[0].x).toBeLessThan(5);
  expect(hands[0].z).toBeGreaterThan(0.1);
  expect(hands[1].y).toBeGreaterThan(0.9);
});

test("people step back from something frightening with their arms up, and come back", async () => {
  const crowd = await createCrowd({ seed: 2 });
  crowd.add({ x: 0, z: 0, pose: "stand", height: 1.7, near: true });
  crowd.add({ x: 0.8, z: 0, pose: "sit" });
  crowd.add({ x: 40, z: 0, pose: "stand" });
  const arm = () => {
    crowd.group.updateMatrixWorld(true);
    let high = 0;
    crowd.group.children[0].traverse((thing) => {
      if (thing.name === "wrist.L") high = thing.getWorldPosition(new Vector3()).y;
    });
    return high;
  };
  crowd.update(0, 0.02);
  let time = 0;
  const run = (seconds: number, scared: boolean) => {
    for (const end = time + seconds; time < end; time += 1 / 60) {
      if (scared) crowd.scare({ x: 0, y: 1, z: 1 }, 4);
      crowd.update(time, 1 / 60);
    }
  };
  run(1, true);
  expect(places(crowd)[0][2]).toBeLessThan(-0.2);
  // above the shoulder
  expect(arm()).toBeGreaterThan(1.7 * 0.804);
  expect(places(crowd)[1]).toEqual([0.8, 0.45, 0]);
  expect(Math.abs(places(crowd)[2][2])).toBeLessThan(0.6);
  run(6, false);
  expect(Math.abs(places(crowd)[0][2])).toBeLessThan(0.6);
  // the hand comes down again, whatever else it does
  let least = arm();
  for (let i = 0; i < 40; i++) {
    run(1, false);
    least = Math.min(least, arm());
  }
  expect(least).toBeLessThan(1.7 * 0.62);
  crowd.dispose();
  expect(crowd.size).toBe(0);
});

test("a crew wears its uniform, and two with the same job share a shape", async () => {
  const crowd = await createCrowd({ seed: 4, looks: { far: 1 } });
  const look = { outfit: "uniform", uniform: "thunder", job: "pilot", build: "woman" } as const;
  for (let i = 0; i < 4; i++) crowd.add({ x: i, z: 0, pose: "watch", look });
  crowd.add({ x: 9, z: 0, pose: "watch" });
  const shapes = crowd.group.children.map((root) => (root.children[0] as SkinnedMesh).geometry);
  expect(shapes[0]).toBe(shapes[2]);
  expect(new Set(shapes).size).toBe(3);
  crowd.dispose();
});
