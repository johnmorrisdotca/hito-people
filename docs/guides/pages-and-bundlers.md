---
title: With Vite, webpack, Node and TypeScript
section: how-to
order: 3
description: The same import in each of them, with a small page that runs.
---

The package is made of ES modules. It has no settings of its own, and no loader is needed.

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

`scare()` makes everybody in a crowd step back with their arms up.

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

The figure is a module that is loaded on its own when it is first needed, so webpack writes a few files. Upload all of them.

## Node

The lists of names need no browser. This prints every pose in English and Japanese:

```js
import { POSE_NAMES, POSES } from "@johnmorrisdotca/hito-people";

for (const pose of POSES) console.log(pose, "·", POSE_NAMES[pose][0], "·", POSE_NAMES[pose][1]);
```

The figures can be made in Node too. Only drawing them needs a browser.

## TypeScript

Every option has a type, and a word that is not on a list is an error.

```ts
import { createPerson, type Outfit, type Person, POSES } from "@johnmorrisdotca/hito-people";

const outfits: readonly Outfit[] = ["everyday", "uniform"];
const people: Person[] = await Promise.all(outfits.map((outfit, seed) => createPerson({ outfit, seed: seed + 1, pose: POSES[0] })));
for (const person of people) person.update(1);
console.log(people.map((person) => person.height));
```

Install `@types/three` as well: three.js has no types of its own.

## Under another name

```sh
npm install people@npm:@johnmorrisdotca/hito-people three
```

```ts no-check
import { createVisitors } from "people";
```

## Methods and events of the tag

The element has `play()`, `pause()`, `scare()`, `drive()`, `resetView()` and `picture()`, and sends `hito-ready`, `hito-play`, `hito-pause` and `hito-error`.
