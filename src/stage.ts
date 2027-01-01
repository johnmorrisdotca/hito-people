// The window of `<hito-people>`: it shows a scene. It draws only while it can be seen and is not paused.
import {
  ACESFilmicToneMapping,
  Color,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  ShadowMaterial,
  Spherical,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { Options } from "./attrs.ts";
import type { SceneName } from "./names.ts";
import { makeScene, type Shown } from "./scenes.ts";

const ROOM = "#c3ccd1";
const WATER = "#3f8fb4";

/**
 * How a page turns the view: degrees round and up, a zoom of 1 at the start, and pixels sideways and down.
 *
 * @example
 * ```ts
 * import { type ViewChoice } from "@johnmorrisdotca/hito-people/element";
 *
 * const view: ViewChoice = { yaw: 30, tilt: 10, zoom: 1.5, panX: 0, panY: 0 };
 * console.log(view.zoom);
 * ```
 */
export interface ViewChoice {
  yaw: number;
  tilt: number;
  zoom: number;
  panX: number;
  panY: number;
}
const FRONT: ViewChoice = { yaw: 0, tilt: 0, zoom: 1, panX: 0, panY: 0 };
const between = (value: number, least: number, most: number) => Math.min(most, Math.max(least, value));

/** A picture that takes longer, in milliseconds, is slow. */
const SLOW = 100;

/** @internal */
export class Stage {
  playing = true;
  private readonly box: HTMLElement;
  private readonly renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(32, 1, 0.1, 60);
  private readonly turn: OrbitControls;
  private readonly ground = new Mesh(new PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: "#aab2b5", roughness: 1 }));
  /** Holds only the shadows, for people with nothing behind them. */
  private readonly shade = new Mesh(this.ground.geometry, new ShadowMaterial({ opacity: 0.22 }));
  private readonly back = new Color(ROOM);
  private shown?: Shown;
  private seen = true;
  private dirty = false;
  private frame = 0;
  /** The timer of a slow computer's breath between two pictures. */
  private breath = 0;
  /** Tells when the graphics card is done with the last picture, and when that one was begun. */
  private done: WebGLSync | null = null;
  private begun = 0;
  private last = 0;
  private time = 0;
  private asked = 0;
  private view: ViewChoice = FRONT;
  private driven = false;
  private readonly sized: ResizeObserver;
  private readonly watched: IntersectionObserver;
  private readonly woken = () => this.wake();
  private readonly sky: { dispose: () => void };

  constructor(box: HTMLElement) {
    this.box = box;
    const { renderer, scene } = this;
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    box.append(renderer.domElement);
    scene.background = this.back;
    const sky = new Scene();
    sky.background = new Color("#8fb0bd");
    const light = new PMREMGenerator(renderer);
    const around = light.fromScene(sky);
    this.sky = around;
    scene.environment = around.texture;
    light.dispose();
    scene.environmentIntensity = 0.5;
    const sun = new DirectionalLight("#fff4e4", 3);
    sun.position.set(3, 7, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.normalBias = 0.01;
    Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -4 });
    this.ground.receiveShadow = true;
    this.shade.receiveShadow = true;
    scene.add(sun, new HemisphereLight("#e6f0ff", "#8d857a", 1.4), this.ground, this.shade);
    this.turn = new OrbitControls(this.camera, renderer.domElement);
    this.turn.enablePan = false;
    this.turn.enableZoom = false;
    this.turn.maxPolarAngle = Math.PI * 0.52;
    this.turn.addEventListener("change", () => this.change());
    this.sized = new ResizeObserver(() => this.fit());
    this.sized.observe(box);
    this.watched = new IntersectionObserver(([entry]) => {
      this.seen = entry.isIntersecting;
      this.wake();
    });
    this.watched.observe(box);
    document.addEventListener("visibilitychange", this.woken);
  }

  private fit() {
    const [wide, high] = [this.box.clientWidth, this.box.clientHeight];
    if (!wide || !high) return;
    const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(6e6 / (wide * high)), 4096 / Math.max(wide, high));
    const size = this.renderer.getSize(new Vector2());
    const aspect = wide / high;
    // a narrow window still shows the whole width of a scene
    const fov = 32 * Math.min(1.9, Math.max(1, (this.shown?.wide ?? 1.35) / aspect));
    if (size.x === wide && size.y === high && this.renderer.getPixelRatio() === ratio && this.camera.aspect === aspect && this.camera.fov === fov) return;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(wide, high);
    this.camera.aspect = aspect;
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
    this.change();
  }

  private change() {
    this.dirty = true;
    this.wake();
  }

  /** Asks for one more picture, unless one is already on its way. */
  private wake() {
    if (!this.shown || (!this.playing && !this.dirty)) return;
    if (!this.frame && !this.breath && this.seen && !document.hidden) this.frame = requestAnimationFrame((now) => this.draw(now));
  }

  /**
   * Whether the last picture is finished. Without this, pictures pile up on a slow computer and the page answers late. One that took long is followed by a
   * breath of a quarter of its time, so that the rest of the page gets its turn.
   */
  private ready(): boolean {
    if (!this.done) return true;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl.clientWaitSync(this.done, 0, 0) === gl.TIMEOUT_EXPIRED) {
      this.wake();
      return false;
    }
    gl.deleteSync(this.done);
    this.done = null;
    const took = performance.now() - this.begun;
    if (took < SLOW) return true;
    this.breath = window.setTimeout(
      () => {
        this.breath = 0;
        this.wake();
      },
      Math.min(took / 4, 250),
    );
    return false;
  }

  private draw(now: number) {
    this.frame = 0;
    if (!this.shown || !this.seen || document.hidden || (!this.playing && !this.dirty) || !this.ready()) return;
    this.dirty = false;
    if (this.playing) {
      const step = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0;
      this.time += step;
      this.shown.update(this.time, step);
    }
    this.begun = performance.now();
    this.renderer.render(this.scene, this.camera);
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    this.done = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    this.last = this.playing ? now : 0;
    if (this.playing) this.wake();
  }

  /** Shows a scene. Resolves to false when another was asked for meanwhile. */
  async show(name: SceneName, choice: Options): Promise<boolean> {
    const mine = ++this.asked;
    const next = await makeScene(name, choice);
    if (mine !== this.asked) {
      next.dispose();
      return false;
    }
    if (this.shown) this.scene.remove(this.shown.root);
    this.shown?.dispose();
    this.shown = next;
    this.scene.add(next.root);
    // some way in, so that a picture that stands still shows them in the middle of things
    this.time = 8;
    this.last = 0;
    for (let time = 0; time <= this.time; time += 0.1) next.update(time, 0.1);
    const bare = choice.background === "none";
    this.ground.visible = !next.water && !bare;
    this.shade.visible = !next.water && bare;
    this.scene.background = bare ? null : this.back;
    this.fit();
    this.back.set(next.water ? WATER : ROOM);
    this.look();
    return true;
  }

  /** The camera, from where the scene starts and how far the page or the reader has turned it. */
  private look() {
    if (!this.shown) return;
    const { from, to } = this.shown;
    const { yaw, tilt, zoom, panX, panY } = this.view;
    const at = new Spherical().setFromVector3(from.clone().sub(to));
    at.theta -= (yaw * Math.PI) / 180;
    at.phi = between(at.phi - (tilt * Math.PI) / 180, 0.05, Math.PI * 0.52);
    at.radius = between(at.radius / zoom, 0.6, 40);
    const metres = (2 * at.radius * Math.tan((this.camera.fov * Math.PI) / 360)) / (this.box.clientHeight || 1);
    this.camera.position.setFromSpherical(at).add(to);
    this.camera.lookAt(to);
    const moved = new Vector3(-panX * metres, panY * metres, 0).applyQuaternion(this.camera.quaternion);
    this.camera.position.add(moved);
    this.turn.target.copy(to).add(moved);
    this.turn.update();
    this.change();
  }

  /** The page's own controls turn, zoom and move the view; `null` gives it back to the reader's hand. */
  drive(choice: Partial<ViewChoice> | null) {
    const next = { ...(choice ? this.view : FRONT), ...choice };
    if (this.driven && choice && (Object.keys(FRONT) as (keyof ViewChoice)[]).every((key) => next[key] === this.view[key])) return;
    this.driven = choice !== null;
    this.turn.enabled = !this.driven;
    this.view = next;
    this.look();
  }

  /** Turns the view a little, for the arrow keys. */
  nudge(yaw: number, tilt: number, zoom = 1) {
    if (this.driven) return;
    const from = this.camera.position.clone().sub(this.turn.target);
    const at = new Spherical().setFromVector3(from);
    at.theta -= (yaw * Math.PI) / 180;
    at.phi = between(at.phi - (tilt * Math.PI) / 180, 0.05, Math.PI * 0.52);
    at.radius = between(at.radius / zoom, 0.6, 40);
    this.camera.position.setFromSpherical(at).add(this.turn.target);
    this.turn.update();
    this.change();
  }

  /** Puts the camera back where the scene starts. */
  reset() {
    this.view = FRONT;
    this.look();
  }

  /** Gives back everything it holds. */
  dispose() {
    this.asked += 1;
    this.playing = false;
    this.seen = false;
    cancelAnimationFrame(this.frame);
    clearTimeout(this.breath);
    this.sized.disconnect();
    this.watched.disconnect();
    document.removeEventListener("visibilitychange", this.woken);
    this.turn.dispose();
    this.shown?.dispose();
    this.shown = undefined;
    this.ground.geometry.dispose();
    this.ground.material.dispose();
    this.shade.material.dispose();
    this.sky.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }

  scare() {
    this.shown?.scare?.();
    this.change();
  }

  play(on: boolean) {
    this.playing = on;
    this.last = 0;
    this.wake();
  }

  /** What the window shows now, as a picture. */
  picture(): string {
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL("image/jpeg", 0.8);
  }
}
