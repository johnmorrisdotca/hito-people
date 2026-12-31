// A thin React wrapper round `<hito-people>`.
import { createElement, type HTMLAttributes, type ReactElement, type Ref, useEffect } from "react";
import { attributesFromOptions, type Options } from "./attrs.ts";
import type { HitoPeople as HitoPeopleElement } from "./element.ts";

/**
 * The props of `HitoPeople`: the element's choices, and any HTML attribute.
 *
 * @example
 * ```ts
 * import { type HitoPeopleProps } from "@johnmorrisdotca/hito-people/react";
 *
 * const props: HitoPeopleProps = { scene: "visitors", seed: 14, className: "hall" };
 * console.log(props.scene);
 * ```
 */
export interface HitoPeopleProps extends Omit<HTMLAttributes<HTMLElement>, keyof Options>, Options {
  ref?: Ref<HitoPeopleElement>;
}

/**
 * `<hito-people>` as a React component. It loads the element in the browser, after the first render, so it also renders on a server.
 *
 * @param props - The element's choices, and any HTML attribute.
 * @returns The element, empty until the browser has loaded it.
 *
 * @example
 * ```ts
 * import { createElement } from "react";
 * import { renderToStaticMarkup } from "react-dom/server";
 * import { HitoPeople } from "@johnmorrisdotca/hito-people/react";
 *
 * console.log(renderToStaticMarkup(createElement(HitoPeople, { scene: "diver" })));
 * ```
 */
export function HitoPeople({
  scene,
  seed,
  pose,
  outfit,
  age,
  clothes,
  uniform,
  job,
  height,
  paused,
  noButton,
  background,
  label,
  ...rest
}: HitoPeopleProps): ReactElement {
  useEffect(() => {
    void import("./element.ts");
  }, []);
  return createElement("hito-people", {
    ...rest,
    ...attributesFromOptions({ scene, seed, pose, outfit, age, clothes, uniform, job, height, paused, noButton, background, label }),
  });
}
