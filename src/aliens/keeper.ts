import * as THREE from "three";
import { AT, B, D, ELBOW, EYE, LOOK, R_EYE, SHOULDER, WRIST } from "./build.ts";
import { type Look, type Shade, seen } from "./look.ts";
import { clamp, type P3, ramp } from "./shape.ts";
import { eyeMaterial, type KeeperLook, skin } from "./skin.ts";

/**
 * How tall a Keeper is unless you say otherwise, in metres.
 *
 * @example
 * ```ts
 * import { KEEPER_HEIGHT } from "@johnmorrisdotca/hito-people/aliens";
 *
 * console.log(KEEPER_HEIGHT);
 * ```
 */
export const KEEPER_HEIGHT = 2.35;
/**
 * What a Keeper can do where it stands.
 *
 * @example
 * ```ts
 * import { KEEPER_DOES } from "@johnmorrisdotca/hito-people/aliens";
 *
 * console.log(KEEPER_DOES.join(", "));
 * ```
 */
export const KEEPER_DOES = ["watch", "reach", "tend", "glide", "still"] as const;
/**
 * Watches quietly, holds a hand out to what comes near, works on something, glides there and back, or only stands.
 *
 * @example
 * ```ts
 * import { type KeeperDoes } from "@johnmorrisdotca/hito-people/aliens";
 *
 * const does: KeeperDoes = "reach";
 * console.log(does);
 * ```
 */
export type KeeperDoes = (typeof KEEPER_DOES)[number];
/**
 * The name of everything a Keeper does, in English and Japanese.
 *
 * @example
 * ```ts
 * import { KEEPER_DOES_NAMES } from "@johnmorrisdotca/hito-people/aliens";
 *
 * console.log(KEEPER_DOES_NAMES.glide[0]);
 * ```
 */
export const KEEPER_DOES_NAMES: Record<KeeperDoes, readonly [english: string, japanese: string]> = {
  watch: ["Watching", "見守る"],
  reach: ["Reaching out", "手をのばす"],
  tend: ["Tending something", "世話をする"],
  glide: ["Gliding there and back", "すべるように行き来する"],
  still: ["Standing still", "たたずむ"],
};

/**
 * Where one Keeper stands and what it does there.
 *
 * @example
 * ```ts
 * import { createKeepers, type KeeperPlace } from "@johnmorrisdotca/hito-people/aliens";
 *
 * const place: KeeperPlace = { at: [0, 0, -2], turn: 0, does: "glide", to: [3, 0, -2] };
 * const { group } = await createKeepers({ places: [place] });
 * console.log(group.children.length);
 * ```
 */
export interface KeeperPlace extends KeeperLook {
  at: P3;
  /** Which way it faces, in radians; 0 looks along +z. */
  turn: number;
  does: KeeperDoes;
  /** Where it glides to and back. */
  to?: P3;
  /** What it works on. */
  tends?: P3;
  /** In metres. */
  height?: number;
  seed?: number;
}

const V = THREE.Vector3;
const Y = new V(0, 1, 0),
  rest = {
    up: [0, 0].map((_, s) => new V((s ? -1 : 1) * (ELBOW[0] - SHOULDER[0]), ELBOW[1] - SHOULDER[1], ELBOW[2] - SHOULDER[2])),
    low: [0, 0].map((_, s) => new V((s ? -1 : 1) * (WRIST[0] - ELBOW[0]), WRIST[1] - ELBOW[1], WRIST[2] - ELBOW[2])),
    hand: [0, 0].map((_, s) => new V((s ? -1 : 1) * D.x, D.y, D.z)),
  },
  LU = rest.up[0].length(),
  LL = rest.low[0].length();
const ease = (v: number, to: number, dt: number, rate: number) => v + (to - v) * (1 - Math.exp(-dt * rate));

