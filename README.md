<h1 align="center">Hito People <sub>人</sub></h1>

<p align="center"><strong>Moving 3D people for three.js: visitors, crowds, swimmers and scuba divers.</strong><br>
They stroll, stop, look, point, film, talk and walk on. No files to host, and nothing to set up.</p>

<p align="center" lang="ja"><strong>three.jsで動く3Dの人たち。来館者、群衆、泳ぐ人、スキューバダイバー。</strong><br>
歩いて、立ち止まり、眺め、指をさし、撮影し、話して、また歩きます。ファイルの配置も設定も不要です。</p>

<p align="center"><a href="https://johnmorrisdotca.github.io/hito-people/"><strong>Open the demo →</strong></a> · <a href="https://johnmorrisdotca.github.io/hito-people/?lang=ja"><strong>デモを開く →</strong></a></p>

<p align="center"><img alt="Nine visitors in a hall: some walk, some stand and look, and a child holds a grown-up's hand." src="docs/images/visitors.jpg" width="820"></p>

## One minute / 1分で試す

```sh
npm install @johnmorrisdotca/hito-people three
```

```js
import { createVisitors } from '@johnmorrisdotca/hito-people';

const visitors = await createVisitors({
  count: 12,
  areas: [[[-6, 0], [6, 0], [6, 5], [-6, 5]]], // the floor, in metres
  glass: [[[-6, -0.3], [6, -0.3]]], // what there is to look at
  doors: [[-6.5, 4], [6.5, 4]],
});
scene.add(visitors.group);

// for every picture, with the time in seconds
visitors.update(time);
```

