import * as THREE from "three";
import { aim, at, type Bit, block, clamp, hoop, knee, orb, type P3, ramp, rod, stiff, V, v3 } from "./build.ts";
import type { Metals } from "./metal.ts";
import { NOISE } from "./noise.ts";

/**
 * The pane that a glass cleaner wipes: it faces +z, its middle is at x = 0. All in metres.
 *
 * @example
 * ```ts
 * import { type CleanerPlace, createRobots } from "@johnmorrisdotca/hito-people/robots";
 *
 * const cleaner: CleanerPlace = { width: 4, low: 0.5, high: 3, top: 3.6, z: 0 };
 * console.log(createRobots({ count: 0, cleaners: [cleaner] }).group.children.length);
 * ```
 */
export interface CleanerPlace {
  width: number;
  /** The lowest and the highest row, and where the line that holds it is made fast. */
  low: number;
  high: number;
  top: number;
  z: number;
  /** Seconds of work already done. */
  from?: number;
}
/**
 * The rail of a feeder: it runs along x at height `y`.
 *
 * @example
 * ```ts
 * import { createRobots, type FeederPlace } from "@johnmorrisdotca/hito-people/robots";
 *
 * const feeder: FeederPlace = { y: 4, z: 0, mouth: [2.2, 1], stops: [-2, 0, 2], feed: (x) => console.log("food at", x) };
 * console.log(createRobots({ count: 0, feeders: [feeder] }).group.children.length);
 * ```
 */
export interface FeederPlace {
  y: number;
  z: number;
  /** Height and depth of the place where it shakes the food out. */
  mouth: readonly [y: number, z: number];
  /** Where along the rail it stops, two places or more. */
  stops: readonly number[];
  /** Called when food falls, with the place along x. */
  feed?: (x: number) => void;
}
/**
 * The closed round of a floor polisher.
 *
 * @example
 * ```ts
 * import { createRobots, type PolisherPlace } from "@johnmorrisdotca/hito-people/robots";
 *
 * const polisher: PolisherPlace = { path: [[0, 0, 0], [3, 0, 0], [3, 0, 3]], seconds: 30 };
 * console.log(createRobots({ count: 0, polishers: [polisher] }).group.children.length);
 * ```
 */
export interface PolisherPlace {
  path: readonly P3[];
  /** For one round. */
  seconds: number;
  from?: number;
}

