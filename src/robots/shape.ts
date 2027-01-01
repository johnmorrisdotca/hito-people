import * as THREE from "three";

/** Lets the page draw a frame in the middle of long work. */
const breathe = () => new Promise<void>((done) => setTimeout(done));

/**
 * Smooth, grown-looking shapes. A shape is a function that says how far a point is from the surface (negative inside).
 * `net` lays an even skin of small quads over it, so that one body can flow into the next without seams.
 */
export type P3 = readonly [number, number, number];
export type Dist = (x: number, y: number, z: number) => number;
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  mix = (a: number, b: number, k: number) => a + (b - a) * k,
  ramp = (a: number, b: number, v: number) => {
    const t = clamp((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
/** Joins two shapes with a soft fillet of about `k`. */
export const join = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
/** Takes `b` out of `a`, with a soft edge. */
export const carve = (a: number, b: number, k: number) => -join(-a, b, k);

export const ball =
  (c: P3, r: number): Dist =>
  (x, y, z) =>
    Math.hypot(x - c[0], y - c[1], z - c[2]) - r;
export const egg =
  (c: P3, r: P3): Dist =>
  (x, y, z) => {
    const a = (x - c[0]) / r[0],
      b = (y - c[1]) / r[1],
      d = (z - c[2]) / r[2],
      k = Math.hypot(a, b, d),
      q = Math.hypot(a / r[0], b / r[1], d / r[2]);
    return q < 1e-6 ? -Math.min(...r) : (k * (k - 1)) / q;
  };
/** A limb from `a` to `b` that changes from thickness `ra` to `rb`. */
export const limb = (a: P3, b: P3, ra: number, rb = ra): Dist => {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    dz = b[2] - a[2],
    l = dx * dx + dy * dy + dz * dz;
  return (x, y, z) => {
    const px = x - a[0],
      py = y - a[1],
      pz = z - a[2],
      t = clamp((px * dx + py * dy + pz * dz) / l);
    return Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - (ra + (rb - ra) * t);
  };
};
/** A limb through several points. */
export const chain = (pts: readonly (readonly [number, number, number, number])[], k = 0.02): Dist => {
  const l = pts.slice(1).map((p, i) => limb([pts[i][0], pts[i][1], pts[i][2]], [p[0], p[1], p[2]], pts[i][3], p[3]));
  return (x, y, z) => {
    let d = l[0](x, y, z);
    for (let i = 1; i < l.length; i++) d = join(d, l[i](x, y, z), k);
    return d;
  };
};
export const either =
  (k: number, ...l: Dist[]): Dist =>
  (x, y, z) => {
    let d = l[0](x, y, z);
    for (let i = 1; i < l.length; i++) d = join(d, l[i](x, y, z), k);
    return d;
  };

export interface NetOptions {
  /** colour and one free value for each point; n is the way the skin faces, open is 0 in a crease and 1 in the clear */ paint?(
    p: THREE.Vector3,
    n: THREE.Vector3,
    open: number,
  ): readonly [number, number, number, number] /** how far creases reach, in cells */;
  crease?: number;
}
/** The skin of a shape, inside a box, with cells of size `s`. Attributes: position, normal, uv (plain), `tone` (paint). */
export async function net(f: Dist, min: P3, max: P3, s: number, o: NetOptions = {}): Promise<THREE.BufferGeometry> {
  const B = 6,
    dim = [0, 1, 2].map((i) => Math.ceil(Math.ceil((max[i] - min[i]) / s) / B) * B + 1),
    [X, Y, Z] = dim,
    D = new Float32Array(X * Y * Z),
    at = (i: number, j: number, k: number) => i + X * (j + Y * k),
    live: [number, number, number][] = [],
    half = (B * s) / 2,
    far = half * 1.75 + s;
  for (let k = 0; k < Z - 1; k += B) {
    for (let j = 0; j < Y - 1; j += B)
      for (let i = 0; i < X - 1; i += B) {
        const d = f(min[0] + i * s + half, min[1] + j * s + half, min[2] + k * s + half),
          near = Math.abs(d) < far * 1.35;
        if (near) live.push([i, j, k]);
        else {
          const e = i + B + 1 >= X ? B + 1 : B,
            g = j + B + 1 >= Y ? B + 1 : B,
            h = k + B + 1 >= Z ? B + 1 : B;
          for (let c = 0; c < h; c++) for (let b = 0; b < g; b++) D.fill(d, at(i, j + b, k + c), at(i, j + b, k + c) + e);
        }
      }
  }
  let n = 0;
  for (const [i, j, k] of live) {
    const e = i + B + 1 >= X ? B + 1 : B,
      g = j + B + 1 >= Y ? B + 1 : B,
      h = k + B + 1 >= Z ? B + 1 : B;
    for (let c = 0; c < h; c++)
      for (let b = 0; b < g; b++) for (let a = 0; a < e; a++) D[at(i + a, j + b, k + c)] = f(min[0] + (i + a) * s, min[1] + (j + b) * s, min[2] + (k + c) * s);
    if (++n % 400 === 0) await breathe();
  }
  const id = new Int32Array(X * Y * Z).fill(-1),
    pos: number[] = [],
    C = [
      [0, 0, 0],
      [1, 0, 0],
      [0, 1, 0],
      [1, 1, 0],
      [0, 0, 1],
      [1, 0, 1],
      [0, 1, 1],
      [1, 1, 1],
    ],
    E = [
      [0, 1],
      [2, 3],
      [4, 5],
      [6, 7],
      [0, 2],
      [1, 3],
      [4, 6],
      [5, 7],
      [0, 4],
      [1, 5],
      [2, 6],
      [3, 7],
    ],
    v = new Float32Array(8);
  for (let k = 0; k < Z - 1; k++) {
    for (let j = 0; j < Y - 1; j++)
      for (let i = 0; i < X - 1; i++) {
        let m = 0;
        for (let c = 0; c < 8; c++) {
          v[c] = D[at(i + C[c][0], j + C[c][1], k + C[c][2])];
          if (v[c] < 0) m |= 1 << c;
        }
        if (!m || m === 255) continue;
        let x = 0,
          y = 0,
          z = 0,
          q = 0;
        for (const [a, b] of E)
          if (v[a] < 0 !== v[b] < 0) {
            const t = v[a] / (v[a] - v[b]);
            x += C[a][0] + (C[b][0] - C[a][0]) * t;
            y += C[a][1] + (C[b][1] - C[a][1]) * t;
            z += C[a][2] + (C[b][2] - C[a][2]) * t;
            q++;
          }
        id[at(i, j, k)] = pos.length / 3;
        pos.push(min[0] + (i + x / q) * s, min[1] + (j + y / q) * s, min[2] + (k + z / q) * s);
      }
    if (k % 24 === 0) await breathe();
  }
  const I: number[] = [],
    quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
      if (a < 0 || b < 0 || c < 0 || d < 0) return;
      if (flip) I.push(a, c, b, b, c, d);
      else I.push(a, b, c, b, d, c);
    };
  for (let k = 1; k < Z - 1; k++)
    for (let j = 1; j < Y - 1; j++)
      for (let i = 1; i < X - 1; i++) {
        const o0 = at(i, j, k),
          a = D[o0] < 0;
        if (id[o0] < 0 && id[at(i, j - 1, k - 1)] < 0 && id[at(i - 1, j, k - 1)] < 0 && id[at(i - 1, j - 1, k)] < 0) continue;
        if (a !== D[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j - 1, k)], id[o0], !a);
        if (a !== D[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k - 1)], id[o0], !a);
        if (a !== D[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i - 1, j, k)], id[o0], !a);
      }
  await breathe();
  const N = new Float32Array(pos.length),
    T = new Float32Array((pos.length / 3) * 4),
    p = new THREE.Vector3(),
    q = new THREE.Vector3(),
    e = s * 0.5,
    far0 = (o.crease ?? 5) * s;
  for (let i = 0; i < pos.length; i += 3) {
    p.set(pos[i], pos[i + 1], pos[i + 2]);
    for (let w = 0; w < 2; w++) {
      const d = f(p.x, p.y, p.z);
      q.set(f(p.x + e, p.y, p.z) - f(p.x - e, p.y, p.z), f(p.x, p.y + e, p.z) - f(p.x, p.y - e, p.z), f(p.x, p.y, p.z + e) - f(p.x, p.y, p.z - e));
      const l = q.length() / (2 * e);
      q.normalize();
      if (w === 0) p.addScaledVector(q, -clamp(d / Math.max(l, 0.4), -s * 0.6, s * 0.6));
    }
    pos[i] = p.x;
    pos[i + 1] = p.y;
    pos[i + 2] = p.z;
    N[i] = q.x;
    N[i + 1] = q.y;
    N[i + 2] = q.z;
    let open = 1;
    for (const h of [0.25, 0.6, 1]) open -= (Math.max(0, far0 * h - f(p.x + q.x * far0 * h, p.y + q.y * far0 * h, p.z + q.z * far0 * h)) / (far0 * h)) * 0.33;
    T.set(o.paint?.(p, q, clamp(open)) ?? [1, 1, 1, clamp(open)], (i / 3) * 4);
    if (i % 30000 === 0) await breathe();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(N, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setAttribute("tone", new THREE.BufferAttribute(T, 4));
  g.setIndex(I);
  return g;
}
