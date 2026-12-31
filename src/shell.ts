import { BufferAttribute, BufferGeometry, Color } from "three";
import type { Body } from "./body.ts";
import { creases } from "./measure.ts";
import { CLOTH_KIND, EYE_KIND, type Grain, SKIN_KIND } from "./surface.ts";

const { min, max, abs, sin, cos, PI } = Math;

/** The bare figure while it is being dressed: its points, and the way outwards at each. */
export interface Bare {
  count: number;
  index: ArrayLike<number>;
  position: Float32Array;
  normal: Float32Array;
  skinIndex: Uint16Array;
  /** From 0 to 1. */
  skinWeight: Float32Array;
}

const taken = new WeakMap<Body, [near?: Bare, far?: Bare]>();

/** Takes the light or the detailed shape out of the body, with its points numbered again. It is yours to change. */
export function bareFigure(body: Body, far: boolean): Bare {
  const known = taken.get(body) ?? [];
  taken.set(body, known);
  known[far ? 1 : 0] ??= takeOut(body, far);
  const { count, index, position, normal, skinIndex, skinWeight } = known[far ? 1 : 0] as Bare;
  return { count, index, position: position.slice(), normal: normal.slice(), skinIndex: skinIndex.slice(), skinWeight: skinWeight.slice() };
}

function takeOut(body: Body, far: boolean): Bare {
  const renumbered = new Map<number, number>();
  const index = Array.from(far ? body.far : body.near, (point) => {
    const known = renumbered.get(point);
    if (known !== undefined) return known;
    renumbered.set(point, renumbered.size);
    return renumbered.size - 1;
  });
  const count = renumbered.size;
  const bare: Bare = {
    count,
    index,
    position: new Float32Array(count * 3),
    normal: new Float32Array(count * 3),
    skinIndex: new Uint16Array(count * 4),
    skinWeight: new Float32Array(count * 4),
  };
  for (const [from, to] of renumbered) {
    bare.position.set(body.position.subarray(from * 3, from * 3 + 3), to * 3);
    bare.skinIndex.set(body.skinIndex.subarray(from * 4, from * 4 + 4), to * 4);
    for (let slot = 0; slot < 4; slot++) bare.skinWeight[to * 4 + slot] = body.skinWeight[from * 4 + slot] / 255;
  }
  findNormals(bare);
  return bare;
}

export function findNormals(bare: Bare) {
  const geometry = new BufferGeometry();
  geometry.setIndex(bare.index as number[]);
  geometry.setAttribute("position", new BufferAttribute(bare.position, 3));
  geometry.computeVertexNormals();
  bare.normal = geometry.getAttribute("normal").array as Float32Array;
}

/** Evens out a surface. Points on its edge only follow the edge, so that a hem stays a hem. */
function smooth(position: number[], index: ArrayLike<number>, times: number, edge: ReadonlySet<number>) {
  const count = position.length / 3;
  const near: Set<number>[] = Array.from({ length: count }, () => new Set());
  for (let i = 0; i < index.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const [a, b] = [index[i + k], index[i + ((k + 1) % 3)]];
      if (!edge.has(a) || edge.has(b)) near[a].add(b);
      if (!edge.has(b) || edge.has(a)) near[b].add(a);
    }
  }
  const from = new Uint32Array(count + 1);
  for (let point = 0; point < count; point++) from[point + 1] = from[point] + near[point].size;
  const others = Uint32Array.from(near.flatMap((set) => [...set]));
  let [now, next] = [Float32Array.from(position), new Float32Array(position.length)];
  // In and out in turn, or everything would shrink, and most where the points are far apart.
  for (let time = 0; time < times * 2; time++) {
    const share = time % 2 ? -0.52 : 0.5;
    for (let point = 0; point < count; point++) {
      const [first, last] = [from[point], from[point + 1]];
      let [x, y, z] = [0, 0, 0];
      for (let i = first; i < last; i++) {
        const other = others[i] * 3;
        x += now[other];
        y += now[other + 1];
        z += now[other + 2];
      }
      const pull = last > first ? share / (last - first) : 0;
      const stay = pull ? 1 - share : 1;
      const at = point * 3;
      next[at] = now[at] * stay + x * pull;
      next[at + 1] = now[at + 1] * stay + y * pull;
      next[at + 2] = now[at + 2] * stay + z * pull;
    }
    [now, next] = [next, now];
  }
  for (let i = 0; i < now.length; i++) position[i] = now[i];
}

