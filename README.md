<p align="center"><a href="https://johnmorrisdotca.github.io/hito-people/"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/johnmorrisdotca/hito-people/main/docs/images/thumbnail-dark.png"><img src="https://raw.githubusercontent.com/johnmorrisdotca/hito-people/main/docs/images/thumbnail.png" alt="Nine people in a row who walk, talk and point, one of them a child" width="1200"></picture></a></p>

# Hito People <sub>人</sub> — moving 3D people for three.js

**Moving 3D people for three.js: visitors, crowds, crews, swimmers and scuba divers. / three.jsで動く3Dの人たち。来館者、群衆、乗組員、泳ぐ人、スキューバダイバーがいます。**

People who live by themselves: they stroll, stop, look, point, film, talk and walk on. Fill a hall with visitors, place a crowd one by one, dress a crew in uniform, or send a diver under water. Children, adults and old people each have a face of their own. There are aliens and robots too. The figure is part of the package, so there are no files to host; `three` is the only thing it needs.

自分で動く人たちです。歩き、立ち止まり、眺め、指をさし、撮影し、話して、また歩き出します。来館者で館内をにぎやかにしたり、群衆をひとりずつ置いたり、乗組員に制服を着せたり、ダイバーを水中に送り出したりできます。子ども、大人、高齢者には、それぞれ違う顔があります。宇宙人とロボットもいます。人の形はパッケージに入っているので、ファイルを置く必要はありません。必要なものは `three` だけです。

