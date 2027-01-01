import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { chain, clamp, type Dist, egg, either, join, limb, net, type P3, ramp } from "./shape.ts";

/**
 * The Waders: our own invention. A small people of warm shallow water, about as high as a child's chest. They squat
 * at the edge of a pool, breathe with feathered gills, and swim with a long finned tail. One sits at the origin and
 * looks towards +z; the water comes to its ankles.
 */
const V = THREE.Vector3,
  sym =
    (f: Dist): Dist =>
    (x, y, z) =>
      f(Math.abs(x), y, z);
export const B = { Base: 0, Chest: 1, Head: 2, UpL: 3, LowL: 4, HandL: 5, UpR: 6, LowR: 7, HandR: 8, N: 9 } as const;
export const SHOULDER: P3 = [0.15, 0.61, 0.055],
  ELBOW: P3 = [0.262, 0.445, 0.07],
  WRIST: P3 = [0.205, 0.3, 0.215];
export const AT: P3[] = [
  [0, 0.22, -0.04],
  [0, 0.42, -0.02],
  [0, 0.7, 0.05],
  SHOULDER,
  ELBOW,
  WRIST,
  [-SHOULDER[0], SHOULDER[1], SHOULDER[2]],
  [-ELBOW[0], ELBOW[1], ELBOW[2]],
  [-WRIST[0], WRIST[1], WRIST[2]],
];
const tail: Dist = (x, y, z) => {
  if (z > -0.08) return Math.hypot(x, y - 0.22, z + 0.08) - 0.07;
  const t = clamp((-z - 0.1) / 1.15),
    cy = 0.2 - 0.15 * ramp(0, 0.45, t) + 0.05 * t * t,
    w = 0.085 * (1 - t) ** 0.8 + 0.012,
    h = 0.095 * (1 - t) + 0.018 + 0.1 * Math.sin(Math.PI * clamp(t * 1.05 - 0.05)) ** 1.2 * ramp(0.12, 0.5, t),
    dy = y - cy,
    core = Math.hypot(x / w, dy / Math.max(0.03, h * 0.55)),
    fin = Math.max(Math.abs(x) - 0.008, Math.abs(dy) - h),
    d = join((core - 1) * w * 0.75, fin, 0.03);
  return z < -1.25 ? Math.hypot(d, -1.25 - z) : d;
};
const torso = either(
  0.07,
  egg([0, 0.4, -0.02], [0.15, 0.235, 0.14]),
  egg([0, 0.33, 0.045], [0.165, 0.17, 0.125]),
  egg([0, 0.6, 0.02], [0.15, 0.085, 0.095]),
  chain(
    [
      [0, 0.58, 0.02, 0.085],
      [0, 0.7, 0.045, 0.078],
      [0, 0.78, 0.06, 0.075],
    ],
    0.03,
  ),
);
const legs = sym(
  either(
    0.035,
    limb([0.115, 0.235, -0.02], [0.255, 0.215, 0.175], 0.092, 0.062),
    limb([0.255, 0.215, 0.175], [0.225, 0.07, 0.035], 0.054, 0.036),
    limb([0.225, 0.065, 0.035], [0.24, 0.03, 0.17], 0.034, 0.024),
    ...[-0.42, -0.08, 0.28].map((a) => limb([0.24, 0.028, 0.16], [0.24 + Math.sin(a) * 0.16, 0.012, 0.16 + Math.cos(a) * 0.17], 0.018, 0.01)),
  ),
);
/** The skin between the toes. */
const web = sym((x, y, z) => {
  const a = Math.atan2(x - 0.24, z - 0.14),
    r = Math.hypot(x - 0.24, z - 0.14),
    edge = 0.125 + 0.022 * Math.cos((a + 0.07) * 18);
  return Math.max(Math.abs(y - 0.014) - 0.005, r - edge, Math.abs(a + 0.07) - 0.37) * 0.8;
});
const upper = sym(
  chain(
    [
      [SHOULDER[0] - 0.04, SHOULDER[1], SHOULDER[2] - 0.01, 0.046],
      [...SHOULDER, 0.043],
      [0.215, 0.53, 0.06, 0.036],
      [...ELBOW, 0.03],
    ],
    0.025,
  ),
);
/** The forearm has a net of its own: at rest it lies so near the knee that one net would grow the two together. */
const fore = sym(
  chain(
    [
      [...ELBOW, 0.03],
      [0.235, 0.37, 0.145, 0.031],
      [...WRIST, 0.02],
    ],
    0.025,
  ),
);
const trunk = either(0.06, torso, legs, tail);
const body: Dist = (x, y, z) => join(join(trunk(x, y, z), web(x, y, z), 0.012), upper(x, y, z), 0.035);

/** A wide flat head with a long mouth; the eyes sit high and far apart under heavy lids. */
export const EYE: P3 = [0.112, 0.858, 0.118],
  R_EYE = 0.033,
  LOOK = 0.62;
