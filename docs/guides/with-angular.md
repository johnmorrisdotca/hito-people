---
title: With Angular
section: how-to
order: 7
description: A standalone component with the tag in its template.
---

```ts no-check
import { Component, CUSTOM_ELEMENTS_SCHEMA, Input, type OnInit } from "@angular/core";

@Component({
  selector: "app-people",
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `<hito-people [attr.scene]="scene" style="max-width: 480px"></hito-people>`,
})
export class PeopleComponent implements OnInit {
  @Input() scene = "keepers";

  ngOnInit(): void {
    if (typeof window !== "undefined") void import("@johnmorrisdotca/hito-people/element");
  }
}
```

```ts no-check
import "@angular/compiler";
import { provideZonelessChangeDetection } from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";
import { PeopleComponent } from "./people.component";

void bootstrapApplication(PeopleComponent, { providers: [provideZonelessChangeDetection()] });
```

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Hito People with Angular</title>
  </head>
  <body>
    <app-people></app-people>
    <script type="module" src="./main.js"></script>
  </body>
</html>
```

`CUSTOM_ELEMENTS_SCHEMA` lets the template use a tag that Angular does not know. `[attr.scene]` sets an attribute, which is how the element is told what to show.

The import inside `ngOnInit` keeps the element out of a page that is rendered on a server.
