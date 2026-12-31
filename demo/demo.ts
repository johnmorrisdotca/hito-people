import "@johnmorrisdotca/kazoku-ui/embed-panel/define";
import "@johnmorrisdotca/kazoku-ui/view-controls/define";
import { type Options, optionsFromParams, optionsToParams } from "../src/attrs.ts";
import "../src/element.ts";
import { type EmbedKind, embedCode } from "../src/embed.ts";
import { AGE_NAMES, CLOTHES_NAMES, JOB_NAMES, OUTFIT_NAMES, POSE_NAMES, SCENE_NAMES, UNIFORM_NAMES } from "../src/names.ts";
import { type Item, ITEMS, itemInPath, KIND_NAMES, type Kind, matching } from "./catalogue.ts";
import { madeWith, threeCode } from "./code.ts";
import { type Language, SOURCES, type Word, WORDS } from "./words.ts";

declare const familyLanguage: (options: { id: string; words: typeof WORDS; onChange: (lang: Language) => void }) => { lang: Language };

const byId = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
const element = <K extends keyof HTMLElementTagNameMap>(tag: K, properties: Partial<HTMLElementTagNameMap[K]> = {}): HTMLElementTagNameMap[K] =>
  Object.assign(document.createElement(tag), properties);

let lang: Language = "en";
const word = (key: Word): string => WORDS[lang][key];
const say = (both: readonly [string, string]): string => both[lang === "ja" ? 1 : 0];

/** What a visitor may change about the chosen people. The address keeps only what differs from the card. */
const CHANGES = ["seed", "pose", "outfit", "clothes", "age", "uniform", "job", "height"] as const;
const changesIn = (search: string): Options => {
  const asked = optionsFromParams(new URLSearchParams(search));
  return Object.fromEntries(CHANGES.flatMap((name) => (asked[name] === undefined ? [] : [[name, asked[name]]])));
};
let item: Item = itemInPath(location.pathname) ?? ITEMS[0];
let options: Options = { ...item.options, ...changesIn(location.search) };

const people = byId<HTMLElementTagNameMap["hito-people"]>("scene");
const controls = byId("turn") as HTMLElement & { set(next: object): void; state: { yaw: number; tilt: number; zoom: number; panX: number; panY: number } };
const drive = (): void => people.drive(controls.state);
controls.addEventListener("kazoku-viewchange", drive);

function show(): void {
  const wanted = Object.fromEntries(optionsToParams(options));
  for (const name of ["scene", ...CHANGES]) {
    if (wanted[name] === undefined) people.removeAttribute(name);
    else people.setAttribute(name, wanted[name]);
  }
}

function details(): void {
  const { pose = "stand", outfit, clothes, uniform, job, age, scene = "visitors", seed = 1 } = options;
  const { call, entry } = madeWith(options);
  const alone = scene === "person";
  const wears = uniform ? UNIFORM_NAMES[uniform] : clothes ? CLOTHES_NAMES[clothes] : OUTFIT_NAMES[outfit ?? "everyday"];
  const rows: [Word, string][] = [
    ["kind", say(KIND_NAMES[item.kind])],
    ...(alone
      ? ([
          ["does", say(POSE_NAMES[pose])],
          ["wears", say(wears)],
        ] as [Word, string][])
      : []),
    ...(alone && age ? ([["age", say(AGE_NAMES[age])]] as [Word, string][]) : []),
    ...(alone && job ? ([["job", say(JOB_NAMES[job])]] as [Word, string][]) : []),
    ["seed", String(seed)],
    ["madeWith", `${call}()`],
    ["from", entry],
  ];
  byId("facts").replaceChildren(
    ...rows.map(([key, value]) => {
      const row = element("div");
      row.append(element("dt", { textContent: word(key) }), element("dd", { textContent: value }));
      return row;
    }),
  );
  byId("facts-name").textContent = say(item.name);
  byId("summary").textContent = say(item.about);
  people.setAttribute("label", say(alone ? item.name : SCENE_NAMES[scene]));
  const code = threeCode(options);
  byId("import").textContent = code;
  byId("copy").setAttribute("data-family-copy", code);
  byId("wishes").hidden = !alone;
  byId("scare").hidden = scene !== "crowd";
  byId("play").textContent = word(people.playing ? "pause" : "play");
}

// The four choices for one person.
const selects = { pose: [POSE_NAMES, false], outfit: [OUTFIT_NAMES, false], clothes: [CLOTHES_NAMES, true], age: [AGE_NAMES, true] } as const;
type Wish = keyof typeof selects;
function fill(): void {
  for (const [name, [names, any]] of Object.entries(selects) as [Wish, (typeof selects)[Wish]][]) {
    const now = options[name] ?? (any ? "" : name === "pose" ? "stand" : options.uniform ? "uniform" : "everyday");
    const list = Object.entries(names).map(([value, both]) => new Option(say(both), value, false, value === now));
    byId<HTMLSelectElement>(name).replaceChildren(...(any ? [new Option(word("any"), "", false, now === "")] : []), ...list);
  }
  byId<HTMLSelectElement>("clothes").disabled = (options.outfit ?? (options.uniform ? "uniform" : "everyday")) !== "everyday";
}

function keepAddress(): void {
  const address = new URL(`${item.id}/`, document.baseURI);
  const query = new URLSearchParams(location.search);
  for (const name of CHANGES) {
    query.delete(name);
    if (options[name] !== undefined && options[name] !== item.options[name]) query.set(name, String(options[name]));
  }
  address.search = query.toString();
  history.replaceState(history.state, "", address);
}

