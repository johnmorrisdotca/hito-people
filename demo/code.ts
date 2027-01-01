// The code beside the large view: the same people in a three.js scene of your own.
import type { Options } from "../src/attrs.ts";
import type { Pose } from "../src/names.ts";

const PACKAGE = "@johnmorrisdotca/hito-people";
const STEADY: readonly Pose[] = ["walk", "swim", "snorkel", "tread"];
const field = (name: string, value: unknown): string => (value === undefined ? "" : `, ${name}: ${JSON.stringify(value)}`);

/** Which function makes this scene, and the entry it comes from. */
export function madeWith({ scene = "visitors", pose = "stand" }: Options): { call: string; entry: string } {
  if (scene === "visitors" || scene === "belt") return { call: "createVisitors", entry: PACKAGE };
  if (scene === "diver") return { call: "createDiver", entry: PACKAGE };
  if (scene === "keepers") return { call: "createKeepers", entry: `${PACKAGE}/aliens` };
  if (scene === "waders") return { call: "createWaders", entry: `${PACKAGE}/aliens` };
  if (scene === "attendants") return { call: "createAttendants", entry: `${PACKAGE}/robots` };
  if (scene === "robots") return { call: "createRobots", entry: `${PACKAGE}/robots` };
  if (scene === "swimmers" || (scene === "person" && STEADY.includes(pose))) return { call: "createPerson", entry: PACKAGE };
  return { call: "createCrowd", entry: PACKAGE };
}

/** The lines that put it in a scene. `scene`, `time` and `step` are your own. */
export function threeCode(options: Options): string {
  const { call, entry } = madeWith(options);
  const { scene = "visitors", seed = 1, pose = "stand", outfit, age, clothes, uniform, job, height } = options;
  const start = `import { ${call} } from "${entry}";\n\n`;
  const look = [
    field("outfit", outfit ?? (uniform ? "uniform" : undefined)),
    field("age", age),
    field("clothes", clothes),
    field("uniform", uniform),
    field("job", job),
  ].join("");
  const tall = field("height", height ?? (age === "child" ? 1.2 : undefined));
  const frame = (line: string) => `\n// for every picture, with the time in seconds\n${line}`;
  if (scene === "visitors")
    return `${start}const people = await createVisitors({\n  seed: ${seed},\n  count: 9,\n  areas: [[[-5, 0], [5, 0], [5, 5], [-5, 5]]],\n  glass: [[[-5, -0.3], [5, -0.3]]],\n  near: true,\n});\nscene.add(people.group);\n${frame("people.update(time);")}`;
  if (scene === "belt")
    return `${start}const people = await createVisitors({\n  seed: ${seed},\n  count: 7,\n  areas: [[[-0.6, -5], [0.6, -5], [0.6, 5], [-0.6, 5]]],\n  glass: [],\n  round: 10,\n  ahead: 0.4,\n  near: true,\n});\nscene.add(people.group);\n${frame("people.update(time);")}`;
  if (scene === "crowd")
    return `${start}const crowd = await createCrowd({ seed: ${seed} });\nfor (let i = 0; i < 18; i++) crowd.add({ x: i % 6, z: -Math.floor(i / 6), pose: "cheer", near: true });\nscene.add(crowd.group);\n${frame("crowd.update(time, step);")}`;
  if (scene === "diver")
    return `${start}const diver = await createDiver({ seed: ${seed}, lamp: true });\nscene.add(diver.root);\n${frame('diver.swim(time, { stroke: "frog" });')}`;
  if (scene === "keepers" || scene === "waders" || scene === "robots" || scene === "attendants")
    return `${start}const ${scene} = await ${call}({ seed: ${seed}, count: 3 });\nscene.add(${scene}.group);\n${frame(`${scene}.update(time, step);`)}`;
  if (scene === "swimmers")
    return `${start}const swimmer = await createPerson({ seed: ${seed}, pose: "tread", outfit: "shorts", ring: "#e2574c" });\nscene.add(swimmer.root);\n${frame("swimmer.update(time);")}`;
  if (call === "createPerson")
    return `${start}const person = await createPerson({ seed: ${seed}, pose: "${pose}"${look}${tall}${pose === "snorkel" ? ", gear: true" : ""} });\nscene.add(person.root);\n${frame("person.update(time);")}`;
  return `${start}const people = await createCrowd({ seed: ${seed} });\npeople.add({ x: 0, z: 0, pose: "${pose}", near: true${tall}${look ? `, look: { ${look.slice(2)} }` : ""} });\nscene.add(people.group);\n${frame("people.update(time, step);")}`;
}
