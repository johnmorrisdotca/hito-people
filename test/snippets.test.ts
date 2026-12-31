import { expect, test } from "vitest";
import { SCENES } from "../demo/scenes.ts";
import { snippet } from "../demo/snippets.ts";

const choice = { seed: 12, pose: "cheer", outfit: "everyday" } as const;

test.each(SCENES)("every tab has code for %s", (scene) => {
  for (const kind of ["module", "react", "vue", "svelte", "angular"]) {
    const code = snippet(kind, scene, choice, 480, "en");
    expect(code, kind).toContain("seed: 12");
    expect(code, kind).not.toMatch(/undefined|\$\{/);
  }
});

test("the iframe opens the same scene in the same language", () => {
  expect(snippet("iframe", "person", choice, 480, "ja")).toMatch(/embed\.html\?scene=person&seed=12&pose=cheer&outfit=everyday&lang=ja" width="480" height="360"/);
});
