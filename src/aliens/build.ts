import * as THREE from "three";
import { chain, clamp, type Dist, egg, either, join, limb, mix, net, type P3, ramp } from "./shape.ts";

/**
 * The Keepers: our own invention. Tall, slow people of the sea floor. They have no legs: the skin of the back
 * falls to the ground as a mantle, and they glide on its frilled edge. A soft hood lies back from the brow. The
 * freckles along neck, arms and mantle are lights, and they flare when an animal comes close.
 * One is 2.35 m tall in this drawing, stands at the origin and looks towards +z.
 */
const V = THREE.Vector3,
  sym =
    (f: Dist): Dist =>
    (x, y, z) =>
      f(Math.abs(x), y, z);
export const B = { Base: 0, Chest: 1, Neck: 2, Head: 3, UpL: 4, LowL: 5, HandL: 6, UpR: 7, LowR: 8, HandR: 9, N: 10 } as const;
export const SHOULDER: P3 = [0.185, 1.6, -0.01],
  ELBOW: P3 = [0.315, 1.235, 0.02],
  WRIST: P3 = [0.335, 0.895, 0.175],
  TIP: P3 = [0.33, 0.69, 0.3];
export const AT: P3[] = [
  [0, 0.7, 0],
  [0, 1.22, 0],
  [0, 1.68, 0],
  [0, 2.02, 0.06],
  SHOULDER,
  ELBOW,
  WRIST,
  [-SHOULDER[0], SHOULDER[1], SHOULDER[2]],
  [-ELBOW[0], ELBOW[1], ELBOW[2]],
  [-WRIST[0], WRIST[1], WRIST[2]],
];
/** The mantle's outline: how far it stands from the middle, by height and by direction. */
const drape = (y: number, a: number) => {
  const t = clamp(1 - y / 1.3),
    fold = Math.sin(a * 7 + 1.3 * Math.sin(a * 2)) * 0.5 + Math.sin(a * 13 + 2) * 0.3;
  return (
    0.112 - 0.055 * ramp(1.02, 1.32, y) + 0.06 * t + 0.27 * t ** 2.4 + 0.1 * ramp(0.1, 0, y) + fold * 0.062 * t ** 1.5 + 0.05 * t * Math.max(0, -Math.cos(a))
  );
};
const mantle: Dist = (x, y, z) => {
  const r = Math.hypot(x, z * 1.12),
    a = Math.atan2(x, z),
    d = (r - drape(y, a)) * 0.72;
  return Math.max(d, y - 1.36, -y);
};
const trunk = either(
  0.09,
  mantle,
  egg([0, 1.42, 0.005], [0.15, 0.25, 0.108]),
  egg([0, 1.57, -0.01], [0.185, 0.1, 0.085]),
  chain(
    [
      [0, 1.6, -0.02, 0.075],
      [0, 1.78, -0.012, 0.052],
      [0, 1.93, 0.03, 0.047],
      [0, 2.03, 0.06, 0.052],
    ],
    0.04,
  ),
);
const upper = sym(
  chain(
    [
      [SHOULDER[0] - 0.05, SHOULDER[1] + 0.01, SHOULDER[2], 0.052],
      [...SHOULDER, 0.05],
      [0.255, 1.42, 0.0, 0.04],
      [...ELBOW, 0.034],
      [0.33, 1.1, 0.075, 0.036],
      [...WRIST, 0.021],
    ],
    0.03,
  ),
);
const body: Dist = (x, y, z) => join(trunk(x, y, z), upper(x, y, z), 0.05);
/** Head and hood. The face is a narrow oval with a small still mouth; the hood grows out of the brow as two broad lobes that sweep back and droop at the tips. */
export const EYE: P3 = [0.058, 2.098, 0.128],
  R_EYE = 0.0385,
  LOOK = 0.66;
