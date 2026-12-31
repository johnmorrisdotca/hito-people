import "@johnmorrisdotca/kazoku-ui/page-frame/define";
import "@johnmorrisdotca/kazoku-ui/language-picker/define";
import "@johnmorrisdotca/kazoku-ui/theme-switch/define";
import "@johnmorrisdotca/kazoku-ui/embed-panel/define";
import type { EmbedPanelElement } from "@johnmorrisdotca/kazoku-ui/embed-panel/element";
import { OUTFIT_NAMES, OUTFITS, type Outfit, POSE_NAMES, POSES, type Pose } from "../src/index.ts";
import { type Choice, isScene, SCENES, type SceneName } from "./scenes.ts";
import { snippet } from "./snippets.ts";
import { Stage } from "./stage.ts";
import { type Language, say } from "./words.ts";

const find = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const language = (): Language => (document.documentElement.lang.startsWith("ja") ? "ja" : "en");
const asked = new URLSearchParams(location.search);
const box = find("stage");
const stage = new Stage(box);
const panel = find<EmbedPanelElement>("use");
const [pose, outfit] = [find<HTMLSelectElement>("pose"), find<HTMLSelectElement>("outfit")];

const wanted = asked.get("scene");
let scene: SceneName = isScene(wanted) ? wanted : "visitors";
const choice: Choice = {
  seed: Math.max(1, Math.floor(Number(asked.get("seed"))) || 1),
  pose: POSES.find((one) => one === asked.get("pose")) ?? "stand",
  outfit: OUTFITS.find((one) => one === asked.get("outfit")) ?? "everyday",
};

function fill(select: HTMLSelectElement, names: Record<string, readonly [string, string]>, now: string) {
  select.replaceChildren(...Object.entries(names).map(([value, [english, japanese]]) => new Option(language() === "ja" ? japanese : english, value, false, value === now)));
}

function write() {
  const now = language();
  find("scenes").replaceChildren(
    ...SCENES.map((name) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "fam-button";
      button.dataset.scene = name;
      button.textContent = say(now, name);
      button.setAttribute("aria-pressed", String(name === scene));
      button.addEventListener("click", () => {
        scene = name;
        void show();
        find("scenes").querySelector<HTMLElement>(`[data-scene="${name}"]`)?.focus();
      });
      return button;
    }),
  );
  fill(pose, POSE_NAMES, choice.pose);
  fill(outfit, OUTFIT_NAMES, choice.outfit);
  for (const word of ["title", "others", "scare", "use", "turn"] as const) find(`${word}-word`).textContent = say(now, word);
  for (const word of ["pose", "outfit"] as const) find(`${word}-word`).textContent = say(now, word);
  find("scenes").setAttribute("aria-label", say(now, "title"));
  find("play").textContent = say(now, stage.playing ? "pause" : "play");
  find("person-options").hidden = scene !== "person";
  find("scare-word").hidden = scene !== "crowd";
  box.setAttribute("aria-label", say(now, scene));
  panel.update();
}

async function show() {
  const url = new URL(location.href);
  url.searchParams.set("scene", scene);
  url.searchParams.set("seed", String(choice.seed));
  for (const name of ["pose", "outfit"] as const) {
    if (scene === "person") url.searchParams.set(name, choice[name]);
    else url.searchParams.delete(name);
  }
  history.replaceState(null, "", url);
  write();
  const [mine, seed] = [scene, choice.seed];
  if (await stage.show(scene, choice)) box.dataset.shows = `${mine} ${seed}`;
}

panel.generate = ({ kind, size }) => snippet(kind, scene, choice, size, language());
panel.preview = () => {
  const picture = document.createElement("img");
  picture.src = stage.picture();
  picture.alt = say(language(), scene);
  picture.style.maxWidth = "100%";
  return picture;
};
pose.addEventListener("change", () => {
  choice.pose = pose.value as Pose;
  void show();
});
outfit.addEventListener("change", () => {
  choice.outfit = outfit.value as Outfit;
  void show();
});
find("others-word").addEventListener("click", () => {
  choice.seed += 1;
  void show();
});
find("play").addEventListener("click", () => {
  stage.play(!stage.playing);
  write();
});
find("scare-word").addEventListener("click", () => {
  if (!stage.playing) stage.play(true);
  stage.scare();
  write();
});
new MutationObserver(write).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
if (matchMedia("(prefers-reduced-motion: reduce)").matches) stage.playing = false;
void show();
