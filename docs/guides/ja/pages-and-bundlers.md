---
title: Vite、webpack、Node、TypeScriptで使う
section: how-to
order: 3
description: どの環境でも読み込み方は同じです。動く小さなページを載せています。
---

このパッケージはESモジュールです。専用の設定やローダーは必要ありません。

## Vite

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Hito People with Vite</title>
  </head>
  <body>
    <hito-people scene="crowd" style="max-width: 640px"></hito-people>
    <button type="button" id="scare">Scare them</button>
    <script type="module" src="./main.js"></script>
  </body>
</html>
```

```js no-check
import "@johnmorrisdotca/hito-people/element";

const people = document.querySelector("hito-people");
document.getElementById("scare").addEventListener("click", () => people.scare());
```

`scare()` を呼ぶと、群衆の全員が両腕を上げて後ずさりします。

## webpack

```js no-check
import { fileURLToPath } from "node:url";

export default {
  mode: "production",
  entry: "./src/index.js",
  output: { path: fileURLToPath(new URL("./dist", import.meta.url)), filename: "main.js" },
};
```

```js no-check
import "@johnmorrisdotca/hito-people/element";

const people = document.createElement("hito-people");
people.setAttribute("scene", "swimmers");
people.style.maxWidth = "640px";
document.body.append(people);
```

人の形は、最初に必要になったときに別のモジュールとして読み込まれます。そのため webpack はいくつかのファイルを出力します。すべてアップロードしてください。

## Node

名前の一覧はブラウザーがなくても使えます。次のコードは、すべてのポーズを英語と日本語で表示します。

```js
import { POSE_NAMES, POSES } from "@johnmorrisdotca/hito-people";

for (const pose of POSES) console.log(pose, "·", POSE_NAMES[pose][0], "·", POSE_NAMES[pose][1]);
```

人の形も Node で作れます。ブラウザーが必要なのは、描くときだけです。

## TypeScript

すべてのオプションに型があります。一覧にない言葉を書くとエラーになります。

```ts
import { createPerson, type Outfit, type Person, POSES } from "@johnmorrisdotca/hito-people";

const outfits: readonly Outfit[] = ["everyday", "uniform"];
const people: Person[] = await Promise.all(outfits.map((outfit, seed) => createPerson({ outfit, seed: seed + 1, pose: POSES[0] })));
for (const person of people) person.update(1);
console.log(people.map((person) => person.height));
```

`@types/three` もインストールしてください。three.js には型が付いていません。

## 別の名前で使う

```sh
npm install people@npm:@johnmorrisdotca/hito-people three
```

```ts no-check
import { createVisitors } from "people";
```

## タグのメソッドとイベント

メソッドは `play()`、`pause()`、`scare()`、`drive()`、`resetView()`、`picture()`、イベントは `hito-ready`、`hito-play`、`hito-pause`、`hito-error` です。
