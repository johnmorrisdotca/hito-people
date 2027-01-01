import * as THREE from "three";
import { type Look, type Shade, seen } from "./look.ts";
import { clamp, type P3 } from "./shape.ts";
import { AT, B, D, ELBOW, EYE, LOOK, R_EYE, SHOULDER, type WaderShape, WRIST } from "./wader-build.ts";
import { type Colours, coloursOf, gillMaterial, lidMaterial, waderEye, type WaderLook, waderSkin } from "./wader-skin.ts";

/**
 * How tall a Wader is where it squats, unless you say otherwise, in metres.
 *
 * @example
 * ```ts
 * import { WADER_HEIGHT } from "@johnmorrisdotca/hito-people/aliens";
 *
 * console.log(WADER_HEIGHT);
 * ```
 */
export const WADER_HEIGHT = 1;
/**
 * What a Wader can do.
 *
 * @example
 * ```ts
 * import { WADER_DOES } from "@johnmorrisdotca/hito-people/aliens";
 *
 * console.log(WADER_DOES.join(", "));
 * ```
 */
export const WADER_DOES = ["watch", "touch", "swim", "rest"] as const;
/**
 * Watches, holds its hands out to what comes near, swims a round, or dozes with its lids half shut.
 *
 * @example
 * ```ts
 * import { type WaderDoes } from "@johnmorrisdotca/hito-people/aliens";
 *
 * const does: WaderDoes = "touch";
 * console.log(does);
 * ```
 */
export type WaderDoes = (typeof WADER_DOES)[number];
/**
 * The name of everything a Wader does, in English and Japanese.
 *
 * @example
 * ```ts
 * import { WADER_DOES_NAMES } from "@johnmorrisdotca/hito-people/aliens";
 *
 * console.log(WADER_DOES_NAMES.swim[0]);
 * ```
 */
export const WADER_DOES_NAMES: Record<WaderDoes, readonly [english: string, japanese: string]> = {
  watch: ["Watching", "見つめる"],
  touch: ["Reaching out", "手をのばす"],
  swim: ["Swimming a round", "泳いで回る"],
  rest: ["Dozing", "うとうとする"],
};

/**
 * Where one Wader sits and what it does there.
 *
 * @example
 * ```ts
 * import { createWaders, type WaderPlace } from "@johnmorrisdotca/hito-people/aliens";
 *
 * const place: WaderPlace = { at: [0, 0, 0], turn: 0, does: "swim", path: [[0, 0.1, 0], [3, 0.1, 1], [1, 0.1, 4]] };
 * const { waders } = await createWaders({ places: [place] });
 * console.log(waders.length);
 * ```
 */
export interface WaderPlace extends WaderLook {
  at: P3;
  /** Which way it faces, in radians; 0 looks along +z. */
  turn: number;
  does: WaderDoes;
  /** The closed round of one that swims, three points or more, at the height of the water. */
  path?: readonly P3[];
  /** In metres. */
  height?: number;
  seed?: number;
}

const V = THREE.Vector3,
  Y = new V(0, 1, 0);
const rest = {
    up: [1, -1].map((s) => new V(s * (ELBOW[0] - SHOULDER[0]), ELBOW[1] - SHOULDER[1], ELBOW[2] - SHOULDER[2])),
    low: [1, -1].map((s) => new V(s * (WRIST[0] - ELBOW[0]), WRIST[1] - ELBOW[1], WRIST[2] - ELBOW[2])),
  },
  LU = rest.up[0].length(),
  LL = rest.low[0].length();
const ease = (v: number, to: number, dt: number, rate: number) => v + (to - v) * (1 - Math.exp(-dt * rate));

