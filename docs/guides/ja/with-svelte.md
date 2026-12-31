---
title: Svelteで使う
section: how-to
order: 6
description: コンポーネントの中にタグを書きます。SvelteでもSvelteKitでも使えます。
---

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

```js no-check
import { mount } from "svelte";
import People from "./People.svelte";

mount(People, { target: document.getElementById("app") });
```

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Hito People with Svelte</title>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="./main.js"></script>
  </body>
</html>
```

Svelteでは、タグのための設定はいりません。`onMount` はブラウザーだけで動くので、SvelteKitでも同じコンポーネントを使えます。

自分のボタンで止めたり動かしたりするには、`bind:this` でタグを受け取り、`pause()` と `play()` を呼びます。画面の中のボタンは `no-button` で消せます。
