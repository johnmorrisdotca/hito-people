---
title: Aliens and robots
section: how-to
order: 13
description: The Keepers, the Waders and the robots, and how to put them in a scene.
---

They come from entries of their own, so a page with people only does not load them.

<picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/johnmorrisdotca/hito-people/main/docs/images/keepers-desk-dark.webp"><img src="https://raw.githubusercontent.com/johnmorrisdotca/hito-people/main/docs/images/keepers-desk-light.webp" alt="Three tall aliens with large dark eyes and long robes" width="640"></picture>

The Keepers come from the floor of another sea. Each family has its own colours.

The Waders are small amphibious people. They squat where the water comes to their ankles, and one with the choice `swim` and a `path` swims a round. The path lies at the height of the water. [See the Waders](https://johnmorrisdotca.github.io/hito-people/waders/).

<picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/johnmorrisdotca/hito-people/main/docs/images/robots-desk-dark.webp"><img src="https://raw.githubusercontent.com/johnmorrisdotca/hito-people/main/docs/images/robots-desk-light.webp" alt="Three white robots on three legs, one with a blue ball, a polisher and an arm on the ceiling" width="640"></picture>

The Herons are robots on three legs, which carry things and look at what goes by.

The attendants are robots in the shape of a person. They stand by, show the way with a hand, or walk a round. [See the attendants](https://johnmorrisdotca.github.io/hito-people/attendants/).

```js
import { createKeepers, createWaders } from "@johnmorrisdotca/hito-people/aliens";
import { createAttendants, createRobots } from "@johnmorrisdotca/hito-people/robots";

const fish = { x: 0, y: 1.6, z: 2 }; // what they look at
const keepers = await createKeepers({ count: 3, seed: 4, look: fish });
const waders = await createWaders({ count: 2, seed: 3, look: fish });
const robots = createRobots({ herons: [{ at: [2, 0, 0], turn: 0.4, does: "carry" }], look: fish });
const attendants = await createAttendants({ count: 2, look: fish });
for (const group of [keepers, waders, robots, attendants]) group.update(0, 1 / 60);
```