A whole page is in [examples/vite](examples/vite). Another way to start: open the [demo](https://johnmorrisdotca.github.io/hito-people/), choose a scene and copy the code for React, Vue, Svelte, Angular or an iframe.

ページ全体の例は [examples/vite](examples/vite) にあります。[デモ](https://johnmorrisdotca.github.io/hito-people/?lang=ja)で場面を選び、React、Vue、Svelte、Angular、iframe用のコードをコピーすることもできます。

Everything left to chance follows `seed`: the same number gives the same people, doing the same, on every screen. Call `dispose()` when you are done.

`seed` が同じなら、どの画面でも同じ人たちが同じように動きます。使い終わったら `dispose()` を呼びます。

## Visitors / 来館者

`createVisitors` fills a floor with people alone, in pairs and as families.

`createVisitors` は、ひとり、ふたり連れ、家族連れの人たちをフロアに置きます。

| Option | Meaning | 意味 |
| --- | --- | --- |
| `count` | how many people | 人数 |
| `areas` | outlines of the floor, in metres | フロアの輪郭（メートル） |
| `glass` | lines that people look at | 人が眺める窓の線 |
| `doors` | where they come in and leave; without doors everybody stays | 出入口。なければ全員がとどまる |
| `avoid` | round things to walk around | よけて通る丸い物 |
| `walkways` | moving walkways, with their speed | 動く歩道とその速さ |
| `outfit` | `everyday`, or `silhouette` for dark halls | 服装。暗い館内には `silhouette` |
| `near` | every detail, for people close to the camera | カメラに近い人向けの細かい形 |
| `unit` | your scene's units in a metre | シーンでの1メートルの長さ |
| `place` | bends the floor: gets metres, gives a place in your scene | 曲がったフロア用の座標変換 |
| `facing` | the direction people rest in, instead of facing the glass | 窓ではなく、この向きで立つ |

**A belt that never ends,** as in a walk-through tunnel: `round` is its length, and `ahead` the share of people who stroll on along the left while the others stand on the right. Your `place` adds the belt's own movement.

**水中トンネルのような終わりのない動く歩道：** `round` が長さ、`ahead` が左側を歩く人の割合です。残りの人は右側に立ちます。歩道自体の動きは `place` で加えます。

`visitors.people` tells where everybody is, so that a camera can step round them, and `hidden` leaves somebody out of the picture.

`visitors.people` で全員の位置がわかります。`hidden` を使うと、その人を描かないようにできます。

## A crowd / 群衆

```js
import { createCrowd } from '@johnmorrisdotca/hito-people';

const crowd = await createCrowd({ seed: 3 });
crowd.add({ x: 0, z: 0, pose: 'cheer' });
crowd.add({ x: 1, z: 0, pose: 'phone', near: true });
crowd.add({ x: -4, z: 2, pose: 'walk', to: [4, 2] });
scene.add(crowd.group);

crowd.update(time, step);
```

You say where each person is and what they are there for. Nobody keeps a pose: people look round, talk to who is next to them, point, take a photo for a moment, shift their weight and take a few steps, and those who sit move too. Give a crew its clothes with `look: { outfit: 'uniform', uniform: 'garden', job: 'gardener' }`. `crowd.scare({ x, y, z }, metres)` makes those nearby step back with their arms up. `hand` in `add` gets the bone of a hand, for something to hold.

それぞれの位置と主な動作を自分で決めます。同じ姿勢のままの人はいません。周りを見たり、隣の人と話したり、指をさしたり、少し写真を撮ったり、重心を移したり、数歩歩いたりします。座っている人も動きます。乗組員の服装は `look: { outfit: 'uniform', uniform: 'garden', job: 'gardener' }` で指定します。`crowd.scare({ x, y, z }, metres)` を呼ぶと、近くの人が両腕を上げて後ずさりします。`add` の `hand` は手のボーンを受け取るので、物を持たせられます。

## One person / ひとり

```js
import { createPerson } from '@johnmorrisdotca/hito-people';

const swimmer = await createPerson({ pose: 'snorkel', outfit: 'wetsuit', gear: true, seed: 7 });
scene.add(swimmer.root);

swimmer.update(time);
```

- **Poses / ポーズ:** `stand` `watch` `point` `phone` `cheer` `touch` `walk` `palm` `wrist` `lean` `sit` `recline` `lie` `swim` `snorkel` `tread`
- **Clothes / 服装:** `everyday` `shorts` `swimsuit` `wetsuit` `uniform` `silhouette`
- **Uniforms / 制服:** `garden` `thunder` `harbour` `officer` `deck`, with a colour for each job: `pilot` `engineer` `gardener` `medic` `host`
- **Everyday clothes / 普段着:** `clothes`: `tshirt` `striped` `polo` `shirt` `sweater` `hoodie` `jacket` `blazer` `coat` `vest` `dress` `skirt` `dungarees`
- **Looks / 見た目:** `age` (`child` `adult` `elder`), `build` (`man` `woman`), `weight` (-1 to 1.5), `haircut` (`short` `cropped` `parted` `quiff` `curly` `afro` `balding` `bowl` `bob` `long` `wavy` `ponytail` `pigtails` `bun`), `beard` (`none` `stubble` `moustache` `goatee` `full`), `glasses`, `skin`, `hair`, `colour`, `height`. Chance picks what you leave out. / 指定しないものは自動で選ばれます。
- **Faces / 顔:** everybody close by has a face of their own, blinks, smiles, moves their mouth when they talk, and looks at things with their eyes first and their head after. In a crowd, anybody below 1.36 m is a child. / 近くの人はそれぞれ違う顔で、まばたきをし、ほほえみ、話すと口が動きます。まず目、次に頭が動きます。群衆では、身長1.36メートル未満の人は子どもになります。
- **In the water / 水中用:** `gear` adds a mask, snorkel and fins, and `ring` a swim ring. / `gear` はマスク、シュノーケル、フィン、`ring` は浮き輪です。

`POSE_NAMES`, `OUTFIT_NAMES` and `CLOTHES_NAMES` hold their names in English and Japanese.

`POSE_NAMES`、`OUTFIT_NAMES`、`CLOTHES_NAMES` に英語と日本語の名前があります。

## A scuba diver / スキューバダイバー

<p align="center"><img alt="A scuba diver with a red and black suit, a tank and white fins." src="docs/images/diver.jpg" width="620"></p>

```js
import { createDiver } from '@johnmorrisdotca/hito-people';

const diver = await createDiver({ accent: '#b3262c', fins: '#e8ecee', lamp: true });
scene.add(diver.root);

diver.swim(time, { stroke: 'frog' }); // or 'flutter', 'hover'
```

The head points along +x. `diver.mouth` is where bubbles come out. `diver.pose` sets the legs, the breath and the head yourself, for a diver who speeds up, glides and turns.

頭は +x の向きです。`diver.mouth` は泡の出る位置です。`diver.pose` を使うと、足、呼吸、頭の動きを自分で決められます。

## Aliens and robots / 宇宙人とロボット

They have imports of their own and use nothing of the people. Both are drawn in code, stand with their feet at height 0 and look along +z.
人とは別に読み込みます。人の部品は使っていません。どちらもコードだけで描かれ、足もとは高さ0、顔は+zの向きです。

```js
import { createKeepers } from '@johnmorrisdotca/hito-people/aliens';
import { createRobots } from '@johnmorrisdotca/hito-people/robots';

const fish = { x: 0, y: 1.6, z: 2 }; // what they look at; a function that gives a point, or nothing, works too
const keepers = await createKeepers({ count: 3, seed: 4, look: fish });
const robots = createRobots({
  herons: [{ at: [2, 0, 0], turn: 0.4, does: 'carry' }],
  polishers: [{ path: [[-2, 0, 1], [0, 0, 2], [2, 0, 1]], seconds: 30 }],
});
scene.add(keepers.group, robots.group);

// for every picture: seconds since the start, and since the last picture
keepers.update(time, step);
robots.update(time, step);
```

The Keepers glide on the edge of a mantle, blink, and hold a hand out to what comes near; then their skin lights up. The robots are three-legged herons, a glass cleaner, a feeder on a rail (`feed` is called with the place where food falls) and floor polishers. `asleep` adds herons that are switched off, at little cost.

宇宙人のキーパーは、ひだのある裾で滑るように進み、まばたきをし、近づくものに手をさし出すと肌が光ります。ロボットは三本足のサギ、ガラス拭き、レールの上のえさやり係（えさが落ちる場所で `feed` が呼ばれます）、床みがきです。`asleep` を使うと、電源の切れたサギを軽い負荷で並べられます。

## Your own light / 独自の光

Every `create` function takes `shade`, which gets each material before it is used and gives back the one to use. That is how a scene adds water to its swimmers. `about.key` is the same for materials that may share a shader.

どの `create` 関数も `shade` を受け取ります。使う前のマテリアルを受け取り、実際に使うものを返す関数です。水中の光などを加えられます。

```js
const swimmer = await createPerson({ pose: 'swim', shade: (material, { key }) => underWater(material, key) });
```

## Licence / ライセンス

The code is [MIT](LICENSE). The body is made from MakeHuman's CC0 base mesh; see [NOTICE.md](NOTICE.md). Nobody real is shown.

コードは[MIT](LICENSE)です。体の形はMakeHumanのCC0のベースメッシュから作りました（[NOTICE.md](NOTICE.md)）。実在の人物ではありません。
