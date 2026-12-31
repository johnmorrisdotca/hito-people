import "@angular/compiler";
import { provideZonelessChangeDetection } from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";
import { PeopleComponent } from "./people.component";

void bootstrapApplication(PeopleComponent, { providers: [provideZonelessChangeDetection()] });
