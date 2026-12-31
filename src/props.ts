// The plain things around one person: a seat, a lounger, a railing, a pane to touch and a treadmill. They have no style of their own, so that the person is what you see.
import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from "three";
import type { Pose } from "./names.ts";

type Box = readonly [wide: number, high: number, deep: number, x: number, y: number, z: number, tilt?: number];
const WOOD = "#b08d64";
const STEEL = "#7d888e";
const CLOTH = "#54707d";
const BELT = "#3a4146";

function boxes(root: Group, colour: string, list: readonly Box[], more: { opacity?: number; transparent?: boolean } = {}) {
  const material = new MeshStandardMaterial({ color: colour, roughness: 0.7, ...more });
  for (const [wide, high, deep, x, y, z, tilt = 0] of list) {
    const box = new Mesh(new BoxGeometry(wide, high, deep), material);
    box.position.set(x, y, z);
    box.rotation.x = tilt;
    box.castShadow = !more.transparent;
    box.receiveShadow = true;
    root.add(box);
  }
}

/** @internal What a pose needs around it, for somebody of this height. `update` moves the treadmill. */
export function propsFor(pose: Pose, height: number): { root: Group; update: (walked: number) => void; dispose: () => void } {
  const root = new Group();
  const bars = new Group();
  if (pose === "sit") {
    boxes(root, WOOD, [[1.3, 0.05, 0.42, 0, 0.425, -0.03]]);
    boxes(root, STEEL, [
      [0.05, 0.4, 0.36, -0.52, 0.2, -0.03],
      [0.05, 0.4, 0.36, 0.52, 0.2, -0.03],
    ]);
  }
  if (pose === "recline" || pose === "ride") {
    const tilt = pose === "ride" ? -0.4 : -0.66;
    const [sin, cos] = [Math.sin(tilt), Math.cos(tilt)];
    boxes(root, CLOTH, [
      [0.6, 0.14, 0.6, 0, 0.37, 0.04],
      [0.6, 0.78, 0.12, 0, 0.4 + 0.42 * cos, -0.27 + 0.42 * sin, tilt],
    ]);
    boxes(root, STEEL, [[0.5, 0.3, 0.44, 0, 0.15, 0]]);
  }
  if (pose === "lie") {
    const tilt = -(Math.PI / 2 - 0.5);
    boxes(root, CLOTH, [
      [0.62, 0.06, 1.15, 0, 0.415, 0.5],
      [0.62, 0.9, 0.06, 0, 0.42 + 0.43 * Math.cos(tilt), -0.08 + 0.43 * Math.sin(tilt), tilt],
    ]);
    boxes(root, WOOD, [
      [0.05, 0.39, 0.05, -0.27, 0.195, 1],
      [0.05, 0.39, 0.05, 0.27, 0.195, 1],
      [0.05, 0.39, 0.05, -0.27, 0.195, 0],
      [0.05, 0.39, 0.05, 0.27, 0.195, 0],
    ]);
  }
  if (pose === "lean") {
    const [top, ahead] = [0.63 * height, 0.16 * height];
    boxes(root, WOOD, [[2.2, 0.05, 0.1, 0, top - 0.025, ahead]]);
    boxes(
      root,
      STEEL,
      [-1, -0.5, 0, 0.5, 1].map((x) => [0.03, top - 0.05, 0.03, x, (top - 0.05) / 2, ahead] as const),
    );
  }
  if (pose === "touch") boxes(root, "#bfe3ee", [[1.8, 2.2, 0.03, 0, 1.1, 0.33 * height]], { transparent: true, opacity: 0.16 });
  if (pose === "walk") {
    boxes(root, STEEL, [
      [0.07, 0.05, 2.1, -0.42, 0.025, 0],
      [0.07, 0.05, 2.1, 0.42, 0.025, 0],
    ]);
    boxes(root, BELT, [[0.77, 0.012, 2.1, 0, 0.006, 0]]);
    boxes(
      bars,
      "#59636a",
      Array.from({ length: 6 }, (_, i) => [0.77, 0.002, 0.03, 0, 0.013, i * 0.35] as const),
    );
    root.add(bars);
  }
  return {
    root,
    // each bar goes back with the foot that stands on it
    update: (walked) => {
      bars.children.forEach((bar, i) => {
        bar.position.z = 1.03 - ((walked + i * 0.35) % 2.1);
      });
    },
    dispose: () => {
      root.removeFromParent();
      root.traverse((thing) => {
        if (!(thing instanceof Mesh)) return;
        thing.geometry.dispose();
        thing.material.dispose();
      });
    },
  };
}
