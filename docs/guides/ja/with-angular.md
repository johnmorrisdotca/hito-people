---
title: Angularで使う
section: how-to
order: 7
description: テンプレートにタグを書いた、スタンドアロンコンポーネントです。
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

`CUSTOM_ELEMENTS_SCHEMA` を指定すると、Angularが知らないタグをテンプレートで使えます。表示する内容は属性で決めるので、`[attr.scene]` のように書きます。

`ngOnInit` の中で読み込むのは、サーバーでの描画に含めないためです。
