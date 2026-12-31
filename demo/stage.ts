// The window that shows a scene. It draws only while it can be seen and is not paused.
import { ACESFilmicToneMapping, Color, DirectionalLight, HemisphereLight, Mesh, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, WebGLRenderer } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { type Choice, makeScene, type SceneName, type Shown } from "./scenes.ts";

const ROOM = "#c3ccd1";
const WATER = "#3f8fb4";

export class Stage {
  playing = true;
  private readonly box: HTMLElement;
  private readonly renderer = new WebGLRenderer({ antialias: true, powerPreference: "low-power" });
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(32, 1, 0.1, 60);
  private readonly turn: OrbitControls;
  private readonly ground = new Mesh(new PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: "#aab2b5", roughness: 1 }));
  private readonly back = new Color(ROOM);
  private shown?: Shown;
  private seen = true;
  private frame = 0;
  private last = 0;
  private time = 0;
  private asked = 0;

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
    scene.environment = light.fromScene(sky).texture;
    light.dispose();
    scene.environmentIntensity = 0.5;
    const sun = new DirectionalLight("#fff4e4", 3);
    sun.position.set(3, 7, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.normalBias = 0.01;
    Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -4 });
    this.ground.receiveShadow = true;
    scene.add(sun, new HemisphereLight("#e6f0ff", "#8d857a", 1.4), this.ground);
    this.turn = new OrbitControls(this.camera, renderer.domElement);
    this.turn.enablePan = false;
    this.turn.enableZoom = false;
    this.turn.maxPolarAngle = Math.PI * 0.52;
    this.turn.addEventListener("change", () => this.wake());
    new ResizeObserver(() => this.fit()).observe(box);
    new IntersectionObserver(([entry]) => {
      this.seen = entry.isIntersecting;
      this.wake();
    }).observe(box);
    document.addEventListener("visibilitychange", () => this.wake());
  }

  private fit() {
    const [wide, high] = [this.box.clientWidth, this.box.clientHeight];
    if (!wide || !high) return;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(6e6 / (wide * high)), 4096 / Math.max(wide, high)));
    this.renderer.setSize(wide, high);
    this.camera.aspect = wide / high;
    // a narrow window still shows the whole width of a scene
    this.camera.fov = 32 * Math.min(1.9, Math.max(1, 1.35 / this.camera.aspect));
    this.camera.updateProjectionMatrix();
    this.wake();
  }

  /** Asks for one more picture, unless one is already on its way. */
  private wake() {
    if (!this.frame && this.seen && !document.hidden) this.frame = requestAnimationFrame((now) => this.draw(now));
  }

  private draw(now: number) {
    this.frame = 0;
    if (this.playing && this.shown) {
      const step = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0;
      this.time += step;
      this.shown.update(this.time, step);
    }
    this.renderer.render(this.scene, this.camera);
    this.last = this.playing ? now : 0;
    if (this.playing && this.shown) this.wake();
  }

  /** Shows a scene. Resolves to false when another was asked for meanwhile. */
  async show(name: SceneName, choice: Choice): Promise<boolean> {
    const mine = ++this.asked;
    const next = await makeScene(name, choice);
    if (mine !== this.asked) {
      next.dispose();
      return false;
    }
    this.shown?.dispose();
    this.shown = next;
    this.scene.add(next.root);
    // some way in, so that a picture that stands still shows them in the middle of things
    this.time = 8;
    this.last = 0;
    for (let time = 0; time <= this.time; time += 0.1) next.update(time, 0.1);
    this.ground.visible = !next.water;
    this.back.set(next.water ? WATER : ROOM);
    this.camera.position.copy(next.from);
    this.turn.target.copy(next.to);
    this.turn.update();
    this.wake();
    return true;
  }


  scare() {
    this.shown?.scare?.();
    this.wake();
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
