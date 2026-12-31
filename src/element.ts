// `<hito-people>`: a window with moving people in it. It draws only while it can be seen, and it loads three.js when it first comes near the screen.
import { ATTRIBUTES, optionsFromAttributes } from "./attrs.ts";
import { SCENE_NAMES } from "./names.ts";
import type { Stage, ViewChoice } from "./stage.ts";

/** The words the element says itself. */
const WORDS = {
  pause: ["Pause", "止める"],
  play: ["Play", "動かす"],
  none: ["This browser cannot draw the people in 3D.", "このブラウザーでは3Dの人たちを表示できません。"],
} as const;

const CSS = `:host { display: block; position: relative; min-height: 120px; aspect-ratio: 4 / 3; overflow: hidden; background: #c3ccd1; color: #14191c; }
:host([hidden]) { display: none; }
.view { position: absolute; inset: 0; outline: none; }
.view:focus-visible { outline: 3px solid #1d5fd1; outline-offset: -3px; }
:host([background="none"]) { background: none; }
canvas { display: block; }
button { position: absolute; right: 8px; bottom: 8px; min-width: 44px; min-height: 44px; padding: 0 14px; border: 0; border-radius: 22px; background: rgb(20 25 28 / .82); color: #fff; font: 600 14px/1 system-ui, sans-serif; cursor: pointer; }
button:focus-visible { outline: 3px solid #fff; outline-offset: -5px; }
button[hidden] { display: none; }
p { margin: 0; padding: 16px; font: 16px/1.5 system-ui, sans-serif; }`;

/** On a server there is no HTMLElement: the module still loads, and defines nothing. */
const Base = globalThis.HTMLElement ?? (class {} as typeof HTMLElement);

/**
 * The element. Attributes: `scene`, `seed`, `pose`, `outfit`, `age`, `clothes`, `uniform`, `job`, `height`, `paused`, `no-button`, `background`, `label` and `lang`.
 * Events: `hito-ready` when a scene is on show, `hito-play` and `hito-pause`, and `hito-error` with what went wrong in `detail.error`.
 *
 * @example
 * ```ts no-run
 * import { type HitoPeople } from "@johnmorrisdotca/hito-people/element";
 *
 * const people = document.querySelector<HitoPeople>("hito-people");
 * people?.addEventListener("hito-ready", () => people.pause());
 * ```
 */
export class HitoPeople extends Base {
  static readonly observedAttributes: readonly string[] = ATTRIBUTES;
  private stage?: Stage;
  private box?: HTMLElement;
  private button?: HTMLButtonElement;
  private near?: IntersectionObserver;
  private queued = false;
  private running = true;
  private shows = "";
  private view: Partial<ViewChoice> | null = null;

  /** Whether they move now. */
  get playing(): boolean {
    return this.running;
  }

  private say(word: keyof typeof WORDS): string {
    return WORDS[word][this.japanese ? 1 : 0];
  }

  private get japanese(): boolean {
    const from = this.closest("[lang]");
    return (from?.getAttribute("lang") ?? "").toLowerCase().startsWith("ja");
  }

