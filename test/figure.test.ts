import { Vector3 } from "three";
import { describe, expect, test } from "vitest";
import {
  applyPose,
  BONES,
  BUILDS,
  createPerson,
  dress,
  HAIRCUTS,
  JOINTS,
  loadBody,
  OUTFIT_NAMES,
  OUTFITS,
  PARENTS,
  POSE_NAMES,
  POSES,
  seeded,
} from "../src/index.ts";
import { makeBones } from "../src/person.ts";

const finite = (list: ArrayLike<number>) => Array.prototype.every.call(list, Number.isFinite);
const japanese = /[\u3040-\u30ff\u4e00-\u9fff]/;

describe("the body", () => {
  test("is whole, and every point hangs on its bones", async () => {
    const body = await loadBody();
    const count = body.position.length / 3;
    expect(finite(body.position)).toBe(true);
    expect(Math.max(...body.far)).toBeLessThan(count);
    expect(body.near.reduce((most, point) => Math.max(most, point), 0)).toBeLessThan(count);
    expect(body.skinIndex.reduce((most, bone) => Math.max(most, bone), 0)).toBeLessThan(BONES.length);
    for (let i = 0; i < count * 4; i += 4) {
      const sum = body.skinWeight[i] + body.skinWeight[i + 1] + body.skinWeight[i + 2] + body.skinWeight[i + 3];
      expect(Math.abs(sum - 255)).toBeLessThanOrEqual(3);
    }
    expect(await loadBody()).toBe(body);
  });

  test("has a skeleton whose two sides mirror each other", () => {
    expect(JOINTS).toHaveLength(BONES.length);
    expect(PARENTS).toHaveLength(BONES.length);
    for (const [number, name] of BONES.entries()) {
      if (!name.endsWith(".L")) continue;
      const [x, y, z] = JOINTS[BONES.indexOf(name.replace(".L", ".R") as (typeof BONES)[number])];
      expect([-x, y, z]).toEqual([...JOINTS[number]]);
    }
  });
});

describe("poses", () => {
  test.each(POSES)("%s moves, stays in one piece and has a name in both languages", (pose) => {
    const { bones } = makeBones();
    const at = (time: number) => {
      const lift = applyPose(bones, pose, { time, phase: 1, walked: time * 0.7 });
      expect(Number.isFinite(lift)).toBe(true);
      return Object.values(bones).flatMap((bone) => bone.quaternion.toArray());
    };
    const [first, later] = [at(0.4), at(2.1)];
    expect(finite(first) && finite(later)).toBe(true);
    expect(later).not.toEqual(first);
    expect(at(0.4)).toEqual(first);
    expect(POSE_NAMES[pose][0]).not.toBe("");
    expect(POSE_NAMES[pose][1]).toMatch(japanese);
  });

  test("a foot on the ground stays where it is while its owner walks over it", () => {
    const { bones } = makeBones();
    const ankle = new Vector3();
    let [planted, slid, lowest] = [0, 0, 1];
    let last: number | undefined;
    for (let walked = 0; walked < 1.52; walked += 0.01) {
      applyPose(bones, "walk", { time: 0, phase: 0, walked });
      bones.root.updateMatrixWorld(true);
      bones["foot.L"].getWorldPosition(ankle);
      const flat = bones["foot.L"].getWorldDirection(new Vector3()).y;
      lowest = Math.min(lowest, ankle.y);
      const there = ankle.z + walked;
      const down = Math.abs(flat) < 0.02 && ankle.y < 0.0475;
      if (down && last !== undefined) {
        planted++;
        slid = Math.max(slid, Math.abs(there - last));
      }
      last = down ? there : undefined;
    }
    expect(planted).toBeGreaterThan(20);
    expect(slid).toBeLessThan(0.002);
    expect(lowest).toBeGreaterThan(0.04);
  });
});

describe("looks", () => {
  test.each(OUTFITS)("%s fits both builds, near and far", async (outfit) => {
    const body = await loadBody();
    expect(OUTFIT_NAMES[outfit][1]).toMatch(japanese);
    for (const build of BUILDS) {
      for (const far of [false, true]) {
        const shape = dress(body, { outfit, build, far }, seeded(4));
        const count = shape.getAttribute("position").count;
        for (const name of ["position", "normal", "skinWeight"]) expect(finite(shape.getAttribute(name).array), `${name} of a ${build}`).toBe(true);
        const index = shape.getIndex()?.array ?? [];
        expect(index.length).toBeGreaterThan(3000);
        expect(Array.prototype.every.call(index, (point: number) => point < count)).toBe(true);
        shape.computeBoundingBox();
        expect(shape.boundingBox?.max.y).toBeLessThan(1.08);
        expect(shape.boundingBox?.min.y).toBeGreaterThan(-0.03);
      }
    }
  });

  test.each(HAIRCUTS)("%s hair sits on the head", async (haircut) => {
    const shape = dress(await loadBody(), { outfit: "everyday", haircut }, seeded(2));
    shape.computeBoundingBox();
    expect(shape.boundingBox?.max.y).toBeGreaterThan(0.99);
    expect(finite(shape.getAttribute("position").array)).toBe(true);
  });

  test("the same seed gives the same clothes, another seed others", async () => {
    const body = await loadBody();
    const colours = (seed: number) => Array.from(dress(body, { outfit: "everyday", far: true }, seeded(seed)).getAttribute("color").array);
    expect(colours(5)).toEqual(colours(5));
    expect(colours(5)).not.toEqual(colours(6));
  });
});

describe("a person", () => {
  test("wears a mask, fins and a ring, all through the scene's own light", async () => {
    const keys = new Set<string>();
    const one = await createPerson({
      pose: "snorkel",
      gear: true,
      ring: "#e2574c",
      seed: 3,
      height: 180,
      shade: (material, { key }) => {
        keys.add(key);
        return material;
      },
    });
    expect(keys.size).toBeGreaterThanOrEqual(2);
    expect(one.bones["foot.L"].children.length).toBeGreaterThan(0);
    expect(one.height).toBe(180);
    one.update(1);
    one.pose = "tread";
    one.update(2);
    expect(finite(one.bones.root.position.toArray())).toBe(true);
    one.dispose();
    expect(one.root.parent).toBeNull();
  });

  test("films with a phone in the hand, and sits on the seat", async () => {
    const filming = await createPerson({ pose: "phone" });
    expect(filming.bones["wrist.R"].children.length).toBeGreaterThan(0);
    const sitting = await createPerson({ pose: "sit", height: 1.7, random: seeded(8) });
    sitting.root.updateMatrixWorld(true);
    expect(sitting.bones["upperleg01.L"].getWorldPosition(new Vector3()).y).toBeLessThan(0.25);
  });
});