const lipY = (x: number) => 0.757 - 0.006 * Math.cos(x * 38) + 0.22 * x * x;
const skull = either(
    0.06,
    egg([0, 0.8, 0.06], [0.15, 0.092, 0.14]),
    egg([0, 0.772, 0.15], [0.128, 0.058, 0.11]),
    egg([0, 0.738, 0.12], [0.11, 0.04, 0.1]),
  ),
  socket = egg([0.098, 0.842, 0.098], [0.05, 0.046, 0.052]),
  brow = limb([0.052, 0.868, 0.135], [0.15, 0.868, 0.08], 0.013, 0.012),
  bag = limb([0.066, 0.826, 0.165], [0.142, 0.83, 0.105], 0.01, 0.01),
  throat = chain([
    [0, 0.7, 0.035, 0.07],
    [0, 0.8, 0.03, 0.07],
  ]);
const head: Dist = (x, y, z) => {
  const ax = Math.abs(x);
  let d = skull(x, y, z);
  d = join(d, socket(ax, y, z), 0.035);
  d = join(d, brow(ax, y, z), 0.018);
  d = join(d, bag(ax, y, z), 0.014);
  d = join(d, throat(x, y, z), 0.05);
  // a low crest along the middle
  const u = clamp((0.2 - z) / 0.32),
    cy = 0.885 + 0.022 * Math.sin(u * 3.1);
  d = join(d, Math.max(Math.hypot(x, Math.max(0, Math.abs(y - cy) - 0.016 * Math.sin(Math.PI * u))) - 0.007, z - 0.16, -0.13 - z), 0.016);
  // the mouth is a shallow cut, and two nostrils lie over it
  const gap = Math.abs(y - lipY(ax)) - 0.0022,
    front = 0.085 - z + ax * 0.1;
  d = -join(-d, Math.max(gap, front, Math.abs(d) - 0.012), 0.01);
  return -join(-d, Math.hypot(ax - 0.03, y - 0.806, z - 0.246) - 0.006, 0.008);
};
/** Three gill stems on each side. */
const STEMS = [0, 1, 2].map((i): P3[] => [
  [0.105, 0.775 + i * 0.026, -0.005 - i * 0.018],
  [0.185 + i * 0.008, 0.8 + i * 0.062, -0.06 - i * 0.02],
  [0.255 - i * 0.022, 0.8 + i * 0.105, -0.135 - i * 0.02],
]);
const stems = sym(
  either(
    0.01,
    ...STEMS.map((s) =>
      chain(
        s.map((p, i) => [...p, [0.018, 0.011, 0.005][i]] as const),
        0.02,
      ),
    ),
  ),
);
const gilled: Dist = (x, y, z) => join(head(x, y, z), stems(x, y, z), 0.022);

/** The way the hand points at rest. */
export const D = new V(0, -0.55, 0.62).normalize();
const S = new V(1, 0, 0),
  P = new V().crossVectors(S, D),
  on = (d: number, s: number, p: number): P3 => {
    const q = new V(...WRIST).addScaledVector(D, d).addScaledVector(S, s).addScaledVector(P, p);
    return [q.x, q.y, q.z];
  };
const finger = (s: number, l: number) =>
  chain(
    [
      [...on(0.03, s * 0.4, 0), 0.011],
      [...on(0.03 + l * 0.55, s * 0.85, -0.006), 0.0085],
      [...on(0.03 + l, s, 0.004), 0.0095],
    ],
    0.008,
  );
const palm: Dist = (x, y, z) => {
  const q = new V(x - WRIST[0], y - WRIST[1], z - WRIST[2]),
    d = q.dot(D),
    s = q.dot(S),
    a = Math.atan2(s, d);
  return Math.max(Math.abs(q.dot(P) + 0.002) - 0.003, Math.hypot(d, s) - 0.072 - 0.01 * Math.cos(a * 9), Math.abs(a) - 0.62) * 0.8;
};
const hand = sym(
  either(
    0.01,
    egg(on(0.022, 0, 0), [0.026, 0.026, 0.022]),
    finger(-0.052, 0.088),
    finger(-0.018, 0.108),
    finger(0.018, 0.108),
    finger(0.052, 0.088),
    palm,
  ),
);

