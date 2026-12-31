import { BufferAttribute, BufferGeometry, Color, MathUtils } from "three";
import type { Body } from "../body.ts";
import { BONES, type BoneName } from "../rig.ts";
import { type Bare, bareFigure } from "../shell.ts";

const { sin, abs, max, min, hypot, exp } = Math;
const { clamp, smoothstep } = MathUtils;
const TRUNK = /root|spine|shoulder/;

/** The figure as the suit sees it: each point, and the bone that moves it most. */
interface Cloth {
  bare: Bare;
  bone: readonly BoneName[];
}
export function cloth(body: Body): Cloth {
  const bare = bareFigure(body, false);
  return { bare, bone: Array.from({ length: bare.count }, (_, point) => BONES[bare.skinIndex[point * 4]]) };
}

function geometryOf({ bare }: Cloth, position: Float32Array, colour: Float32Array, index: ArrayLike<number>): BufferGeometry {
  const shape = new BufferGeometry();
  shape.setAttribute("position", new BufferAttribute(position, 3));
  shape.setAttribute("color", new BufferAttribute(colour, 3));
  shape.setAttribute("skinIndex", new BufferAttribute(Uint16Array.from(bare.skinIndex), 4));
  shape.setAttribute("skinWeight", new BufferAttribute(Float32Array.from(bare.skinWeight), 4));
  shape.setIndex(Array.from(index));
  shape.computeVertexNormals();
  return shape;
}

/** Moves every point out along its normal by what `paint` returns, in the colour that it leaves in `colour`. */
function puff({ bare }: Cloth, paint: (x: number, y: number, z: number, point: number, colour: Color) => number): [Float32Array, Float32Array] {
  const [position, colours] = [new Float32Array(bare.count * 3), new Float32Array(bare.count * 3)];
  const colour = new Color();
  for (let i = 0; i < bare.count * 3; i += 3) {
    const [x, y, z] = bare.position.subarray(i, i + 3);
    const out = paint(x, y, z, i / 3, colour);
    for (let axis = 0; axis < 3; axis++) position[i + axis] = bare.position[i + axis] + bare.normal[i + axis] * out;
    colour.toArray(colours, i);
  }
  return [position, colours];
}

export interface SuitColours {
  suit: Color;
  accent: Color;
  skin: Color;
}

/** The suit: the body itself, a little thicker, with a hood, gloves and boots, and bare skin round the mask. */
export function wetsuit(cut: Cloth, { suit, accent, skin }: SuitColours): BufferGeometry {
  const dark = new Color("#101318");
  const [position, colours] = puff(cut, (x, y, z, point, colour) => {
    const bone = cut.bone[point];
    const wide = abs(x);
    let thick = 0.0055;
    colour.copy(suit);
    const panel = (much: number) => colour.lerp(accent, clamp(much, 0, 1));
    if (bone === "head" || bone === "neck01") {
      const off = hypot(x / 0.041, (y - 0.917) / 0.049) + max(0, 0.06 - z) * 14;
      const face = 1 - smoothstep(off, 0.9, 1.12);
      colour.copy(dark).lerp(skin, face);
      thick = 0.0085 * (1 - face) + 0.0035 * exp(-(((off - 1.1) / 0.09) ** 2));
    } else if (bone.startsWith("wrist")) {
      colour.copy(dark);
      thick = 0.0035;
    } else if (bone.startsWith("foot")) {
      colour.copy(dark);
      thick = 0.01;
    } else if (bone.startsWith("lowerleg")) {
      const pad = smoothstep(y, 0.215, 0.235) * (1 - smoothstep(y, 0.285, 0.3)) * smoothstep(z, 0.015, 0.03);
      const boot = 1 - smoothstep(y, 0.085, 0.1);
      colour.lerp(dark, max(pad, boot));
      thick += 0.0035 * max(pad, boot);
    } else if (bone.includes("arm")) panel(smoothstep(y - 0.8 + (wide - 0.1) * 1.12, 0.002, 0.016));
    else if (bone.startsWith("upperleg")) panel(smoothstep(wide - 0.098 - max(0, 0.47 - y) * 0.12, 0, 0.012));
    else panel(y < 0.6 ? smoothstep(wide - 0.092, 0, 0.012) : smoothstep(wide - 0.07 - max(0, y - 0.6) * 0.06, 0, 0.012));
    colour.multiplyScalar(1 + 0.05 * sin(x * 310 + y * 170) * sin(z * 260 - y * 90));
    return thick + (/leg|arm/.test(bone) ? 0.0011 * sin(y * 420 + x * 160) : 0);
  });
  return geometryOf(cut, position, colours, cut.bare.index);
}

/** A second skin over the trunk. `thick` says how far it stands off, or 0 where there is none. */
function second(
  cut: Cloth,
  thick: (x: number, y: number, z: number) => number,
  paint: (x: number, y: number, z: number, colour: Color) => void,
): BufferGeometry {
  const { index, count } = cut.bare;
  const there = new Uint8Array(count);
  const [position, colours] = puff(cut, (x, y, z, point, colour) => {
    const bone = cut.bone[point];
    const out = TRUNK.test(bone) || (bone.startsWith("upperarm") && y > 0.775) ? thick(x, y, z) : 0;
    there[point] = out > 0 ? 1 : 0;
    paint(x, y, z, colour);
    return 0.0075 + out;
  });
  const kept: number[] = [];
  for (let i = 0; i < index.length; i += 3) if (there[index[i]] && there[index[i + 1]] && there[index[i + 2]]) kept.push(index[i], index[i + 1], index[i + 2]);
  return geometryOf(cut, position, colours, kept);
}

/** The buoyancy jacket: open in front, with arm holes, straps and pockets. */
export function jacket(cut: Cloth, accent: Color): BufferGeometry {
  const [web, pocket, trim] = [new Color("#1a1d22"), new Color("#24292f"), accent.clone().lerp(new Color("#9aa4ad"), 0.35)];
  const low = 0.592;
  return second(
    cut,
    (x, y, z) => {
      const wide = abs(x);
      const gap = z > 0.02 ? 0.018 + max(0, 0.73 - y) * 0.1 : 0;
      const hole = y < 0.83 ? smoothstep(wide, 0.07, 0.09) * smoothstep(y, 0.7, 0.745) : 0;
      if ((z > 0.02 && wide < gap) || y < low || y > 0.852 || hole > 0.8) return 0;
      const edge = min(smoothstep(y, low, low + 0.03), z > 0.02 ? smoothstep(wide, gap, gap + 0.022) : 1, 1 - hole);
      return 0.003 + 0.021 * edge * (y > 0.77 ? 0.45 : 1) * (0.85 + 0.15 * sin(y * 150) * (z > 0 ? 1 : 0.3));
    },
    (x, y, z, colour) => {
      colour.copy(web);
      if (z > 0.02 && y < 0.69 && y > 0.615 && abs(x) > 0.035) colour.copy(pocket);
      if (z > 0 && abs(y - 0.7) < 0.006) colour.copy(trim);
    },
  );
}

export const weightBelt = (cut: Cloth) =>
  second(
    cut,
    (_x, y) => (y > 0.553 && y < 0.585 ? 0.009 : 0),
    (_x, _y, _z, colour) => colour.set("#0d0f12"),
  );
