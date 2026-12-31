import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";

test.each(["aliens", "robots"])("%s could move out: nothing but chance comes from the people", (folder) => {
  const files = readdirSync(`src/${folder}`);
  expect(files).toContain("index.ts");
  const outside = files.flatMap((file) => [...readFileSync(`src/${folder}/${file}`, "utf8").matchAll(/from "(\.\.\/[^"]+)"/g)].map(([, path]) => path));
  expect(outside.filter((path) => path !== "../random.ts")).toEqual([]);
});
