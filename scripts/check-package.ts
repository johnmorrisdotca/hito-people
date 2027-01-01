// Packs the package the way it is published, installs it into an empty project and uses it there. `pnpm build` comes first.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const scratch = mkdtempSync(join(tmpdir(), "hito-"));
const project = join(scratch, "project");
const run = (command: string, args: string[], cwd: string) =>
  execFileSync(command, args, { cwd, encoding: "utf8", shell: process.platform === "win32" && command === "npm", stdio: ["ignore", "pipe", "inherit"] });
function need(ok: unknown, say: string) {
  if (!ok) throw new Error(say);
}

try {
  const about = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as {
    name: string;
    files: string[];
    exports: Record<string, string | Record<string, string>>;
    devDependencies: Record<string, string>;
  };
  const [packed] = JSON.parse(run("npm", ["pack", "--json", "--ignore-scripts", "--pack-destination", scratch], root)) as {
    filename: string;
    size: number;
    files: { path: string }[];
  }[];
  const inside = packed.files.map(({ path }) => path);
  const strays = inside.filter(
    (file) => !/^(dist\/|LICENSES\/|(README|NOTICE|CHANGELOG)\.md$|LICENSE$|package\.json$)/.test(file) || /\.(?:test|map)\.|(?<!\.d)\.ts$/.test(file),
  );
  need(!strays.length, `The package has what should not ship: ${strays.slice(0, 9).join(", ")}`);
  for (const entry of Object.values(about.exports).flatMap((one) => (typeof one === "string" ? [one] : Object.values(one))))
    need(inside.includes(entry.slice(2)), `package.json points at ${entry}, which is not in the package`);
  for (const name of about.files)
    need(
      inside.some((file) => file === name || file.startsWith(`${name}/`)),
      `package.json's files names ${name}, which is not in the package`,
    );

  mkdirSync(project);
  writeFileSync(join(project, "package.json"), '{"name":"scratch","private":true,"type":"module"}');
  run("npm", ["install", "--no-audit", "--no-fund", "--silent", join(scratch, packed.filename), `three@${about.devDependencies.three}`, `react@${about.devDependencies.react}`], project);
  writeFileSync(
    join(project, "use.js"),
    `import { createCrowd, createDiver, createPerson, createVisitors } from ${JSON.stringify(about.name)};
import { createKeepers, createWaders } from ${JSON.stringify(`${about.name}/aliens`)};
import { createAttendants, createRobots } from ${JSON.stringify(`${about.name}/robots`)};
import { embedCode } from ${JSON.stringify(`${about.name}/embed`)};
import { defineHitoPeople } from ${JSON.stringify(`${about.name}/element`)};
import { HitoPeople } from ${JSON.stringify(`${about.name}/react`)};
defineHitoPeople();
if (typeof HitoPeople !== "function" || !embedCode({ scene: "diver" }, "html").includes("<hito-people")) throw new Error("the element");
const one = await createPerson({ pose: "wrist", seed: 2 });
one.update(1);
const crowd = await createCrowd();
crowd.add({ x: 0, z: 0, pose: "cheer" });
crowd.update(1, 0.1);
const people = await createVisitors({ count: 3, areas: [[[-3, 0], [3, 0], [3, 3], [-3, 3]]], glass: [[[-3, 0], [3, 0]]] });
people.update(1);
const diver = await createDiver();
diver.swim(1);
if (one.root.children.length !== 1 || crowd.size !== 1 || people.people.length !== 3 || !Number.isFinite(diver.mouth.x)) throw new Error("the people");
const all = [await createKeepers({ count: 1 }), await createWaders({ count: 1 }), createRobots({ count: 1 }), await createAttendants({ count: 1 })];
for (const beings of all) {
  beings.update(1, 0.1);
  if (!beings.group.children.length) throw new Error("the aliens and robots");
}
`,
  );
  run(process.execPath, ["use.js"], project);
  console.log(`ok   ${packed.filename}: ${packed.files.length} files, ${(packed.size / 1024).toFixed(0)} kB, installs and runs`);
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
