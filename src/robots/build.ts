import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Metals } from "./metal.ts";

/** x, y and z in metres. */
export type P3 = readonly [number, number, number];
export type V3 = THREE.Vector3;
export const V = THREE.Vector3;
export const Y = new V(0, 1, 0);
export const v3 = (p: P3) => new V(...p);
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ramp = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export type Mat = THREE.Material;
export type Bit = [THREE.BufferGeometry, Mat];
/** Joins the pieces of one stiff part, one mesh for each material. */
export function stiff(bits: Bit[]) {
  const g = new THREE.Group(),
    by = new Map<Mat, THREE.BufferGeometry[]>();
  for (const [q, m] of bits) by.set(m, [...(by.get(m) ?? []), q.index ? q.toNonIndexed() : q]);
  for (const [m, l] of by) {
    for (const q of l) for (const n of Object.keys(q.attributes)) if (!["position", "normal", "uv"].includes(n)) q.deleteAttribute(n);
    const x = new THREE.Mesh(mergeGeometries(l), m);
    x.castShadow = !(m as THREE.MeshBasicMaterial).isMeshBasicMaterial;
    x.receiveShadow = true;
    g.add(x);
  }
  return g;
}
export const at = (g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
  g.applyMatrix4(new THREE.Matrix4().compose(new V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V(1, 1, 1)));
  return g;
};
export const orb = (r: number, sx = 1, sy = 1, sz = 1, n = 18) => new THREE.SphereGeometry(r, n, Math.round(n * 0.7)).scale(sx, sy, sz),
  rod = (r0: number, r1: number, h: number, n = 20) => new THREE.CylinderGeometry(r1, r0, h, n).translate(0, h / 2, 0),
  hoop = (r: number, w: number, n = 48) => new THREE.TorusGeometry(r, w, 6, n),
  block = (x: number, y: number, z: number, r = 0.01) => new RoundedBoxGeometry(x, y, z, 1, r);
/** A strut of a given length that stands on its joint and points up. */
export const strut = (metals: Metals, len: number, r: number, cover = true): Bit[] => [
  [rod(r, r * 0.82, len, 12), metals.steel],
  [orb(r * 1.65, 1, 1, 1, 12), metals.steel],
  [at(hoop(r * 1.25, r * 0.22, 14), 0, len * 0.12, 0, Math.PI / 2), metals.steel],
  [at(hoop(r * 1.12, r * 0.2, 14), 0, len * 0.88, 0, Math.PI / 2), metals.steel],
  ...(cover
    ? [
        [at(rod(r * 1.75, r * 1.45, len * 0.46, 20).scale(1, 1, 0.8), 0, len * 0.27, 0), metals.shell] as Bit,
        [at(rod(r * 0.26, r * 0.26, len * 0.92, 8), r * 1.35, len * 0.04, -r * 0.5), metals.steel] as Bit,
      ]
    : []),
];
export const aim = (o: THREE.Object3D, a: V3, b: V3) => {
  o.position.copy(a);
  o.quaternion.setFromUnitVectors(Y, new V().subVectors(b, a).normalize());
};
/** The knee between two struts, bent towards `pole`. */
export function knee(a: V3, c: V3, l0: number, l1: number, pole: V3) {
  const d = new V().subVectors(c, a),
    l = clamp(d.length(), Math.abs(l0 - l1) + 0.01, (l0 + l1) * 0.999);
  d.normalize();
  const k = (l0 * l0 + l * l - l1 * l1) / (2 * l0 * l),
    h = Math.sqrt(Math.max(0, 1 - k * k)) * l0,
    p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
  return a
    .clone()
    .addScaledVector(d, k * l0)
    .addScaledVector(p, h);
}
export const ease = (v: number, to: number, dt: number, rate: number) => v + (to - v) * (1 - Math.exp(-dt * rate));
