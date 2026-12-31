# Hito People 人

Moving 3D people for [three.js](https://threejs.org/): swimmers, snorkellers, visitors and crowds. No files to host, and nothing to set up.

three.js で使える、動く3Dの人たちです。泳ぐ人、シュノーケリングをする人、来館者、群衆がいます。ファイルの配置や設定は必要ありません。

```ts
import { createCrowd, createPerson, createVisitors } from "@johnmorrisdotca/hito-people";

const swimmer = await createPerson({ pose: "snorkel", outfit: "wetsuit", gear: true, seed: 7 });
scene.add(swimmer.root);

const visitors = await createVisitors({
  count: 12,
  outfit: "silhouette",
  areas: [[[-6, 0], [6, 0], [6, 5], [-6, 5]]], // the floor, in metres
  glass: [[[-6, -0.3], [6, -0.3]]], // what there is to look at
  doors: [[-6, 4], [6, 4]],
});
scene.add(visitors.group);

// for every picture, with the time in seconds
swimmer.update(time);
visitors.update(time);
```

Everything left to chance follows `seed`, so the same number gives the same people on every screen.

`seed` が同じなら、どの画面でも同じ人たちが同じように動きます。

The figure is made from MakeHuman's CC0 base mesh; see [NOTICE.md](NOTICE.md). The code is MIT.

人の形は MakeHuman の CC0 のベースメッシュから作っています（[NOTICE.md](NOTICE.md)）。コードは MIT ライセンスです。
