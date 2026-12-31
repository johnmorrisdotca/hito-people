import { createPerson, type Outfit, type Person, POSES } from "@johnmorrisdotca/hito-people";

const outfits: readonly Outfit[] = ["everyday", "uniform"];
const people: Person[] = await Promise.all(outfits.map((outfit, seed) => createPerson({ outfit, seed: seed + 1, pose: POSES[0] })));
for (const person of people) person.update(1);
console.log(people.map((person) => person.height));
