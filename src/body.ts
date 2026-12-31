import { relaxHands } from "./hands.ts";

/**
 * The figure's shape and how it hangs on its bones, one unit tall, standing with its feet at 0 and facing +z.
 *
 * @example
 * ```ts
 * import { type Body, loadBody } from "@johnmorrisdotca/hito-people";
 *
 * const body: Body = await loadBody();
 * console.log(body.far.length / 3);
 * ```
 */
export interface Body {
  readonly position: Float32Array;
  readonly skinIndex: Uint8Array;
  readonly skinWeight: Uint8Array;
  /** The triangles for a figure close by (26,756) and for one in a crowd (3,300). */
  readonly near: Uint16Array;
  readonly far: Uint16Array;
}

const bytes = (text: string) => Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0));

let loading: Promise<Body> | undefined;

/**
 * Loads the figure, once. It is a module of this package, so there is no file to host and no address to set.
 *
 * @returns The figure. Every later call has the same one.
 *
 * @example
 * ```ts
 * import { loadBody } from "@johnmorrisdotca/hito-people";
 *
 * const body = await loadBody();
 * console.log(body.position.length / 3);
 * ```
 */
export function loadBody(): Promise<Body> {
  loading ??= import("./body.data.ts").then(
    ({ BODY_DATA }) => {
      const position = Float32Array.from(new Int16Array(bytes(BODY_DATA.position).buffer), (value) => value / BODY_DATA.scale);
      relaxHands(position);
      return {
        position,
        skinIndex: bytes(BODY_DATA.skinIndex),
        skinWeight: bytes(BODY_DATA.skinWeight),
        near: new Uint16Array(bytes(BODY_DATA.near).buffer),
        far: new Uint16Array(bytes(BODY_DATA.far).buffer),
      };
    },
    (problem: unknown) => {
      loading = undefined; // a lost connection can be tried again
      throw problem;
    },
  );
  return loading;
}
