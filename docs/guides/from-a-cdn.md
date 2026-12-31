---
title: From a CDN
section: how-to
order: 2
description: A whole page with moving people, with nothing to install and nothing to build.
---

Save this as a file and open it in a browser.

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

The first script says where three.js is, and the second loads the element. Keep both addresses of three.js at the same version.

`@0` in the address follows every new version that starts with 0. Name a whole version, such as `@0.1.0`, if the picture must not change.

The attributes are in [ATTRIBUTES](api:ATTRIBUTES). The [demo](https://johnmorrisdotca.github.io/hito-people/) writes the tag for whatever you choose there.
