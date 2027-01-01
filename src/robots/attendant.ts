import * as THREE from "three";
import { type Body, FORE, SHIN, THIGH, UPPER } from "./body.ts";
import { clamp, ease, knee, type P3, ramp, V, type V3, v3, Y } from "./build.ts";
import { type Look, seen } from "./look.ts";

/**
 * How tall an attendant is unless you say otherwise, in metres.
 *
 * @example
 * ```ts
 * import { ATTENDANT_HEIGHT } from "@johnmorrisdotca/hito-people/robots";
 *
 * console.log(ATTENDANT_HEIGHT);
 * ```
 */
export const ATTENDANT_HEIGHT = 1.96;
/**
 * What an attendant can do.
 *
 * @example
 * ```ts
 * import { ATTENDANT_DOES } from "@johnmorrisdotca/hito-people/robots";
 *
 * console.log(ATTENDANT_DOES.join(", "));
 * ```
 */
export const ATTENDANT_DOES = ["watch", "show", "walk"] as const;
/**
 * Watches with folded hands, shows what there is to see with one hand now and then, or walks a round.
 *
 * @example
 * ```ts
 * import { type AttendantDoes } from "@johnmorrisdotca/hito-people/robots";
 *
 * const does: AttendantDoes = "show";
 * console.log(does);
 * ```
 */
export type AttendantDoes = (typeof ATTENDANT_DOES)[number];
/**
 * The name of everything an attendant does, in English and Japanese.
 *
 * @example
 * ```ts
 * import { ATTENDANT_DOES_NAMES } from "@johnmorrisdotca/hito-people/robots";
 *
 * console.log(ATTENDANT_DOES_NAMES.show[0]);
 * ```
 */
export const ATTENDANT_DOES_NAMES: Record<AttendantDoes, readonly [english: string, japanese: string]> = {
  watch: ["Watching", "見守る"],
  show: ["Showing the way", "手で案内する"],
  walk: ["Walking a round", "歩いて見回る"],
};

/**
 * Where one attendant stands and what it does there.
 *
 * @example
 * ```ts
 * import { type AttendantPlace, createAttendants } from "@johnmorrisdotca/hito-people/robots";
 *
 * const place: AttendantPlace = { at: [0, 0, 0], turn: 0, does: "walk", path: [[0, 0, 0], [4, 0, 1], [1, 0, 4]] };
 * const { attendants } = await createAttendants({ places: [place] });
 * console.log(attendants.length);
 * ```
 */
export interface AttendantPlace {
  at: P3;
  /** Which way it faces, in radians; 0 looks along +z. */
  turn: number;
  does: AttendantDoes;
  /** The closed round of one that walks, three points or more. */
  path?: readonly P3[];
  /** In metres. */
  height?: number;
  seed?: number;
}

/** From one step to the next step of the same foot, and how much of that time the foot is on the floor. */
const STRIDE = 1.24,
  DOWN = 0.56;
/** Lays a part from a to b with its front towards `front`. */
const lay = (o: THREE.Object3D, a: V3, b: V3, front: V3) => {
  const y = new V().subVectors(b, a).normalize(),
    z = front.clone().addScaledVector(y, -front.dot(y)).normalize(),
    x = new V().crossVectors(y, z);
  o.position.copy(a);
  o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
};
/** Where a walking foot is: `f` runs from 0 to 1 in one stride. On the floor it goes back exactly as fast as the body goes forward. */
function footfall(f: number) {
  if (f < DOWN) {
    const k = f / DOWN;
    return { z: (0.5 - k) * STRIDE * DOWN, y: 0, tilt: k > 0.75 ? (k - 0.75) * 1.6 : 0 };
  }
  const k = (f - DOWN) / (1 - DOWN),
    up = Math.sin(Math.PI * k);
  return { z: (k * k * (3 - 2 * k) - 0.5) * STRIDE * DOWN, y: 0.085 * up, tilt: 0.4 * (1 - k) * (1 - k) - 0.25 * k * up };
}