type Weights = readonly (readonly [bone: number, weight: number])[];

/** A place on a piece of clothing. `move` may shift it, and `out` says how far it stands off the body. */
export interface Stitch {
  x: number;
  y: number;
  z: number;
  /** How far inside the edge of the piece, by the piece's own measure. */
  inside: number;
}

/** A shape on a piece of cloth: the place where every one of `inside` is above 0. Each is a smooth measure, such as how far it is to a line. */
export interface Trim {
  colour: Color;
  inside: readonly ((at: Stitch) => number)[];
}

export interface Piece {
  /** Above 0 where the piece is. The edge runs exactly where it is 0, also through the middle of a triangle. */
  covers: (point: number) => number;
  out: (at: Stitch) => number;
  /** How close it may come to the body once it is smoothed. */
  least?: number;
  smooth?: number;
  /** Shapes the piece before it is smoothed. */
  hang?: (at: Stitch) => void;
  paint: (at: Stitch, into: Color) => void;
  /** Stripes, cuffs and other shapes in a colour of their own, with clean edges. A later one lies over an earlier one. */
  trims?: readonly Trim[];
  /** What it is made of; cloth unless you say so. */
  kind?: number;
  /** Its fine relief; the creases of cloth unless you say so. */
  grain?: (at: Stitch) => Grain;
  /** Turns the edge in towards the body, so that cloth looks thick. */
  rim?: boolean;
}

/** Collects the pieces of one figure into one shape. */
export class Wardrobe {
  private readonly position: number[] = [];
  private readonly colour: number[] = [];
  private readonly skinIndex: number[] = [];
  private readonly skinWeight: number[] = [];
  private readonly index: number[] = [];
  private readonly grain: number[] = [];
  private readonly kind: number[] = [];
  private readonly paint = new Color();

  /** Adds a point and gives its number. */
  point(x: number, y: number, z: number, colour: Color, weights: Weights, kind = CLOTH_KIND, grain: Grain = [x, y, z, 0]): number {
    this.kind.push(kind);
    this.grain.push(...grain);
    this.position.push(x, y, z);
    this.colour.push(colour.r, colour.g, colour.b);
    const best = weights.length > 4 ? [...weights].sort((a, b) => b[1] - a[1]).slice(0, 4) : weights;
    const total = best.reduce((sum, [, weight]) => sum + weight, 0) || 1;
    for (let slot = 0; slot < 4; slot++) {
      this.skinIndex.push(best[slot]?.[0] ?? 0);
      this.skinWeight.push((best[slot]?.[1] ?? 0) / total);
    }
    return this.position.length / 3 - 1;
  }

  triangle(a: number, b: number, c: number) {
    this.index.push(a, b, c);
  }

  /** The bare figure, without the triangles that are `hidden` under clothes. `paint` says how moist the skin is. */
  skin(bare: Bare, hidden: (point: number) => boolean, paint: (point: number, into: Color) => number) {
    const numbers = new Map<number, number>();
    const put = (point: number) => {
      const known = numbers.get(point);
      if (known !== undefined) return known;
      const moist = paint(point, this.paint);
      const [x, y, z] = bare.position.subarray(point * 3, point * 3 + 3);
      const number = this.point(x, y, z, this.paint, weightsOf(bare, point), SKIN_KIND, [x, y, z, moist]);
      numbers.set(point, number);
      return number;
    };
    for (let i = 0; i < bare.index.length; i += 3) {
      const [a, b, c] = [bare.index[i], bare.index[i + 1], bare.index[i + 2]];
      if (!(hidden(a) && hidden(b) && hidden(c))) this.triangle(put(a), put(b), put(c));
    }
  }

