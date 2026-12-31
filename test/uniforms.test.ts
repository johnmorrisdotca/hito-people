import { Color } from "three";
import { expect, test } from "vitest";
import { dress, JOB_NAMES, JOBS, loadBody, seeded, UNIFORM_NAMES, UNIFORMS } from "../src/index.ts";

const body = await loadBody();

/** The share of the points that have a colour. */
function share(geometry: ReturnType<typeof dress>, colour: string) {
  const { r, g, b } = new Color(colour);
  const paint = geometry.getAttribute("color");
  let same = 0;
  for (let i = 0; i < paint.count; i++) if (Math.hypot(paint.getX(i) - r, paint.getY(i) - g, paint.getZ(i) - b) < 0.002) same++;
  return same / paint.count;
}

test.each(UNIFORMS)("%s fits men and women, close by and far off", (uniform) => {
  expect(UNIFORM_NAMES[uniform].every(Boolean)).toBe(true);
  for (const build of ["man", "woman"] as const) {
    for (const far of [false, true]) {
      const shape = dress(body, { outfit: "uniform", uniform, job: "pilot", build, far }, seeded(5));
      shape.computeBoundingBox();
      const { min, max } = shape.boundingBox as NonNullable<typeof shape.boundingBox>;
      expect(min.y).toBeGreaterThanOrEqual(0);
      expect(max.y).toBeLessThan(1.05);
      expect([...shape.getAttribute("position").array].every(Number.isFinite)).toBe(true);
      expect([...shape.getAttribute("skinWeight").array].every(Number.isFinite)).toBe(true);
    }
  }
});

test("the second colour shows the job", () => {
  expect(Object.keys(JOB_NAMES)).toEqual([...JOBS]);
  const pilot = dress(body, { outfit: "uniform", uniform: "thunder", job: "pilot", build: "man" }, seeded(5));
  const engineer = dress(body, { outfit: "uniform", uniform: "thunder", job: "engineer", build: "man" }, seeded(5));
  expect(share(pilot, "#2f6fc4")).toBeGreaterThan(0.02);
  expect(share(engineer, "#2f6fc4")).toBe(0);
  expect(share(engineer, "#e08a1e")).toBeGreaterThan(0.02);
});