export class Attendant {
  readonly group = new THREE.Group();
  readonly place: AttendantPlace;
  private torso: THREE.Group;
  private head: THREE.Group;
  private hip: THREE.Group;
  private legs: { a: THREE.Group; b: THREE.Group; f: THREE.Group }[];
  private arms: { a: THREE.Group; b: THREE.Group; h: THREE.Group; to: V3 }[];
  private round?: THREE.CatmullRomCurve3;
  private look: Look;
  private seed: number;
  private t: number;
  private k: number;
  private way: number;
  private yaw = 0;
  private pitch = 0;
  private lift = 0;
  private goal = new V();
  constructor(d: Body, o: AttendantPlace, look: Look) {
    const c = (g: THREE.Group) => {
      const x = g.clone();
      this.group.add(x);
      return x;
    };
    this.place = o;
    this.look = look;
    this.seed = o.seed ?? 1;
    this.t = this.seed * 9.1;
    this.way = this.seed * 3.1;
    this.k = (o.height ?? ATTENDANT_HEIGHT) / ATTENDANT_HEIGHT;
    this.torso = c(d.torso);
    this.head = c(d.head);
    this.hip = c(d.hip);
    this.legs = [1, -1].map(() => ({ a: c(d.thigh), b: c(d.shin), f: c(d.foot) }));
    this.arms = [1, -1].map(() => ({ a: c(d.upper), b: c(d.fore), h: c(d.hand), to: new V() }));
    if (o.does === "walk" && o.path) this.round = new THREE.CatmullRomCurve3(o.path.map(v3), true, "centripetal");
    this.group.position.set(...o.at);
    this.group.rotation.y = o.turn;
    this.group.scale.setScalar(this.k);
    this.update(0);
  }
  /** To the attendant's own space. */
  private own(p: V3) {
    return p.clone().sub(this.group.position).applyAxisAngle(Y, -this.group.rotation.y).divideScalar(this.k);
  }
  /** Moves on by `dt` seconds. */
  update(dt: number) {
    const { group: g, round, seed, k } = this;
    this.t += dt;
    const t = this.t;
    let feet = [
        { z: 0.04, y: 0, tilt: 0 },
        { z: -0.03, y: 0, tilt: 0 },
      ],
      sway = 0.012 * Math.sin(t * 0.7 + seed),
      bob = 0.004 * Math.sin(t * 1.1),
      swing = 0;
    if (round) {
      this.way += dt * 0.92 * k;
      const u = (this.way / round.getLength()) % 1,
        d = round.getTangentAt(u),
        step = this.way / (STRIDE * k);
      round.getPointAt(u, g.position);
      g.rotation.y = Math.atan2(d.x, d.z);
      feet = [0, 0.5].map((half) => footfall((step + half) % 1));
      sway = 0.022 * Math.sin(step * Math.PI * 2);
      bob = -0.016 + 0.014 * Math.cos(step * Math.PI * 4 + 0.6);
      swing = Math.sin(step * Math.PI * 2 + 1.5);
    }
    const ahead = new V(Math.sin(g.rotation.y) * 3, 1.5 * k, Math.cos(g.rotation.y) * 3).add(g.position),
      s = round ? null : seen(this.look, new V(g.position.x, g.position.y + 1.8 * k, g.position.z));
    this.goal.lerp(s ?? ahead, this.goal.lengthSq() ? 1 - Math.exp(-dt * 1.8) : 1);
    const eye = this.own(this.goal).sub(new V(0, 1.75, 0)),
      yaw = round ? 0.35 * Math.sin(t * 0.31) : clamp(Math.atan2(eye.x, eye.z), -1, 1),
      pitch = round ? 0 : clamp(Math.atan2(-eye.y, Math.hypot(eye.x, eye.z)), -0.6, 0.4);
    this.yaw = ease(this.yaw, yaw, dt || 9, dt ? 2 : 1);
    this.pitch = ease(this.pitch, pitch, dt || 9, dt ? 2 : 1);

    const H = new V(sway, 0.955 + bob, 0),
      { torso, head, hip } = this;
    hip.position.copy(H);
    hip.rotation.y = -0.1 * swing;
    torso.position.copy(H);
    torso.rotation.set((round ? 0.035 : -0.015) + 0.008 * Math.sin(t), this.yaw * 0.22 + 0.07 * swing, -sway * 0.8, "YXZ");
    torso.updateMatrix();
    const on = (p: P3) => v3(p).applyMatrix4(torso.matrix);
    head.position.copy(on([0, 0.755, 0]));
    head.rotation.set(this.pitch * 0.8, this.yaw, 0.05 * Math.sin(t * 0.4 + seed), "YXZ");
    const forward = new V(0, 0, 1);
    this.legs.forEach((l, i) => {
      const q = i ? -1 : 1,
        f = feet[i],
        h = H.clone().add(new V(q * 0.098, -0.01, 0)),
        ankle = new V(q * 0.098, 0.063 + f.y + Math.max(0, f.tilt) * 0.07, f.z),
        bend = knee(h, ankle, THIGH, SHIN, new V(q * 0.05, 0, 1));
      lay(l.a, h, bend, forward);
      lay(l.b, bend, ankle, forward);
      l.f.position.copy(ankle);
      l.f.rotation.set(f.tilt, q * 0.08, 0);
    });
    this.reach(on, dt, swing);
  }
  /** The arms swing, or one hand shows the way to what it looks at. */
  private reach(on: (p: P3) => V3, dt: number, swing: number) {
    const { t, seed, round } = this,
      shows = this.place.does === "show",
      leads = Math.sin(seed * 5) > 0 ? 1 : 0;
    this.lift = ease(this.lift, shows ? ramp(-0.2, 0.5, Math.sin(t * 0.21 + seed)) : 0, dt || 9, dt ? 1.2 : 1);
    this.arms.forEach((a, i) => {
      const q = i ? -1 : 1,
        sh = on([q * 0.206, 0.54, 0]),
        back = -0.17 * swing * q,
        w = round ? on([q * 0.245, 0.02 + Math.abs(back) * 0.25, 0.05 + back]) : on([q * 0.075, 0.175 + 0.008 * Math.sin(t * 0.9), 0.205]);
      if (shows && i === leads) {
        const d = this.own(this.goal).sub(sh).normalize().multiplyScalar(0.5);
        d.y = clamp(d.y, -0.25, 0.12);
        d.x += q * 0.16;
        w.lerp(sh.clone().add(d), this.lift);
      }
      a.to.lerp(w, a.to.lengthSq() ? 1 - Math.exp(-dt * 6) : 1);
      const elbow = knee(sh, a.to, UPPER, FORE, new V(q * 0.55, -0.5, -0.6)),
        front = new V(q * 0.35, 0.25, 1);
      lay(a.a, sh, elbow, front);
      lay(a.b, elbow, a.to, front);
      a.h.position.copy(a.to);
      a.h.quaternion.copy(a.b.quaternion);
      if (!round && !(shows && this.lift > 0.4)) a.h.rotateZ(q * 0.5);
    });
  }
}
