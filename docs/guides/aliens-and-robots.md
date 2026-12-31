---
title: Aliens and robots
section: how-to
order: 13
description: The Keepers and the robots, and how to put them in a scene.
---

They come from entries of their own, so a page with people only does not load them.

<picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/johnmorrisdotca/hito-people/main/docs/images/keepers-desk-dark.webp"><img src="https://raw.githubusercontent.com/johnmorrisdotca/hito-people/main/docs/images/keepers-desk-light.webp" alt="Three tall aliens with large dark eyes and long robes" width="640"></picture>

The Keepers come from the floor of another sea. Each family has its own colours.

<picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/johnmorrisdotca/hito-people/main/docs/images/robots-desk-dark.webp"><img src="https://raw.githubusercontent.com/johnmorrisdotca/hito-people/main/docs/images/robots-desk-light.webp" alt="Three white robots on three legs, one with a blue ball, a polisher and an arm on the ceiling" width="640"></picture>

The Herons are robots on three legs, which carry things and look at what goes by.

```js
import { createKeepers } from "@johnmorrisdotca/hito-people/aliens";
import { createRobots } from "@johnmorrisdotca/hito-people/robots";

const fish = { x: 0, y: 1.6, z: 2 }; // what they look at
const keepers = await createKeepers({ count: 3, seed: 4, look: fish });
const robots = createRobots({ herons: [{ at: [2, 0, 0], turn: 0.4, does: "carry" }], look: fish });
keepers.update(0, 1 / 60);
robots.update(0, 1 / 60);
```
