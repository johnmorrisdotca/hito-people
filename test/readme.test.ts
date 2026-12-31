import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { lintReadme, readInputs } from "../scripts/readme-lint.mjs";
import { AGE_NAMES, BEARDS, CLOTHES_NAMES, HAIRCUTS, JOB_NAMES, OUTFIT_NAMES, POSE_NAMES, UNIFORM_NAMES } from "../src/index.ts";

const readme = readFileSync("README.md", "utf8");

describe("the README", () => {
  it("names everything there is, in both languages", () => {
    const [guide, japaneseGuide] = ["", "ja/"].map((folder) => readFileSync(`docs/guides/${folder}what-people-do-and-wear.md`, "utf8"));
    for (const names of [POSE_NAMES, CLOTHES_NAMES, UNIFORM_NAMES])
      for (const [name, [english, japanese]] of Object.entries(names)) {
        expect(guide).toContain(`| \`${name}\` | ${english} |`);
        expect(japaneseGuide).toContain(`| \`${name}\` | ${japanese} |`);
      }
    for (const names of [POSE_NAMES, CLOTHES_NAMES, UNIFORM_NAMES, AGE_NAMES, OUTFIT_NAMES, JOB_NAMES])
      expect(readme).toContain(
        Object.keys(names)
          .map((name) => `\`${name}\``)
          .join(" "),
      );
    expect(readme).toContain(`${HAIRCUTS.length} haircuts and ${BEARDS.length - 1} beards`);
  });

  it("stays under the family's length", () => {
    expect(readme.length).toBeLessThan(45_000);
  });

  it("keeps the family's standard", () => {
    // The headings are "English / 日本語"; the standard's section names are matched on the English half. The list of the family is made by Kazoku UI, with
    // pictures from its own site, so it is left to `kazoku-family-readme --check`.
    const inputs = readInputs(".");
    const own = inputs.readme
      .replace(/<!-- family:start[\s\S]*?<!-- family:end -->/, "<!-- family:start --><!-- family:end -->")
      .replace(/^(#{2,6} .+?) \/ [^\n]*[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}][^\n]*$/gmu, "$1");
    expect(lintReadme({ ...inputs, readme: own })).toEqual([]);
  });
});
