// The scenes of `<hito-people>`. Each is made only from what the package exports; aliens and robots load when they are asked for.
import { Group, Mesh, MeshStandardMaterial, type Object3D, PlaneGeometry, SphereGeometry, Vector3 } from "three";
import type { Options } from "./attrs.ts";
import { createCrowd } from "./crowd.ts";
import { createDiver } from "./diver/diver.ts";
import { createPerson } from "./person.ts";
import { propsFor } from "./props.ts";
import type { Pose, SceneName } from "./names.ts";
import { createVisitors } from "./visitors.ts";

type Choice = Required<Pick<Options, "seed" | "pose" | "outfit">> & Options;
/** @internal A scene on show. */
export interface Shown {
  root: Object3D;
  /** Where the camera starts, and what it looks at. */
  from: Vector3;
  to: Vector3;
  /** The narrowest window, as width over height, that shows all of it without stepping back: 1.35 when left out. */
  wide?: number;
  water?: boolean;
  update: (time: number, step: number) => void;
  scare?: () => void;
  dispose: () => void;
}

const HALL = [
  [-5, -1.6],
  [5, -1.6],
  [5, 3],
  [-5, 3],
] as const;

async function visitors(seed: number, belt: boolean): Promise<Shown> {
  let moved = 0;
  const root = new Group();
  if (belt) {
    const floor = new Mesh(new PlaneGeometry(1.4, 60).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: "#3a4146", roughness: 0.8 }));
    floor.position.y = 0.004;
    floor.receiveShadow = true;
    root.add(floor);
  }
  const strip = [
    [-0.6, -5],
    [0.6, -5],
    [0.6, 5],
    [-0.6, 5],
  ] as const;
  const people = await createVisitors({
    seed,
    near: true,
    shadows: true,
    ...(belt
      ? {
          count: 7,
          areas: [strip],
          round: 10,
          ahead: 0.4,
          glass: [
            [
              [-1.4, -5],
              [-1.4, 5],
            ],
            [
              [1.4, -5],
              [1.4, 5],
            ],
          ],
          place: (x: number, z: number) => ({ x, z: z + moved - 10 * Math.floor((z + moved + 5) / 10) }),
        }
      : {
          count: 9,
          areas: [HALL],
          glass: [
            [
              [-5, -2],
              [5, -2],
            ],
          ],
          doors: [
            [-5, 2],
            [5, 2],
          ],
        }),
  });
  root.add(people.group);
  return {
    root,
    from: belt ? new Vector3(4.2, 2.4, 7.6) : new Vector3(0, 2, -8.4),
    to: new Vector3(0, 0.9, 0),
    update: (time, step) => {
      if (belt) moved = (moved + step * 0.45) % 10;
      people.update(time);
    },
    dispose: () => {
      people.dispose();
      root.removeFromParent();
      root.traverse((thing) => {
        if (!(thing instanceof Mesh)) return;
        thing.geometry.dispose();
        thing.material.dispose();
      });
    },
  };
}

async function crowd(seed: number): Promise<Shown> {
  const people = await createCrowd({ seed, looks: { near: 8 } });
  const poses: Pose[] = ["cheer", "cheer", "point", "phone", "cheer", "stand", "watch"];
  for (let i = 0; i < 18; i++)
    people.add({ x: (i % 6) * 0.9 - 2.25 + (i > 5 && i < 12 ? 0.4 : 0), z: -Math.floor(i / 6) * 1.1, pose: poses[(i * 5 + seed) % poses.length], near: true });
  let left = 0;
  return {
    root: people.group,
    from: new Vector3(0, 2, 6.4),
    to: new Vector3(0, 1, -0.6),
    update: (time, step) => {
      left -= step;
      if (left > 0) people.scare({ x: 0, y: 1, z: 1.4 }, 5);
      people.update(time, step);
    },
    scare: () => {
      left = 1.2;
    },
    dispose: () => people.dispose(),
  };
}

const WATER: readonly Pose[] = ["swim", "snorkel", "tread"];

const HOLDS_STILL: readonly Pose[] = ["walk", ...WATER];

