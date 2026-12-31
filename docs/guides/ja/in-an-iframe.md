---
title: iframeで使う
section: how-to
order: 8
description: HTMLを貼り付けることしかできないページ向けの方法です。
---

公開しているデモには、人だけを表示するページがあります。何を表示するかは、アドレスで選びます。

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Hito People in an iframe</title>
  </head>
  <body>
    <iframe
      src="https://johnmorrisdotca.github.io/hito-people/embed.html?scene=diver&seed=2&lang=en"
      title="A scuba diver"
      style="width: 100%; max-width: 480px; aspect-ratio: 4 / 3; border: 0"
      loading="lazy"
    ></iframe>
  </body>
</html>
```

`?` の後ろは、タグの属性と `lang` です。[optionsToParams](api:optionsToParams) を使うと、この部分を作れます。[embedCode](api:embedCode) は、iframe全体を作ります。

```js
import { embedCode } from "@johnmorrisdotca/hito-people/embed";

console.log(embedCode({ scene: "belt", seed: 4 }, "iframe", { size: 320 }));
```

iframeには、何が写っているかがわかる `title` を付けてください。スクリーンリーダーがそれを読み上げます。
