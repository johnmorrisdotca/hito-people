import { InstancedMesh, type Mesh, type ShaderMaterial, Vector3 } from "three";
import { expect, test, vi } from "vitest";
import { createRobots, ROBOT_NAMES, ROBOTS, type RobotsOptions } from "../src/robots/index.ts";

const everything = (more: RobotsOptions = {}): RobotsOptions => ({
  herons: [
    { at: [0, 0, 2], turn: Math.PI, does: "touch" },
    {
      at: [2, 0, 2],
      turn: 0,
      does: "carry",
      size: 1.5,
      seed: 3,
      path: [
        [2, 0, 2],
        [4, 0, 3],
        [3, 0, 5],
      ],
    },
    { at: [-2, 0, 2], turn: 0, does: "look", seed: 5 },
  ],
  asleep: [
    { at: [5, 0, 0], turn: 1 },
    { at: [6, 0, 0], turn: 1 },
  ],
  cleaners: [{ width: 6, low: 1, high: 3, top: 4, z: 0 }],
  feeders: [{ y: 4, z: 0.6, mouth: [3.3, 0], stops: [-2, 0, 2] }],
  polishers: [
    {
      path: [
        [-1, 0, 5],
        [1, 0, 5],
        [0, 0, 7],
      ],
      seconds: 12,
    },
  ],
  ...more,
});
const run = (group: { update(time: number, step: number): void }, seconds: number, each?: () => void) => {
  for (let time = 0; time < seconds; time += 0.1) {
    group.update(time, 0.1);
    each?.();
  }
};

test("the same seed gives the same row of herons", () => {
  const at = (seed?: number) => {
    const row = createRobots({ seed });
    row.group.updateMatrixWorld(true);
    return row.herons.map((heron) => heron.group.children[0].getWorldPosition(new Vector3()).toArray());
  };
  expect(at(4)).toEqual(at(4));
  expect(at()).not.toEqual(at(4));
  expect(at()).toHaveLength(3);
});

test("all of them work without a break and nothing falls apart", () => {
  const feed = vi.fn();
  const group = createRobots(everything({ feeders: [{ y: 4, z: 0.6, mouth: [3.3, 0], stops: [-2, 0, 2], feed }], look: () => new Vector3(0.5, 1.4, 1) }));
  run(group, 150);
  group.group.updateMatrixWorld(true);
  group.group.traverse((thing) => expect(thing.matrixWorld.elements.every(Number.isFinite)).toBe(true));
  expect(feed.mock.calls.length).toBeGreaterThan(5);
  expect(new Set(feed.mock.calls.map(([x]) => x))).toEqual(new Set([-2, 0, 2]));
});

test("a heron with a round to walk gets about, on feet that stay on the floor", () => {
  const { herons, ...group } = everything();
  const robots = createRobots({ ...group, herons: [herons?.[1] ?? { at: [0, 0, 0], turn: 0 }] });
  const body = robots.herons[0].group.children[0];
  const spots: Vector3[] = [];
  run(robots, 60, () => spots.push(body.getWorldPosition(new Vector3())));
  expect(Math.max(...spots.map((spot) => spot.distanceTo(spots[0])))).toBeGreaterThan(1.5);
  for (const spot of spots) expect(Math.abs(spot.y - 1.5)).toBeLessThan(0.35);
});

test("the glass cleaner wipes the whole pane and stays on it", () => {
  const robots = createRobots({ count: 0, cleaners: [{ width: 6, low: 1, high: 3, top: 4, z: 0 }] });
  const [cleaner] = robots.group.children;
  const x: number[] = [];
  const y: number[] = [];
  run(robots, 260, () => {
    x.push(cleaner.position.x);
    y.push(cleaner.position.y);
  });
  expect(Math.min(...x)).toBeCloseTo(-2.25, 1);
  expect(Math.max(...x)).toBeCloseTo(2.25, 1);
  expect(Math.min(...y)).toBeCloseTo(1, 1);
  expect(Math.max(...y)).toBeCloseTo(3, 1);
});

test("sleeping herons are drawn together", () => {
  const drawn: InstancedMesh[] = [];
  createRobots({ count: 0, asleep: everything().asleep }).group.traverse((thing) => {
    if (thing instanceof InstancedMesh) drawn.push(thing);
  });
  expect(drawn.length).toBeLessThan(9);
  for (const mesh of drawn) expect(mesh.count).toBe(2);
});

test("takes the scene's own light and colour, and gives everything back", () => {
  let left = 0;
  const keys = new Set<string>();
  const group = createRobots(
    everything({
      shell: "#88aa99",
      shade: (material, { key }) => {
        keys.add(key);
        left++;
        material.addEventListener("dispose", () => left--);
        return material;
      },
    }),
  );
  expect([...keys].sort()).toEqual(["hito-robot-lens", "hito-robot-metal"]);
  group.dispose();
  expect(left).toBe(0);
  for (const kind of ROBOTS) expect(ROBOT_NAMES[kind][1]).toMatch(/[\u3040-\u30ff]/);
});

test("the surfaces add their wear to three's own shader", () => {
  const code = {
    uniforms: {},
    vertexShader: "#include <common>\n#include <begin_vertex>",
    fragmentShader: "#include <common>\n#include <map_fragment>\n#include <roughnessmap_fragment>",
  };
  createRobots({ count: 1 }).group.traverse((thing) => {
    const { material } = thing as Mesh;
    if (material && !(material as ShaderMaterial).isShaderMaterial) (material as ShaderMaterial).onBeforeCompile(code as never, null as never);
  });
  expect(code.fragmentShader).toContain("wear_");
});