  /** Cuts a piece out of the body's surface and lets it stand off. */
  wear(bare: Bare, piece: Piece) {
    const inside = Float32Array.from({ length: bare.count }, (_, point) => piece.covers(point));
    const rest: number[] = [];
    const outwards: number[] = [];
    const depth: number[] = [];
    const weights: Weights[] = [];
    const index: number[] = [];
    const numbers = new Map<string, number>();
    const add = (a: number, b: number, part: number) => {
      for (let axis = 0; axis < 3; axis++) {
        rest.push(bare.position[a * 3 + axis] * (1 - part) + bare.position[b * 3 + axis] * part);
        outwards.push(bare.normal[a * 3 + axis] * (1 - part) + bare.normal[b * 3 + axis] * part);
      }
      depth.push(a === b ? inside[a] : 0);
      weights.push(a === b ? weightsOf(bare, a) : blend(weightsOf(bare, a), weightsOf(bare, b), part));
      return depth.length - 1;
    };
    const corner = (point: number) => {
      const key = `${point}`;
      const number = numbers.get(key) ?? add(point, point, 0);
      numbers.set(key, number);
      return number;
    };
    const crossing = (a: number, b: number) => {
      const [from, to] = a < b ? [a, b] : [b, a];
      const key = `${from},${to}`;
      const number = numbers.get(key) ?? add(from, to, inside[from] / (inside[from] - inside[to]));
      numbers.set(key, number);
      return number;
    };
    for (let i = 0; i < bare.index.length; i += 3) {
      const shape: number[] = [];
      for (let k = 0; k < 3; k++) {
        const [a, b] = [bare.index[i + k], bare.index[i + ((k + 1) % 3)]];
        if (inside[a] > 0) shape.push(corner(a));
        if (inside[a] > 0 !== inside[b] > 0) shape.push(crossing(a, b));
      }
      for (let k = 2; k < shape.length; k++) index.push(shape[0], shape[k - 1], shape[k]);
    }
    if (!index.length) return;

    // The edge of the piece: every line that belongs to one triangle only.
    const lines = new Map<string, [number, number]>();
    for (let i = 0; i < index.length; i += 3) {
      for (let k = 0; k < 3; k++) {
        const [a, b] = [index[i + k], index[i + ((k + 1) % 3)]];
        if (!lines.delete(`${b},${a}`)) lines.set(`${a},${b}`, [a, b]);
      }
    }
    const edge = new Set([...lines.values()].flat());

    const count = depth.length;
    const position = [...rest];
    const at: Stitch = { x: 0, y: 0, z: 0, inside: 0 };
    for (let point = 0; point < count; point++) {
      Object.assign(at, { x: rest[point * 3], y: rest[point * 3 + 1], z: rest[point * 3 + 2], inside: depth[point] });
      const out = piece.out(at);
      piece.hang?.(at);
      position[point * 3] = at.x + outwards[point * 3] * out;
      position[point * 3 + 1] = at.y + outwards[point * 3 + 1] * out;
      position[point * 3 + 2] = at.z + outwards[point * 3 + 2] * out;
    }
    if (piece.smooth) smooth(position, index, piece.smooth, edge);
    const least = piece.least ?? 0;
    const grain = piece.grain ?? ((here: Stitch) => creases(here.x, here.y, here.z));
    const place = (point: number, colour: Color) =>
      this.point(position[point * 3], position[point * 3 + 1], position[point * 3 + 2], colour, weights[point], piece.kind, grain(stitch(point)));
    const stitch = (point: number) => Object.assign(at, { x: rest[point * 3], y: rest[point * 3 + 1], z: rest[point * 3 + 2], inside: depth[point] });
    for (let point = 0; point < count; point++) {
      const stands = [0, 1, 2].reduce((sum, axis) => sum + (position[point * 3 + axis] - rest[point * 3 + axis]) * outwards[point * 3 + axis], 0);
      if (stands < least) for (let axis = 0; axis < 3; axis++) position[point * 3 + axis] += outwards[point * 3 + axis] * (least - stands);
      position[point * 3 + 1] = max(0, position[point * 3 + 1]);
    }
    const trims = piece.trims ?? [];
    const cloth = trims.length ? cutTrims(trims, { position, rest, weights, depth, index }) : index.map(() => 0);
    const placed = new Map<string, number>();
    for (const [i, point] of index.entries()) {
      const trim = cloth[Math.floor(i / 3)];
      const key = `${point},${trim}`;
      let number = placed.get(key);
      if (number === undefined) {
        piece.paint(stitch(point), this.paint);
        if (trim) this.paint.copy(trims[trim - 1].colour);
        number = place(point, this.paint);
        placed.set(key, number);
      }
      this.index.push(number);
    }
    if (!piece.rim) return;
    const outer = new Map<number, [number, number]>();
    const turnIn = (point: number) => {
      const known = outer.get(point);
      if (known) return known;
      piece.paint(stitch(point), this.paint);
      for (const trim of trims) if (trim.inside.every((measure) => measure(at) > 0)) this.paint.copy(trim.colour);
      this.paint.multiplyScalar(0.7);
      const made: [number, number] = [
        place(point, this.paint),
        this.point(rest[point * 3], max(0, rest[point * 3 + 1]), rest[point * 3 + 2], this.paint.multiplyScalar(0.6), weights[point], piece.kind, grain(at)),
      ];
      outer.set(point, made);
      return made;
    };
    for (const [a, b] of lines.values()) {
      const [[outA, inA], [outB, inB]] = [turnIn(a), turnIn(b)];
      this.triangle(outB, outA, inA);
      this.triangle(outB, inA, inB);
    }
  }

