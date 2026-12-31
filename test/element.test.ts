import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HitoPeople } from "../src/react.ts";

describe("on a server", () => {
  it("the element's module loads and defines nothing", async () => {
    const { defineHitoPeople, HitoPeople: Element } = await import("../src/element.ts");
    expect(typeof Element).toBe("function");
    expect(defineHitoPeople()).toBeUndefined();
  });

  it("React writes the tag with its attributes", () => {
    expect(renderToStaticMarkup(createElement(HitoPeople, { scene: "person", pose: "cheer", seed: 5, noButton: true, className: "hall" }))).toBe(
      '<hito-people class="hall" scene="person" seed="5" pose="cheer" no-button=""></hito-people>',
    );
  });
});
