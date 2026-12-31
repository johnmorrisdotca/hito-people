import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { aim, clamp, ease, knee, type Mat, type P3, ramp, V, type V3, v3, Y } from "./build.ts";
import { A0, A1, type Drawing, L0, L1, N1, N2 } from "./drawing.ts";
import { type Look, seen } from "./look.ts";
import type { Metals } from "./metal.ts";

/**
 * Where a heron stands and what it does there. A heron is a robot that walks on three legs.
 *
 * @example
 * ```ts
 * import { createRobots, type HeronPlace } from "@johnmorrisdotca/hito-people/robots";
 *
 * const heron: HeronPlace = { at: [0, 0, 0], turn: 0, path: [[0, 0, 0], [4, 0, 0]] };
 * console.log(createRobots({ herons: [heron] }).herons.length);
 * ```
 */
export interface HeronPlace {
  at: P3;
  turn: number /** walks round these points and stops at each */;
  path?: P3[];
  does?: "look" | "touch" | "carry";
  seed?: number;
  size?: number;
}
const HIPS: P3[] = [
    [0.165, -0.03, 0.1],
    [-0.165, -0.03, 0.1],
    [0, -0.04, -0.27],
  ],
  SPOTS: P3[] = [
    [0.4, 0, 0.3],
    [-0.4, 0, 0.3],
    [0, 0, -0.52],
  ];
