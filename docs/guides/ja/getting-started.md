---
title: はじめかた
section: tutorial
order: 1
description: 動く人たちをページに置き、次に自分のthree.jsのシーンに加えます。
---

Hito People は、動く人たちを描きます。来館者、群衆、乗組員、泳ぐ人、ダイバーがいます。人の形はパッケージに入っているので、ファイルを置く必要はありません。

```sh
npm install @johnmorrisdotca/hito-people three
```

ほかに必要なものは three.js だけです。

## ページに置く

いちばん短い方法は `<hito-people>` タグです。一度読み込めば、ページのどこでも使えます。

```js no-check
import "@johnmorrisdotca/hito-people/element";
```

```html
<hito-people scene="visitors" seed="14"></hito-people>
```

人のいる窓が、停止ボタンといっしょに表示されます。描くのは、画面に見えている間だけです。`scene` には [SCENES](api:SCENES) のどれかを指定します。`seed` が同じなら、いつも同じ人たちになります。

## 自分のシーンに加える

次のページは、10×5メートルの床を描きます。9人の来館者が歩き、片側の窓を眺めます。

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

`areas` は人が歩ける場所、`glass` は眺めるもので、どちらもメートル単位です。`group` をシーンに加え、毎フレーム、秒単位の時刻を渡して `update` を呼びます。

## だれが何をするかを決める

[createCrowd](api:createCrowd) では、ひとりずつ自分で置けます。

```js
import { createCrowd } from "@johnmorrisdotca/hito-people";

const crowd = await createCrowd({ seed: 3 });
crowd.add({ x: 0, z: 0, pose: "cheer", near: true });
crowd.add({ x: 1, z: 0, pose: "phone", height: 1.2 });
crowd.add({ x: -4, z: 2, pose: "walk", to: [4, 2] });
crowd.update(0, 1 / 60);
console.log(crowd.group.children.length);
```

`near` を付けた人は、顔や指まで細かく描かれます。身長1.36メートル未満の人は子どもです。

同じ姿勢のままの人はいません。ポーズは、その人がいちばんよくする動作です。ほかに周りを見たり、隣の人と話したり、数歩歩いたりもします。

## 使い終わったら

作ったものの `dispose()` を呼びます。グラフィックスカードのメモリーが空きます。