/** One person. On dry land somebody who lives: they come out of their pose now and then, as in a crowd. */
async function person({ seed, pose, outfit, age, clothes, uniform, job, height: asked }: Choice): Promise<Shown> {
  const height = asked ?? (age === "child" ? 1.2 : 1.7);
  const root = new Group();
  const around = propsFor(pose, height);
  root.add(around.root);
  const shown = { root, from: new Vector3(1.1, 1.4, 3.6), to: new Vector3(0, 0.88, 0), wide: pose === "lie" ? 0.9 : 0.62, water: WATER.includes(pose) };
  if (HOLDS_STILL.includes(pose)) {
    const one = await createPerson({ seed, pose, outfit, age, clothes, uniform, job, height, gear: pose === "snorkel" });
    root.add(one.root);
    if (pose === "swim" || pose === "snorkel") {
      one.root.rotation.x = Math.PI / 2;
      one.root.position.set(0, 0.9, -0.85);
    }
    return {
      ...shown,
      update: (time) => {
        one.update(time);
        around.update(time * 1.25);
      },
      dispose: () => {
        one.dispose();
        around.dispose();
      },
    };
  }
  const people = await createCrowd({ seed, outfit, looks: { near: 1 } });
  people.add({ x: 0, z: 0, pose, height, near: true, room: pose === "touch" ? 0 : 0.2, look: { outfit, age, clothes, uniform, job } });
  root.add(people.group);
  return {
    ...shown,
    update: (time, step) => people.update(time, step),
    dispose: () => {
      people.dispose();
      around.dispose();
    },
  };
}

async function swimmers(seed: number): Promise<Shown> {
  const root = new Group();
  const list = await Promise.all([
    createPerson({ seed, pose: "snorkel", outfit: "wetsuit", gear: true }),
    createPerson({ seed: seed + 1, pose: "swim", outfit: "swimsuit" }),
    createPerson({ seed: seed + 2, pose: "tread", outfit: "shorts", ring: "#e2574c" }),
  ]);
  const [snorkeller, swimmer, floating] = list.map((one) => one.root);
  snorkeller.rotation.set(Math.PI / 2, 0, -Math.PI / 2, "YXZ");
  snorkeller.position.set(-1.6, 1.7, 0.5);
  swimmer.rotation.set(Math.PI / 2, 0, -Math.PI / 2, "YXZ");
  swimmer.position.set(-1.2, 0.8, -0.2);
  floating.position.set(1.5, 0.2, -0.6);
  floating.rotation.y = -0.4;
  root.add(...list.map((one) => one.root));
  return {
    root,
    from: new Vector3(0.6, 1.2, 5.6),
    to: new Vector3(0, 1.1, 0),
    water: true,
    update: (time) => {
      for (const one of list) one.update(time);
    },
    dispose: () => {
      for (const one of list) one.dispose();
    },
  };
}

async function diver(seed: number): Promise<Shown> {
  const colours = [
    ["#2567b0", "#e6bd1f"],
    ["#b3262c", "#e8ecee"],
    ["#12a08c", "#12b0c8"],
  ] as const;
  const [accent, fins] = colours[seed % colours.length];
  const one = await createDiver({ seed, accent, fins, lamp: true });
  one.root.position.set(-0.1, 1.1, 0);
  const strokes = ["flutter", "frog", "hover"] as const;
  return {
    root: one.root,
    from: new Vector3(0.9, 1.4, 4.4),
    to: new Vector3(-0.2, 1.1, 0),
    water: true,
    update: (time) => one.swim(time, { stroke: strokes[seed % 3] }),
    dispose: () => one.dispose(),
  };
}

/** Something small that drifts past, so that there is something to look at. */
function visitor(colour: string) {
  const thing = new Mesh(new SphereGeometry(0.07, 24, 16), new MeshStandardMaterial({ color: colour, roughness: 0.3 }));
  thing.castShadow = true;
  return {
    thing,
    move: (time: number, high: number) =>
      thing.position.set(Math.sin(time * 0.31) * 1.9, high + Math.sin(time * 0.53) * 0.3, 1.5 + Math.sin(time * 0.23) * 0.4),
    dispose: () => {
      thing.geometry.dispose();
      thing.material.dispose();
    },
  };
}

