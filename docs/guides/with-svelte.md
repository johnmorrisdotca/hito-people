---
title: With Svelte
section: how-to
order: 6
description: The tag in a component, for Svelte and SvelteKit.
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

Svelte needs no setting for the tag. `onMount` runs in the browser only, so the same component is fine in SvelteKit.

To stop and start the people from your own button, bind the element with `bind:this` and call `pause()` and `play()`. Add `no-button` to leave out the button in the picture.
