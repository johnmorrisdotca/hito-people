import {
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  ExtrudeGeometry,
  Float32BufferAttribute,
  type Material,
  MathUtils,
  Mesh,
  Shape,
  Vector3,
} from "three";

const { sin, cos, abs, min, PI } = Math;
const { clamp, lerp, smoothstep } = MathUtils;

/** A box with round corners and edges. */
export function box(width: number, height: number, depth: number, corner: number): BufferGeometry {
  const shape = new Shape();
  const [x, y] = [width / 2 - corner, height / 2 - corner];
  shape.absarc(x, y, corner, 0, PI / 2);
  shape.absarc(-x, y, corner, PI / 2, PI);
  shape.absarc(-x, -y, corner, PI, PI * 1.5);
  shape.absarc(x, -y, corner, PI * 1.5, PI * 2);
  const bevel = min(corner, depth / 2) * 0.6;
  return new ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 8 }).translate(
    0,
    0,
    bevel - depth / 2,
  );
}

/** Bends a flat shape round a head or a waist. */
export function curl<G extends BufferGeometry>(shape: G, much: number): G {
  const points = shape.getAttribute("position");
  for (let i = 0; i < points.count; i++) points.setZ(i, points.getZ(i) - points.getX(i) ** 2 * much);
  shape.computeVertexNormals();
  return shape;
}

const RINGS = 22;
const SIDES = 7;
const [at, along, across, over] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
const ASKEW = new Vector3(0.31, 0.2, 0.93);

/** A hose whose ends can move: its rings are laid again along a curve. */
export class Hose {
  readonly mesh: Mesh;
  private readonly thick: number;

  constructor(thick: number, material: Material) {
    this.thick = thick;
    const index: number[] = [];
    for (let ring = 0; ring < RINGS; ring++) {
      for (let side = 0; side < SIDES; side++) {
        const [a, b] = [ring * SIDES + side, ring * SIDES + ((side + 1) % SIDES)];
        index.push(a, b, a + SIDES, b, b + SIDES, a + SIDES);
      }
    }
    const shape = new BufferGeometry();
    for (const name of ["position", "normal"])
      shape.setAttribute(name, new BufferAttribute(new Float32Array((RINGS + 1) * SIDES * 3), 3).setUsage(DynamicDrawUsage));
    shape.setIndex(index);
    this.mesh = new Mesh(shape, material);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
  }

  /** Lays it from `a` to `d`, leaving towards `b` and arriving from `c`. */
  lay(a: Vector3, b: Vector3, c: Vector3, d: Vector3) {
    const [points, normals] = [this.mesh.geometry.getAttribute("position"), this.mesh.geometry.getAttribute("normal")];
    for (let ring = 0; ring <= RINGS; ring++) {
      const part = ring / RINGS;
      const rest = 1 - part;
      at.set(0, 0, 0)
        .addScaledVector(a, rest ** 3)
        .addScaledVector(b, 3 * rest * rest * part)
        .addScaledVector(c, 3 * rest * part * part)
        .addScaledVector(d, part ** 3);
      along
        .set(0, 0, 0)
        .addScaledVector(a, -rest * rest)
        .addScaledVector(b, rest * rest - 2 * rest * part)
        .addScaledVector(c, 2 * rest * part - part * part)
        .addScaledVector(d, part * part)
        .normalize();
      across.crossVectors(along, ASKEW).normalize();
      over.crossVectors(along, across);
      for (let side = 0; side < SIDES; side++) {
        const turn = (side / SIDES) * PI * 2;
        const [x, y] = [cos(turn), sin(turn)];
        const [nx, ny, nz] = [across.x * x + over.x * y, across.y * x + over.y * y, across.z * x + over.z * y];
        const point = ring * SIDES + side;
        points.setXYZ(point, at.x + nx * this.thick, at.y + ny * this.thick, at.z + nz * this.thick);
        normals.setXYZ(point, nx, ny, nz);
      }
    }
    points.needsUpdate = normals.needsUpdate = true;
  }
}

/** The length of a fin's blade, and where it starts. */
const BLADE = 0.37;
const HEEL = 0.055;

/** A long fin with two stiff rails and ribs. The blade bends as the water pushes on it. */
export class Fin {
  readonly mesh: Mesh;
  private readonly rest: Float32Array;

  constructor(material: Material) {
    const [wide, long] = [14, 18];
    const [points, colours, index]: number[][] = [[], [], []];
    for (const side of [1, -1]) {
      for (let j = 0; j <= long; j++) {
        for (let i = 0; i <= wide; i++) {
          const [down, off] = [j / long, (i / wide) * 2 - 1];
          const half = lerp(0.041, 0.064, smoothstep(down, 0.02, 0.8)) * (1 - 0.05 * smoothstep(down, 0.9, 1));
          const rail = abs(off) > 0.84 ? 0.0062 * (1 - down * 0.72) : 0;
          const rib = abs(abs(off) - 0.42) < 0.09 ? 0.003 * (1 - down * 0.8) : 0;
          const notch = down > 0.8 ? 0.03 * (1 - abs(off)) * ((down - 0.8) / 0.2) : 0;
          points.push(off * half, side * (0.0022 * (1 - down * 0.6) + rail + rib), HEEL + down * BLADE - notch);
          const dark = rail ? 0.4 : rib ? 0.72 : 1;
          colours.push(dark, dark, dark);
        }
      }
    }
    const row = wide + 1;
    const half = row * (long + 1);
    for (const under of [false, true]) {
      for (let j = 0; j < long; j++) {
        for (let i = 0; i < wide; i++) {
          const a = (under ? half : 0) + j * row + i;
          if (under) index.push(a, a + 1, a + row, a + 1, a + row + 1, a + row);
          else index.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
        }
      }
    }
    const rim = (a: number, b: number) => index.push(a, b, a + half, b, b + half, a + half);
    for (let j = 0; j < long; j++) {
      rim((j + 1) * row, j * row);
      rim(j * row + wide, (j + 1) * row + wide);
    }
    for (let i = 0; i < wide; i++) rim(long * row + i + 1, long * row + i);
    const shape = new BufferGeometry();
    shape.setAttribute("position", new Float32BufferAttribute(points, 3).setUsage(DynamicDrawUsage));
    shape.setAttribute("color", new Float32BufferAttribute(colours, 3));
    shape.setIndex(index);
    shape.computeVertexNormals();
    this.rest = Float32Array.from(points);
    this.mesh = new Mesh(shape, material);
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
  }

  /** `bend` is the angle at the tip, in radians. `late` is how much more the last part bends. */
  flex(bend: number, late = 0) {
    const points = this.mesh.geometry.getAttribute("position");
    const { rest } = this;
    for (let i = 0; i < points.count; i++) {
      const [x, y, z] = [rest[i * 3], rest[i * 3 + 1], rest[i * 3 + 2] - HEEL];
      const down = clamp(z / BLADE, 0, 1);
      const angle = bend * down ** 2 * 0.62 + late * down ** 3 * 0.4;
      points.setXYZ(i, x, y * cos(angle) + BLADE * (bend * down ** 3 * 0.33 + late * down ** 4 * 0.22), HEEL + z * (1 - 0.16 * angle * angle) - y * sin(angle));
    }
    points.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }
}