[![CI](https://github.com/johnmorrisdotca/hito-people/actions/workflows/ci.yml/badge.svg)](https://github.com/johnmorrisdotca/hito-people/actions/workflows/ci.yml)
[![licence](https://img.shields.io/badge/licence-MIT-2f5d4a)](LICENSE)
![dependencies](https://img.shields.io/badge/dependencies-0-2f5d4a)
![TypeScript](https://img.shields.io/badge/TypeScript-types%20included-2f5d4a)

[Play the demo →](https://johnmorrisdotca.github.io/hito-people/) · [Documentation](https://johnmorrisdotca.github.io/hito-people/docs/) · [Getting started](docs/guides/getting-started.md) · [API reference](https://johnmorrisdotca.github.io/hito-people/api.html)

<p align="center">
<picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/johnmorrisdotca/hito-people/main/docs/images/hero-desk-dark.webp"><img src="https://raw.githubusercontent.com/johnmorrisdotca/hito-people/main/docs/images/hero-desk-light.webp" alt="The demo on a desk: visitors in a hall in 3D, with a search, six groups and cards to choose people beside them" width="640"></picture>
<em>On a desk: choose people, turn them, or copy the code.</em>
</p>
<p align="center">
<picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/johnmorrisdotca/hito-people/main/docs/images/crowd-desk-dark.webp"><img src="https://raw.githubusercontent.com/johnmorrisdotca/hito-people/main/docs/images/crowd-desk-light.webp" alt="A crowd close up: people of different ages in everyday clothes, two with their arms up" width="640"></picture>
<em>A crowd: each one moves by themselves, and no arm stays up for long.</em>
</p>
<p align="center">
<picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/johnmorrisdotca/hito-people/main/docs/images/hero-phone-dark.webp"><img src="https://raw.githubusercontent.com/johnmorrisdotca/hito-people/main/docs/images/hero-phone-light.webp" alt="The demo on a phone: the six groups, then the people in 3D" width="260"></picture>
<em>On a phone, the same page fits the width.</em>
</p>

## In 30 seconds / 30秒で始める

```sh
npm install @johnmorrisdotca/hito-people three
```

```js
import { createCrowd } from "@johnmorrisdotca/hito-people";

const crowd = await createCrowd({ seed: 3 });
crowd.add({ x: 0, z: 0, pose: "cheer" });
crowd.add({ x: 1, z: 0, pose: "phone" });
// scene.add(crowd.group), and for every picture, in seconds since the start and since the last one:
crowd.update(0, 1 / 60);
```

In a page, without a build:

ビルドなしで、ページに直接置くこともできます。

```html
<script type="importmap">
  { "imports": { "three": "https://cdn.jsdelivr.net/npm/three@0.186.1/build/three.module.js", "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.186.1/examples/jsm/" } }
</script>
<script type="module" src="https://cdn.jsdelivr.net/npm/@johnmorrisdotca/hito-people@0/dist/element.js"></script>

<hito-people scene="visitors" seed="14" style="max-width: 640px"></hito-people>
```

## Who it is for / こんな人に

- **three.js scenes** — a hall, a street or a deck with nobody on it looks empty. / **three.js で作る人**：人のいない館内や街や甲板は、がらんとして見えます。
- **Architects and exhibition makers** — people in metres show how large a room is. / **建築や展示をつくる人**：メートル単位の人がいると、部屋の大きさがわかります。
- **Games** — crowds that share one material and a few looks. / **ゲームを作る人**：ひとつのマテリアルといくつかの見た目を共有する群衆です。
- **Any web page** — one tag shows moving people, with no 3D code of your own. / **ウェブページを作る人**：タグひとつで、3Dのコードを書かずに動く人を表示できます。

## Features / できること

- [Visitors](#visitors-in-a-hall--館内の来館者) who walk about a floor alone, in pairs and as families, and keep out of each other's way. / ひとり、ふたり連れ、家族連れでフロアを歩き、互いによけ合う来館者。
- [Crowds](#in-30-seconds--30秒で始める) you place one by one, down to who sits, leans or films. / 座る人、もたれる人、撮影する人まで、ひとりずつ置ける群衆。
- Children with children's faces and limbs, and old people with grey hair and lines. / 子どもらしい顔と体つきの子ども、白髪としわのある高齢者。
- Thirteen kinds of everyday clothes, and [uniforms](#a-crew-in-uniform--制服の乗組員) of our own design. / 13種類の普段着と、独自デザインの制服。
- Swimmers, snorkellers and a [scuba diver](#a-scuba-diver--スキューバダイバー) with tank, hoses and lamp. / 泳ぐ人、シュノーケリングをする人、タンクとホースとライトを持つスキューバダイバー。
- The same `seed` shows the same people doing the same on every screen. / `seed` が同じなら、どの画面でも同じ人たちが同じ動きをします。
- A tag for any page, a React component, and code to copy for Vue, Svelte, Angular and iframes. / どのページでも使えるタグ、Reactのコンポーネント、Vue、Svelte、Angular、iframe用のコード。

### What's in it / 入っているもの

What people do (`pose`) / 動作（`pose`）:

| `pose` | English | 日本語 |
| --- | --- | --- |
| `stand` | Standing | 立つ |
| `watch` | Watching | 眺める |
| `point` | Pointing | 指をさす |
| `phone` | Filming with a phone | スマホで撮る |
| `cheer` | Cheering | 盛り上がる |
| `touch` | Touching a wall | 壁に触れる |
| `walk` | Walking | 歩く |
| `palm` | Holding something out | 手のひらに載せる |
| `wrist` | Looking at a watch | 腕時計を見る |
| `lean` | Leaning on a railing | 手すりにもたれる |
| `sit` | Sitting | 座る |
| `recline` | Leaning back in a seat | 席でくつろぐ |
| `ride` | Sitting in a car | 車の座席に座る |
| `lie` | Lying on a lounger | 寝椅子に寝そべる |
| `swim` | Swimming | 泳ぐ |
| `snorkel` | Snorkelling | シュノーケリング |
| `tread` | Treading water | 立ち泳ぎ |

What they wear on an ordinary day (`clothes`) / 普段着（`clothes`）:

| `clothes` | English | 日本語 |
| --- | --- | --- |
| `tshirt` | T-shirt | Tシャツ |
| `striped` | Striped shirt | ボーダーシャツ |
| `polo` | Polo shirt | ポロシャツ |
| `shirt` | Shirt with a collar | 襟付きシャツ |
| `sweater` | Sweater | セーター |
| `hoodie` | Hoodie | パーカー |
| `jacket` | Open jacket | ジャケット |
| `blazer` | Blazer | ブレザー |
| `coat` | Coat | コート |
| `vest` | Padded vest | ダウンベスト |
| `dress` | Dress | ワンピース |
| `skirt` | Top and skirt | スカート |
| `dungarees` | Dungarees | オーバーオール |

Uniforms (`uniform`), with a second colour for each `job`: `pilot` `engineer` `gardener` `medic` `host` / 制服（`uniform`）。`job` ごとに差し色が変わります。

| `uniform` | English | 日本語 |
| --- | --- | --- |
| `garden` | Wrapped jacket | 作務衣風の上着 |
| `thunder` | Jacket with a bolt | 稲妻の上着 |
| `harbour` | Tunic with waves | 青海波の上衣 |
| `officer` | Ship's officer in white | 船の士官（白服） |
| `deck` | Deck crew | 甲板員 |

Ages (`age`) are `child` `adult` `elder`, outfits (`outfit`) `everyday` `shorts` `swimsuit` `wetsuit` `uniform` `silhouette`. There are 14 haircuts and 4 beards. What you leave out is left to chance.

年齢（`age`）は `child` `adult` `elder`、服装の種類（`outfit`）は `everyday` `shorts` `swimsuit` `wetsuit` `uniform` `silhouette` です。髪型は14種類、ひげは4種類あります。指定しなかったものは自動で決まります。

<table>
<tr>
<td><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/johnmorrisdotca/hito-people/main/docs/images/child-desk-dark.webp"><img src="https://raw.githubusercontent.com/johnmorrisdotca/hito-people/main/docs/images/child-desk-light.webp" alt="A child with pigtails, a striped shirt and shorts" width="420"></picture><br><em>A child has a child's face, not a small adult's.</em></td>
<td><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/johnmorrisdotca/hito-people/main/docs/images/crew-desk-dark.webp"><img src="https://raw.githubusercontent.com/johnmorrisdotca/hito-people/main/docs/images/crew-desk-light.webp" alt="A gardener of a starship crew in a wrapped jacket with a green sash" width="420"></picture><br><em>A crew's gardener in a wrapped jacket.</em></td>
</tr>
<tr>
<td><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/johnmorrisdotca/hito-people/main/docs/images/diver-desk-dark.webp"><img src="https://raw.githubusercontent.com/johnmorrisdotca/hito-people/main/docs/images/diver-desk-light.webp" alt="A scuba diver in a red and black suit with a white tank and fins" width="420"></picture><br><em>A scuba diver with a frog kick.</em></td>
<td><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/johnmorrisdotca/hito-people/main/docs/images/robots-desk-dark.webp"><img src="https://raw.githubusercontent.com/johnmorrisdotca/hito-people/main/docs/images/robots-desk-light.webp" alt="Three white robots on three legs each, one with a blue ball" width="420"></picture><br><em>Herons, robots on three legs.</em></td>
</tr>
<tr>
<td><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/johnmorrisdotca/hito-people/main/docs/images/keepers-desk-dark.webp"><img src="https://raw.githubusercontent.com/johnmorrisdotca/hito-people/main/docs/images/keepers-desk-light.webp" alt="Three tall aliens with large dark eyes and long robes" width="420"></picture><br><em>The Keepers, from the floor of another sea.</em></td>
<td><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/johnmorrisdotca/hito-people/main/docs/images/embed-desk-dark.webp"><img src="https://raw.githubusercontent.com/johnmorrisdotca/hito-people/main/docs/images/embed-desk-light.webp" alt="The panel that writes the code to put people in your own page, with a preview" width="420"></picture><br><em>Pick people and a size, and copy the code.</em></td>
</tr>
</table>

## Use it in your project / プロジェクトで使う

### Install / インストール

```sh
npm install @johnmorrisdotca/hito-people three
pnpm add @johnmorrisdotca/hito-people three
yarn add @johnmorrisdotca/hito-people three
```

`three` 0.170 or later is a peer dependency. React is needed only for the React component.

`three` 0.170以降が必要です。Reactは、Reactのコンポーネントを使うときだけ必要です。

### Install under another name / 別の名前でインストールする

```sh
npm install people@npm:@johnmorrisdotca/hito-people three
```

```ts no-check
import { createVisitors } from "people";
```

### As a tag / タグとして使う

```html
<hito-people scene="person" pose="walk" age="child" seed="4"></hito-people>
```

```js no-check
import "@johnmorrisdotca/hito-people/element";
```

| Attribute / 属性 | What it does / はたらき |
| --- | --- |
| `scene` | `visitors` `belt` `crowd` `person` `swimmers` `diver` `keepers` `robots` |
| `seed` | Who comes, and what they do / だれが来て何をするか |
| `pose` `outfit` `age` `clothes` `uniform` `job` `height` | For the scene `person` / `person` のとき |
| `paused` | Starts as a still picture / 止まった状態で始める |
| `no-button` | Leaves out the Pause button; your page then needs one / 停止ボタンを消す。代わりのボタンをページに置いてください |
| `background="none"` | Shows your page behind the people / 人の後ろにページが見える |
| `label` | The name a screen reader says / スクリーンリーダーが読む名前 |

The element has `play()`, `pause()`, `scare()`, `drive()`, `resetView()` and `picture()`, and sends `hito-ready`, `hito-play`, `hito-pause` and `hito-error`.

メソッドは `play()`、`pause()`、`scare()`、`drive()`、`resetView()`、`picture()`、イベントは `hito-ready`、`hito-play`、`hito-pause`、`hito-error` です。

### React

```jsx
import { HitoPeople } from "@johnmorrisdotca/hito-people/react";

export function People() {
  return <HitoPeople scene="person" pose="cheer" seed={5} style={{ maxWidth: 480 }} />;
}
```

### Vue

```vue
<script setup>
import { onMounted } from "vue";

defineProps({ scene: { type: String, default: "swimmers" } });

// The element needs a browser: import it once the component is on the page, never while a server renders it.
onMounted(() => import("@johnmorrisdotca/hito-people/element"));
</script>

<template>
  <hito-people :scene="scene" style="max-width: 480px"></hito-people>
</template>
```

Vue needs [one setting](docs/guides/with-vue.md) to know the tag. / Vueでは、タグを使うための[設定](docs/guides/ja/with-vue.md)が1つ必要です。

### Svelte

```svelte
<script>
  import { onMount } from "svelte";

  let { scene = "belt" } = $props();

  // The element needs a browser: onMount never runs on the server.
  onMount(() => {
    void import("@johnmorrisdotca/hito-people/element");
  });
</script>

<hito-people {scene} style="max-width: 480px"></hito-people>
```

### Angular

The [Angular guide](docs/guides/with-angular.md) has a component to copy. / コンポーネントの例は [Angularのガイド](docs/guides/ja/with-angular.md)にあります。

### In an iframe / iframe で使う

```html
<iframe src="https://johnmorrisdotca.github.io/hito-people/embed.html?scene=diver&seed=2" title="A scuba diver"
  width="480" height="360" loading="lazy" style="border: 0"></iframe>
```

The address takes the attributes above, and `lang`.

アドレスには、上の属性と `lang` を指定できます。

## Examples / 使用例

### Visitors in a hall / 館内の来館者

`areas` is the floor, `glass` what people look at and `doors` where they come and go, in metres. `avoid` is for pillars and `walkways` for moving walkways.

`areas` は床、`glass` は眺めるもの、`doors` は出入口で、単位はメートルです。柱は `avoid`、動く歩道は `walkways` で指定します。

```js
import { createVisitors } from "@johnmorrisdotca/hito-people";

const visitors = await createVisitors({
  count: 12,
  areas: [[[-6, 0], [6, 0], [6, 5], [-6, 5]]],
  glass: [[[-6, -0.3], [6, -0.3]]],
  doors: [[-6.5, 4], [6.5, 4]],
  avoid: [{ x: 0, z: 3, r: 0.4 }],
});
visitors.update(0); // seconds
console.log(visitors.people.length);
```

### Dark figures in front of a bright tank / 明るい水槽の前の人影

```js
import { createVisitors } from "@johnmorrisdotca/hito-people";

const visitors = await createVisitors({
  count: 20,
  outfit: "silhouette",
  areas: [[[-9, 0], [9, 0], [9, 4], [-9, 4]]],
  glass: [[[-9, 0], [9, 0]]],
});
visitors.update(0);
```

### One person / ひとり

```js
import { createPerson } from "@johnmorrisdotca/hito-people";

const snorkeller = await createPerson({ pose: "snorkel", outfit: "wetsuit", gear: true, seed: 7 });
snorkeller.update(1.5);
console.log(snorkeller.height);
```

### A crew in uniform / 制服の乗組員

```js
import { createCrowd } from "@johnmorrisdotca/hito-people";

const crew = await createCrowd({ outfit: "uniform" });
for (const [x, job] of ["pilot", "engineer", "medic"].entries())
  crew.add({ x, z: 0, pose: "stand", look: { outfit: "uniform", uniform: "garden", job } });
crew.update(0, 1 / 60);
```

### Give them a fright / びっくりさせる

```js
import { createCrowd } from "@johnmorrisdotca/hito-people";

const crowd = await createCrowd();
crowd.add({ x: 0, z: 1, pose: "watch" });
crowd.scare({ x: 0, y: 1, z: 0 }, 3); // everybody within 3 metres steps back
crowd.update(0.1, 0.1);
```

### A scuba diver / スキューバダイバー

The head points along +x, and bubbles come out at `diver.mouth`.

頭は+xの向きです。泡は `diver.mouth` から出します。

```js
import { createDiver } from "@johnmorrisdotca/hito-people";

const diver = await createDiver({ accent: "#b3262c", fins: "#e8ecee", lamp: true });
diver.swim(2, { stroke: "frog" });
console.log(diver.mouth.x > 0);
```

### Aliens and robots / 宇宙人とロボット

```js
import { createKeepers } from "@johnmorrisdotca/hito-people/aliens";
import { createRobots } from "@johnmorrisdotca/hito-people/robots";

const fish = { x: 0, y: 1.6, z: 2 }; // what they look at
const keepers = await createKeepers({ count: 3, seed: 4, look: fish });
const robots = createRobots({ herons: [{ at: [2, 0, 0], turn: 0.4, does: "carry" }], look: fish });
keepers.update(0, 1 / 60);
robots.update(0, 1 / 60);
```

## API

| Import / 読み込み元 | What is in it / 内容 |
| --- | --- |
| `@johnmorrisdotca/hito-people` | People, crowds, visitors and divers / 人、群衆、来館者、ダイバー |
| `@johnmorrisdotca/hito-people/element` | The tag `<hito-people>` / タグ `<hito-people>` |
| `@johnmorrisdotca/hito-people/react` | The React component / Reactのコンポーネント |
| `@johnmorrisdotca/hito-people/embed` | Code to put on a page, without three.js / ページに置くコード（three.js不要） |
| `@johnmorrisdotca/hito-people/aliens` | The Keepers / 守り手（宇宙人） |
| `@johnmorrisdotca/hito-people/robots` | Robots / ロボット |

| Call / 呼び出し | What it does / はたらき |
| --- | --- |
| `createVisitors(options)` | People who walk about a floor / フロアを歩く人たち |
| `createCrowd(options)`, `crowd.add(someone)` | People you place yourself / 自分で置く人たち |
| `createPerson(options)` | One person who does one thing / ひとつの動作をするひとり |
| `createDiver(options)` | A scuba diver / スキューバダイバー |
| `embedCode(options, kind)` | The code for a page / ページに置くコード |

The [full reference](https://johnmorrisdotca.github.io/hito-people/api.html) has every export. / すべてのエクスポートは [API の一覧](https://johnmorrisdotca.github.io/hito-people/api.html)（英語）にあります。

## Theming / 見た目の調整

`skin`, `hair` and `colour` take any CSS colour, and a diver has `suit`, `accent`, `fins` and `tank`. Every `create` function takes `shade`: it gets each material before it is used and returns the one to use. That is how a scene adds the light of water to its swimmers.

`skin`、`hair`、`colour` には、CSSの色を指定できます。ダイバーには `suit`、`accent`、`fins`、`tank` があります。どの `create` 関数も `shade` を受け取ります。使う前のマテリアルを受け取り、実際に使うものを返す関数です。泳ぐ人に水中の光を加えるときなどに使います。

```js
import { createPerson } from "@johnmorrisdotca/hito-people";

const swimmer = await createPerson({
  pose: "swim",
  outfit: "swimsuit",
  colour: "#1f8a84",
  shade: (material) => {
    material.envMapIntensity = 0.6;
    return material;
  },
});
swimmer.update(0);
```

## Limits / できないこと

- The faces are simple. These are people for a scene, not portraits. / 顔は簡単な作りです。場面のための人たちで、肖像ではありません。
- Hands do not close round things; `hand` in `crowd.add` gives you the bone, and you place the thing. / 手は物を握りません。`crowd.add` の `hand` で手のボーンを受け取り、物は自分で置いてください。
- There are no stairs: people walk on a flat floor, which `place` can bend. / 階段は歩けません。平らな床を歩きます。床は `place` で曲げられます。
- Hair and clothes bend with the body and do not blow in the wind. / 髪と服は体に合わせて曲がりますが、風にはなびきません。
- `createPerson` holds its pose. Somebody who lives is in a crowd or among visitors. / `createPerson` の人は同じポーズのままです。自分で動くのは、群衆と来館者の人たちです。

## Accessibility / アクセシビリティ

The tag is one picture to a screen reader, named by `label` or by its scene, in English or Japanese. It has a Pause button of 44 pixels, turns with the arrow keys, and stands still at first for people who asked their system for less motion. It draws nothing while it is out of view. In the demo, every choice is a button that works from the keyboard, and each tab is checked at a phone's width.

タグは、スクリーンリーダーには1枚の絵として伝わります。名前は `label` か場面の名前で、英語と日本語があります。44ピクセルの停止ボタンが付き、矢印キーで向きを変えられます。視差効果を減らす設定の人には、止まった状態で表示します。画面の外にあるときは描きません。デモの選択肢はすべて、キーボードで操作できるボタンです。どのタブも、スマートフォンの幅で確認しています。

## Browser support / 対応ブラウザー

Any current browser with WebGL 2. Node 22 or later for scripts; the figures can be made there, but not drawn.

WebGL 2 に対応した最近のブラウザーで動きます。スクリプトで使う場合は Node 22 以上が必要です。人の形は Node でも作れますが、描くことはできません。

## Languages / 言語

Every name in the lists comes in English and Japanese (`POSE_NAMES`, `CLOTHES_NAMES` and so on). The tag follows the page's `lang`. The demo and the guides switch between the two; add `?lang=ja` to an address.

一覧の名前には、すべて英語と日本語があります（`POSE_NAMES`、`CLOTHES_NAMES` など）。タグはページの `lang` に従います。デモとガイドは切り替えられます。アドレスに `?lang=ja` を付けると、日本語で表示します。

## Roadmap / 今後の予定

Families that pull each other along, people side by side on a walkway, and more beings. Aliens and robots may move to a package of their own when there are more of them.

家族が手を引いて歩く動き、動く歩道に並んで立つ人、新しい宇宙人やロボットを加える予定です。宇宙人とロボットは、数が増えたら別のパッケージに分けるかもしれません。

## Architecture / 構成

`src/body.ts` loads the figure, `src/looks.ts` dresses it and `src/poses.ts` bends it. `src/person.ts`, `src/crowd.ts` and `src/visitors.ts` make people of it, and `src/diver/` the diver. `src/element.ts` is the tag. `src/aliens/` and `src/robots/` use nothing of the people. `demo/` is the page and `scripts/` builds it. [How the people are made](docs/guides/how-it-is-made.md) says more.

`src/body.ts` が人の形を読み込み、`src/looks.ts` が服を着せ、`src/poses.ts` が体を曲げます。`src/person.ts`、`src/crowd.ts`、`src/visitors.ts` がそれを人として動かし、`src/diver/` がダイバーを作ります。タグは `src/element.ts` です。`src/aliens/` と `src/robots/` は、人の部品を使いません。`demo/` はページで、`scripts/` がそれを作ります。詳しくは[人の作り方](docs/guides/ja/how-it-is-made.md)を見てください。

<a name="the-name"></a>

## The name / 名前

人 (*hito*) is Japanese for a person.

「人」（ひと）は、人間のことです。

## Where it comes from, and where it is used / 由来と使われている場所

The body is the base mesh of [MakeHuman](http://www.makehumancommunity.org/), which its makers gave to the public domain (CC0). The joints, the way the skin moves, the faces of children and old people, the clothes, the hair, the gear and all movement were made for this package. No photograph is in it, and nobody real is shown. [NOTICE.md](NOTICE.md) names every source and its licence.

体の形は [MakeHuman](http://www.makehumancommunity.org/) のベースメッシュで、作者がパブリックドメイン（CC0）で公開しているものです。関節、皮膚の動き、子どもや高齢者の顔、服、髪、道具、そしてすべての動きは、このパッケージのために作りました。写真は入っておらず、実在の人物もいません。出典とライセンスは [NOTICE.md](NOTICE.md)（英語）にあります。

### Used by / 利用例

Nothing public yet. It was made for an aquarium screensaver, whose visitors, swimmers and divers it draws.

公開されたものは、まだありません。水族館のスクリーンセーバーのために作ったもので、その来館者、泳ぐ人、ダイバーを描いています。

### The family / ファミリー

<!-- family:start (made by kazoku-family-readme from @johnmorrisdotca/kazoku-ui/family-template; change that, not this) -->
Hito People is one of a family of small packages, all made for the same site. [See them all](https://johnmorrisdotca.github.io/).
Each is at [github.com/johnmorrisdotca](https://github.com/johnmorrisdotca) or [github.com/spxis](https://github.com/spxis). Each is MIT unless it says otherwise.

Hito People は、同じサイトのために作られた小さなパッケージのファミリーの一つです。すべてのパッケージは[一覧ページ](https://johnmorrisdotca.github.io/)で見られます。どのパッケージも上の2つのアカウントのどちらかにあります。特に書かれていなければ、ライセンスは MIT です。

| Name / 名前 | Description / 説明 | Version | Downloads<br>last month |
| :-- | :-- | :-- | --: |
| **Drawings / 図とイラスト** | | | |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/chizu.webp" width="40" align="middle" alt=""> **[Chizu](https://github.com/johnmorrisdotca/chizu)** 地図 | Maps of the world and its regions<br>世界と各地域の地図 | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/chizu-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/chizu-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/dougu-sports.webp" width="40" align="middle" alt=""> **[Dougu Sports](https://github.com/johnmorrisdotca/dougu-sports)** 道具 | Sports emblems and gear as SVG<br>SVG のスポーツのエンブレムと用具 | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/dougu-sports-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/dougu-sports-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/fuda-cards.webp" width="40" align="middle" alt=""> **[Fuda Cards](https://github.com/johnmorrisdotca/fuda-cards)** 札 | Frames for collectible cards<br>コレクション用のカード枠 | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/fuda-cards-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/fuda-cards-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/fune-ships.webp" width="40" align="middle" alt=""> **[Fune Ships](https://github.com/johnmorrisdotca/fune-ships)** 船 | Real ships in 3D. Not on npm yet.<br>3Dの本物の船。npm ではまだ公開していません。 |  |  |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/hako-devices.webp" width="40" align="middle" alt=""> **[Hako Devices](https://github.com/johnmorrisdotca/hako-devices)** 箱 | Computer, phone and console drawings<br>コンピューター、携帯電話、ゲーム機の図 | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/hako-devices-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/hako-devices-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/hata.webp" width="40" align="middle" alt=""> **[Hata](https://github.com/johnmorrisdotca/hata)** 旗 | Flags as SVG<br>SVG の旗 | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/hata-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/hata-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/hito-people.webp" width="40" align="middle" alt=""> **[Hito People](https://github.com/johnmorrisdotca/hito-people)** 人 | Moving 3D people, crowds, swimmers and divers. Not on npm yet.<br>動く3Dの人、群衆、泳ぐ人、ダイバー。npm ではまだ公開していません。 |  |  |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/ikimono-animals.webp" width="40" align="middle" alt=""> **[Ikimono Animals](https://github.com/johnmorrisdotca/ikimono-animals)** 生き物 | Animals in 3D that move. Not on npm yet.<br>3Dで動く生き物。npm ではまだ公開していません。 |  |  |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/kamon-crests.webp" width="40" align="middle" alt=""> **[Kamon Crests](https://github.com/johnmorrisdotca/kamon-crests)** 家紋 | Japanese family crests as SVG<br>日本の家紋を SVG で | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/kamon-crests-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/kamon-crests-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/koyomi-calendars.webp" width="40" align="middle" alt=""> **[Koyomi Calendars](https://github.com/johnmorrisdotca/koyomi-calendars)** 暦 | Calendar icons and calendars as SVG<br>SVG のカレンダーアイコンと月間カレンダー | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/koyomi-calendars-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/koyomi-calendars-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/kyogijo-stadiums.webp" width="40" align="middle" alt=""> **[Kyogijo Stadiums](https://github.com/johnmorrisdotca/kyogijo-stadiums)** 競技場 | Sports venues drawn to scale<br>縮尺どおりに描いた競技場 | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/kyogijo-stadiums-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/kyogijo-stadiums-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/senshu-jerseys.webp" width="40" align="middle" alt=""> **[Senshu Jerseys](https://github.com/johnmorrisdotca/senshu-jerseys)** 選手 | Sports jerseys and kits as SVG<br>SVG のスポーツ用ジャージとユニフォーム | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/senshu-jerseys-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/senshu-jerseys-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/taisen-brackets.webp" width="40" align="middle" alt=""> **[Taisen Brackets](https://github.com/johnmorrisdotca/taisen-brackets)** 対戦 | Tournament brackets as SVG<br>SVG のトーナメント表 | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/taisen-brackets-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/taisen-brackets-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/tatemono-towers.webp" width="40" align="middle" alt=""> **[Tatemono Towers](https://github.com/johnmorrisdotca/tatemono-towers)** 建物 | Towers and buildings drawn to scale<br>縮尺どおりに描いた塔や建物 | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/tatemono-towers-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/tatemono-towers-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/tsumiki-bricks.webp" width="40" align="middle" alt=""> **[Tsumiki Bricks](https://github.com/johnmorrisdotca/tsumiki-bricks)** 積み木 | Animals, houses and pictures in toy bricks. Not on npm yet.<br>おもちゃのブロックの動物、家、絵。npm ではまだ公開していません。 |  |  |
| **Games / ゲーム** | | | |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/domino.webp" width="40" align="middle" alt=""> **[Domino](https://github.com/johnmorrisdotca/domino)** ドミノ | Dominoes and Mexican Train<br>ドミノとメキシカントレイン | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/domino-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/domino-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/gunjin.webp" width="40" align="middle" alt=""> **[Gunjin](https://github.com/johnmorrisdotca/gunjin)** 軍人 | Hidden-rank strategy games<br>駒の階級を隠して遊ぶ戦略ゲーム | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/gunjin-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/gunjin-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/hitotsu.webp" width="40" align="middle" alt=""> **[Hitotsu](https://github.com/johnmorrisdotca/hitotsu)** 一つ | A coloured-card shedding game<br>色つきのカードを出し切るゲーム | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/hitotsu-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/hitotsu-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/houseki.webp" width="40" align="middle" alt=""> **[Houseki](https://github.com/johnmorrisdotca/houseki)** 宝石 | Gem matching puzzles<br>宝石をそろえるパズル | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/houseki-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/houseki-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/jarajara.webp" width="40" align="middle" alt=""> **[Jarajara](https://github.com/johnmorrisdotca/jarajara)** ジャラジャラ | Mahjong tiles as SVG<br>SVG の麻雀牌 | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/jarajara-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/jarajara-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/jirai.webp" width="40" align="middle" alt=""> **[Jirai](https://github.com/johnmorrisdotca/jirai)** 地雷 | Minesweeper with no guessing<br>当てずっぽうに頼らず解けるマインスイーパー | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/jirai-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/jirai-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/karakuri.webp" width="40" align="middle" alt=""> **[Karakuri](https://github.com/johnmorrisdotca/karakuri)** からくり | Eight hyper-casual puzzles<br>手軽に遊べる8種類のパズル | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/karakuri-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/karakuri-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/kazu.webp" width="40" align="middle" alt=""> **[Kazu](https://github.com/johnmorrisdotca/kazu)** 数 | Sudoku and other number puzzles<br>ナンプレなどの数字パズル | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/kazu-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/kazu-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/korokoro.webp" width="40" align="middle" alt=""> **[Korokoro](https://github.com/johnmorrisdotca/korokoro)** コロコロ | Dice and their odds<br>ダイスと出目の確率 | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/korokoro-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/korokoro-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/kumimoji.webp" width="40" align="middle" alt=""> **[Kumimoji](https://github.com/johnmorrisdotca/kumimoji)** 組み文字 | A fast crossword tile game<br>文字タイルをクロスワードのように並べて速さを競うゲーム | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/kumimoji-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/kumimoji-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/kyuubu.webp" width="40" align="middle" alt=""> **[Kyuubu](https://github.com/johnmorrisdotca/kyuubu)** キューブ | A cube puzzle, 2×2 to 7×7<br>回して遊ぶキューブパズル（2×2〜7×7） | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/kyuubu-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/kyuubu-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/meikyuu.webp" width="40" align="middle" alt=""> **[Meikyuu](https://github.com/johnmorrisdotca/meikyuu)** 迷宮 | Mazes on grids of many shapes<br>さまざまな形のマスで作る迷路 | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/meikyuu-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/meikyuu-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/narabe.webp" width="40" align="middle" alt=""> **[Narabe](https://github.com/johnmorrisdotca/narabe)** 並べ | Abstract board games on one engine<br>一つのエンジンで動くアブストラクトゲーム | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/narabe-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/narabe-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/sugoroku.webp" width="40" align="middle" alt=""> **[Sugoroku](https://github.com/johnmorrisdotca/sugoroku)** 双六 | Backgammon and its variants<br>バックギャモンとその派生ルール | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/sugoroku-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/sugoroku-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/suido.webp" width="40" align="middle" alt=""> **[Suido](https://github.com/johnmorrisdotca/suido)** 水道 | A pipe puzzle<br>パイプをつなぐパズル | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/suido-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/suido-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/tenka.webp" width="40" align="middle" alt=""> **[Tenka](https://github.com/johnmorrisdotca/tenka)** 天下 | A conquest game on a real map<br>実際の地図で遊ぶ征服ゲーム | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/tenka-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/tenka-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/tobiishi.webp" width="40" align="middle" alt=""> **[Tobiishi](https://github.com/johnmorrisdotca/tobiishi)** 飛び石 | Peg solitaire<br>ペグ・ソリティア | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/tobiishi-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/tobiishi-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/toranpu.webp" width="40" align="middle" alt=""> **[Toranpu](https://github.com/johnmorrisdotca/toranpu)** トランプ | Playing cards and solitaire<br>トランプとソリティア | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/toranpu-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/toranpu-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/tsunagi.webp" width="40" align="middle" alt=""> **[Tsunagi](https://github.com/johnmorrisdotca/tsunagi)** 繋ぎ | A connect-the-pairs puzzle<br>線をつなぐ論理パズル | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/tsunagi-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/tsunagi-d.svg) |
| **Look-ups / 辞典・データ** | | | |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/bushu.webp" width="40" align="middle" alt=""> **[Bushu](https://github.com/johnmorrisdotca/bushu)** 部首 | Find a kanji by its parts<br>漢字を部品から探す | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/bushu-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/bushu-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/darekana.webp" width="40" align="middle" alt=""> **[Darekana](https://github.com/johnmorrisdotca/darekana)** 誰かな | Japanese family names looked up<br>日本の名字を調べる | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/darekana-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/darekana-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/jisho.webp" width="40" align="middle" alt=""> **[Jisho](https://github.com/johnmorrisdotca/jisho)** 辞書 | Japanese words and kanji<br>日本語の単語と漢字 | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/jisho-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/jisho-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/kinshu.webp" width="40" align="middle" alt=""> **[Kinshu](https://github.com/johnmorrisdotca/kinshu)** 金種 | Currencies, cash and exchange rates<br>通貨、現金、為替レート | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/kinshu-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/kinshu-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/kotoba.webp" width="40" align="middle" alt=""> **[Kotoba](https://github.com/johnmorrisdotca/kotoba)** 言葉 | Word lists and word-game rules<br>単語リストとことば遊びのルール | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/kotoba-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/kotoba-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/kuni.webp" width="40" align="middle" alt=""> **[Kuni](https://github.com/johnmorrisdotca/kuni)** 国 | Countries and their regions<br>世界の国と行政区画 | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/kuni-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/kuni-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/meigen-sports.webp" width="40" align="middle" alt=""> **[Meigen Sports](https://github.com/johnmorrisdotca/meigen-sports)** 名言 | Sports quotations and history<br>スポーツの名言と歴史 | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/meigen-sports-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/meigen-sports-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/nanori.webp" width="40" align="middle" alt=""> **[Nanori](https://github.com/johnmorrisdotca/nanori)** 名乗り | Japanese names for test data<br>テストデータ用の日本人の名前 | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/nanori-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/nanori-d.svg) |
| **Text tools / テキストツール** | | | |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/address-plus.webp" width="40" align="middle" alt=""> **[Address Plus](https://github.com/johnmorrisdotca/address-plus)** アドレスプラス | Address parsing and formatting<br>住所の解析と整形 | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/address-plus-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/address-plus-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/dokokana.webp" width="40" align="middle" alt=""> **[Dokokana](https://github.com/johnmorrisdotca/dokokana)** どこかな | Japanese name search<br>日本人の名前の検索 | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/dokokana-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/dokokana-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/hikidashi.webp" width="40" align="middle" alt=""> **[Hikidashi](https://github.com/johnmorrisdotca/hikidashi)** 引き出し | Tools for Japanese text<br>日本語の文章に使える小さなツール | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/hikidashi-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/hikidashi-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/kirimoji.webp" width="40" align="middle" alt=""> **[Kirimoji](https://github.com/johnmorrisdotca/kirimoji)** 切り文字 | A Japanese word splitter, with readings<br>日本語の文章の分かち書きと読み | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/kirimoji-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/kirimoji-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/korasiku.webp" width="40" align="middle" alt=""> **[Korasiku](https://github.com/johnmorrisdotca/korasiku)** コラシック | Many terms found in a text at once<br>文章の中の多くの語をまとめて検索 | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/korasiku-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/korasiku-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/ludishtein.webp" width="40" align="middle" alt=""> **[Ludishtein](https://github.com/johnmorrisdotca/ludishtein)** ルーディシュタイン | The closest word in a list<br>いちばん近い単語の検索 | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/ludishtein-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/ludishtein-d.svg) |
| **Developer tools / 開発ツール** | | | |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/rest-in-pieces.webp" width="40" align="middle" alt=""> **[REST in Pieces](https://github.com/spxis/rest-in-pieces)** レスト・イン・ピーシーズ | Seeded test data and REST APIs<br>シード値で再現できるテストデータと REST API | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/rest-in-pieces-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/rest-in-pieces-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/sumilabu-client.webp" width="40" align="middle" alt=""> **[SumiLabu Client](https://github.com/johnmorrisdotca/sumilabu-client)** スミラブ・クライアント | A ticket and telemetry client<br>チケットとテレメトリーのクライアント | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/sumilabu-client-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/sumilabu-client-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/tane.webp" width="40" align="middle" alt=""> **[Tane](https://github.com/johnmorrisdotca/tane)** 種 | Seeded random numbers<br>シード値で再現できる乱数 | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/tane-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/tane-d.svg) |
| **Fonts / フォント** | | | |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/asanova.webp" width="40" align="middle" alt=""> **[Asanova](https://github.com/johnmorrisdotca/asanova)** アサノヴァ | A single-case Latin and kana display font<br>欧文大文字とかなの見出し用書体 | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/asanova-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/asanova-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/dotastra.webp" width="40" align="middle" alt=""> **[Dotastra](https://github.com/johnmorrisdotca/dotastra)** ドタストラ | An alphabet of bars and dots<br>棒と点だけのアルファベットのフォント | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/dotastra-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/dotastra-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/kamon-font.webp" width="40" align="middle" alt=""> **[Kamon Font](https://github.com/johnmorrisdotca/kamon-font)** 家紋フォント | Japanese family crests as a font<br>日本の家紋を収録したフォント | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/kamon-font-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/kamon-font-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/michroma-jp.webp" width="40" align="middle" alt=""> **[Microma JP](https://github.com/johnmorrisdotca/michroma-jp)** ミクロマ | A wide Latin and kana display font<br>横長の欧文・かなの見出し用書体 | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/michroma-jp-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/michroma-jp-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/moji-editor.webp" width="40" align="middle" alt=""> **[Moji Editor](https://github.com/johnmorrisdotca/moji-editor)** 文字エディター | An open-source glyph editor<br>フォントの字形を描くオープンソースのエディター | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/moji-editor-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/moji-editor-d.svg) |
| **Space Program X** | | | |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/chikyu-earth.webp" width="40" align="middle" alt=""> **[Chikyu Earth](https://github.com/johnmorrisdotca/chikyu-earth)** 地球 | A line-drawn globe<br>線画の地球儀 | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/chikyu-earth-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/chikyu-earth-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/hoshi-stars.webp" width="40" align="middle" alt=""> **[Hoshi Stars](https://github.com/johnmorrisdotca/hoshi-stars)** 星 | Stars, constellations and sky maps<br>恒星、星座、星図 | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/hoshi-stars-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/hoshi-stars-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/uchusen-rockets.webp" width="40" align="middle" alt=""> **[Uchusen Rockets](https://github.com/johnmorrisdotca/uchusen-rockets)** 宇宙船 | Rocket drawings and 3D views<br>ロケットの図と3D表示 | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/uchusen-rockets-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/uchusen-rockets-d.svg) |
| <img src="https://johnmorrisdotca.github.io/kazoku-ui/cards/wakusei-planets.webp" width="40" align="middle" alt=""> **[Wakusei Planets](https://github.com/johnmorrisdotca/wakusei-planets)** 惑星 | The Sun, planets and moons<br>太陽、惑星、衛星 | ![version](https://johnmorrisdotca.github.io/kazoku-ui/numbers/wakusei-planets-v.svg) | ![downloads](https://johnmorrisdotca.github.io/kazoku-ui/numbers/wakusei-planets-d.svg) |

**This package is Hito People.** All the demos share one header and footer and link to each other.

**このパッケージは Hito People です。** デモはすべて同じヘッダーとフッターを使っていて、どのデモからもほかのデモに移れます。
<!-- family:end -->

## Development / 開発

```sh
pnpm install
pnpm check
pnpm test:usage
pnpm test:freeze
pnpm site && node scripts/serve.mjs 8526
pnpm pictures
```

`pnpm check` runs lint, types, every example, the tests with their coverage floor, the guides and this README. `pnpm test:usage` builds each project in `examples/` and opens it in a browser. `pnpm test:freeze` checks that nothing is drawn while nothing moves. `pnpm pictures` retakes the pictures above.

`pnpm check` は、lint、型チェック、すべての使用例、テストとカバレッジの下限、ガイド、この README を確かめます。`pnpm test:usage` は、`examples/` の各プロジェクトをビルドしてブラウザーで開きます。`pnpm test:freeze` は、何も動いていないときに描き直されないことを確かめます。`pnpm pictures` は上の画像を撮り直します。

## Contributing / 貢献

Open an issue. A shape from elsewhere needs a licence that lets everybody reuse it, and a line in NOTICE.md; [AGENTS.md](AGENTS.md) and [CONTRIBUTING.md](CONTRIBUTING.md) have the rules.

問題や提案は issue へどうぞ。よそから持ってきた形には、だれでも再利用できるライセンスと、NOTICE.md への記載が必要です。決まりは [AGENTS.md](AGENTS.md) と [CONTRIBUTING.md](CONTRIBUTING.md)（どちらも英語）にあります。

## Changes / 変更履歴

See [CHANGELOG.md](CHANGELOG.md).

[CHANGELOG.md](CHANGELOG.md) を見てください。

## Licence / ライセンス

MIT, code and shapes. See [LICENSE](LICENSE).

コードも形も MIT ライセンスです。[LICENSE](LICENSE) を見てください。
