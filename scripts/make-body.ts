// Writes src/body.data.ts from data/mesh.json: the mesh as it is, and how firmly each point follows each bone, worked out here from the shape alone.
// `pnpm body` runs it. MakeHuman's own skeleton and weights are not used, because their licence is not stated as clearly as the mesh's.
import { readFileSync, writeFileSync } from "node:fs";
import { BONES, type BoneName, JOINTS } from "../src/rig.ts";

const source = JSON.parse(readFileSync(new URL("../data/mesh.json", import.meta.url), "utf8")) as {
  scale: number;
  position: string;
  near: string;
  far: string;
};
const raw = Buffer.from(source.position, "base64");
const count = raw.length / 6;
const at = (point: number, axis: number) => raw.readInt16LE((point * 3 + axis) * 2) / source.scale;
const bone = (name: BoneName) => BONES.indexOf(name);
const joint = (name: BoneName) => JOINTS[bone(name)] as readonly [number, number, number];

/** How far a point lies past `from` on the way to `to`, and how far beside that line. */
function along(point: readonly number[], from: readonly number[], to: readonly number[]) {
  const way = to.map((value, axis) => value - from[axis]);
  const length = Math.hypot(...way);
  const past = way.reduce((sum, value, axis) => sum + (value / length) * (point[axis] - from[axis]), 0);
  return { past, beside: Math.hypot(...way.map((value, axis) => point[axis] - from[axis] - (value / length) * past)) };
}

/** The one bone a point belongs to, before the joints are made soft. */
function owner(x: number, y: number, z: number): number {
  const side = x >= 0 ? ".L" : ".R";
  const point = [Math.abs(x), y, z];
  const out = point[0];
  const [shoulder, elbow, wrist, ankle] = [joint("upperarm01.L"), joint("lowerarm01.L"), joint("wrist.L"), joint("foot.L")];
  const upper = along(point, shoulder, elbow);
  const lower = along(point, elbow, wrist);
  if (y > 0.5 && out > 0.18 && lower.past > 0) return bone(lower.past > along(wrist, elbow, wrist).past ? `wrist${side}` : `lowerarm01${side}`);
  if (y > 0.5 && upper.past > 0 && (upper.beside < 0.042 || out > 0.125)) return bone(`upperarm01${side}`);
  if (y < 0.465 + 0.8 * out && y < 0.56)
    return bone(y < ankle[1] + 0.006 ? `foot${side}` : y < joint("lowerleg01.L")[1] ? `lowerleg01${side}` : `upperleg01${side}`);
  if (y + 0.55 * (z - 0.015) > 0.886) return bone("head");
  if (y > 0.838 && out < 0.055) return bone("neck01");
  if (y > 0.775 && out > 0.045) return bone(`shoulder01${side}`);
  return bone(y > 0.745 ? "spine01" : y > 0.645 ? "spine03" : y > 0.56 ? "spine05" : "root");
}

const owners = Uint8Array.from({ length: count }, (_, point) => owner(at(point, 0), at(point, 1), at(point, 2)));
/** How wide the soft zone round a joint is. */
const reach = BONES.map((name) =>
  /root|spine|shoulder/.test(name) ? 0.05 : /upperleg/.test(name) ? 0.038 : /head|neck/.test(name) ? 0.024 : /wrist|foot/.test(name) ? 0.016 : 0.026,
);

// Every point takes the average of its neighbours' bones. The points of a dense patch (the face, the fingers) count for less, so that density doesn't matter.
const xs = Float64Array.from({ length: count }, (_, point) => at(point, 0));
const ys = Float64Array.from({ length: count }, (_, point) => at(point, 1));
const zs = Float64Array.from({ length: count }, (_, point) => at(point, 2));
const cell = 0.012;
const filled = new Map<string, number>();
const cellOf = (point: number) => `${Math.floor(xs[point] / cell)},${Math.floor(ys[point] / cell)},${Math.floor(zs[point] / cell)}`;
for (let point = 0; point < count; point++) filled.set(cellOf(point), (filled.get(cellOf(point)) ?? 0) + 1);
const share = Float64Array.from({ length: count }, (_, point) => 1 / (filled.get(cellOf(point)) ?? 1));

function soften(width: (point: number) => number): Float64Array {
  const result = new Float64Array(count * BONES.length);
  for (let point = 0; point < count; point++) {
    const wide = width(point);
    const row = result.subarray(point * BONES.length, (point + 1) * BONES.length);
    let total = 0;
    for (let other = 0; other < count; other++) {
      const dy = ys[other] - ys[point];
      if (Math.abs(dy) > wide * 2) continue;
      const far = (xs[other] - xs[point]) ** 2 + dy * dy + (zs[other] - zs[point]) ** 2;
      if (far > wide * wide * 4) continue;
      if (xs[other] * xs[point] < 0 && ys[point] < 0.47) continue; // one leg never pulls at the other
      const pull = share[other] * Math.exp((-2 * far) / (wide * wide));
      row[owners[other]] += pull;
      total += pull;
    }
    for (let k = 0; k < row.length; k++) row[k] /= total;
  }
  return result;
}
const first = soften(() => 0.03);
const second = soften((point) => reach.reduce((sum, wide, k) => sum + wide * first[point * BONES.length + k], 0));

const skinIndex = Buffer.alloc(count * 4);
const skinWeight = Buffer.alloc(count * 4);
for (let point = 0; point < count; point++) {
  const best = Array.from(second.subarray(point * BONES.length, (point + 1) * BONES.length), (weight, k) => ({ weight, k }))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 4);
  const total = best.reduce((sum, { weight }) => sum + weight, 0);
  let left = 255;
  for (let slot = 3; slot >= 0; slot--) {
    const value = slot === 0 ? left : Math.round((best[slot].weight / total) * 255);
    left -= value;
    skinIndex[point * 4 + slot] = value ? best[slot].k : 0;
    skinWeight[point * 4 + slot] = value;
  }
}

const row = (name: string, value: string) => `  ${name}: ${JSON.stringify(value)},\n`;
writeFileSync(
  new URL("../src/body.data.ts", import.meta.url),
  `// Made by scripts/make-body.ts from data/mesh.json. Change those, not this. The shape is MakeHuman's base mesh, CC0.\nexport const BODY_DATA: { scale: number } & Record<"position" | "skinIndex" | "skinWeight" | "near" | "far", string> = {\n  scale: ${source.scale},\n${row("position", source.position)}${row("skinIndex", skinIndex.toString("base64"))}${row("skinWeight", skinWeight.toString("base64"))}${row("near", source.near)}${row("far", source.far)}};\n`,
);