function change(next: Options): void {
  options = { ...options, ...next };
  show();
  fill();
  details();
  keepAddress();
}
for (const name of Object.keys(selects) as Wish[])
  byId<HTMLSelectElement>(name).addEventListener("change", (event) => {
    const value = (event.target as HTMLSelectElement).value || undefined;
    if (name !== "outfit") change({ [name]: value });
    else
      change({
        outfit: value as Options["outfit"],
        uniform: value === "uniform" ? (options.uniform ?? "garden") : undefined,
        clothes: value === "everyday" ? options.clothes : undefined,
      });
  });
byId("others").addEventListener("click", () => change({ seed: (options.seed ?? 1) + 1 }));
byId("scare").addEventListener("click", () => people.scare());
byId("play").addEventListener("click", () => (people.playing ? people.pause() : people.play()));
for (const event of ["hito-play", "hito-pause"]) people.addEventListener(event, details);
byId("save").addEventListener("click", () => {
  const href = people.picture();
  if (href) element("a", { href, download: `hito-people-${item.id}.jpg` }).click();
});

// The chooser: its cards scroll inside their own block, and the page stays where it is.
const grid = byId("cards");
const cards = [...grid.querySelectorAll<HTMLButtonElement>("button")];
const buttons = [...byId("kind").querySelectorAll<HTMLButtonElement>("button")];
const find = byId<HTMLInputElement>("find");
let kind: Kind | "all" = "all";
const bringIntoView = (): void => {
  const card = cards.find(({ dataset }) => dataset.value === item.id);
  if (!card || card.hidden || !grid.clientHeight) return;
  if (card.offsetTop < grid.scrollTop || card.offsetTop + card.offsetHeight > grid.scrollTop + grid.clientHeight) grid.scrollTop = card.offsetTop - 3;
};
function filter(): void {
  const found = new Set(matching(find.value, kind).map(({ id }) => id));
  for (const card of cards) card.hidden = !found.has(card.dataset.value ?? "");
  for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.kind === kind));
  byId("result-count").textContent = word("count").replace("{shown}", String(found.size)).replace("{total}", String(ITEMS.length));
  byId("none").hidden = found.size > 0;
  byId("clear-filters").hidden = !find.value && kind === "all";
  grid.closest("aside")!.hidden = !found.size;
  grid.scrollTop = 0;
  bringIntoView();
}
find.addEventListener("input", filter);
for (const button of buttons)
  button.addEventListener("click", () => {
    kind = button.dataset.kind as Kind | "all";
    filter();
  });
byId("clear-filters").addEventListener("click", () => {
  find.value = "";
  kind = "all";
  filter();
  find.focus();
});

function choose(next: Item, changes: Options = {}): void {
  item = next;
  options = { ...next.options, ...changes };
  for (const card of cards) card.setAttribute("aria-pressed", String(card.dataset.value === item.id));
  controls.set({ yaw: 0, tilt: 0, zoom: 1, panX: 0, panY: 0 });
  bringIntoView();
  show();
  drive();
  fill();
  details();
}
for (const card of cards)
  card.addEventListener("click", () => {
    choose(ITEMS.find(({ id }) => id === card.dataset.value) ?? ITEMS[0]);
    keepAddress();
  });
document.addEventListener("family-tab", (event) => {
  if ((event as CustomEvent<{ tab: string }>).detail.tab === "browse" && !itemInPath(location.pathname)) keepAddress();
});
addEventListener("popstate", () => choose(itemInPath(location.pathname) ?? item, changesIn(location.search)), true);

// The embed panel of the tab "Use it".
const panel = byId("panel") as HTMLElement & {
  items: { id: string; label: string }[];
  value: string;
  generate: (context: { kind: string; size: number }) => string;
  preview: (context: { kind: string; size: number }) => Node;
  update(): void;
};
const inPanel = (): Item => ITEMS.find(({ id }) => id === panel.value) ?? item;
panel.generate = ({ kind: way, size }) => {
  const one = inPanel();
  return embedCode({ ...(one === item ? options : one.options), label: say(one.name) }, way as EmbedKind, { size });
};
panel.preview = () => Object.assign(new Image(), { src: `cards/${inPanel().id}.webp`, alt: say(inPanel().name), style: "max-width: 100%; height: auto" });
panel.addEventListener("kazoku-embedchange", () => panel.update());

function words(next: Language): void {
  lang = next;
  for (const card of cards) card.querySelector(".card-name")!.textContent = say(ITEMS.find(({ id }) => id === card.dataset.value)!.name);
  for (const button of buttons)
    button.querySelector(".kind-name")!.textContent = button.dataset.kind === "all" ? word("all") : say(KIND_NAMES[button.dataset.kind as Kind]);
  panel.items = ITEMS.map((one) => ({ id: one.id, label: say(one.name) }));
  byId("source-cards").replaceChildren(
    ...SOURCES.map(({ title, text }) => {
      const card = element("article", { className: "fam-panel" });
      card.append(element("h3", { textContent: say(title) }), element("p", { textContent: say(text) }));
      return card;
    }),
  );
  filter();
  fill();
  details();
}

const language = familyLanguage({ id: "hito-people", words: WORDS, onChange: words });
choose(item, changesIn(location.search));
words(language.lang);
panel.value = item.id;
