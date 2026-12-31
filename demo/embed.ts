// One scene for an iframe: embed.html?scene=visitors&seed=3&lang=ja. Drag to look round.
import "@johnmorrisdotca/kazoku-ui/page-frame/define";
import { OUTFITS, POSES } from "../src/index.ts";
import { isScene } from "./scenes.ts";
import { Stage } from "./stage.ts";
import { say } from "./words.ts";

const asked = new URLSearchParams(location.search);
const box = document.getElementById("stage") as HTMLElement;
if (asked.get("lang") === "ja") document.documentElement.lang = "ja";
const wanted = asked.get("scene");
const scene = isScene(wanted) ? wanted : "visitors";
box.setAttribute("aria-label", say(asked.get("lang") === "ja" ? "ja" : "en", scene));
const stage = new Stage(box);
if (matchMedia("(prefers-reduced-motion: reduce)").matches) stage.playing = false;
const choice = { seed: Number(asked.get("seed")) || 1, pose: POSES.find((one) => one === asked.get("pose")) ?? "stand", outfit: OUTFITS.find((one) => one === asked.get("outfit")) ?? "everyday" };
if (await stage.show(scene, choice)) box.dataset.shows = scene;
