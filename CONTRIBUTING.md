# Contributing

Thank you for helping. Bug reports, ideas and pull requests are welcome in the [issues](https://github.com/johnmorrisdotca/hito-people/issues).

## The rules

- **Everything is made in code.** No photographs, textures, garments or models from elsewhere. The one shape that is not our own is the CC0 body in `data/mesh.json`.
- **Nobody real is shown,** and nothing carries a maker's logo.
- **The same seed gives the same people.** No clock and no `Math.random` in `src`; a test holds it.
- **Visitors think thirty times a second** and are drawn between two of those moments, so they do the same on a slow and a fast screen.
- **Feet stay where they are put down.** A walking pose is worked out from the feet up; see `placeLeg` in `src/limbs.ts`.
- **A figure is one unit tall** inside the package, with its feet at 0, facing +z. `.L` is its own left, towards +x.
- **The scene's light comes from outside.** Every new material goes through `shade`, with a key of its own.
- **People read English and Japanese.** Poses, clothes, strokes and every word of the demo have both.
- **Ports.** This package uses 9675 to 9699: a view for looking at one thing on 9675, the browser tests on 9676. Stop a server by its process id, never by name.
- **Needs Node 22.18 or later** to work on it. The TypeScript uses only syntax that can be erased, `import type` for types and `.ts` on relative imports.

## Where things are

| | |
|---|---|
| `src/rig.ts`, `src/body.ts` | the bones, and the shape that hangs on them |
| `src/looks.ts`, `src/cloth.ts`, `src/head.ts`, `src/shell.ts`, `src/gear.ts` | clothes, hair and faces, how a garment is cut from the body, and masks, fins and phones |
| `src/poses.ts`, `src/gestures.ts`, `src/limbs.ts` | what a figure does |
| `src/person.ts`, `src/crowd.ts` | one figure, and many who share their looks |
| `src/bystanders.ts`, `src/sitters.ts` | what those in a crowd do while they stand about, sit or lean |
| `src/uniforms.ts` | the designs of the uniforms, and the colours of the jobs |
| `src/aliens`, `src/robots` | beings with imports of their own, so that they can move into packages of their own later: they may use `src/random.ts` and nothing else from outside their folder |
| `src/visitors.ts`, `src/visitor.ts`, `src/behave.ts`, `src/feet.ts`, `src/floor.ts`, `src/figure.ts` | visitors: where they go, who they are, what they do, how they step, the floor, and how they are drawn |
| `src/diver/` | the scuba diver |
| `src/names.ts` | every list of choices, with its names in English and Japanese; no three.js in it |
| `src/element.ts`, `src/stage.ts`, `src/scenes.ts`, `src/props.ts` | the tag `<hito-people>`, its window, what it can show, and the benches and railings |
| `src/attrs.ts`, `src/embed.ts`, `src/react.ts` | the tag's attributes, the code to copy, and the React component |
| `demo/` | the page: `catalogue.ts` has the people to choose, `code.ts` the code beside them, `words.ts` the words, `cards/` the pictures |
| `docs/guides/`, `docs/guides/ja/` | the guides, one language per file; `docs/site.json` names the site |
| `examples/` | one small project for each way to use it; the guides show the same files word for word |
| `tools/` | the view for looking at one thing; it is not published |

To look at one thing at a time, run `pnpm dev`, open `http://127.0.0.1:9675/` and use `hito`, `scene`, `camera` and `draw()` in the console.

## Commands

```sh
pnpm dev            # one figure to look at, on http://127.0.0.1:9675/
pnpm site           # the page and the docs, into site/
pnpm check          # lint, file lengths, types, the packed package, tests with coverage, every example in the docs, the family list, wording
pnpm test:demo      # the page in a real browser: use, accessibility, and that it never freezes a machine
pnpm test:usage     # every project in examples/, built and opened in a browser
pnpm test:freeze    # only the part of test:demo that counts frames and memory
pnpm check:standard # the family's must-have list
pnpm cards [ids]    # take the pictures of the cards again
pnpm pictures       # take the README's pictures and the thumbnail again
pnpm verify         # check and test:demo
pnpm body           # write src/body.data.ts again
```

`CHROMIUM=/path/to/chromium pnpm test:demo` uses a browser that is already installed. Coverage floors are in `vitest.config.ts` and only rise.

## Commits and pull requests

[Conventional Commits](https://www.conventionalcommits.org/), subjects up to 50 characters. One change per pull request, with a line in `CHANGELOG.md` under **Unreleased**, in English and Japanese.
