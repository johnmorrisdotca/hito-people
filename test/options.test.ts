import { describe, expect, it } from "vitest";
import { attributesFromOptions, EMBED_KINDS, embedCode, type Options, optionsFromAttributes, optionsFromParams, optionsToParams } from "../src/embed.ts";

const everything: Options = {
  scene: "person",
  seed: 7,
  pose: "walk",
  outfit: "uniform",
  age: "elder",
  clothes: "hoodie",
  uniform: "deck",
  job: "host",
  height: 1.7,
  paused: true,
  noButton: true,
  background: "none",
  label: 'A "host" <1>',
};

describe("the choices of the element", () => {
  it("survive as attributes and in an address", () => {
    expect(optionsFromParams(optionsToParams(everything))).toEqual(everything);
    const attributes = attributesFromOptions(everything);
    expect(optionsFromAttributes({ getAttribute: (name) => attributes[name] ?? null })).toEqual(everything);
  });

  it("leave out what no list knows", () => {
    expect(optionsFromParams(new URLSearchParams("scene=moon&pose=fly&seed=no&height=-1&paused=false&label="))).toEqual({});
  });

  it("keep numbers within reason", () => {
    expect(optionsFromParams(new URLSearchParams("seed=3.9&height=9"))).toEqual({ seed: 3, height: 2.2 });
    expect(optionsFromParams(new URLSearchParams("seed=99999999999&height=0.1"))).toEqual({ seed: 2 ** 31, height: 0.8 });
  });

  it("write nothing for what is off", () => {
    expect(attributesFromOptions({ paused: false, noButton: true })).toEqual({ "no-button": "" });
  });
});

describe("the code to copy", () => {
  it("names the package and the size in every way there is", () => {
    for (const kind of EMBED_KINDS) {
      const code = embedCode({ scene: "diver", seed: 2 }, kind, { size: 320 });
      expect(code, kind).toContain("hito-people");
      expect(code, kind).toContain("320");
      expect(code, kind).toContain("diver");
    }
  });

  it("escapes a label", () => {
    const html = embedCode({ label: '"><script>' }, "html");
    expect(html).toContain('label="&quot;&gt;&lt;script&gt;"');
    expect(embedCode({ label: "a & b" }, "iframe", { site: "https://example.com/" })).toContain('title="a &amp; b"');
  });

  it("writes React's own names and types", () => {
    const react = embedCode({ scene: "person", seed: 4, noButton: true, label: "x" }, "react");
    expect(react).toContain('scene="person" seed={4} noButton label="x"');
  });
});
