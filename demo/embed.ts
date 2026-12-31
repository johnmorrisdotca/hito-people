// One scene for an iframe: embed.html?scene=visitors&seed=3&lang=ja. It takes the element's attributes.
import { attributesFromOptions, optionsFromParams } from "../src/attrs.ts";
import "../src/element.ts";
import { SCENE_NAMES } from "../src/names.ts";

const asked = new URLSearchParams(location.search);
document.documentElement.lang = (asked.get("lang") ?? navigator.language).toLowerCase().startsWith("ja") ? "ja" : "en";
const people = document.createElement("hito-people");
for (const [name, value] of Object.entries(attributesFromOptions(optionsFromParams(asked)))) people.setAttribute(name, value);
const { scene = "visitors", label } = optionsFromParams(asked);
document.getElementById("name")!.textContent = label ?? SCENE_NAMES[scene][document.documentElement.lang === "ja" ? 1 : 0];
document.getElementById("stage")!.append(people);
