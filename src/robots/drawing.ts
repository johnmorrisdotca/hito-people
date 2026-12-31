import * as THREE from "three";
import { at, type Bit, block, hoop, orb, rod, stiff, strut } from "./build.ts";
import type { Metals } from "./metal.ts";

/** A shared set of the heron's parts, so that several of them, and the parked ones, use the same drawing data. */
export interface Drawing {
  body: THREE.Group;
  head: THREE.Group;
  thigh: THREE.Group;
  shin: THREE.Group;
  foot: THREE.Group;
  n1: THREE.Group;
  n2: THREE.Group;
  arm: THREE.Group;
  fore: THREE.Group;
  grip: THREE.Group;
}
export const L0 = 0.5,
  L1 = 0.62,
  N1 = 0.34,
  N2 = 0.36,
  A0 = 0.24,
  A1 = 0.26;
export function drawing(metals: Metals): Drawing {
  const amber = metals.light(3),
    { shell, dark, steel, rubber, copper, lens } = metals;
  // the body: a smooth ceramic back over a dark belly full of working parts
  const back = new THREE.SphereGeometry(1, 44, 24, 0, Math.PI * 2, 0, Math.PI * 0.47).scale(0.215, 0.2, 0.36),
    belly = new THREE.SphereGeometry(1, 40, 18, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5).scale(0.195, 0.125, 0.33);
  const body: Bit[] = [
    [at(back, 0, 0.012, 0), shell],
    [belly, dark],
    [orb(1, 0.203, 0.05, 0.345, 40), dark],
    [at(hoop(1, 0.012, 64).scale(0.206, 0.348, 1), 0, 0.004, 0, Math.PI / 2), amber],
    [at(block(0.13, 0.012, 0.2, 0.005), 0, 0.206, -0.03), dark],
    [at(hoop(0.055, 0.008), 0, 0.211, 0.06, Math.PI / 2), steel],
    [at(orb(0.018), 0, 0.213, 0.06), amber],
  ];
  for (let i = 0; i < 5; i++) body.push([at(block(0.1, 0.01, 0.012, 0.003), 0, 0.19 - i * 0.012, -0.2 - i * 0.03, -0.35 - i * 0.1), dark]);
  for (const s of [-1, 1]) {
    body.push(
      [at(rod(0.032, 0.032, 0.3, 16), s * 0.085, -0.105, -0.15, Math.PI / 2), copper],
      [at(hoop(0.034, 0.006, 18), s * 0.085, -0.105, 0.02), steel],
      [at(orb(0.05), s * 0.165, -0.03, 0.1), dark],
      [at(rod(0.01, 0.01, 0.24, 8), s * 0.13, -0.085, -0.12, Math.PI / 2), rubber],
    );
  }
  body.push([at(orb(0.05), 0, -0.04, -0.27), dark], [at(orb(0.046), 0, 0.1, 0.29), dark]);
  // the head: one large eye, two small ones, and a little visor against glare
  const head: Bit[] = [
    [orb(0.082, 1, 0.86, 1.3, 36), shell],
    [at(rod(0.062, 0.066, 0.06, 32), 0, 0, 0.062, Math.PI / 2), dark],
    [at(orb(0.05, 1, 1, 0.42), 0, 0, 0.118), lens],
    [at(hoop(0.057, 0.006, 36), 0, 0, 0.121), steel],
    [at(hoop(0.04, 0.0022, 36), 0, 0, 0.134), amber],
  ];
  for (const s of [-1, 1])
    head.push(
      [at(rod(0.017, 0.017, 0.03, 16), s * 0.058, 0.044, 0.07, Math.PI / 2), dark],
      [at(orb(0.014, 1, 1, 0.5), s * 0.058, 0.044, 0.1), lens],
      [at(rod(0.03, 0.03, 0.012, 20), s * 0.078, -0.006, -0.018, 0, 0, (s * -Math.PI) / 2), dark],
    );
  head.push(
    [at(new THREE.CylinderGeometry(0.092, 0.098, 0.06, 28, 1, true, -0.9, 1.8), 0, 0.04, 0.04, Math.PI / 2 - 0.1), shell],
    [at(rod(0.003, 0.002, 0.16, 6), 0.04, 0.055, -0.05, -0.35), steel],
    [at(orb(0.006), 0.04, 0.204, -0.105), amber],
  );
  const foot: Bit[] = [
      [at(orb(0.046, 1, 0.42, 1), 0, -0.004, 0), rubber],
      [at(rod(0.03, 0.018, 0.045, 16), 0, 0.006, 0), steel],
    ],
    grip: Bit[] = [
      [orb(0.028), dark],
      [at(rod(0.022, 0.026, 0.04), 0, 0, 0), steel],
    ];
  for (let i = 0; i < 3; i++) {
    const a = i * 2.094;
    grip.push(
      [at(rod(0.0075, 0.006, 0.06, 8), Math.cos(a) * 0.02, 0.036, Math.sin(a) * 0.02, Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5), steel],
      [at(rod(0.007, 0.0045, 0.05, 8), Math.cos(a) * 0.049, 0.086, Math.sin(a) * 0.049, -Math.sin(a) * 0.35, 0, Math.cos(a) * 0.35), rubber],
    );
  }
  return {
    body: stiff(body),
    head: stiff(head),
    thigh: stiff(strut(metals, L0, 0.021)),
    shin: stiff(strut(metals, L1, 0.016)),
    foot: stiff(foot),
    n1: stiff(strut(metals, N1, 0.022, false)),
    n2: stiff(strut(metals, N2, 0.017, false)),
    arm: stiff(strut(metals, A0, 0.013, false)),
    fore: stiff(strut(metals, A1, 0.011, false)),
    grip: stiff(grip),
  };
}
