// Keeps only the CC0 part of the figure: the shape of MakeHuman's base mesh (vertices and triangles), and our own lighter triangle list over the same vertices.
// node scripts/import-mesh.mjs <mesh.json> <far.json>. Run once; the result, data/mesh.json, is the source that scripts/make-body.ts works from.
import { readFileSync, writeFileSync } from "node:fs";
import process from "node:process";

const [mesh, far] = process.argv.slice(2).map((file) => Buffer.from(JSON.parse(readFileSync(file, "utf8")).b, "base64"));
const count = mesh.readUInt32LE(0);
const indexBytes = mesh.readUInt32LE(4) * 2;
const start = 16 + Math.ceil(indexBytes / 4) * 4;
const base64 = (from, bytes) => mesh.subarray(from, from + bytes).toString("base64");
writeFileSync("data/mesh.json", `${JSON.stringify({ scale: 30000, position: base64(start, count * 6), near: base64(16, indexBytes), far: far.toString("base64") }, null, 1)}\n`);