const skull = either(
  0.045,
  egg([0, 2.11, 0.02], [0.088, 0.094, 0.135]),
  egg([0, 2.062, 0.098], [0.058, 0.078, 0.082]),
  egg([0, 2.01, 0.125], [0.034, 0.028, 0.04]),
  sym(limb([0.018, 2.158, 0.15], [0.085, 2.15, 0.095], 0.01, 0.014)),
  sym(limb([0.05, 2.055, 0.14], [0.082, 2.075, 0.06], 0.01, 0.016)),
  sym(egg([EYE[0] - 0.013 * Math.sin(LOOK), EYE[1], EYE[2] - 0.013 * Math.cos(LOOK)], [0.04, 0.038, 0.04])),
);
const lips: Dist = either(
  0.006,
  chain(
    [
      [-0.022, 2.02, 0.148, 0.005],
      [-0.01, 2.0235, 0.16, 0.007],
      [0.01, 2.0235, 0.16, 0.007],
      [0.022, 2.02, 0.148, 0.005],
    ],
    0.005,
  ),
  chain(
    [
      [-0.018, 2.01, 0.148, 0.005],
      [0, 2.008, 0.16, 0.008],
      [0.018, 2.01, 0.148, 0.005],
    ],
    0.005,
  ),
);
const lobe = sym((x, y, z) => {
  const u = clamp((0.05 - z) / 0.6),
    cx = 0.035 + 0.165 * u,
    t = 0.017 - 0.003 * u,
    w = Math.max(t, 0.03 + 0.135 * Math.sin(Math.PI * u ** 0.6)),
    dx = x - cx,
    dy = y - (2.163 + 0.085 * Math.sin(u * 2.7) - 0.23 * u * u) + dx * dx * 1.5 + 0.007 * Math.sin(dx * 30 + 1) * ramp(0, 0.4, u),
    q = z < -0.55 ? -0.55 - z : z > 0.05 ? z - 0.05 : 0;
  return (Math.hypot(Math.max(0, Math.abs(dx) - (w - t)), dy, q) - t) * 0.82;
});
const crest: Dist = (x, y, z) => {
  const u = clamp((0.1 - z) / 0.44),
    cy = 2.15 + 0.075 * Math.sin(u * 2.4) - 0.05 * u;
  return Math.hypot(x, (y - cy) * 0.8, z > 0.1 ? z - 0.1 : z < -0.34 ? -0.34 - z : 0) - 0.018 * (1 - u * 0.5);
};
/** Three soft gill folds on each side of the throat. */
const gills = sym(
  either(
    0.004,
    ...[0, 1, 2].map((i) =>
      chain(
        [
          [0.046, 2.045 - i * 0.026, 0.085 - i * 0.024, 0.006],
          [0.056 - i * 0.002, 2.012 - i * 0.026, 0.058 - i * 0.022, 0.009],
          [0.046 - i * 0.002, 1.982 - i * 0.024, 0.032 - i * 0.02, 0.006],
        ],
        0.01,
      ),
    ),
  ),
);
const head: Dist = (x, y, z) =>
  join(
    join(
      join(join(join(skull(x, y, z), lips(x, y, z), 0.01), crest(x, y, z), 0.04), lobe(x, y, z), 0.05),
      chain([
        [0, 1.9, 0.02, 0.047],
        [0, 2.05, 0.035, 0.054],
      ])(x, y, z),
      0.06,
    ),
    gills(x, y, z),
    0.012,
  );
/** A webbed hand with three long fingers and a thumb. */
export const D = new V(TIP[0] - WRIST[0], TIP[1] - WRIST[1], TIP[2] - WRIST[2]).normalize(),
  S = new V(1, 0, 0).addScaledVector(D, -D.x).normalize(),
  P = new V().crossVectors(S, D),
  on = (d: number, s: number, p: number): P3 => {
    const q = new V(...WRIST).addScaledVector(D, d).addScaledVector(S, s).addScaledVector(P, p);
    return [q.x, q.y, q.z];
  };
const finger = (s0: number, s1: number, len: number, r: number) =>
  chain(
    [
      [...on(0.075, s0, 0), r * 1.15],
      [...on(0.075 + len * 0.45, mix(s0, s1, 0.55), -0.01), r],
      [...on(0.075 + len * 0.8, s1, -0.004), r * 0.86],
      [...on(0.075 + len, s1 * 1.03, 0.012), r * 0.95],
    ],
    0.01,
  );
const hand = either(
  0.022,
  limb([...WRIST], on(0.055, 0, 0), 0.021, 0.024),
  egg(on(0.066, 0, 0), [0.036, 0.034, 0.03]),
  finger(-0.026, -0.05, 0.125, 0.0105),
  finger(0.001, 0.002, 0.15, 0.011),
  finger(0.027, 0.05, 0.13, 0.0105),
  chain(
    [
      [...on(0.045, -0.022, 0.006), 0.014],
      [...on(0.075, -0.058, 0.026), 0.0105],
      [...on(0.105, -0.07, 0.046), 0.0095],
    ],
    0.01,
  ),
);

