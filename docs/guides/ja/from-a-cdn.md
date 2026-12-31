---
title: CDNから使う
section: how-to
order: 2
description: インストールもビルドもせずに、動く人たちをページに表示します。
---

次の内容をファイルに保存し、ブラウザーで開きます。

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Hito People from a CDN</title>
    <script type="importmap">
      { "imports": { "three": "https://cdn.jsdelivr.net/npm/three@0.186.1/build/three.module.js", "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.186.1/examples/jsm/" } }
    </script>
    <script type="module" src="https://cdn.jsdelivr.net/npm/@johnmorrisdotca/hito-people@0/dist/element.js"></script>
  </head>
  <body>
    <hito-people scene="visitors" seed="14" style="max-width: 640px"></hito-people>
  </body>
</html>
```

最初のスクリプトは three.js の場所を示し、次のスクリプトがタグを読み込みます。three.js の2つのアドレスは、同じバージョンにそろえてください。

アドレスの `@0` は、0で始まる新しいバージョンに自動で切り替わります。表示が変わっては困るときは、`@0.1.0` のようにバージョンをすべて書いてください。

使える属性は [ATTRIBUTES](api:ATTRIBUTES) にあります。[デモ](https://johnmorrisdotca.github.io/hito-people/?lang=ja)で場面を選ぶと、タグのコードが表示されます。
