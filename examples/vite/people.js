import * as THREE from 'three';
import { createVisitors } from '@johnmorrisdotca/hito-people';

export async function start(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, canvas.clientWidth / canvas.clientHeight);
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  camera.position.set(0, 2, -8.4);
  camera.lookAt(0, 0.9, 0);
  scene.add(new THREE.HemisphereLight('#fff', '#876', 3));
  const people = await createVisitors({
    seed: 1, count: 9, near: true,
    areas: [[[-5, -1.6], [5, -1.6], [5, 3], [-5, 3]]], // the floor, in metres
    glass: [[[-5, -2], [5, -2]]], // what there is to look at
    doors: [[-5, 2], [5, 2]],
  });
  scene.add(people.group);
  renderer.setAnimationLoop(now => { const time = now / 1000; people.update(time); renderer.render(scene, camera); });
  return () => { renderer.setAnimationLoop(null); people.dispose(); renderer.dispose(); };
}
