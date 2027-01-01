import { type Mesh, MeshPhysicalMaterial, Vector3 } from "three";
import { expect, test } from "vitest";
import { createWaders, WADER_DOES, WADER_DOES_NAMES, WADER_FAMILIES, WADER_HEIGHT, WADER_NAME, type WaderPlace } from "../src/aliens/index.ts";

const ROUND = [
  [0, 0.1, 0],
  [4, 0.1, 1],
  [3, 0.1, 5],
  [-1, 0.1, 4],
] as const;
const run = (group: { update(time: number, step: number): void }, seconds: number, each?: () => void) => {
  for (let time = 0; time < seconds; time += 0.1) {
    group.update(time, 0.1);
    each?.();
  }
};

test("the same seed gives the same Waders, as tall as they say", async () => {
  const [one, same, other] = await Promise.all([createWaders({ count: 4, seed: 3 }), createWaders({ count: 4, seed: 3 }), createWaders({ seed: 8 })]);
  const places = (group: typeof one) => group.waders.map((wader) => wader.place);
  expect(places(one)).toEqual(places(same));
  expect(other.waders).toHaveLength(3);
  expect(places(other)[0]).not.toEqual(places(one)[0]);
  const { geometry } = one.waders[0].group.children[0] as Mesh;
  geometry.computeBoundingBox();
  expect(geometry.boundingBox?.min.y).toBeCloseTo(0, 1);
  expect(geometry.boundingBox?.max.y).toBeCloseTo(WADER_HEIGHT, 1);
  const weights = geometry.getAttribute("skinWeight");
  for (let i = 0; i < weights.count; i += 97) expect(weights.getX(i) + weights.getY(i) + weights.getZ(i) + weights.getW(i)).toBeCloseTo(1, 4);
});

test("every one of them moves and stays whole, whatever it does", async () => {
  const places = WADER_DOES.map((does, i): WaderPlace => ({ at: [i, 0, 0], turn: 0, does, path: ROUND, seed: i * 2 + 1 }));
  const group = await createWaders({ places, look: () => new Vector3(1.4, 0.8, 0.8) });
  const pose = () => group.waders.map((wader) => wader.group.getObjectsByProperty("type", "Bone").map((bone) => bone.quaternion.toArray()));
  const before = pose();
  run(group, 40);
  const after = pose();
  expect(after.flat(2).every(Number.isFinite)).toBe(true);
  for (const i of places.keys()) expect(after[i]).not.toEqual(before[i]);
  for (const does of WADER_DOES) expect(WADER_DOES_NAMES[does][1]).toMatch(/[\u3040-\u30ff]/);
  expect([WADER_NAME.length, WADER_FAMILIES.length]).toEqual([2, 4]);
});

test("one swims its round under the water's surface, and the others stay where they sit", async () => {
  const group = await createWaders({
    places: [
      { at: [0, 0, 0], turn: 0, does: "swim", path: ROUND },
      { at: [7, 0, 0], turn: 0, does: "rest" },
    ],
  });
  const [swimmer, sitter] = group.waders.map((wader) => wader.group.position);
  let far = 0;
  run(group, 60, () => {
    far = Math.max(far, swimmer.length());
    expect(swimmer.y).toBeLessThan(0.1);
  });
  expect(far).toBeGreaterThan(3);
  expect(sitter.toArray()).toEqual([7, 0, 0]);
});

test("holds its hands out to what comes near", async () => {
  const hand = async (z: number) => {
    const group = await createWaders({ places: [{ at: [0, 0, 0], turn: 0, does: "touch" }], look: { x: 0, y: 0.8, z } });
    run(group, 20);
    return group.waders[0].group.getObjectsByProperty("type", "Bone")[5].position.z;
  };
  expect(await hand(0.6)).toBeGreaterThan((await hand(6)) + 0.03);
});

test("takes the scene's own light and gives everything back", async () => {
  const keys = new Set<string>();
  const made: MeshPhysicalMaterial[] = [];
  let left = 0;
  const group = await createWaders({
    count: 1,
    random: () => 0.4,
    shade: (material, { key }) => {
      keys.add(key);
      left++;
      material.addEventListener("dispose", () => left--);
      if (material instanceof MeshPhysicalMaterial) made.push(material);
      return material;
    },
  });
  expect([...keys].sort()).toEqual(["hito-wader-eye", "hito-wader-gill", "hito-wader-lid", "hito-wader-skin"]);
  const vertexShader = "#include <common>\n#include <begin_vertex>";
  const fragmentShader = "#include <common>\n#include <map_fragment>\n#include <normal_fragment_maps>\n#include <emissivemap_fragment>";
  const drawn = made.slice(0, 3).map((material) => {
    const code = { uniforms: {}, vertexShader, fragmentShader };
    material.onBeforeCompile(code as never, null as never);
    return code;
  });
  for (const code of drawn) expect(code.fragmentShader).toContain("float n3(");
  expect(drawn[0].uniforms).toHaveProperty("uGill");
  group.dispose();
  expect(left).toBe(0);
});