async function keepers(seed: number): Promise<Shown> {
  const { createKeepers, KEEPER_HOUSES } = await import("./aliens/index.ts");
  const root = new Group();
  const ball = visitor(KEEPER_HOUSES[seed % KEEPER_HOUSES.length].glow ?? "#ffffff");
  const group = await createKeepers({ count: 3, seed, look: ball.thing.position });
  root.add(group.group, ball.thing);
  const update = (time: number, step: number) => {
    ball.move(time, 1.8);
    group.update(time, step);
  };
  for (let i = 0; i < 40; i++) update(0, 0.05);
  return {
    root,
    from: new Vector3(0.8, 2, 6.4),
    to: new Vector3(0, 1.2, 0),
    update,
    dispose: () => {
      group.dispose();
      ball.dispose();
    },
  };
}

async function robots(seed: number): Promise<Shown> {
  const { createRobots } = await import("./robots/index.ts");
  const root = new Group();
  const ball = visitor("#2fa8c8");
  const group = createRobots({
    count: 3,
    seed,
    look: ball.thing.position,
    polishers: [
      {
        path: [
          [-2, 0, 1],
          [0, 0, 1.5],
          [2, 0, 0.9],
          [0, 0, 0.7],
        ],
        seconds: 26,
        from: seed % 26,
      },
    ],
    feeders: [{ y: 2.9, z: -1.1, mouth: [2.2, -1.7], stops: [-1.2, 1.2] }],
  });
  root.add(group.group, ball.thing);
  return {
    root,
    from: new Vector3(1.4, 1.9, 6),
    to: new Vector3(0, 1.15, 0),
    update: (time, step) => {
      ball.move(time, 1.2);
      group.update(time, step);
    },
    dispose: () => {
      group.dispose();
      ball.dispose();
    },
  };
}

async function waders(seed: number): Promise<Shown> {
  const { createWaders } = await import("./aliens/index.ts");
  const root = new Group();
  const ball = visitor("#ffb45e");
  const group = await createWaders({ count: 3, seed, look: ball.thing.position });
  root.add(group.group, ball.thing);
  const update = (time: number, step: number) => {
    ball.move(time, 1);
    group.update(time, step);
  };
  for (let i = 0; i < 40; i++) update(0, 0.05);
  return {
    root,
    from: new Vector3(0.9, 1.15, 3.6),
    to: new Vector3(0, 0.5, 0),
    update,
    dispose: () => {
      group.dispose();
      ball.dispose();
    },
  };
}

/** Two who stand by, and one who walks a round behind them. */
async function attendants(seed: number): Promise<Shown> {
  const { createAttendants } = await import("./robots/index.ts");
  const root = new Group();
  const ball = visitor("#2fa8c8");
  const group = await createAttendants({
    look: ball.thing.position,
    places: [
      { at: [-0.75, 0, 0.3], turn: 0.25, does: "show", seed: seed + 0.2 },
      { at: [0.8, 0, 0.1], turn: -0.3, does: "watch", seed: seed + 5.1 },
      {
        at: [0, 0, -1],
        turn: 0,
        does: "walk",
        seed: seed + 1.4,
        path: [
          [-2, 0, -0.9],
          [2, 0, -1.1],
          [2.2, 0, -2.6],
          [-2.2, 0, -2.4],
        ],
      },
    ],
  });
  root.add(group.group, ball.thing);
  return {
    root,
    from: new Vector3(0.9, 1.6, 4.9),
    to: new Vector3(0, 1, -0.3),
    update: (time, step) => {
      ball.move(time, 1.5);
      group.update(time, step);
    },
    dispose: () => {
      group.dispose();
      ball.dispose();
    },
  };
}

/** @internal Makes a scene from the choices of the element. */
export function makeScene(name: SceneName, options: Options): Promise<Shown> {
  const choice: Choice = { seed: 1, pose: "stand", outfit: options.uniform ? "uniform" : "everyday", ...options };
  if (name === "visitors" || name === "belt") return visitors(choice.seed, name === "belt");
  if (name === "crowd") return crowd(choice.seed);
  if (name === "swimmers") return swimmers(choice.seed);
  if (name === "diver") return diver(choice.seed);
  if (name === "keepers") return keepers(choice.seed);
  if (name === "waders") return waders(choice.seed);
  if (name === "robots") return robots(choice.seed);
  if (name === "attendants") return attendants(choice.seed);
  return person(choice);
}