/** r: how dark the back is; g: a fin or a gill; a: open to the light */
const paint = (p: THREE.Vector3, n: THREE.Vector3, open: number) => {
  const ax = Math.abs(p.x);
  return [
    clamp(
      0.42 +
        n.y * 0.3 -
        n.z * 0.3 -
        0.25 * ramp(0.62, 0.72, p.y) * ramp(0.8, 0.74, p.y) -
        0.35 * ramp(0.1, 0.14, p.z) * ramp(0.6, 0.5, p.y) * ramp(0.16, 0.08, ax) +
        0.35 * ramp(0.22, 0.27, ax) * ramp(0.4, 0.3, p.y),
    ),
    Math.max(ramp(-0.25, -0.6, p.z) * ramp(0.03, 0, ax) * 0.8, ramp(0.125, 0.22, ax) * ramp(0.72, 0.76, p.y)),
    0,
    clamp(open * 1.1),
  ] as const;
};
function geometryOf(parts: THREE.BufferGeometry[]) {
  const sizes = parts.map((q) => q.getAttribute("position").count),
    fore0 = sizes[0] + sizes[1],
    hand0 = fore0 + sizes[2],
    g = mergeGeometries(parts),
    pos = g.getAttribute("position").array,
    n = pos.length / 3,
    si = new Uint16Array(n * 4),
    sw = new Float32Array(n * 4);
  for (const part of parts) part.dispose();
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3],
      y = pos[i * 3 + 1],
      z = pos[i * 3 + 2],
      w = new Array<number>(B.N).fill(0),
      s = x > 0 ? 0 : 3,
      headed = i >= sizes[0] && i < fore0,
      handed = i >= hand0,
      arm = upper(x, y, z) - Math.min(torso(x, y, z), legs(x, y, z));
    const reach = headed ? 0 : i >= fore0 ? 1 : ramp(0.016, -0.01, arm) * ramp(0.09, 0.15, Math.abs(x)) * ramp(0.24, 0.29, y),
      lo = ramp(ELBOW[1] + 0.045, ELBOW[1] - 0.045, y),
      ha = ramp(WRIST[1] + 0.022, WRIST[1] - 0.02, y + (z - WRIST[2]) * -0.3);
    w[B.UpL + s] = handed ? 0 : reach * (1 - lo);
    w[B.LowL + s] = handed ? 0 : reach * lo * (1 - ha);
    w[B.HandL + s] = handed ? 1 : reach * lo * ha;
    const b = 1 - reach,
      he = headed ? ramp(0.67, 0.74, y) : ramp(0.66, 0.76, y),
      ch = ramp(0.24, 0.46, y);
    w[B.Head] = b * he;
    w[B.Chest] = b * (1 - he) * ch;
    w[B.Base] = b * (1 - he) * (1 - ch);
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
  g.setAttribute("skinIndex", new THREE.BufferAttribute(si, 4));
  g.setAttribute("skinWeight", new THREE.BufferAttribute(sw, 4));
  return g;
}
/** The soft fringe on the gill stems: one feather for each stem and side, in the space of the head. */
function feathers() {
  const pos: number[] = [],
    uv: number[] = [],
    index: number[] = [],
    n = 22;
  for (const s of [1, -1])
    STEMS.forEach((stem, k) => {
      const c = new THREE.CatmullRomCurve3(stem.map((p) => new V(p[0] * s, p[1], p[2])));
      for (const lean of [-0.7, 0.7]) {
        const b = pos.length / 3;
        for (let i = 0; i <= n; i++) {
          const t = 0.1 + (0.9 * i) / n,
            p = c.getPoint(t),
            d = c.getTangent(t),
            a = new V(-0.35 * s, 0.25, -0.9).cross(d).normalize(),
            q = new V().crossVectors(d, a),
            side = a.multiplyScalar(Math.cos(lean)).addScaledVector(q, Math.sin(lean)),
            w = 0.072 * Math.sin(Math.PI * (t * 0.8 + 0.1));
          for (const e of [-1, 0, 1]) {
            const v = p
              .clone()
              .addScaledVector(side, e * w)
              .addScaledVector(d, Math.abs(e) * w * 0.6);
            pos.push(v.x - AT[B.Head][0], v.y - AT[B.Head][1], v.z - AT[B.Head][2]);
            uv.push(i / n + k, e);
          }
          if (i)
            for (const e of [0, 1]) {
              const o = b + i * 3 + e;
              index.push(o - 3, o - 2, o, o, o - 2, o + 1);
            }
        }
      }
    });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
export interface WaderShape {
  body: THREE.BufferGeometry;
  gills: THREE.BufferGeometry;
}
let shared: Promise<WaderShape> | null = null;
export const waderGeometry = () =>
  (shared ??= Promise.all([
    net(body, [-0.46, -0.01, -1.3], [0.46, 0.74, 0.4], 0.0165, { paint }),
    net(gilled, [-0.29, 0.66, -0.2], [0.29, 1.03, 0.29], 0.0084, { paint }),
    net(fore, [-0.31, 0.26, 0.02], [0.31, 0.49, 0.25], 0.0125, { paint }),
    net(hand, [-0.29, 0.2, 0.19], [0.29, 0.33, 0.33], 0.0064, { paint }),
  ]).then((parts) => ({ body: geometryOf(parts), gills: feathers() })));
