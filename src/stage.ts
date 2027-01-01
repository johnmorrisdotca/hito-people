// The window of `<hito-people>`. While paused it draws only when the picture changes.
import {
  ACESFilmicToneMapping,
  Color,
  DirectionalLight,
  HemisphereLight,
  Matrix4,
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
  type WebGLRenderTarget,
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
  private readonly size = this.renderer.getSize(new Vector2());
  private shown?: Shown;
  private seen = true;
  private drawn?: Matrix4;
  private frame = 0;
  /** The timer of a slow computer's breath between two pictures. */
  private breath = 0;
  /** Tells when the graphics card is done with the last picture, and when that one was begun. */
  private done: WebGLSync | null = null;
  private begun = 0;
  private last = 0;
  private time = 0;
  private loading?: Promise<Shown>;
  private view: ViewChoice = FRONT;
  private readonly sized: ResizeObserver;
  private readonly watched: IntersectionObserver;
  private readonly woken = () => this.wake();
  private resolution?: MediaQueryList;
  private readonly watchRatio = () => {
    this.resolution = matchMedia(`(resolution: ${devicePixelRatio}dppx)`);
    this.resolution.addEventListener("change", this.watchRatio, { once: true });
    this.fit();
  };
  private readonly restored = () => {
    this.done = null;
    this.sky?.dispose();
    this.sky = undefined;
    this.change();
  };
  private sky?: WebGLRenderTarget;

  constructor(box: HTMLElement) {
    this.box = box;
    const { renderer, scene } = this;
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    box.append(renderer.domElement);
    scene.background = this.back;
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
    this.turn.addEventListener("change", this.woken);
    renderer.domElement.addEventListener("webglcontextrestored", this.restored);
    this.watchRatio();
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
    if (!wide || !high) return false;
    const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(6e6 / (wide * high)), 4096 / Math.max(wide, high));
    const { size } = this;
    const aspect = wide / high;
    // a narrow window still shows the whole width of a scene
    const fov = 32 * Math.min(1.9, Math.max(1, (this.shown?.wide ?? 1.35) / aspect));
    if (size.x === wide && size.y === high && this.renderer.getPixelRatio() === ratio && this.camera.aspect === aspect && this.camera.fov === fov) return true;
    size.set(wide, high);
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(wide, high);
    this.camera.aspect = aspect;
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
    if (this.view.panX || this.view.panY) this.look();
    this.change();
    return true;
  }

  private change() {
    this.drawn = undefined;
    this.wake();
  }

  private needsDraw() {
    if (this.loading || !this.seen || document.hidden || this.renderer.getContext().isContextLost()) return false;
    if (this.playing || !this.drawn) return true;
    this.camera.updateMatrix();
    return !this.camera.matrix.equals(this.drawn);
  }

  /** Asks for one more picture, unless one is already on its way. */
  private wake() {
    if (!this.frame && !this.breath && this.shown && this.needsDraw()) this.frame = requestAnimationFrame((now) => this.draw(now));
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
    if (!this.last) return true;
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
    const sized = this.fit();
    this.frame = 0;
    if (!sized || !this.shown || !this.needsDraw() || !this.ready()) return;
    if (this.playing) {
      const step = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0;
      this.time += step;
      this.shown.update(this.time, step);
    }
    this.begun = performance.now();
    this.render();
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl.isContextLost()) return;
    this.done = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    this.last = this.playing ? now : 0;
    if (this.playing) this.wake();
  }

  private render() {
    if (!this.sky) {
      const sky = new Scene();
      sky.background = new Color("#8fb0bd");
      const light = new PMREMGenerator(this.renderer);
      this.sky = light.fromScene(sky);
      this.scene.environment = this.sky.texture;
      light.dispose();
    }
    this.renderer.render(this.scene, this.camera);
    this.drawn ??= new Matrix4();
    this.drawn.copy(this.camera.matrix);
  }

  /** Shows a scene. Resolves to false when another was asked for meanwhile. */
  async show(name: SceneName, choice: Options): Promise<boolean> {
    const mine = makeScene(name, choice);
    this.loading = mine;
    let next: Shown;
    try {
      next = await mine;
    } catch (error) {
      if (mine !== this.loading) return false;
      throw error;
    }
    if (mine !== this.loading) {
      next.dispose();
      return false;
    }
    this.loading = undefined;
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
    this.change();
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
    const metres = (2 * at.radius * Math.tan((this.camera.fov * Math.PI) / 360)) / this.size.y;
    this.camera.position.setFromSpherical(at).add(to);
    this.camera.lookAt(to);
    const moved = new Vector3(-panX * metres, panY * metres, 0).applyQuaternion(this.camera.quaternion);
    this.camera.position.add(moved);
    this.turn.target.copy(to).add(moved);
    this.turn.update();
    this.wake();
  }

  /** The page's own controls turn, zoom and move the view; `null` gives it back to the reader's hand. */
  drive(choice: ViewChoice | null) {
    this.turn.enabled = choice === null;
    this.view = choice ?? FRONT;
    this.look();
  }

  /** Turns the view a little, for the arrow keys. */
  nudge(yaw: number, tilt: number, zoom = 1) {
    if (!this.turn.enabled) return;
    const from = this.camera.position.clone().sub(this.turn.target);
    const at = new Spherical().setFromVector3(from);
    at.theta -= (yaw * Math.PI) / 180;
    at.phi = between(at.phi - (tilt * Math.PI) / 180, 0.05, Math.PI * 0.52);
    at.radius = between(at.radius / zoom, 0.6, 40);
    this.camera.position.setFromSpherical(at).add(this.turn.target);
    this.turn.update();
    this.wake();
  }

  /** Gives back everything it holds. */
  dispose() {
    this.loading = undefined;
    this.playing = false;
    this.seen = false;
    cancelAnimationFrame(this.frame);
    clearTimeout(this.breath);
    this.sized.disconnect();
    this.watched.disconnect();
    this.resolution?.removeEventListener("change", this.watchRatio);
    this.renderer.domElement.removeEventListener("webglcontextrestored", this.restored);
    document.removeEventListener("visibilitychange", this.woken);
    this.turn.dispose();
    this.shown?.dispose();
    this.shown = undefined;
    this.ground.geometry.dispose();
    this.ground.material.dispose();
    this.shade.material.dispose();
    this.sky?.dispose();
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
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    clearTimeout(this.breath);
    this.breath = 0;
    this.wake();
  }

  /** What the window shows now, as a picture. */
  picture(): string {
    this.render();
    return this.renderer.domElement.toDataURL("image/jpeg", 0.8);
  }
}
