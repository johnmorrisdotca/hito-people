// The code the demo page offers to copy.
import type { Choice, SceneName } from "./scenes.ts";
import type { Language } from "./words.ts";

const NAME = "@johnmorrisdotca/hito-people";
const PAGE = "https://johnmorrisdotca.github.io/hito-people/";
const MAKE: Record<SceneName, string> = { visitors: "createVisitors", belt: "createVisitors", crowd: "createCrowd", person: "createPerson", swimmers: "createPerson", diver: "createDiver", keepers: "createKeepers", robots: "createRobots" };
const FROM: Partial<Record<SceneName, string>> = { keepers: "/aliens", robots: "/robots" };

/** The lines that make the people, and the one that moves them. */
function people(scene: SceneName, { seed, pose, outfit }: Choice): [make: string, move: string, root: string] {
  if (scene === "visitors") {
    return [`const people = await createVisitors({\n    seed: ${seed}, count: 9, near: true,\n    areas: [[[-5, -1.6], [5, -1.6], [5, 3], [-5, 3]]], // the floor, in metres\n    glass: [[[-5, -2], [5, -2]]], // what there is to look at\n    doors: [[-5, 2], [5, 2]],\n  });`, "people.update(time)", "people.group"];
  }
  if (scene === "belt") {
    return [`const people = await createVisitors({\n    seed: ${seed}, count: 7, near: true, round: 10, ahead: 0.4,\n    areas: [[[-0.6, -5], [0.6, -5], [0.6, 5], [-0.6, 5]]], // a belt 10 metres round\n    glass: [[[-1.4, -5], [-1.4, 5]], [[1.4, -5], [1.4, 5]]],\n    place: (x, z) => { const on = z + performance.now() / 2200; return { x, z: on - 10 * Math.floor((on + 5) / 10) }; },\n  });`, "people.update(time)", "people.group"];
  }
  if (scene === "crowd") return [`const people = await createCrowd({ seed: ${seed} });\n  for (let i = 0; i < 12; i++) people.add({ x: (i % 6) - 2.5, z: -Math.floor(i / 6), pose: i % 3 ? 'cheer' : 'phone', near: true });`, "people.update(time, step)", "people.group"];
  if (scene === "diver") return [`const people = await createDiver({ seed: ${seed}, lamp: true });\n  people.root.position.y = 1;`, "people.swim(time)", "people.root"];
  if (scene === "keepers" || scene === "robots") {
    return [`const people = ${scene === "keepers" ? "await " : ""}${MAKE[scene]}({ seed: ${seed}, count: 3, look: () => ({ x: Math.sin(performance.now() / 3000) * 2, y: 1.6, z: 2 }) });`, "people.update(time, step)", "people.group"];
  }
  const [does, wears] = scene === "swimmers" ? ["tread", "shorts"] : [pose, outfit];
  return [`const people = await createPerson({ seed: ${seed}, pose: '${does}', outfit: '${wears}' });`, "people.update(time)", "people.root"];
}

function code(scene: SceneName, choice: Choice): string {
  const [make, move, root] = people(scene, choice);
  const loop = move.includes("step")
    ? `  let last = 0;\n  renderer.setAnimationLoop(now => { const time = now / 1000, step = Math.min(0.1, time - last); last = time; ${move}; renderer.render(scene, camera); });`
    : `  renderer.setAnimationLoop(now => { const time = now / 1000; ${move}; renderer.render(scene, camera); });`;
  return `import * as THREE from 'three';
import { ${MAKE[scene]} } from '${NAME}${FROM[scene] ?? ""}';

export async function start(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, canvas.clientWidth / canvas.clientHeight);
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  camera.position.set(0, 2, ${scene === "visitors" ? "-8.4" : "8"});
  camera.lookAt(0, 0.9, 0);
  scene.add(new THREE.HemisphereLight('#fff', '#876', 3));
  ${make}
  scene.add(${root});
${loop}
  return () => { renderer.setAnimationLoop(null); people.dispose(); renderer.dispose(); };
}`;
}

export const address = (scene: SceneName, { seed, pose, outfit }: Choice) => `scene=${scene}&seed=${seed}${scene === "person" ? `&pose=${pose}&outfit=${outfit}` : ""}`;

/** The code for one tab, for the scene on show. */
export function snippet(kind: string, scene: SceneName, choice: Choice, size: number, language: Language): string {
  const canvas = `width="${size}" height="${Math.round(size * 0.75)}"`;
  const file = `// people.js\n${code(scene, choice)}\n\n`;
  if (kind === "iframe") return `<iframe src="${PAGE}embed.html?${address(scene, choice)}&lang=${language}" ${canvas} loading="lazy" title="Hito People" style="border:0"></iframe>`;
  if (kind === "react") return `${file}// People.jsx\nimport { useEffect, useRef } from 'react';\nimport { start } from './people.js';\n\nexport function People() {\n  const canvas = useRef(null);\n  useEffect(() => { const stop = start(canvas.current); return () => { stop.then(end => end()); }; }, []);\n  return <canvas ref={canvas} ${canvas} />;\n}`;
  if (kind === "vue") return `${file}<!-- People.vue -->\n<script setup>\nimport { onBeforeUnmount, onMounted, ref } from 'vue';\nimport { start } from './people.js';\n\nconst canvas = ref();\nlet stop;\nonMounted(() => { stop = start(canvas.value); });\nonBeforeUnmount(() => stop.then(end => end()));\n</script>\n\n<template><canvas ref="canvas" ${canvas} /></template>`;
  if (kind === "svelte") return `${file}<!-- People.svelte -->\n<script>\n  import { onMount } from 'svelte';\n  import { start } from './people.js';\n\n  let canvas;\n  onMount(() => { const stop = start(canvas); return () => stop.then(end => end()); });\n</script>\n\n<canvas bind:this={canvas} ${canvas}></canvas>`;
  if (kind === "angular") return `${file}// people.component.ts\nimport { Component, ElementRef, afterNextRender, inject, DestroyRef, viewChild } from '@angular/core';\nimport { start } from './people.js';\n\n@Component({ selector: 'app-people', template: '<canvas #canvas ${canvas}></canvas>' })\nexport class People {\n  private canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');\n  private gone = inject(DestroyRef);\n  constructor() { afterNextRender(() => { const stop = start(this.canvas().nativeElement); this.gone.onDestroy(() => stop.then(end => end())); }); }\n}`;
  return `${file}// main.js, for a page with <canvas ${canvas}></canvas>\nimport { start } from './people.js';\n\nstart(document.querySelector('canvas'));`;
}
