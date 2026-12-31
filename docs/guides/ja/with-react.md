---
title: Reactで使う
section: how-to
order: 4
description: 型の付いたコンポーネントです。サーバーでの描画にも対応しています。
---

`@johnmorrisdotca/hito-people/react` に、コンポーネント [HitoPeople](api:HitoPeopleProps) があります。

```jsx
import { HitoPeople } from "@johnmorrisdotca/hito-people/react";

export function People() {
  return <HitoPeople scene="person" pose="cheer" seed={5} style={{ maxWidth: 480 }} />;
}
```

```jsx
import { createRoot } from "react-dom/client";
import { People } from "./People.jsx";

createRoot(document.getElementById("app")).render(<People />);
```

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Hito People with React</title>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="./main.jsx"></script>
  </body>
</html>
```

propsはタグの属性と同じです。`no-button` だけは `noButton` と書きます。`className`、`style`、`id` など、ほかのpropsはそのままタグに渡ります。

## サーバーで描画する

サーバーでは空の `<hito-people>` を出力し、ブラウザーで中身を読み込みます。Next.jsなどでも特別な対応はいりません。App Routerでは、使うファイルの先頭に `"use client"` と書いてください。

## React three fiber

エフェクトの中で人を作り、`<primitive object={people.group} />` で `group` を加え、`useFrame` の中で `update` を呼びます。
