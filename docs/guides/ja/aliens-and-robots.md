---
title: 宇宙人とロボット
section: how-to
order: 13
description: 守り手と浅瀬の民（宇宙人）、ロボットを場面に置く方法。
---

読み込み元が別なので、人だけのページでは読み込まれません。

<picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/johnmorrisdotca/hito-people/main/docs/images/keepers-desk-dark.webp"><img src="https://raw.githubusercontent.com/johnmorrisdotca/hito-people/main/docs/images/keepers-desk-light.webp" alt="Three tall aliens with large dark eyes and long robes" width="640"></picture>

守り手は、別の海の底から来ました。家ごとに色が違います。

浅瀬の民は、小さな水陸両生の宇宙人です。足首まで水につかる所にしゃがみます。`swim`と`path`を指定すると、泳いで回ります。`path`は水面の高さに置きます。[浅瀬の民を見る](https://johnmorrisdotca.github.io/hito-people/waders/?lang=ja)。

<picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/johnmorrisdotca/hito-people/main/docs/images/robots-desk-dark.webp"><img src="https://raw.githubusercontent.com/johnmorrisdotca/hito-people/main/docs/images/robots-desk-light.webp" alt="Three white robots on three legs, one with a blue ball, a polisher and an arm on the ceiling" width="640"></picture>

ヘロンは三本脚のロボットです。物を運び、通りかかるものを目で追います。

案内ロボットは人の形をしています。そばに立ち、手で案内し、歩いて見回ります。[案内ロボットを見る](https://johnmorrisdotca.github.io/hito-people/attendants/?lang=ja)。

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
