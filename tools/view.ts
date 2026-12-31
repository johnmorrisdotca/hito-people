// A bare stage for looking at one thing at a time while working on the package: every export is on `window.hito`. It is not part of the site.
import {
  Color,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  WebGLRenderer,
} from "three";
import * as hito from "../src/index.ts";

const renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;
document.body.append(renderer.domElement);
const scene = new Scene();
scene.background = new Color("#cfd6da");
const sun = new DirectionalLight("#fff4e4", 3);
sun.position.set(3, 7, 6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 6, bottom: -3 });
const ground = new Mesh(new PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: "#b9bfc0", roughness: 1 }));
ground.receiveShadow = true;
scene.add(sun, new HemisphereLight("#e6f0ff", "#8d857a", 1.6), ground);
const camera = new PerspectiveCamera(30, innerWidth / innerHeight, 0.05, 100);
const draw = () => renderer.render(scene, camera);
Object.assign(window, { hito, scene, camera, renderer, ground, draw });
document.body.dataset.ready = "yes";