export class Keeper {
  readonly group = new THREE.Group();
  private bones: THREE.Bone[] = [];
  private u: ReturnType<typeof skin>["u"];
  private eyes = new THREE.Group();
  private lids: THREE.Mesh[] = [];
  private balls: THREE.Mesh[] = [];
  private t: number;
  private seed: number;
  private k: number;
  private yaw = 0;
  private pitch = 0;
  private turn: number;
  private stir = 0;
  private hands = [new V(), new V()];
  private blink = 3;
  private goal = new V();
  private way = 0;
  private close = 0;
  private busy = 0;
  readonly place: KeeperPlace;
  private look: Look;
  private materials: THREE.Material[] = [];
  constructor(g: THREE.BufferGeometry, o: KeeperPlace, look: Look, shade: Shade) {
    this.place = o;
    this.look = look;
    this.seed = o.seed ?? o.at[0] * 3.7 + o.at[2] * 1.9;
    this.t = Math.abs(this.seed) * 10;
    this.turn = o.turn;
    this.k = (o.height ?? KEEPER_HEIGHT) / KEEPER_HEIGHT;
    const { m: own, u } = skin(o, this.seed),
      m = shade(own, { key: "hito-keeper-skin" });
    this.u = u;
    for (let i = 0; i < B.N; i++) {
      const b = new THREE.Bone();
      b.position.set(...AT[i]);
      this.bones.push(b);
    }
    const root = this.bones[0];
    const add = (p: number, c: number) => {
      this.bones[c].position.sub(new V(...AT[p]));
      this.bones[p].add(this.bones[c]);
    };
    add(B.Base, B.Chest);
    add(B.Chest, B.Neck);
    add(B.Neck, B.Head);
    for (const c of [B.UpL, B.LowL, B.HandL, B.UpR, B.LowR, B.HandR]) add(B.Chest, c);
    const mesh = new THREE.SkinnedMesh(g, m);
    mesh.add(root);
    mesh.bind(new THREE.Skeleton(this.bones));
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    this.group.add(mesh);
    root.updateMatrixWorld(true);
    const lid = new THREE.SphereGeometry(R_EYE + 0.0022, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
      lidM = shade(
        new THREE.MeshPhysicalMaterial({
          color: new THREE.Color(o.dark ?? "#1d2342").lerp(new THREE.Color(o.pale ?? "#b9a6bd"), 0.3),
          roughness: 0.35,
          clearcoat: 0.8,
          side: THREE.DoubleSide,
        }),
        { key: "hito-keeper-lid" },
      ),
      eyeM = shade(eyeMaterial(), { key: "hito-keeper-eye" });
    this.materials.push(m, lidM, eyeM);
    for (const s of [1, -1]) {
      const h = new THREE.Group();
      h.position.set(s * EYE[0], EYE[1] - AT[B.Head][1], EYE[2] - AT[B.Head][2]);
      h.rotation.y = s * LOOK;
      const e = new THREE.Mesh(new THREE.SphereGeometry(R_EYE, 28, 20), eyeM),
        l = new THREE.Mesh(lid, lidM);
      l.rotation.x = -0.5;
      h.add(e, l);
      this.eyes.add(h);
      this.lids.push(l);
      this.balls.push(e);
    }
    this.bones[B.Head].add(this.eyes);
    this.group.position.set(...o.at);
    this.group.rotation.y = o.turn;
    this.group.scale.setScalar(this.k);
    for (const s of [0, 1]) this.hands[s].copy(this.idle(s));
    this.update(0);
  }
  private idle(s: number) {
    const q = s ? -1 : 1,
      b = Math.sin(this.t * 0.5 + s * 2) * 0.012;
    return new V(q * (0.075 + 0.02 * Math.sin(this.t * 0.23 + s)), 1.2 + b + s * 0.035, 0.27 + s * 0.03);
  }
  /** To the creature's own space. */
  private own(p: THREE.Vector3) {
    return p.clone().sub(this.group.position).applyAxisAngle(Y, -this.group.rotation.y).divideScalar(this.k);
  }
  /** Moves on by `dt` seconds. */
  update(dt: number) {
    const { place: o, bones: b, group: g } = this;
    this.t += dt;
    const t = this.t;
    let face = o.turn,
      looks: THREE.Vector3 | null = null;
    if (o.does === "glide" && o.to) {
      // there and back, with a stop at both ends
      const A = new V(...o.at),
        Z = new V(...o.to),
        L = A.distanceTo(Z),
        leg = L / 0.42,
        all = leg * 2 + 24,
        p = t % all,
        going = p < leg ? 1 : p < leg + 12 ? 0 : p < leg * 2 + 12 ? -1 : 0,
        f = p < leg ? p / leg : p < leg + 12 ? 1 : p < leg * 2 + 12 ? 1 - (p - leg - 12) / leg : 0;
      const e = f * f * (3 - 2 * f);
      g.position.lerpVectors(A, Z, e);
      this.way = going;
      const d = Math.atan2(Z.x - A.x, Z.z - A.z);
      face = going ? (going > 0 ? d : d + Math.PI) : o.turn;
    }
    const s = seen(this.look, new V(g.position.x, g.position.y + 2.08 * this.k, g.position.z));
    if (o.tends && (t * 0.05 + this.seed) % 1 > 0.25) looks = new V(...o.tends);
    else if (s && !this.way) looks = s;
    else if (!this.way) looks = new V(Math.sin(o.turn) * 4, 1.8 * this.k, Math.cos(o.turn) * 4).add(g.position);
    if (looks) this.goal.lerp(looks, this.goal.lengthSq() ? 1 - Math.exp(-dt * 1.6) : 1);
    const turnBy = Math.atan2(Math.sin(face - this.turn), Math.cos(face - this.turn));
    this.turn += turnBy * (1 - Math.exp(-dt * 0.9));
    g.rotation.y = this.turn + (this.way ? 0 : clamp(this.yaw, -0.5, 0.5) * 0.35);
    const eye = this.own(this.goal).sub(new V(0, 2.08, 0.1)),
      yaw = looks && !this.way ? clamp(Math.atan2(eye.x, eye.z), -1.1, 1.1) : 0,
      pitch = looks && !this.way ? clamp(Math.atan2(-eye.y, Math.hypot(eye.x, eye.z)), -0.55, 0.5) : 0.05;
    this.yaw = ease(this.yaw, yaw, dt || 9, dt ? 1.5 : 1);
    this.pitch = ease(this.pitch, pitch, dt || 9, dt ? 1.5 : 1);
    const breath = Math.sin(t * 0.9 + this.seed),
      sway = Math.sin(t * 0.31 + this.seed);
    b[B.Base].rotation.set(0.015 * sway + (this.way ? 0.05 : 0), 0, 0.018 * Math.sin(t * 0.23 + this.seed));
    b[B.Chest].rotation.set(0.02 * breath + this.pitch * 0.12, this.yaw * 0.22, -0.02 * sway);
    b[B.Neck].rotation.set(this.pitch * 0.35 + 0.04 * Math.sin(t * 0.4), this.yaw * 0.32, 0.05 * sway);
    b[B.Head].rotation.set(this.pitch * 0.5, this.yaw * 0.42, 0.07 * Math.sin(t * 0.27 + this.seed) + this.yaw * 0.08);
    for (const e of this.balls) e.rotation.set(clamp(pitch - this.pitch, -0.3, 0.3), clamp(yaw - this.yaw, -0.4, 0.4), 0);
    this.blink -= dt;
    if (this.blink < -0.35) this.blink = 3 + (Math.sin(t * 7.3) + 1) * 3.5;
    const shut = this.blink < 0 ? Math.sin((-this.blink / 0.35) * Math.PI) : 0;
    for (const l of this.lids) l.rotation.x = -0.8 + shut * 2.0;
    const close = s ? clamp(1 - (Math.hypot(s.x - g.position.x, (s.y - 1.7 * this.k) * 0.7, s.z - g.position.z) - 0.9 * this.k) / (2.6 * this.k)) : 0;
    this.close = ease(this.close, close, dt, 0.8);
    this.stir = ease(this.stir, this.close + 0.25 * Math.max(0, Math.sin(t * 0.17 + this.seed)) ** 6, dt, 1.2);
    this.u.uStir.value = this.stir;
    this.u.uT.value = t;
    // arms: hands folded, held out towards the animal, or working on something
    const tends = o.tends ? this.own(new V(...o.tends)) : null,
      lift = o.does === "reach" ? 0.55 + 0.45 * Math.min(1, this.close * 1.5) : o.does === "watch" ? ramp(0.35, 0.7, this.close) : 0;
    this.busy = ease(this.busy, lift, dt || 9, dt ? 0.8 : 1);
    for (const q of [0, 1]) {
      const side = q ? -1 : 1,
        to = this.idle(q),
        sh = new V(side * SHOULDER[0], SHOULDER[1], SHOULDER[2]);
      if (tends) {
        const w = tends.clone().add(new V(side * (0.1 + 0.03 * Math.sin(t * 0.7 + q)), 0.05 * Math.sin(t * 0.9 + q * 2.4), -0.05));
        to.lerp(w, 0.9);
      } else if (this.busy > 0.01 && (q === (this.seed % 2 > 1 ? 1 : 0) || (o.does === "reach" && Math.sin(this.seed) > 0.3))) {
        const a = this.own(this.goal),
          out = a.sub(sh).normalize().multiplyScalar(0.6);
        out.z = Math.max(out.z, 0.34);
        out.y = clamp(out.y, -0.22, 0.34);
        to.lerp(sh.clone().add(out), this.busy);
      }
      this.hands[q].lerp(to, dt ? 1 - Math.exp(-dt * 1.7) : 1);
      this.reach(q, this.hands[q], this.busy);
    }
  }
  dispose() {
    this.group.traverse((thing) => (thing as THREE.Mesh).geometry?.dispose());
    for (const m of this.materials) m.dispose();
  }
  /** Bends one arm so that the wrist comes to `to`, with the elbow out and down. */
  private reach(q: number, to: THREE.Vector3, open: number) {
    const side = q ? -1 : 1,
      sh = new V(side * SHOULDER[0], SHOULDER[1], SHOULDER[2]),
      d = to.clone().sub(sh),
      l = clamp(d.length(), 0.22, (LU + LL) * 0.985);
    d.normalize();
    const c = (LU * LU + l * l - LL * LL) / (2 * LU * l),
      h = Math.sqrt(Math.max(0, 1 - c * c)) * LU,
      pole = new V(side * 0.42, -0.9, -0.3).addScaledVector(d, -new V(side * 0.42, -0.9, -0.3).dot(d)).normalize(),
      el = sh
        .clone()
        .addScaledVector(d, c * LU)
        .addScaledVector(pole, h),
      wr = sh.clone().addScaledVector(d, l),
      b = this.bones,
      i = q ? B.UpR : B.UpL,
      chest = new V(...AT[B.Chest]);
    b[i].quaternion.setFromUnitVectors(rest.up[q].clone().normalize(), el.clone().sub(sh).normalize());
    b[i + 1].position.copy(el).sub(chest);
    const low = wr.clone().sub(el).normalize();
    b[i + 1].quaternion.setFromUnitVectors(rest.low[q].clone().normalize(), low);
    b[i + 2].position.copy(wr).sub(chest);
    const hd = low
      .clone()
      .lerp(new V(side * -0.15, 0.75, 0.65), 0.55 * open)
      .normalize();
    b[i + 2].quaternion.setFromUnitVectors(rest.hand[q], hd);
  }
}
