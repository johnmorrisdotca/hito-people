import { createVisitors } from "@johnmorrisdotca/hito-people";
import { Color, DirectionalLight, HemisphereLight, Mesh, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Scene, WebGLRenderer } from "three";

const canvas = document.getElementById("scene");
const renderer = new WebGLRenderer({ canvas, antialias: true });
renderer.setSize(640, 400, false);

const scene = new Scene();
scene.background = new Color("#c3ccd1");
const sun = new DirectionalLight("#fff4e4", 3);
sun.position.set(3, 7, 5);
const floor = new Mesh(new PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: "#aab2b5" }));
scene.add(sun, new HemisphereLight("#e6f0ff", "#8d857a", 1.4), floor);
const camera = new PerspectiveCamera(32, 640 / 400, 0.1, 60);
camera.position.set(0, 2, -8.4);
camera.lookAt(0, 0.9, 0);

// a floor of 10 by 5 metres, with a window along one side for people to look at
const visitors = await createVisitors({ count: 9, seed: 14, areas: [[[-5, -1.6], [5, -1.6], [5, 3], [-5, 3]]], glass: [[[-5, -2], [5, -2]]], near: true });
scene.add(visitors.group);

renderer.setAnimationLoop((milliseconds) => {
  visitors.update(milliseconds / 1000);
  renderer.render(scene, camera);
});
