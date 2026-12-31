---
title: Getting started
section: tutorial
order: 1
description: Put moving people on a page, then into a three.js scene of your own.
---

Hito People draws people who move: visitors, crowds, crews, swimmers and divers. The figure is part of the package, so there are no files to host.

```sh
npm install @johnmorrisdotca/hito-people three
```

three.js is the one thing it needs beside itself.

## On a page

The element `<hito-people>` is the shortest way. Import it once, and the tag works anywhere in the page.

```js no-check
import "@johnmorrisdotca/hito-people/element";
```

```html
<hito-people scene="visitors" seed="14"></hito-people>
```

It shows a window with people in it, with a Pause button. It draws only while it can be seen. `scene` is one of [SCENES](api:SCENES), and the same `seed` always gives the same people.

## In your own scene

This page draws a floor of 10 by 5 metres, with nine visitors who stroll about it and look out of a window on one side.

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Hito People in a three.js scene</title>
  </head>
  <body>
    <canvas id="scene" width="640" height="400"></canvas>
    <script type="module" src="./main.js"></script>
  </body>
</html>
```

```js no-check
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
```

`areas` is where people may walk and `glass` is what they look at, both in metres. Add `group` to your scene and call `update` for every picture, with the time in seconds.

## Say who does what

[createCrowd](api:createCrowd) lets you place each person yourself.

```js
import { createCrowd } from "@johnmorrisdotca/hito-people";

const crowd = await createCrowd({ seed: 3 });
crowd.add({ x: 0, z: 0, pose: "cheer", near: true });
crowd.add({ x: 1, z: 0, pose: "phone", height: 1.2 });
crowd.add({ x: -4, z: 2, pose: "walk", to: [4, 2] });
crowd.update(0, 1 / 60);
console.log(crowd.group.children.length);
```

`near` draws somebody with every detail, face and fingers included. Anybody below 1.36 m is a child.

Nobody keeps a pose. A pose says what somebody does most often: they also look round, talk to who is next to them and take a few steps.

## When you are done

Call `dispose()` on what you made. It frees the memory on the graphics card.
