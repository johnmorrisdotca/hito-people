---
title: Vueで使う
section: how-to
order: 5
description: タグの設定を1つ加え、コンポーネントが表示されたら読み込みます。
---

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

```js no-check
import { createApp } from "vue";
import People from "./People.vue";

createApp(People).mount("#app");
```

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Hito People with Vue</title>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="./main.js"></script>
  </body>
</html>
```

このタグがVueのコンポーネントではないことを、設定で伝えます。

```js no-check
import vue from "@vitejs/plugin-vue";

export default { plugins: [vue({ template: { compilerOptions: { isCustomElement: (tag) => tag.startsWith("hito-") } } })] };
```

Nuxtでは、`nuxt.config.ts` の `vue.compilerOptions.isCustomElement` に同じ設定を書きます。
