import { Vector3 } from "three";
import { expect, test } from "vitest";
import { createCrowd, type Pose } from "../src/index.ts";

type Crowd = Awaited<ReturnType<typeof createCrowd>>;
const HANDS = ["wrist.L", "wrist.R", "head"] as const;

/** Where both hands and the head are, seen from the hips, and how high the higher hand is, for everybody. */
function watch(crowd: Crowd) {
  crowd.group.updateMatrixWorld(true);
  return crowd.group.children.map((root) => {
    const at = new Map<string, Vector3>();
    root.traverse((thing) => at.set(thing.name, thing.getWorldPosition(new Vector3())));
    const spots = HANDS.map((name) => (at.get(name) as Vector3).clone().sub(at.get("root") as Vector3));
    return { spots, raised: Math.max(spots[0].y, spots[1].y) > 0.3 };
  });
}

async function film(poses: readonly Pose[], seconds: number) {
  const crowd = await createCrowd({ seed: 11, looks: { far: 1 } });
  for (const [i, pose] of poses.entries()) crowd.add({ x: (i % 6) * 1.2, z: Math.floor(i / 6) * 4, pose, height: 1.7 });
  const frames: ReturnType<typeof watch>[] = [];
  for (let time = 0; time < seconds; time += 0.25) {
    for (let i = 0; i < 5; i++) crowd.update(time + i * 0.05, 0.05);
    frames.push(watch(crowd));
  }
  crowd.dispose();
  return frames;
}

test("nobody keeps a pose: arms come down again, and there is something to see every few seconds", async () => {
  const poses = (["watch", "point", "phone", "stand", "cheer", "sit"] as const).flatMap((pose) => [pose, pose, pose]);
  const frames = await film(poses, 90);
  for (const [who, pose] of poses.entries()) {
    let [up, longest, still, stillest] = [0, 0, 0, 0];
    for (let i = 1; i < frames.length; i++) {
      up = frames[i][who].raised ? up + 0.25 : 0;
      longest = Math.max(longest, up);
      // against two seconds before
      const past = frames[Math.max(0, i - 8)][who].spots;
      const moved = Math.max(...frames[i][who].spots.map((spot, k) => spot.distanceTo(past[k])));
      still = moved > 0.06 ? 0 : still + 0.25;
      stillest = Math.max(stillest, still);
    }
    expect(longest, `${pose} ${who} holds an arm up`).toBeLessThan(9);
    expect(stillest, `${pose} ${who} stands still`).toBeLessThan(9);
  }
});

test("people next to each other don't move in step", async () => {
  const frames = await film(["watch", "watch", "watch", "watch", "watch", "watch"], 40);
  for (let who = 1; who < 6; who++) {
    const alike = frames.filter((frame) => frame[0].spots.every((spot, k) => spot.distanceTo(frame[who].spots[k]) < 0.02)).length;
    expect(alike / frames.length).toBeLessThan(0.1);
  }
});

test("a dense crowd keeps its places", async () => {
  const crowd = await createCrowd({ seed: 5, looks: { far: 1 } });
  for (let i = 0; i < 25; i++) crowd.add({ x: (i % 5) * 0.8, z: Math.floor(i / 5) * 0.8, pose: "cheer" });
  for (let i = 0; i < 600; i++) crowd.update(i / 20, 0.05);
  const at = crowd.group.children.map((one) => one.position);
  for (const [i, a] of at.entries()) for (const b of at.slice(i + 1)) expect(a.distanceTo(b)).toBeGreaterThan(0.45);
  crowd.dispose();
});