export class Heron {
  readonly group = new THREE.Group();
  private body: THREE.Group;
  private head: THREE.Group;
  private legs: { a: THREE.Group; b: THREE.Group; f: THREE.Group; at: V3; from: V3; to: V3; t: number }[];
  private neck: [THREE.Group, THREE.Group];
  private arms: { a: THREE.Group; b: THREE.Group; g: THREE.Group; to: V3 }[];
  private t: number;
  private p: V3;
  private turn: number;
  private i = 0;
  private rest = 3;
  private low = 0;
  private face = new V(0, 0, 1);
  private goal = new V();
  private tilt = 0;
  private cocked = 0;
  private next = 2;
  private o: HeronPlace;
  private look: Look;
  private saw: V3 | null = null;
  private sample?: THREE.Object3D;
  constructor(d: Drawing, o: HeronPlace, sight: Look) {
    const c = (g: THREE.Group) => {
      const x = g.clone();
      this.group.add(x);
      return x;
    };
    this.o = o;
    this.look = sight;
    this.t = (o.seed ?? 1) * 7.3;
    this.p = v3(o.at).divideScalar(o.size ?? 1);
    this.turn = o.turn;
    this.body = c(d.body);
    this.head = c(d.head);
    this.neck = [c(d.n1), c(d.n2)];
    this.legs = SPOTS.map((s) => {
      const w = this.world(v3(s));
      return { a: c(d.thigh), b: c(d.shin), f: c(d.foot), at: w.clone(), from: w.clone(), to: w.clone(), t: 1 };
    });
    this.arms = [1, -1].map(() => ({ a: c(d.arm), b: c(d.fore), g: c(d.grip), to: new V() }));
    if (o.does === "carry") {
      const s = new THREE.Group(),
        tube = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.034, 0.13, 8, 20),
          new THREE.MeshPhysicalMaterial({ color: "#0c1a22", roughness: 0.04, transparent: true, opacity: 0.35, clearcoat: 1 }),
        ),
        w = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.028, 0.1, 6, 16),
          new THREE.MeshBasicMaterial({ color: new THREE.Color("#2fc4e8").multiplyScalar(0.9), transparent: true, opacity: 0.55 }),
        );
      s.add(w, tube);
      this.sample = s;
      this.group.add(s);
    }
    this.group.scale.setScalar(o.size ?? 1);
    this.goal.set(Math.sin(o.turn) * 3, 1.2, Math.cos(o.turn) * 3).add(this.p);
    for (let i = 0; i < 30; i++) this.update(0.05);
  }
  private world(q: V3) {
    return q.applyAxisAngle(Y, this.turn).add(this.p);
  }
  /** Points are worked out in the room; the group only scales the whole machine. */
  update(dt: number) {
    const { o } = this,
      k = o.size ?? 1;
    this.t += dt;
    const t = this.t,
      seed = o.seed ?? 1;
    let go = false;
    if (o.path?.length) {
      const goal = v3(o.path[this.i]).divideScalar(k),
        d = goal.clone().sub(this.p).setY(0),
        l = d.length();
      if (this.rest > 0) this.rest -= dt;
      else if (l < 0.06) {
        this.i = (this.i + 1) % o.path.length;
        this.rest = 5 + 5 * (0.5 + 0.5 * Math.sin(t * 3.1));
      } else {
        const want = Math.atan2(d.x, d.z),
          e = Math.atan2(Math.sin(want - this.turn), Math.cos(want - this.turn));
        this.turn += clamp(e, -0.9 * dt, 0.9 * dt);
        const step = Math.min(l, dt * 0.34 * ramp(1.2, 0.3, Math.abs(e)));
        this.p.addScaledVector(d.normalize(), step);
        go = true;
      }
    }
    if (!go) {
      const want = o.path && this.saw ? Math.atan2(this.saw.x / k - this.p.x, this.saw.z / k - this.p.z) : o.turn,
        e = Math.atan2(Math.sin(want - this.turn), Math.cos(want - this.turn));
      this.turn += clamp(e, -0.5 * dt, 0.5 * dt);
    }
    // one foot at a time; the others hold
    const lead = go ? 0.15 : 0,
      swing = this.legs.some((l) => l.t < 1);
    if (!swing) {
      let far = 0.055,
        pickd = -1;
      this.legs.forEach((l, i) => {
        const h = this.world(v3(SPOTS[i])).add(new V(Math.sin(this.turn), 0, Math.cos(this.turn)).multiplyScalar(lead)),
          d = Math.hypot(h.x - l.at.x, h.z - l.at.z);
        if (d > far) {
          far = d;
          pickd = i;
          l.to.copy(h);
        }
      });
      if (pickd >= 0) {
        const l = this.legs[pickd];
        l.from.copy(l.at);
        l.t = 0;
      }
    }
    for (const l of this.legs)
      if (l.t < 1) {
        l.t = Math.min(1, l.t + dt * 3.4);
        const e = l.t * l.t * (3 - 2 * l.t);
        l.at.lerpVectors(l.from, l.to, e);
        l.at.y = Math.sin(l.t * Math.PI) * 0.11;
      }
    const s = seen(this.look, new V(this.p.x * k, 1.35 * k, this.p.z * k)),
      look = go
        ? new V(this.p.x + Math.sin(this.turn) * 3, 0.4, this.p.z + Math.cos(this.turn) * 3)
        : s
          ? s.clone().divideScalar(k)
          : new V(this.p.x + Math.sin(this.turn) * 3, 1.2, this.p.z + Math.cos(this.turn) * 3);
    this.saw = s;
    this.goal.lerp(look, 1 - Math.exp(-dt * 2.6));
    const close = s && !go ? clamp(1.2 - Math.hypot(s.x - this.p.x * k, s.z - this.p.z * k) / 3) : 0;
    this.low = ease(this.low, go ? 0.03 : close * 0.1 + 0.015 * Math.sin(t * 0.5 + seed), dt, 1.6);
    const mean = this.legs.reduce((q, l) => q.add(l.at), new V()).divideScalar(3),
      B = new V(mean.x * 0.35 + this.p.x * 0.65, 1.02 - this.low + 0.006 * Math.sin(t * 1.3), mean.z * 0.35 + this.p.z * 0.65);
    this.tilt = ease(this.tilt, close * 0.12 + (go ? 0.05 : 0), dt, 1.5);
    this.body.position.copy(B);
    this.body.rotation.set(this.tilt, this.turn, 0.02 * Math.sin(t * 0.7 + seed), "YXZ");
    this.body.updateMatrix();
    const M = this.body.matrix,
      on = (p: P3) => v3(p).applyMatrix4(M);
    this.legs.forEach((l, i) => {
      const h = on(HIPS[i]),
        f = l.at.clone();
      f.y += 0.055;
      const out = new V(f.x - B.x, 0.9, f.z - B.z),
        n = knee(h, f, L0, L1, out);
      aim(l.a, h, n);
      aim(l.b, n, f);
      l.f.position.set(l.at.x, l.at.y + 0.02, l.at.z);
    });
    // the neck reaches towards what it looks at; the head cocks to one side now and then
    this.next -= dt;
    if (this.next < 0) {
      this.next = 2.5 + 3 * (0.5 + 0.5 * Math.sin(t * 5.7));
      this.cocked = Math.sin(t * 9.1) * 0.5;
    }
    const n0 = on([0, 0.1, 0.29]),
      dir = this.goal.clone().sub(n0).normalize(),
      reach = go ? 0.3 : 0.34 + 0.2 * close,
      H = n0.clone().add(new V(dir.x * reach, 0.36 - 0.1 * close + 0.02 * Math.sin(t * 0.9 + seed), dir.z * reach));
    const e = knee(n0, H, N1, N2, new V(-dir.x, 0.5, -dir.z));
    aim(this.neck[0], n0, e);
    aim(this.neck[1], e, H);
    this.head.position.copy(H);
    const fd = this.goal.clone().sub(H).normalize();
    this.face.lerp(fd, 1 - Math.exp(-dt * 4)).normalize();
    this.head.rotation.set(-Math.asin(clamp(this.face.y, -1, 1)), Math.atan2(this.face.x, this.face.z), ease(this.head.rotation.z, this.cocked, dt, 5), "YXZ");
    this.arms.forEach((a, i) => {
      const q = i ? -1 : 1,
        sh = on([q * 0.1, -0.07, 0.24]);
      let w = on([q * 0.11, -0.15 + 0.01 * Math.sin(t + i), 0.42]);
      if (o.does === "carry") w = on([q * 0.055, -0.06 + 0.015 * Math.sin(t * 0.8), 0.46]);
      else if (o.does === "touch" && !go && i === Math.floor(t * 0.11 + seed) % 2) {
        const g = this.goal.clone().sub(sh).normalize().multiplyScalar(0.47);
        w.lerp(sh.clone().add(g), 0.35 + 0.6 * close);
      }
      a.to.lerp(w, a.to.lengthSq() ? 1 - Math.exp(-dt * 3) : 1);
      const el = knee(sh, a.to, A0, A1, on([q * 0.5, -0.5, 0.1]).sub(sh));
      aim(a.a, sh, el);
      aim(a.b, el, a.to);
      a.g.position.copy(a.to);
      a.g.quaternion.copy(a.b.quaternion);
    });
    if (this.sample) {
      this.sample.position
        .copy(this.arms[0].to)
        .add(this.arms[1].to)
        .multiplyScalar(0.5)
        .add(new V(Math.sin(this.turn) * 0.07, 0.02, Math.cos(this.turn) * 0.07));
      this.sample.rotation.set(0.2 * Math.sin(t * 0.6), this.turn, 0.25 * Math.sin(t * 0.37));
    }
  }
}
/** Folded herons, asleep in their places along the wall. */
export function sleepers(metals: Metals, d: Drawing, places: readonly { at: P3; turn: number }[]) {
  const h = new Heron(d, { at: [0, 0, 0], turn: 0, seed: 2 }, { x: 0, y: 0.5, z: 1 }),
    out = new THREE.Group(),
    by = new Map<Mat, THREE.BufferGeometry[]>();
  h.group.updateMatrixWorld(true);
  h.group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) by.set(m.material as Mat, [...(by.get(m.material as Mat) ?? []), m.geometry.clone().applyMatrix4(m.matrixWorld)]);
  });
  const dim = metals.light(0.7),
    M = new THREE.Matrix4();
  for (const [m, l] of by) {
    const x = new THREE.InstancedMesh(mergeGeometries(l), (m as THREE.MeshBasicMaterial).isMeshBasicMaterial ? dim : m, places.length);
    places.forEach((p, i) => {
      x.setMatrixAt(i, M.makeRotationY(p.turn).setPosition(...p.at));
    });
    x.receiveShadow = true;
    x.frustumCulled = false;
    out.add(x);
  }
  return out;
}