  connectedCallback() {
    if (!this.shadowRoot) this.build();
    this.running = !this.hasAttribute("paused") && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.words();
    this.near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        this.near?.disconnect();
        this.near = undefined;
        void this.open();
      },
      { rootMargin: "200px" },
    );
    this.near.observe(this);
  }

  disconnectedCallback() {
    this.near?.disconnect();
    this.near = undefined;
    this.stage?.dispose();
    this.stage = undefined;
    this.shows = "";
    delete this.dataset.shows;
  }

  attributeChangedCallback(name: string, before: string | null, after: string | null) {
    if (before === after || !this.shadowRoot) return;
    if (name === "paused") {
      if (after === null) this.play();
      else this.pause();
    }
    this.words();
    this.queue();
  }

  private build() {
    const root = this.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = CSS;
    const box = document.createElement("div");
    box.className = "view";
    box.tabIndex = 0;
    box.setAttribute("role", "img");
    box.addEventListener("keydown", (event) => this.key(event));
    const button = document.createElement("button");
    button.type = "button";
    button.part.add("button");
    button.addEventListener("click", () => (this.running ? this.pause() : this.play()));
    root.append(style, box, button);
    this.box = box;
    this.button = button;
  }

  private words() {
    const { scene = "visitors", label } = optionsFromAttributes(this);
    this.box?.setAttribute("aria-label", label ?? SCENE_NAMES[scene][this.japanese ? 1 : 0]);
    if (!this.button) return;
    this.button.textContent = this.say(this.running ? "pause" : "play");
    this.button.hidden = this.hasAttribute("no-button");
  }

  private key(event: KeyboardEvent) {
    const turns: Record<string, readonly [yaw: number, tilt: number, zoom?: number]> = {
      ArrowLeft: [-10, 0],
      ArrowRight: [10, 0],
      ArrowUp: [0, 6],
      ArrowDown: [0, -6],
      "+": [0, 0, 1.15],
      "=": [0, 0, 1.15],
      "-": [0, 0, 1 / 1.15],
    };
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || this.view) return;
    if (event.key === "Home" || event.key === "0") this.stage?.reset();
    else if (turns[event.key]) this.stage?.nudge(...turns[event.key]);
    else return;
    event.preventDefault();
  }

  /** Several attributes that change together are one change. */
  private queue() {
    if (this.queued) return;
    this.queued = true;
    queueMicrotask(() => {
      this.queued = false;
      void this.show();
    });
  }

  private async open() {
    try {
      const { Stage } = await import("./stage.ts");
      if (!this.isConnected || this.stage || !this.box) return;
      this.stage = new Stage(this.box);
      this.stage.playing = this.running;
      await this.show();
    } catch (error) {
      this.fail(error);
    }
  }

  private async show() {
    const { stage } = this;
    if (!stage) return;
    const choice = optionsFromAttributes(this);
    const { scene = "visitors" } = choice;
    // these change the frame and not the people
    for (const name of ["scene", "paused", "noButton", "label"] as const) delete choice[name];
    const wanted = JSON.stringify([scene, choice]);
    if (wanted === this.shows) return;
    this.shows = wanted;
    try {
      if (!(await stage.show(scene, choice))) return;
      if (this.view) stage.drive(this.view);
      this.dataset.shows = `${scene} ${choice.seed ?? 1}`;
      this.dispatchEvent(new CustomEvent("hito-ready", { bubbles: true, detail: { scene, ...choice } }));
    } catch (error) {
      this.fail(error);
    }
  }

  private fail(error: unknown) {
    if (!this.isConnected) return;
    this.stage?.dispose();
    this.stage = undefined;
    const note = document.createElement("p");
    note.textContent = this.say("none");
    this.box?.replaceChildren(note);
    if (this.button) this.button.hidden = true;
    this.dispatchEvent(new CustomEvent("hito-error", { bubbles: true, detail: { error } }));
  }

  private run(on: boolean) {
    if (this.running === on) return;
    this.running = on;
    this.stage?.play(on);
    this.words();
    this.dispatchEvent(new Event(on ? "hito-play" : "hito-pause", { bubbles: true }));
  }

  /** They move. */
  play() {
    this.run(true);
  }

  /** They stand still, and nothing is drawn. */
  pause() {
    this.run(false);
  }

  /** In the scene `crowd`, something frightens them. */
  scare() {
    this.play();
    this.stage?.scare();
  }

  /** Puts the camera back where the scene starts. */
  resetView() {
    this.stage?.reset();
  }

  /** Lets your page turn the view, as `<kazoku-view-controls>` reports it in `kazoku-viewchange`: `element.drive(event.detail)`. `null` gives the view back to the reader. */
  drive(choice: Partial<ViewChoice> | null) {
    this.view = choice && { yaw: choice.yaw ?? 0, tilt: choice.tilt ?? 0, zoom: choice.zoom ?? 1, panX: choice.panX ?? 0, panY: choice.panY ?? 0 };
    this.stage?.drive(this.view);
  }

  /** What it shows now, as the address of a JPEG picture; nothing before the first scene is there. */
  picture(): string | undefined {
    return this.dataset.shows ? this.stage?.picture() : undefined;
  }
}

/**
 * Defines `<hito-people>`, once. Importing this entry does it already.
 *
 * @example
 * ```ts
 * import { defineHitoPeople } from "@johnmorrisdotca/hito-people/element";
 *
 * defineHitoPeople();
 * ```
 */
export function defineHitoPeople() {
  if (typeof customElements !== "undefined" && !customElements.get("hito-people")) customElements.define("hito-people", HitoPeople);
}
defineHitoPeople();

export type { Options } from "./attrs.ts";
export type { ViewChoice } from "./stage.ts";

declare global {
  interface HTMLElementTagNameMap {
    "hito-people": HitoPeople;
  }
}
