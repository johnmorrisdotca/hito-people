import { HitoPeople } from "@johnmorrisdotca/hito-people/react";

export function People() {
  return <HitoPeople scene="person" pose="cheer" seed={5} style={{ maxWidth: 480 }} />;
}
