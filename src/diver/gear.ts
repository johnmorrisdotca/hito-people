import {
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Path,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from "three";
import type { BufferGeometry, Material, MeshStandardMaterialParameters } from "three";
import type { Shade } from "../gear.ts";
import type { Bones } from "../poses.ts";
import { type BoneName, BONES, JOINTS } from "../rig.ts";
import { box, curl, Fin, Hose } from "./parts.ts";

const { sin, cos, abs, PI } = Math;
const QUARTER = PI / 2;
const BACK: BoneName = "spine01";
const jointOf = (bone: BoneName) => new Vector3(...JOINTS[BONES.indexOf(bone)]);

export interface GearColours {
  fins: string;
  tank: string;
}

/** Every material of the gear, each through the scene's own `shade`. */
export function materials({ fins, tank }: GearColours, shade: Shade) {
  const make = (about: MeshStandardMaterialParameters, key: string) => shade(new MeshStandardMaterial(about), { key: `hito-diver-${key}` });
  return {
    black: make({ color: "#15181c", roughness: 0.55 }, "black"),
    rubber: make({ color: "#0e1013", roughness: 0.38 }, "rubber"),
    chrome: make({ color: "#c9d2d8", roughness: 0.22, metalness: 0.75 }, "chrome"),
    yellow: make({ color: "#e8c81e", roughness: 0.45 }, "yellow"),
    fin: make({ color: fins, roughness: 0.42, vertexColors: true, side: DoubleSide }, "fin"),
    mask: make({ color: fins, roughness: 0.4 }, "mask"),
    tank: make({ color: tank, roughness: 0.34, metalness: 0.35 }, "tank"),
    glass: shade(
      new MeshPhysicalMaterial({ color: "#35505c", roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.42, envMapIntensity: 2.4, clearcoat: 1 }),
      { key: "hito-diver-glass" },
    ),
  };
}
type Materials = ReturnType<typeof materials>;

const part = (shape: BufferGeometry, material: Material) => {
  const mesh = new Mesh(shape, material);
  mesh.castShadow = true;
  return mesh;
};
const tube = (top: number, bottom: number, long: number, sides: number, open = false) => new CylinderGeometry(top, bottom, long, sides, 1, open);

/** Hangs a thing on a bone, at a place in the figure's own space. */
function hang(bones: Bones, bone: BoneName, thing: Mesh, x: number, y: number, z: number): Mesh {
  thing.position.set(x, y, z).sub(jointOf(bone));
  bones[bone].add(thing);
  return thing;
}

/** The weights and buckles on the belt, and the clips of the jacket. */
export function addWeights(bones: Bones, { black, chrome }: Materials) {
  for (const x of [-0.074, -0.045, 0.045, 0.074])
    hang(bones, "root", part(curl(box(0.024, 0.034, 0.016, 0.005), 3), black), x, 0.569, abs(x) > 0.06 ? 0.058 : 0.083);
  hang(bones, "root", part(box(0.03, 0.026, 0.01, 0.004), chrome), 0, 0.569, 0.098);
  hang(bones, "spine03", part(box(0.034, 0.02, 0.01, 0.004), black), 0, 0.665, 0.112);
  hang(bones, BACK, part(box(0.026, 0.014, 0.008, 0.003), black), 0, 0.755, 0.098);
}

/** How far behind the spine the tank hangs, and how thick it is. */
const BEHIND = -0.108;
const THICK = 0.0525;

/** The tank with its boot, bands, valve and first stage. */
export function addTank(bones: Bones, { black, rubber, chrome, tank }: Materials) {
  const outline = [
    [0, -0.19],
    [0.03, -0.19],
    [0.046, -0.183],
    [THICK, -0.168],
    [THICK, 0.115],
    [0.049, 0.14],
    [0.038, 0.16],
    [0.022, 0.172],
    [0.016, 0.178],
    [0.016, 0.19],
    [0, 0.19],
  ].map(([x, y]) => new Vector2(x, y));
  const on = (thing: Mesh, x: number, y: number, z = BEHIND) => hang(bones, BACK, thing, x, y, z);
  on(part(new LatheGeometry(outline, 40), tank), 0, 0.69);
  on(part(tube(THICK + 0.003, THICK + 0.002, 0.052, 40), rubber), 0, 0.523);
  for (const y of [0.7, 0.775]) on(part(tube(THICK + 0.0025, THICK + 0.0025, 0.017, 40, true), black), 0, y);
  on(part(box(0.085, 0.22, 0.022, 0.01), black), 0, 0.725, -0.052);
  on(part(tube(0.0125, 0.0135, 0.036, 20), chrome), 0, 0.896);
  on(part(tube(0.008, 0.008, 0.046, 16).rotateZ(QUARTER), chrome), 0.022, 0.898);
  on(part(tube(0.0135, 0.0135, 0.017, 10).rotateZ(QUARTER), black), 0.05, 0.898);
  on(part(tube(0.0165, 0.0165, 0.032, 22).rotateX(QUARTER), chrome), 0, 0.9, BEHIND + 0.03);
  on(part(new SphereGeometry(0.0165, 20, 14), black), 0, 0.9, BEHIND + 0.046);
}

/** The outline of a mask, with room for a nose. */
function maskLine<P extends Path>(line: P, w: number, h: number): P {
  line.moveTo(0, h * 0.92);
  line.bezierCurveTo(w * 0.7, h, w, h * 0.8, w, h * 0.1);
  line.bezierCurveTo(w, -h * 0.75, w * 0.62, -h, w * 0.36, -h * 0.86);
  line.bezierCurveTo(w * 0.22, -h * 0.74, w * 0.16, -h * 0.28, 0, -h * 0.26);
  line.bezierCurveTo(-w * 0.16, -h * 0.28, -w * 0.22, -h * 0.74, -w * 0.36, -h * 0.86);
  line.bezierCurveTo(-w * 0.62, -h, -w, -h * 0.75, -w, h * 0.1);
  line.bezierCurveTo(-w, h * 0.8, -w * 0.7, h, 0, h * 0.92);
  return line;
}

/** The mask, its strap and the regulator, which move with the head. Gives back the regulator. */
export function addMask(bones: Bones, { black, rubber, chrome, mask, glass }: Materials): Group {
  const [eye, front] = [0.934, 0.1115];
  const frame = maskLine(new Shape(), 0.049, 0.031);
  frame.holes.push(maskLine(new Path(), 0.042, 0.0245));
  hang(
    bones,
    "head",
    part(curl(new ExtrudeGeometry(frame, { depth: 0.01, bevelSize: 0.0018, bevelThickness: 0.002, bevelSegments: 3, curveSegments: 14 }), 7), mask),
    0,
    eye,
    front - 0.004,
  );
  const skirt = maskLine(new Shape(), 0.05, 0.032);
  skirt.holes.push(maskLine(new Path(), 0.043, 0.0255));
  hang(bones, "head", part(curl(new ExtrudeGeometry(skirt, { depth: 0.024, bevelEnabled: false, curveSegments: 14 }), 8.5), rubber), 0, eye, front - 0.028);
  const pane = new Mesh(curl(new ShapeGeometry(maskLine(new Shape(), 0.0425, 0.025), 14), 7), glass);
  pane.renderOrder = 3;
  hang(bones, "head", pane, 0, eye, front + 0.002);
  const strap = Array.from({ length: 13 }, (_, i) => {
    const turn = (i / 12) * PI * 1.18 - PI * 0.09;
    return new Vector3(cos(turn) * 0.0635, 0.004 * sin(turn), 0.042 - sin(turn) * 0.076);
  });
  hang(bones, "head", part(new TubeGeometry(new CatmullRomCurve3(strap), 40, 0.0042, 6).scale(1, 2.1, 1), rubber), 0, eye, 0).scale.set(1, 0.48, 1);

  const regulator = new Group();
  regulator.position.set(0, 0.888, 0.118).sub(jointOf("head"));
  bones.head.add(regulator);
  const add = (shape: BufferGeometry, material: Material, x: number, y: number, z: number) => {
    const thing = part(shape, material);
    thing.position.set(x, y, z);
    regulator.add(thing);
  };
  add(tube(0.0215, 0.0235, 0.018, 28).rotateX(QUARTER), black, 0, 0, 0.008);
  add(tube(0.0165, 0.0195, 0.006, 28).rotateX(QUARTER), mask, 0, 0, 0.019);
  add(tube(0.0105, 0.012, 0.02, 16).rotateX(QUARTER), rubber, 0, 0, -0.01);
  add(box(0.05, 0.016, 0.016, 0.005), black, 0, -0.021, 0.001);
  add(tube(0.0062, 0.0062, 0.024, 12).rotateZ(QUARTER), chrome, -0.03, 0, 0.006);
  return regulator;
}

/** The hoses: to the mouth, the spare in yellow, the gauge, and the jacket's inflator. Gives back what lays them again after a movement. */
export function addHoses(bones: Bones, regulator: Group, { black, rubber, yellow }: Materials): () => void {
  const back = bones[BACK];
  const joint = jointOf(BACK);
  const stage = (x: number) => new Vector3(x, 0.9, BEHIND + 0.036);
  const [spare, gauge] = [new Vector3(0.052, 0.655, 0.108), new Vector3(0.082, 0.6, 0.085)];
  const mouth = new Vector3();
  const add = (thick: number, material: Material, from: Vector3, via: Vector3, lead: Vector3, to: Vector3) => {
    const hose = new Hose(thick, material);
    back.add(hose.mesh);
    const [a, b, c, d] = [from, via, lead, to].map((place) => (place === mouth ? place : place.clone().sub(joint)));
    hose.lay(a, b, c, d);
    return () => hose.lay(a, b, c, d);
  };
  const lay = add(0.0052, rubber, stage(-0.012), new Vector3(-0.135, 0.945, -0.075), new Vector3(-0.118, 0.885, 0.105), mouth);
  add(0.0052, yellow, stage(0.012), new Vector3(0.165, 0.92, -0.06), new Vector3(0.15, 0.7, 0.13), spare);
  add(0.0048, rubber, stage(0.012), new Vector3(0.17, 0.86, -0.08), new Vector3(0.15, 0.62, 0.02), gauge);
  add(0.0088, rubber, new Vector3(0.046, 0.838, -0.03), new Vector3(0.075, 0.9, 0.045), new Vector3(0.062, 0.8, 0.115), new Vector3(0.05, 0.735, 0.108));
  hang(bones, BACK, part(tube(0.02, 0.022, 0.018, 24).rotateX(QUARTER), yellow), spare.x, spare.y, spare.z + 0.008).rotation.x = -0.15;
  hang(bones, BACK, part(box(0.03, 0.052, 0.016, 0.007), black), gauge.x, gauge.y - 0.02, gauge.z).rotation.x = 0.1;
  hang(bones, BACK, part(box(0.017, 0.034, 0.016, 0.005), black), 0.05, 0.722, 0.109);
  // only the hose to the mouth moves against the back, as the head turns
  return () => {
    back.worldToLocal(regulator.localToWorld(mouth.set(-0.04, 0, 0.006)));
    lay();
  };
}

/** Boots in the foot pockets of two long fins. */
export function addFins(bones: Bones, { rubber, fin }: Materials): Record<"L" | "R", Fin> {
  const make = (side: "L" | "R") => {
    const out = side === "L" ? 1 : -1;
    const foot = bones[`foot.${side}`];
    const blade = new Fin(fin);
    blade.mesh.position.set(out * 0.001, -0.026, 0.012);
    blade.mesh.rotation.y = out * 0.06;
    const boot = part(new SphereGeometry(1, 24, 16).scale(0.04, 0.03, 0.07), rubber);
    boot.position.set(0, -0.013, 0.058);
    const strap = part(new TorusGeometry(0.036, 0.0045, 8, 24, PI).rotateX(QUARTER).rotateY(PI).scale(1, 1.6, 1.15), rubber);
    strap.position.set(0, -0.006, 0.012);
    foot.add(blade.mesh, boot, strap);
    return blade;
  };
  return { L: make("L"), R: make("R") };
}

/** A dive computer on the left wrist. */
export function addComputer(bones: Bones, { black, rubber }: Materials) {
  const way = jointOf("wrist.L").sub(jointOf("lowerarm01.L"));
  const watch = new Group();
  watch.position.copy(way).multiplyScalar(0.84);
  watch.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), way.normalize());
  const dial = part(tube(0.015, 0.0165, 0.01, 24).rotateX(QUARTER), black);
  dial.position.set(0.006, 0, -0.026);
  watch.add(part(tube(0.0215, 0.0225, 0.016, 20, true), rubber), dial);
  bones["lowerarm01.L"].add(watch);
}

/** A lamp in the right hand. It shines along its own +z. */
export function addLamp(bones: Bones, { black }: Materials): Group {
  const lamp = new Group();
  lamp.name = "lamp";
  lamp.position.set(-0.004, -0.052, 0.052);
  lamp.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), jointOf("wrist.R").sub(jointOf("lowerarm01.R")).normalize());
  const bulb = new Mesh(new CircleGeometry(0.0145, 24), new MeshBasicMaterial({ color: new Color(5, 5, 4.6) }));
  bulb.position.z = 0.0385;
  lamp.add(part(tube(0.016, 0.012, 0.075, 20).rotateX(QUARTER), black), bulb);
  bones["wrist.R"].add(lamp);
  return lamp;
}