  /** A sheet of `rows` by `columns` points; `round` joins its two sides. */
  sheet(
    rows: number,
    columns: number,
    round: boolean,
    at: (row: number, column: number, colour: Color) => { x: number; y: number; z: number; weights: Weights; grain?: Grain },
    kind = CLOTH_KIND,
  ) {
    const first = this.position.length / 3;
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const { x, y, z, weights, grain } = at(row, column, this.paint);
        this.point(x, y, z, this.paint, weights, kind, grain);
      }
    }
    for (let row = 0; row + 1 < rows; row++) {
      for (let column = 0; column + (round ? 0 : 1) < columns; column++) {
        const [a, b] = [first + row * columns + column, first + row * columns + ((column + 1) % columns)];
        this.triangle(a, b + columns, b);
        this.triangle(a, a + columns, b + columns);
      }
    }
  }

  /** A ball of rings whose pole points along +z, so that rings can be painted as an eye. */
  ball(x: number, y: number, z: number, r: number, rings: readonly { angle: number; colour: Color }[], weights: Weights) {
    const round = 20;
    this.sheet(
      rings.length,
      round,
      true,
      (row, column, colour) => {
        const { angle, colour: own } = rings[row];
        const turn = (column / round) * 2 * PI;
        colour.copy(own);
        return {
          x: x + r * sin(angle) * cos(turn),
          y: y + r * sin(angle) * sin(turn),
          z: z + r * cos(angle),
          weights,
          grain: [sin(angle) * cos(turn), sin(angle) * sin(turn), cos(angle), 0],
        };
      },
      EYE_KIND,
    );
  }

  finish(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setIndex(this.index);
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(this.position), 3));
    geometry.setAttribute("color", new BufferAttribute(new Float32Array(this.colour), 3));
    geometry.setAttribute("skinIndex", new BufferAttribute(new Uint16Array(this.skinIndex), 4));
    geometry.setAttribute("skinWeight", new BufferAttribute(new Float32Array(this.skinWeight), 4));
    geometry.setAttribute("grain", new BufferAttribute(new Float32Array(this.grain), 4));
    geometry.setAttribute("kind", new BufferAttribute(new Uint8Array(this.kind), 1));
    geometry.computeVertexNormals();
    return geometry;
  }
}

function weightsOf(bare: Bare, point: number): Weights {
  const weights: [number, number][] = [];
  for (let slot = 0; slot < 4; slot++)
    if (bare.skinWeight[point * 4 + slot] > 0) weights.push([bare.skinIndex[point * 4 + slot], bare.skinWeight[point * 4 + slot]]);
  return weights;
}

function blend(a: Weights, b: Weights, part: number): Weights {
  const sum = new Map<number, number>();
  for (const [bone, weight] of a) sum.set(bone, weight * (1 - part));
  for (const [bone, weight] of b) sum.set(bone, (sum.get(bone) ?? 0) + weight * part);
  return [...sum];
}