export class Wader {
  readonly group = new THREE.Group();
  readonly place: WaderPlace;
  private bones: THREE.Bone[] = [];
  private u: Colours;
  private lids: THREE.Mesh[] = [];
  private balls: THREE.Mesh[] = [];
  private materials: THREE.Material[] = [];
  private look: Look;
  private round?: THREE.CatmullRomCurve3;
  private seed: number;
  private t: number;
  private k: number;
  private along: number;
  private yaw = 0;
  private pitch = 0;
  private stir = 0;
  private near = 0;
  private up = 0;
  private busy = 0;
  private blink = 2;
  private goal = new V();
  private hands = [new V(), new V()];
  constructor(shape: WaderShape, o: WaderPlace, look: Look, shade: Shade) {
    this.place = o;
    this.look = look;
    this.seed = o.seed ?? 1;
    this.t = this.seed * 11;
    this.k = (o.height ?? WADER_HEIGHT) / WADER_HEIGHT;
    this.along = (this.seed * 0.37) % 1;
    if (o.does === "swim" && o.path)
      this.round = new THREE.CatmullRomCurve3(
        o.path.map((p) => new V(...p)),
        true,
        "centripetal",
      );
    this.u = coloursOf(o, this.seed);
    this.u.uSwim.value = this.round ? 1 : 0;
    for (const at of AT) {
      const b = new THREE.Bone();
      b.position.set(...at);
      this.bones.push(b);
    }
    const add = (p: number, c: number) => {
      this.bones[c].position.sub(new V(...AT[p]));
      this.bones[p].add(this.bones[c]);
    };
    add(B.Base, B.Chest);
    add(B.Chest, B.Head);
    for (const c of [B.UpL, B.LowL, B.HandL, B.UpR, B.LowR, B.HandR]) add(B.Chest, c);
    const skin = shade(waderSkin(this.u), { key: "hito-wader-skin" }),
      gill = shade(gillMaterial(this.u), { key: "hito-wader-gill" }),
      eye = shade(waderEye(), { key: "hito-wader-eye" }),
      lid = shade(lidMaterial(o), { key: "hito-wader-lid" });
    this.materials.push(skin, gill, eye, lid);
    const mesh = new THREE.SkinnedMesh(shape.body, skin);
    mesh.add(this.bones[B.Base]);
    mesh.bind(new THREE.Skeleton(this.bones));
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    this.group.add(mesh);
    this.bones[B.Base].updateMatrixWorld(true);
    const gills = new THREE.Mesh(shape.gills, gill);
    gills.castShadow = true;
    this.bones[B.Head].add(gills);
    for (const s of [1, -1]) {
      const h = new THREE.Group(),
        ball = new THREE.Mesh(new THREE.SphereGeometry(R_EYE, 28, 20), eye),
        cap = new THREE.Mesh(new THREE.SphereGeometry(R_EYE + 0.0025, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), lid);
      h.position.set(s * EYE[0], EYE[1] - AT[B.Head][1], EYE[2] - AT[B.Head][2]);
      h.rotation.set(-0.12, s * LOOK, 0, "YXZ");
      h.add(ball, cap);
      this.lids.push(cap);
      this.balls.push(ball);
      this.bones[B.Head].add(h);
    }
    this.group.scale.setScalar(this.k);
    this.group.position.set(...o.at);
    this.group.rotation.y = o.turn;
    for (const s of [0, 1]) this.hands[s].copy(this.idle(s));
    this.update(0);
  }
  private idle(s: number) {
    const q = s ? -1 : 1;
    return new V(q * (0.165 + 0.012 * Math.sin(this.t * 0.4 + s)), 0.285 + 0.01 * Math.sin(this.t * 0.6 + s * 2), 0.215);
  }
  /** To the creature's own space. */
  private own(p: THREE.Vector3) {
    return p.clone().sub(this.group.position).applyAxisAngle(Y, -this.group.rotation.y).divideScalar(this.k);
  }
  /** Moves on by `dt` seconds. */
  update(dt: number) {
    const { place: o, bones: b, group: g, k, seed } = this;
    this.t += dt;
    const t = this.t,
      swims = !!this.round;
    if (this.round) {
      this.along = (this.along + (dt * 0.3) / this.round.getLength()) % 1;
      this.round.getPointAt(this.along, g.position);
      g.position.y += -0.24 * k + 0.02 * Math.sin(t * 1.9);
      const d = this.round.getTangentAt(this.along);
      g.rotation.y = Math.atan2(d.x, d.z) + 0.1 * Math.sin(t * 2.1);
    }
    const s = swims ? null : seen(this.look, new V(g.position.x, g.position.y + 0.86 * k, g.position.z)),
      ahead = new V(Math.sin(g.rotation.y) * 3, (swims ? 0.9 : 1) * k, Math.cos(g.rotation.y) * 3).add(g.position);
    this.goal.lerp(s ?? ahead, this.goal.lengthSq() ? 1 - Math.exp(-dt * 2.4) : 1);
    const e = this.own(this.goal).sub(new V(0, 0.8, 0.05)),
      yaw = clamp(Math.atan2(e.x, e.z), -0.95, 0.95),
      pitch = clamp(Math.atan2(-e.y, Math.hypot(e.x, e.z)), -0.75, 0.4);
    this.yaw = ease(this.yaw, yaw, dt || 9, dt ? 2.2 : 1);
    this.pitch = ease(this.pitch, pitch, dt || 9, dt ? 2.2 : 1);
    const close = s ? clamp(1 - (Math.hypot(s.x - g.position.x, s.y - g.position.y - 0.9 * k, s.z - g.position.z) / k - 0.5) / 1.9) : 0;
    this.near = ease(this.near, close, dt, 1.1);
    this.stir = ease(this.stir, this.near, dt, 1.5);
    this.up = ease(this.up, o.does === "touch" ? this.near : this.near * 0.4, dt, 1.2);
    this.u.uStir.value = this.stir;
    this.u.uT.value = t;
    b[B.Base].rotation.set(-0.05 + 0.1 * this.up + (swims ? 0.28 : 0), 0, 0.02 * Math.sin(t * 0.4 + seed));
    b[B.Chest].rotation.set(0.02 * Math.sin(t * 1.5 + seed) + this.pitch * 0.16 + 0.05 * this.up, this.yaw * 0.28, 0.03 * Math.sin(t * 0.27));
    b[B.Head].rotation.set(this.pitch * 0.62 - (swims ? 0.3 : 0), this.yaw * 0.62, 0.1 * Math.sin(t * 0.33 + seed * 2) + this.yaw * 0.1);
    for (const ball of this.balls) ball.rotation.set(clamp(pitch - this.pitch, -0.3, 0.3), clamp(yaw - this.yaw, -0.4, 0.4), 0);
    this.blink -= dt;
    if (this.blink < -0.24) this.blink = 2.5 + (Math.sin(t * 6.1 + seed) + 1) * 3;
    const shut = this.blink < 0 ? Math.sin((-this.blink / 0.24) * Math.PI) : 0;
    for (const lid of this.lids) lid.rotation.x = -0.62 + shut * 1.9 + (o.does === "rest" ? 0.45 : 0);
    this.busy = ease(this.busy, o.does === "touch" ? 0.35 + 0.65 * Math.min(1, this.near * 1.6) : 0, dt || 9, 1);
    for (const q of [0, 1]) {
      const side = q ? -1 : 1,
        to = this.idle(q);
      if (swims) to.set(side * (0.21 + 0.05 * Math.sin(t * 2.1)), 0.4, 0.22 - 0.1 * Math.sin(t * 2.1 + q * 0.4));
      else if (this.busy > 0.01) {
        const sh = new V(side * SHOULDER[0], SHOULDER[1], SHOULDER[2]),
          a = this.own(this.goal).sub(sh).normalize().multiplyScalar(0.345);
        a.z = Math.max(a.z, 0.2);
        a.y = clamp(a.y, -0.1, 0.2);
        a.x += side * 0.05;
        to.lerp(sh.add(a), this.busy * (q === (seed > 5 ? 1 : 0) ? 1 : 0.75));
      }
      this.hands[q].lerp(to, dt ? 1 - Math.exp(-dt * 2.4) : 1);
      this.reach(q, this.hands[q]);
    }
  }
  dispose() {
    this.group.traverse((thing) => (thing as THREE.Mesh).geometry?.dispose());
    for (const m of this.materials) m.dispose();
  }
  /** Bends one arm so that the wrist comes to `to`, with the elbow out and down. */
  private reach(q: number, to: THREE.Vector3) {
    const side = q ? -1 : 1,
      sh = new V(side * SHOULDER[0], SHOULDER[1], SHOULDER[2]),
      d = to.clone().sub(sh),
      l = clamp(d.length(), 0.12, (LU + LL) * 0.985);
    d.normalize();
    const c = (LU * LU + l * l - LL * LL) / (2 * LU * l),
      h = Math.sqrt(Math.max(0, 1 - c * c)) * LU,
      pole = new V(side * 0.8, -0.45, -0.35);
    pole.addScaledVector(d, -pole.dot(d)).normalize();
    const elbow = sh
        .clone()
        .addScaledVector(d, c * LU)
        .addScaledVector(pole, h),
      wrist = sh.clone().addScaledVector(d, l),
      b = this.bones,
      i = q ? B.UpR : B.UpL,
      chest = new V(...AT[B.Chest]);
    b[i].quaternion.setFromUnitVectors(rest.up[q].clone().normalize(), elbow.clone().sub(sh).normalize());
    b[i + 1].position.copy(elbow).sub(chest);
    const low = wrist.clone().sub(elbow).normalize();
    b[i + 1].quaternion.setFromUnitVectors(rest.low[q].clone().normalize(), low);
    b[i + 2].position.copy(wrist).sub(chest);
    const way = low
      .clone()
      .lerp(new V(side * 0.1, 0.75, 0.5), 0.75 * this.busy)
      .lerp(new V(0, -0.55, 0.62), 0.7 * (1 - this.busy))
      .normalize();
    b[i + 2].quaternion.setFromUnitVectors(new V(D.x * side, D.y, D.z), way);
  }
}
