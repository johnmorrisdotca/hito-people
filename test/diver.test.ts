import type { Mesh } from "three";
import { expect, test } from "vitest";
import { BREATH, createDiver, DIVER_ARMS, STROKE_NAMES, STROKES } from "../src/index.ts";

const finite = (list: ArrayLike<number>) => Array.prototype.every.call(list, Number.isFinite);

test.each(STROKES)("%s moves the legs and bends the fins", async (stroke) => {
  const diver = await createDiver({ seed: 4 });
  const shape = () => {
    const list: number[] = [];
    diver.root.traverse((thing) => {
      if (thing.name.startsWith("lowerleg")) list.push(...thing.quaternion.toArray());
      const mesh = thing as Mesh;
      if (mesh.isMesh && mesh.parent?.name.startsWith("foot")) list.push(...mesh.geometry.getAttribute("position").array);
    });
    return list;
  };
  diver.swim(1, { stroke });
  const first = shape();
  diver.swim(1.4, { stroke, arms: "back" });
  expect(finite(first)).toBe(true);
  expect(shape()).not.toEqual(first);
  expect(STROKE_NAMES[stroke][1]).toMatch(/[\u3040-\u30ff]/);
});

test("breathes out in front of the mask, wherever the diver is", async () => {
  const diver = await createDiver({ height: 2, lamp: true });
  diver.root.position.set(10, 5, -3);
  for (const arms of DIVER_ARMS) diver.pose({ time: 3, stroke: "hover", kick: 0, air: (BREATH.from + BREATH.to) / 2, arms, up: 0.2, side: 0.3 });
  // the head points along +x, about half a diver from the middle
  expect(diver.mouth.x).toBeGreaterThan(10.6);
  expect(diver.mouth.x).toBeLessThan(11.2);
  expect(Math.abs(diver.mouth.y - 5)).toBeLessThan(0.4);
  expect(diver.lamp?.parent?.name).toBe("wrist.R");
});

test("takes the scene's own light and colours, and gives everything back", async () => {
  const keys = new Set<string>();
  const diver = await createDiver({
    suit: "#222222",
    skin: "#8a5636",
    random: () => 0.3,
    shade: (material, { key }) => {
      keys.add(key);
      return material;
    },
  });
  expect(diver.lamp).toBeUndefined();
  expect(keys.size).toBeGreaterThan(8);
  let left = 0;
  diver.root.traverse((thing) => {
    const mesh = thing as Mesh;
    if (!mesh.isMesh) return;
    left++;
    mesh.geometry.addEventListener("dispose", () => left--);
  });
  expect(left).toBeGreaterThan(30);
  diver.dispose();
  expect(left).toBe(0);
});