/** Cuts the triangles of a piece along the edges of its trims, and says for each triangle which trim it is part of (0 for none). */
function cutTrims(trims: readonly Trim[], piece: { position: number[]; rest: number[]; weights: Weights[]; depth: number[]; index: number[] }): number[] {
  const { position, rest, weights, depth } = piece;
  let triangles: [a: number, b: number, c: number, trim: number][] = [];
  for (let i = 0; i < piece.index.length; i += 3) triangles.push([piece.index[i], piece.index[i + 1], piece.index[i + 2], 0]);
  for (const [number, { inside }] of trims.entries()) {
    const done: typeof triangles = [];
    let within = triangles;
    for (const measure of inside) {
      const known = new Map<number, number>();
      const value = (point: number) => {
        const old = known.get(point);
        if (old !== undefined) return old;
        // on the finished cloth, so that a stripe is straight
        const made = measure({ x: position[point * 3], y: position[point * 3 + 1], z: position[point * 3 + 2], inside: depth[point] });
        known.set(point, made);
        return made;
      };
      const cuts = new Map<string, number>();
      const cut = (a: number, b: number) => {
        const [from, to] = a < b ? [a, b] : [b, a];
        const key = `${from},${to}`;
        const old = cuts.get(key);
        if (old !== undefined) return old;
        const part = value(from) / (value(from) - value(to));
        for (const list of [position, rest]) for (let axis = 0; axis < 3; axis++) list.push(list[from * 3 + axis] * (1 - part) + list[to * 3 + axis] * part);
        weights.push(blend(weights[from], weights[to], part));
        depth.push(depth[from] * (1 - part) + depth[to] * part);
        cuts.set(key, depth.length - 1);
        return depth.length - 1;
      };
      const kept: typeof triangles = [];
      for (const triangle of within) {
        const [a, b, c, trim] = triangle;
        const above = [a, b, c].filter((point) => value(point) > 0).length;
        if (above === 3) kept.push(triangle);
        else if (above === 0) done.push(triangle);
        else {
          const sides: [number[], number[]] = [[], []];
          for (const [from, to] of [
            [a, b],
            [b, c],
            [c, a],
          ]) {
            sides[value(from) > 0 ? 0 : 1].push(from);
            if (value(from) > 0 !== value(to) > 0) for (const side of sides) side.push(cut(from, to));
          }
          for (const [which, side] of sides.entries()) for (let k = 2; k < side.length; k++) (which ? done : kept).push([side[0], side[k - 1], side[k], trim]);
        }
      }
      within = kept;
    }
    triangles = [...done, ...within.map(([a, b, c]): (typeof triangles)[number] => [a, b, c, number + 1])];
  }
  piece.index.length = 0;
  for (const [a, b, c] of triangles) piece.index.push(a, b, c);
  return triangles.map(([, , , trim]) => trim);
}

/** How far the figure reaches at each height, for things that go round it, such as a skirt or long hair. */
export function girth(bare: Bare, counts: (point: number) => boolean): (y: number) => { wide: number; front: number; back: number } {
  const step = 0.02;
  const rows = Array.from({ length: 52 }, () => ({ wide: 0, front: -1, back: 1 }));
  for (let point = 0; point < bare.count; point++) {
    if (!counts(point)) continue;
    const [x, y, z] = bare.position.subarray(point * 3, point * 3 + 3);
    const at = max(0, min(50, y / step));
    for (const row of [rows[Math.floor(at)], rows[Math.floor(at) + 1]]) {
      row.wide = max(row.wide, abs(x));
      row.front = max(row.front, z);
      row.back = min(row.back, z);
    }
  }
  return (y) => {
    const at = max(0, min(50, y / step));
    const [low, high] = [rows[Math.floor(at)], rows[Math.floor(at) + 1]];
    const part = at - Math.floor(at);
    const mix = (key: "wide" | "front" | "back") => low[key] * (1 - part) + high[key] * part;
    return { wide: mix("wide"), front: mix("front"), back: mix("back") };
  };
}

/** A place on a rounded box round the figure; `turn` 0 is the front and grows towards the figure's left. */
export function around({ wide, front, back }: { wide: number; front: number; back: number }, turn: number, off: number, square = 2.4): [x: number, z: number] {
  const [across, along] = [sin(turn), cos(turn)];
  const r = (abs(across) ** square + abs(along) ** square) ** (-1 / square);
  return [across * r * (wide + off), (front + back) / 2 + along * r * ((front - back) / 2 + off)];
}
