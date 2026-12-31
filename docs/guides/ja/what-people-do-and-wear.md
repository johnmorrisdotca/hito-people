---
title: 動作と服装
section: how-to
order: 12
description: すべての動作、普段着、制服の名前です。
---

表の名前は、`createPerson` のオプション、群衆のひとりの `look`、タグの属性に書けます。指定しなかったものは自動で決まります。

```js
import { createPerson } from "@johnmorrisdotca/hito-people";

const gardener = await createPerson({ pose: "phone", outfit: "uniform", uniform: "garden", job: "gardener", seed: 3 });
gardener.update(1);
```

## 動作

| `pose` | 内容 |
| --- | --- |
| `stand` | 立つ |
| `watch` | 眺める |
| `point` | 指をさす |
| `phone` | スマホで撮る |
| `cheer` | 盛り上がる |
| `touch` | 壁に触れる |
| `walk` | 歩く |
| `palm` | 手のひらに載せる |
| `wrist` | 腕時計を見る |
| `lean` | 手すりにもたれる |
| `sit` | 座る |
| `recline` | 席でくつろぐ |
| `ride` | 車の座席に座る |
| `lie` | 寝椅子に寝そべる |
| `swim` | 泳ぐ |
| `snorkel` | シュノーケリング |
| `tread` | 立ち泳ぎ |

## 普段着

| `clothes` | 内容 |
| --- | --- |
| `tshirt` | Tシャツ |
| `striped` | ボーダーシャツ |
| `polo` | ポロシャツ |
| `shirt` | 襟付きシャツ |
| `sweater` | セーター |
| `hoodie` | パーカー |
| `jacket` | ジャケット |
| `blazer` | ブレザー |
| `coat` | コート |
| `vest` | ダウンベスト |
| `dress` | ワンピース |
| `skirt` | スカート |
| `dungarees` | オーバーオール |

## 制服

独自のデザインです。`job`（`pilot`、`engineer`、`gardener`、`medic`、`host`）ごとに差し色が変わります。

| `uniform` | 内容 |
| --- | --- |
| `garden` | 作務衣風の上着 |
| `thunder` | 稲妻の上着 |
| `harbour` | 青海波の上衣 |
| `officer` | 船の士官（白服） |
| `deck` | 甲板員 |
