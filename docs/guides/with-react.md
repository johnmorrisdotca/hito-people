---
title: With React
section: how-to
order: 4
description: A component with typed props, safe to render on a server.
---

`@johnmorrisdotca/hito-people/react` has the component [HitoPeople](api:HitoPeopleProps).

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

The props are the choices of the element, with `noButton` for `no-button`. Any other prop, such as `className`, `style` or `id`, goes to the element.

## On a server

The component renders an empty `<hito-people>` on the server and loads the element in the browser, so Next.js and others need no special case. In the app router, put `"use client"` at the top of the file that uses it.

## React three fiber

Make the people in an effect, add their `group` with `<primitive object={people.group} />`, and call `update` in `useFrame`.