function geometryOf(parts: THREE.BufferGeometry[]) {
  const sizes = parts.map((q) => q.getAttribute("position").count),
    hand0 = sizes[0] + sizes[1],
    hand1 = hand0 + sizes[2];
  const n = parts.reduce((s, g) => s + g.getAttribute("position").count, 0),
    pos = new Float32Array(n * 3),
    nor = new Float32Array(n * 3),
    tone = new Float32Array(n * 4),
    si = new Uint16Array(n * 4),
    sw = new Float32Array(n * 4),
    I: number[] = [];
  let o = 0;
  for (const g of parts) {
    pos.set(g.getAttribute("position").array, o * 3);
    nor.set(g.getAttribute("normal").array, o * 3);
    tone.set(g.getAttribute("tone").array, o * 4);
    for (const i of g.getIndex()?.array ?? []) I.push(i + o);
    o += g.getAttribute("position").count;
    g.dispose();
  }
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3],
      y = pos[i * 3 + 1],
      z = pos[i * 3 + 2],
      w = new Array<number>(B.N).fill(0),
      s = x > 0 ? 0 : 3,
      ax = Math.abs(x);
    // how far along the arm this point is: 0 before the shoulder, 1 elbow, 2 wrist
    const arm = (i >= hand0 && i < hand1) || upper(x, y, z) < trunk(x, y, z) - 0.012 || (ax > 0.245 && y > 1.02),
      headed = i >= sizes[0] && i < hand0,
      reach = headed ? 0 : arm ? 1 : ramp(0.03, -0.012, upper(x, y, z) - trunk(x, y, z)) * ramp(1.35, 1.5, y) * ramp(0.11, 0.19, ax);
    const lo = ramp(ELBOW[1] + 0.07, ELBOW[1] - 0.07, y),
      ha = ramp(WRIST[1] + 0.035, WRIST[1] - 0.035, y);
    w[B.UpL + s] = reach * (1 - lo);
    w[B.LowL + s] = reach * lo * (1 - ha);
    w[B.HandL + s] = reach * lo * ha;
    const b = 1 - reach,
      he = ramp(1.93, 2.06, y + Math.max(0, -z - 0.05) * 1.4),
      ne = ramp(1.62, 1.8, y),
      ch = ramp(0.95, 1.35, y);
    w[B.Head] = b * he;
    w[B.Neck] = b * (1 - he) * ne;
    w[B.Chest] = b * (1 - he) * (1 - ne) * ch;
    w[B.Base] = b * (1 - he) * (1 - ne) * (1 - ch);
    const top = w
        .map((v, k) => [v, k])
        .sort((p, q) => q[0] - p[0])
        .slice(0, 4),
      sum = top.reduce((q, t) => q + t[0], 0);
    top.forEach(([v, k], j) => {
      si[i * 4 + j] = k;
      sw[i * 4 + j] = v / sum;
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.setAttribute("tone", new THREE.BufferAttribute(tone, 4));
  g.setAttribute("skinIndex", new THREE.BufferAttribute(si, 4));
  g.setAttribute("skinWeight", new THREE.BufferAttribute(sw, 4));
  g.setIndex(I);
  return g;
}
/** A gorget and two cuffs of worked bronze, made to measure: they lie a few millimetres over the skin. */
const metal: Dist = (x, y, z) => {
  const d = body(x, y, z),
    low = 1.69 - 0.115 * ramp(-0.05, 0.11, z) * (1 - ramp(0.03, 0.15, Math.abs(x)) * 0.75),
    cuff = Math.abs(x) > 0.2 ? Math.abs(y - 0.955) - 0.04 : 9;
  return Math.max(d - 0.0085, -d - 0.02, Math.min(Math.max(low - y, y - 1.752), cuff));
};
/** r: how dark the back is; g: a fold or a rim; b: 1 for metal; a: open to the light */
const paint = (p: THREE.Vector3, n: THREE.Vector3, open: number) =>
  [
    clamp(
      0.46 -
        n.z * 0.42 +
        n.y * 0.2 -
        ramp(1.2, 0.2, p.y) * 0.05 +
        0.42 * ramp(0.2, 0.3, Math.abs(p.x)) * ramp(0.8, 1.0, p.y) * ramp(1.75, 1.6, p.y) +
        0.5 * ramp(1.02, 0.86, p.y) * ramp(0.18, 0.25, Math.abs(p.x)) * ramp(0.1, 0.16, p.z) +
        0.45 * ramp(2.12, 2.19, p.y) -
        0.22 * ramp(1.95, 2.0, p.y) * ramp(2.14, 2.09, p.y) * ramp(0.04, 0.1, p.z),
    ),
    ramp(0.09, 0, p.y) + ramp(-0.3, -0.52, p.z) * (p.y > 1.8 ? 1 : 0),
    0,
    open,
  ] as const;
let shared: Promise<THREE.BufferGeometry> | null = null;
export const keeperGeometry = () =>
  (shared ??= Promise.all([
    net(body, [-0.56, -0.02, -0.6], [0.56, 1.93, 0.56], 0.026, { paint }),
    net(head, [-0.4, 1.87, -0.6], [0.4, 2.33, 0.32], 0.0125, { paint }),
    net(sym(hand), [-0.44, 0.64, 0.1], [0.44, 0.925, 0.4], 0.0104, { paint }),
    net(metal, [-0.42, 0.88, -0.16], [0.42, 1.78, 0.24], 0.0098, {
      paint: (p, n, o) => {
        const q = paint(p, n, o);
        return [q[0], 0, 1, o];
      },
    }),
  ]).then(geometryOf));
