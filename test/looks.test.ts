import type { BufferGeometry, Material } from "three";
import { expect, test } from "vitest";
import { blink, moveFace } from "../src/face-moves.ts";
import { AGES, BEARDS, CLOTHES, CLOTHES_NAMES, createCrowd, createPerson, dress, type Look, loadBody, seeded } from "../src/index.ts";
import { finely } from "../src/surface.ts";

const made = async (look: Partial<Look>, seed = 3) => dress(await loadBody(), { outfit: "everyday", ...look }, seeded(seed));
const sound = (shape: BufferGeometry) => {
  for (const [name, { array, count }] of Object.entries(shape.attributes)) {
    expect(Array.from(array).every(Number.isFinite), name).toBe(true);
    expect(count, name).toBe(shape.getAttribute("position").count);
  }
};
/** How wide a figure is between two heights, without its arms. */
const wide = (shape: BufferGeometry, from: number, to: number) => {
  const place = shape.getAttribute("position");
  let most = 0;
  for (let i = 0; i < place.count; i++)
    if (place.getY(i) > from && place.getY(i) < to && Math.abs(place.getX(i)) < 0.16) most = Math.max(most, Math.abs(place.getX(i)));
  return most;
};

test.each(CLOTHES)("%s fits men, women and children, near and far", async (clothes) => {
  expect(CLOTHES_NAMES[clothes].every(Boolean)).toBe(true);
  for (const [seed, build] of (["man", "woman"] as const).entries()) {
    for (const age of AGES) for (const far of [true, false]) sound(await made({ clothes, build, age, far }, seed + 5));
  }
});

test("a figure further away stays light", async () => {
  for (let seed = 0; seed < 30; seed++) expect((await made({ far: true }, seed)).index?.count ?? 0).toBeLessThan(3 * 8000);
});

test("weight shows at the waist, and beards and glasses add to the face", async () => {
  const look = { clothes: "tshirt", build: "man", beard: "none", glasses: false, haircut: "short", age: "adult", far: false } as const;
  expect(wide(await made({ ...look, weight: 1.2 }), 0.58, 0.64)).toBeGreaterThan(wide(await made({ ...look, weight: -0.8 }), 0.58, 0.64) + 0.005);
  const plain = (await made(look)).getAttribute("position").count;
  for (const beard of BEARDS.slice(1)) expect((await made({ ...look, beard })).getAttribute("position").count).toBeGreaterThan(plain);
  expect((await made({ ...look, glasses: true })).getAttribute("position").count).toBeGreaterThan(plain);
});

test("a child has larger eyes in a lower place, and a larger head", async () => {
  const look = { build: "woman", clothes: "tshirt", height: 1.2, seed: 4 } as const;
  const [child, adult] = [await createPerson({ ...look, age: "child" }), await createPerson({ ...look, age: "adult" })];
  expect(child.bones.head.scale.x).toBeGreaterThan(1.1);
  expect(adult.bones.head.scale.x).toBe(1);
  expect(child.bones["eye.L"]?.position.y).toBeLessThan(adult.bones["eye.L"]?.position.y ?? 0);
});

test("small people in a crowd are children", async () => {
  const crowd = await createCrowd({ seed: 1 });
  crowd.add({ x: 0, z: 0, pose: "sit", height: 1.1, near: true });
  crowd.add({ x: 2, z: 0, pose: "sit", height: 1.7, near: true });
  const heads = [0, 1].map((which) => {
    let size = 0;
    crowd.group.children[which].traverse((thing) => {
      if (thing.name === "head") size = thing.scale.x;
    });
    return size;
  });
  expect(heads[0]).toBeGreaterThan(1.1);
  expect(heads[1]).toBe(1);
  crowd.dispose();
});

test("people blink every few seconds, each in their own time", () => {
  const shut = (phase: number) => Array.from({ length: 6000 }, (_, i) => blink(i / 100, phase));
  const [one, other] = [shut(1), shut(2.4)];
  const blinks = one.filter((now, i) => now > 0.5 && one[i - 1] <= 0.5).length;
  expect(blinks).toBeGreaterThan(9);
  expect(blinks).toBeLessThan(32);
  expect(Math.max(...one)).toBe(1);
  expect(one.filter((now) => now > 0.1).length / one.length).toBeLessThan(0.12);
  expect(other).not.toEqual(one);
});

test("the eyes go where somebody looks, and the mouth moves when they talk", async () => {
  const { bones } = await createPerson({ seed: 2 });
  const { "eye.L": left, "eye.R": right, jaw, smile } = bones;
  if (!left || !right || !jaw || !smile) throw new Error("no face");
  moveFace(bones, { time: 5, phase: 1, yaw: 0.4, pitch: 0 });
  expect(left.rotation.y).toBeGreaterThan(0.15);
  expect(right.rotation.y).toBe(left.rotation.y);
  moveFace(bones, { time: 5, phase: 1, yaw: -3 });
  expect(left.rotation.y).toBeCloseTo(-0.52);
  const still = smile.position.y;
  let open = 0;
  for (let time = 0; time < 4; time += 0.05) {
    moveFace(bones, { time, phase: 1, talks: 1, smiles: 1 });
    open = Math.max(open, jaw.rotation.x);
  }
  expect(open).toBeGreaterThan(0.05);
  expect(smile.position.y).toBeGreaterThan(still);
  // somebody further away has no such bones, and nothing breaks
  const far = await createPerson({ seed: 2, far: true });
  expect(far.bones["eye.L"]).toBeUndefined();
  expect(() => far.update(1)).not.toThrow();
});

test("the fine surface comes on top of what a scene has added", () => {
  const code = "#include <common>\n#include <uv_vertex>\n#include <color_fragment>\n#include <roughnessmap_fragment>\n#include <normal_fragment_maps>";
  const water = (shader: { fragmentShader: string }) => {
    shader.fragmentShader += "\nwater();";
  };
  const material = { onBeforeCompile: water, customProgramCacheKey: () => "wet" } as unknown as Material;
  finely(material);
  const shader = { vertexShader: code, fragmentShader: code };
  material.onBeforeCompile(shader as never, undefined as never);
  expect(shader.fragmentShader).toContain("water();");
  expect(shader.fragmentShader).toContain("hitoFold");
  expect(shader.vertexShader).toContain("vGrain = grain");
  expect(material.customProgramCacheKey()).toContain("wet");
});
