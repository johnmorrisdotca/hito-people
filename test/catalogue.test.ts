import { existsSync, readdirSync } from "node:fs";
import { Group } from "three";
import { describe, expect, it } from "vitest";
import { ITEMS, itemInPath, KIND_NAMES, matching } from "../demo/catalogue.ts";
import { threeCode } from "../demo/code.ts";
import * as aliens from "../src/aliens/index.ts";
import * as people from "../src/index.ts";
import * as robots from "../src/robots/index.ts";

describe("the people to choose on the page", () => {
  it("have an id, words and a picture each", () => {
    expect(new Set(ITEMS.map(({ id }) => id)).size).toBe(ITEMS.length);
    for (const { id, name, about } of ITEMS) {
      expect(id).toMatch(/^[a-z][a-z-]*$/);
      for (const text of [...name, ...about]) expect(text.length).toBeGreaterThan(0);
      expect(existsSync(`demo/cards/${id}.webp`), id).toBe(true);
    }
    expect(readdirSync("demo/cards").length).toBe(ITEMS.length);
  });

  it("are found by words in either language, and by kind", () => {
    expect(matching("diver", "all").map(({ id }) => id)).toContain("scuba-diver");
    expect(matching("ダイバー", "all").map(({ id }) => id)).toContain("scuba-diver");
    expect(matching("hoodie", "water")).toEqual([]);
    for (const kind of Object.keys(KIND_NAMES)) expect(matching("", kind as keyof typeof KIND_NAMES).length).toBeGreaterThan(0);
    expect(itemInPath("/hito-people/scuba-diver/")?.id).toBe("scuba-diver");
    expect(itemInPath("/nobody/")).toBeUndefined();
  });

  for (const { id, options } of ITEMS)
    it(`${id}: the code beside it runs`, async () => {
      const code = threeCode(options).replace(/^import .*$/m, "");
      const names = { ...people, ...aliens, ...robots };
      const scene = new Group();
      const run = new Function("scene", "time", "step", ...Object.keys(names), `return (async () => { ${code} })();`) as (...given: unknown[]) => Promise<void>;
      await run(scene, 1, 1 / 60, ...Object.values(names));
      expect(scene.children.length).toBe(1);
    });
});
