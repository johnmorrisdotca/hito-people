// The code that puts the people in a page: the element, an iframe, or a module that uses three.js itself. No three.js is needed to write it.
import { attributesFromOptions, type Options, optionsToParams } from "./attrs.ts";

export { ATTRIBUTES, attributesFromOptions, type Options, optionsFromAttributes, optionsFromParams, optionsToParams } from "./attrs.ts";
export { SCENE_NAMES, SCENES, type SceneName } from "./names.ts";

/**
 * The ways `embedCode` can write it.
 *
 * @example
 * ```ts
 * import { EMBED_KINDS } from "@johnmorrisdotca/hito-people/embed";
 *
 * for (const kind of EMBED_KINDS) console.log(kind);
 * ```
 */
export const EMBED_KINDS = ["html", "module", "react", "vue", "svelte", "angular", "iframe"] as const;
/**
 * One of the ways in `EMBED_KINDS`.
 *
 * @example
 * ```ts
 * import { embedCode, type EmbedKind } from "@johnmorrisdotca/hito-people/embed";
 *
 * const kind: EmbedKind = "vue";
 * console.log(embedCode({}, kind));
 * ```
 */
export type EmbedKind = (typeof EMBED_KINDS)[number];

/**
 * How wide the picture is, and which page an iframe opens.
 *
 * @example
 * ```ts
 * import { embedCode, type EmbedSettings } from "@johnmorrisdotca/hito-people/embed";
 *
 * const settings: EmbedSettings = { size: 320 };
 * console.log(embedCode({ scene: "robots" }, "iframe", settings).includes("320"));
 * ```
 */
export interface EmbedSettings {
  /** The width in pixels; the height is three quarters of it. 480 when left out. */
  size?: number;
  /** The published demo, where `embed.html` is. */
  site?: string;
}

/**
 * The published demo, where `embed.html` is.
 *
 * @example
 * ```ts
 * import { SITE } from "@johnmorrisdotca/hito-people/embed";
 *
 * console.log(SITE);
 * ```
 */
export const SITE = "https://johnmorrisdotca.github.io/hito-people/";
/**
 * The package on jsDelivr.
 *
 * @example
 * ```ts
 * import { CDN } from "@johnmorrisdotca/hito-people/embed";
 *
 * console.log(`${CDN}/dist/element.js`);
 * ```
 */
export const CDN = "https://cdn.jsdelivr.net/npm/@johnmorrisdotca/hito-people@0";
const THREE = "https://cdn.jsdelivr.net/npm/three@0.186.1";
const NAME = "@johnmorrisdotca/hito-people";

const safe = (value: string) => value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const written = (options: Options) =>
  Object.entries(attributesFromOptions(options))
    .map(([name, value]) => (value === "" ? ` ${name}` : ` ${name}="${safe(value)}"`))
    .join("");

/**
 * The code for one way to use it, ready to copy.
 *
 * @param options - What the element shows.
 * @param kind - Which of `EMBED_KINDS` to write.
 * @param settings - The width, and the page an iframe opens.
 * @returns The code, as text.
 *
 * @example
 * ```ts
 * import { embedCode } from "@johnmorrisdotca/hito-people/embed";
 *
 * console.log(embedCode({ scene: "visitors" }, "iframe", { size: 640 }));
 * ```
 */
export function embedCode(options: Options, kind: EmbedKind, { size = 480, site = SITE }: EmbedSettings = {}): string {
  const tag = `<hito-people${written(options)}`;
  const style = `max-width: ${size}px`;
  if (kind === "iframe")
    return `<iframe src="${safe(`${site}embed.html?${optionsToParams(options)}`)}" title="${safe(options.label ?? "Hito People")}" width="${size}" height="${Math.round(size * 0.75)}" loading="lazy" style="border: 0"></iframe>`;
  if (kind === "react") {
    const props = Object.entries(attributesFromOptions(options)).map(
      ([name, value]) =>
        ` ${name === "no-button" ? "noButton" : name}${value === "" ? "" : ["seed", "height"].includes(name) ? `={${value}}` : `=${JSON.stringify(value)}`}`,
    );
    return `import { HitoPeople } from "${NAME}/react";\n\nexport const People = () => <HitoPeople${props.join("")} style={{ maxWidth: ${size} }} />;`;
  }
  if (kind === "vue")
    return `<script setup>\nimport { onMounted } from "vue";\n\nonMounted(() => import("${NAME}/element"));\n</script>\n\n<template>\n  ${tag} style="${style}"></hito-people>\n</template>`;
  if (kind === "svelte")
    return `<script>\n  import { onMount } from "svelte";\n\n  onMount(() => void import("${NAME}/element"));\n</script>\n\n${tag} style="${style}"></hito-people>`;
  if (kind === "angular")
    return `import { Component, CUSTOM_ELEMENTS_SCHEMA } from "@angular/core";\n\n@Component({\n  selector: "app-people",\n  standalone: true,\n  schemas: [CUSTOM_ELEMENTS_SCHEMA],\n  template: \`${tag} style="${style}"></hito-people>\`,\n})\nexport class People {\n  constructor() {\n    if (typeof window !== "undefined") void import("${NAME}/element");\n  }\n}`;
  if (kind === "module")
    return `import "${NAME}/element";\n\nconst people = document.createElement("hito-people");\nObject.assign(people.style, { maxWidth: "${size}px" });\nfor (const [name, value] of Object.entries(${JSON.stringify(attributesFromOptions(options))})) people.setAttribute(name, value);\ndocument.body.append(people);`;
  return `<script type="importmap">\n  { "imports": { "three": "${THREE}/build/three.module.js", "three/addons/": "${THREE}/examples/jsm/" } }\n</script>\n<script type="module" src="${CDN}/dist/element.js"></script>\n\n${tag} style="${style}"></hito-people>`;
}