/** A window cleaner that holds on to the glass, wipes a stripe, moves down and wipes the next. */
export class GlassCleaner {
  readonly group = new THREE.Group();
  private blade: THREE.Group;
  private brush: THREE.Object3D;
  private line: THREE.Mesh;
  private foam: THREE.Mesh;
  private t: number;
  private w: number;
  private y0: number;
  private y1: number;
  private top: number;
  constructor(metals: Metals, o: CleanerPlace) {
    this.t = o.from ?? 0;
    this.w = o.width;
    this.y0 = o.low;
    this.y1 = o.high;
    this.top = o.top;
    const { shell, dark, steel, rubber, copper } = metals,
      amber = metals.light(3),
      cap = new THREE.SphereGeometry(1, 40, 16, 0, Math.PI * 2, 0, Math.PI * 0.5).rotateX(Math.PI / 2);
    const main = stiff([
      [cap.scale(0.3, 0.24, 0.13).translate(0, 0, 0.1), shell],
      [at(rod(0.31, 0.31, 0.06, 48).scale(1, 1, 0.8), 0, 0, 0.045, Math.PI / 2), dark],
      [at(hoop(1, 0.01, 64).scale(0.302, 0.243, 1), 0, 0, 0.106), amber],
      ...[-1, 1].flatMap((s) => [
        [at(block(0.09, 0.4, 0.055, 0.025), s * 0.235, 0, 0.03), rubber] as Bit,
        [at(rod(0.026, 0.026, 0.045, 20), s * 0.235, 0.14, 0.04, Math.PI / 2), steel] as Bit,
        [at(rod(0.026, 0.026, 0.045, 20), s * 0.235, -0.14, 0.04, Math.PI / 2), steel] as Bit,
      ]),
      [at(hoop(0.05, 0.008), 0, 0.04, 0.225), steel],
      [at(orb(0.04, 1, 1, 0.5), 0, 0.04, 0.222), metals.lens],
      [at(rod(0.022, 0.022, 0.1, 16), 0, 0.22, 0.11), copper],
    ]);
    this.group.add(main);
    this.blade = stiff([
      [at(block(1.2, 0.045, 0.035, 0.012), 0, 0, 0.035), steel],
      [at(block(1.2, 0.03, 0.016, 0.004), 0, -0.03, 0.01), rubber],
      [at(rod(0.014, 0.014, 0.26, 12), -0.12, 0, 0.05), steel],
      [at(rod(0.014, 0.014, 0.26, 12), 0.12, 0, 0.05), steel],
    ]);
    this.brush = stiff([
      [at(rod(0.036, 0.036, 1.12, 18), 0, -0.56, 0), rubber],
      ...Array.from({ length: 9 }, (_, i) => [at(hoop(0.04, 0.006, 18), 0, -0.5 + i * 0.125, 0, Math.PI / 2 + 0.3), shell] as Bit),
    ]);
    this.brush.rotation.z = Math.PI / 2;
    this.brush.position.set(0, 0.075, 0.045);
    this.blade.add(this.brush);
    this.group.add(this.blade);
    this.foam = new THREE.Mesh(
      new THREE.PlaneGeometry(1.16, 0.1, 40, 1),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uT: { value: 0 } },
        vertexShader: "varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }",
        fragmentShader: `varying vec2 vU; uniform float uT; ${NOISE} void main(){ float c = 1.-smoothstep(.10,.5, cell(vec3(vU.x*70., vU.y*7.+uT*.4, uT*.2))); float a = smoothstep(0.,.4,vU.y)*smoothstep(1.,.8,vU.y)*(.35+.65*c)*smoothstep(0.,.03,vU.x)*smoothstep(1.,.97,vU.x); gl_FragColor = vec4(vec3(.75,.85,.90)*(.55+.5*c), a*.75); }`,
      }),
    );
    this.foam.position.set(0, -0.44, 0.012);
    this.group.add(this.foam);
    this.line = new THREE.Mesh(rod(0.008, 0.008, 1, 8), rubber);
    this.line.position.set(0, 0.3, 0.11);
    this.group.add(this.line);
    this.group.position.z = o.z;
    this.update(0);
  }
  update(dt: number) {
    this.t += dt;
    const rows = 5,
      half = this.w / 2 - 0.75,
      cross = (half * 2) / 0.3,
      shift = 4,
      one = cross + shift,
      all = one * rows,
      u = this.t % (all * 2),
      back = u > all,
      q = back ? all * 2 - u : u,
      r = Math.min(rows - 1, Math.floor(q / one)),
      f = q - r * one,
      dir = r % 2 ? -1 : 1,
      e = clamp(f / cross),
      s = e * e * (3 - 2 * e) * 0.15 + e * 0.85,
      x = (-half + 2 * half * s) * dir,
      g = ramp(cross, one, f),
      step = (this.y1 - this.y0) / (rows - 1),
      y = this.y1 - step * (r + (r < rows - 1 ? g : 0));
    this.group.position.x = x;
    this.group.position.y = y;
    this.blade.position.set(0, -0.36 + 0.015 * Math.sin(this.t * 1.7), 0);
    this.blade.rotation.z = 0.05 * Math.sin(this.t * 0.9);
    this.brush.rotation.x = this.t * 6;
    ((this.foam.material as THREE.ShaderMaterial).uniforms.uT.value as number) = this.t;
    this.line.scale.y = Math.max(0.1, this.top - y - 0.3);
  }
}
/** A long arm on a ceiling rail. It stops, reaches over the edge of the tank and shakes out a little food; the animals really come and eat. */
export class Feeder {
  readonly group = new THREE.Group();
  private car: THREE.Group;
  private a: THREE.Group;
  private b: THREE.Group;
  private can: THREE.Group;
  private t = 0;
  private stops: readonly number[];
  private given = -1;
  private o: FeederPlace;
  constructor(metals: Metals, o: FeederPlace) {
    this.o = o;
    this.stops = o.stops;
    const { shell, dark, steel, copper, rubber } = metals,
      amber = metals.light(3);
    this.car = stiff([
      [block(0.62, 0.16, 0.34, 0.04), shell],
      [at(block(0.5, 0.05, 0.36, 0.015), 0, 0.1, 0), dark],
      [at(rod(0.11, 0.13, 0.16, 28), 0, -0.22, 0), dark],
      [at(hoop(0.128, 0.008), 0, -0.15, 0, Math.PI / 2), amber],
      ...[-0.2, 0.2].map((x) => [at(rod(0.05, 0.05, 0.4, 20), x, 0.15, -0.2, Math.PI / 2), steel] as Bit),
    ]);
    const big = (len: number, r: number): Bit[] => [
      [rod(r, r * 0.8, len), shell],
      [at(rod(r * 1.45, r * 1.45, r * 3, 28), 0, 0, r * 1.5, -Math.PI / 2), dark],
      [at(hoop(r * 1.46, r * 0.1, 32), 0, 0, r * 1.2), amber],
      [at(rod(r * 0.28, r * 0.28, len * 0.9, 10), r * 1.2, len * 0.05, 0), copper],
      [at(rod(r * 0.2, r * 0.2, len * 0.86, 10), -r * 1.15, len * 0.07, r * 0.3), rubber],
    ];
    this.a = stiff(big(1.05, 0.062));
    this.b = stiff(big(1.1, 0.048));
    this.can = stiff([
      [orb(0.06), dark],
      [at(rod(0.105, 0.105, 0.24, 32), 0, -0.32, 0), shell],
      [at(hoop(0.106, 0.008), 0, -0.13, 0, Math.PI / 2), amber],
      [at(rod(0.055, 0.105, 0.09, 32), 0, -0.41, 0), steel],
      [at(rod(0.03, 0.03, 0.09, 14), 0, -0.09, 0), steel],
    ]);
    this.group.add(this.car, this.a, this.b, this.can);
    this.update(0);
  }
  update(dt: number) {
    this.t += dt;
    const { o } = this,
      L = 15,
      i = Math.floor(this.t / L),
      n = this.stops.length,
      ord = (j: number) => {
        const m = ((j % (2 * n - 2)) + 2 * n - 2) % (2 * n - 2);
        return this.stops[m < n ? m : 2 * n - 2 - m];
      },
      f = this.t - i * L,
      x = ord(i - 1) + (ord(i) - ord(i - 1)) * ramp(0, 5, f),
      out = ramp(4.5, 7.5, f) * ramp(13.5, 11, f),
      shake = ramp(7.6, 8, f) * ramp(10.6, 10.2, f) * Math.sin(this.t * 17);
    this.car.position.set(x, o.y, o.z);
    const s = new V(x, o.y - 0.27, o.z),
      home = new V(x + 0.15, o.y - 0.95, o.z + 0.55),
      h = home.lerp(new V(x + shake * 0.035, o.mouth[0], o.mouth[1]), out),
      e = knee(s, h, 1.05, 1.1, new V(0.15, 0.25, 1));
    aim(this.a, s, e);
    aim(this.b, e, h);
    this.can.position.copy(h);
    this.can.rotation.set(out * (0.55 + 0.12 * Math.abs(shake)) * -1, 0, shake * 0.1);
    if (f > 8 && f < 10 && this.given !== i) {
      this.given = i;
      o.feed?.(x);
    }
  }
}
/** Small round floor polishers that go about their work. */
export class FloorPolisher {
  readonly group: THREE.Group;
  private c: THREE.CatmullRomCurve3;
  private t: number;
  private secs: number;
  constructor(metals: Metals, { path, seconds, from = 0 }: PolisherPlace) {
    this.c = new THREE.CatmullRomCurve3(path.map(v3), true, "centripetal");
    this.secs = seconds;
    this.t = from;
    const { shell, dark, rubber } = metals;
    this.group = stiff([
      [new THREE.SphereGeometry(1, 36, 14, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(0.19, 0.09, 0.22).translate(0, 0.055, 0), shell],
      [at(rod(0.2, 0.19, 0.045, 36).scale(1, 1, 1.12), 0, 0.012, 0), dark],
      [at(hoop(0.195, 0.006, 40), 0, 0.058, 0, Math.PI / 2), metals.light(2.4)],
      [at(orb(0.02), 0, 0.105, 0.14), metals.lens],
      [at(block(0.34, 0.018, 0.03, 0.006), 0, 0.012, 0.2), rubber],
    ]);
    this.update(0);
  }
  update(dt: number) {
    this.t += dt;
    const u = (this.t / this.secs) % 1;
    this.c.getPointAt(u, this.group.position);
    const d = this.c.getTangentAt(u);
    this.group.rotation.y = Math.atan2(d.x, d.z);
  }
}
