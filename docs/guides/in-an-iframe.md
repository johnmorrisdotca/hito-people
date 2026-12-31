---
title: In an iframe
section: how-to
order: 8
description: For a page where you may only paste HTML.
---

The published demo has a page with nothing on it but the people. Choose what it shows in the address.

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

The words after `?` are the attributes of the element, plus `lang`. [optionsToParams](api:optionsToParams) writes them for you, and [embedCode](api:embedCode) writes the whole iframe.

```js
import { embedCode } from "@johnmorrisdotca/hito-people/embed";

console.log(embedCode({ scene: "belt", seed: 4 }, "iframe", { size: 320 }));
```

Give each iframe a `title` that says what is in the picture. A screen reader says it aloud.
