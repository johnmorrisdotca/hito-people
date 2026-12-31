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
