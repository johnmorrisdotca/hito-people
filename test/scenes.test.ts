import { Box3, type Mesh, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { ITEMS } from "../demo/catalogue.ts";
import { makeScene } from "../src/scenes.ts";

describe("the scenes of the element", () => {
  for (const { id, options } of ITEMS)
    it(`${id} is made, moves and is taken away`, async () => {
      const shown = await makeScene(options.scene ?? "visitors", options);
      for (const [time, step] of [
        [0, 1 / 60],
        [0.5, 0.5],
        [2, 0.1],
      ] as const)
        shown.update(time, step);
      const meshes: Mesh[] = [];
      shown.root.traverse((thing) => {
        if ((thing as Mesh).isMesh) meshes.push(thing as Mesh);
      });
      expect(meshes.length).toBeGreaterThan(0);
      const size = new Box3().setFromObject(shown.root).getSize(new Vector3());
      expect(Number.isFinite(size.length())).toBe(true);
      shown.dispose();
    });
});
