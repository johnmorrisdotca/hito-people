---
title: 宇宙人とロボット
section: how-to
order: 13
description: 守り手（宇宙人）とロボットを場面に置く方法。
---

読み込み元が別なので、人だけのページでは読み込まれません。

<picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/johnmorrisdotca/hito-people/main/docs/images/keepers-desk-dark.webp"><img src="https://raw.githubusercontent.com/johnmorrisdotca/hito-people/main/docs/images/keepers-desk-light.webp" alt="Three tall aliens with large dark eyes and long robes" width="640"></picture>

守り手は、別の海の底から来ました。家ごとに色が違います。

<picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/johnmorrisdotca/hito-people/main/docs/images/robots-desk-dark.webp"><img src="https://raw.githubusercontent.com/johnmorrisdotca/hito-people/main/docs/images/robots-desk-light.webp" alt="Three white robots on three legs, one with a blue ball, a polisher and an arm on the ceiling" width="640"></picture>

ヘロンは三本脚のロボットです。物を運び、通りかかるものを目で追います。

```js
import { createKeepers } from "@johnmorrisdotca/hito-people/aliens";
import { createRobots } from "@johnmorrisdotca/hito-people/robots";

const fish = { x: 0, y: 1.6, z: 2 }; // what they look at
const keepers = await createKeepers({ count: 3, seed: 4, look: fish });
const robots = createRobots({ herons: [{ at: [2, 0, 0], turn: 0.4, does: "carry" }], look: fish });
keepers.update(0, 1 / 60);
robots.update(0, 1 / 60);
```
