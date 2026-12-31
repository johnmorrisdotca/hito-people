---
title: What people do and wear
section: how-to
order: 12
description: Every pose, everyday clothes and uniforms, with their names.
---

A name from these tables goes into the options of `createPerson`, into `look` for somebody in a crowd, or into an attribute of the tag. What you leave out is left to chance.

```js
import { createPerson } from "@johnmorrisdotca/hito-people";

const gardener = await createPerson({ pose: "phone", outfit: "uniform", uniform: "garden", job: "gardener", seed: 3 });
gardener.update(1);
```

## What they do

| `pose` | What it is |
| --- | --- |
| `stand` | Standing |
| `watch` | Watching |
| `point` | Pointing |
| `phone` | Filming with a phone |
| `cheer` | Cheering |
| `touch` | Touching a wall |
| `walk` | Walking |
| `palm` | Holding something out |
| `wrist` | Looking at a watch |
| `lean` | Leaning on a railing |
| `sit` | Sitting |
| `recline` | Leaning back in a seat |
| `ride` | Sitting in a car |
| `lie` | Lying on a lounger |
| `swim` | Swimming |
| `snorkel` | Snorkelling |
| `tread` | Treading water |

## Everyday clothes

| `clothes` | What it is |
| --- | --- |
| `tshirt` | T-shirt |
| `striped` | Striped shirt |
| `polo` | Polo shirt |
| `shirt` | Shirt with a collar |
| `sweater` | Sweater |
| `hoodie` | Hoodie |
| `jacket` | Open jacket |
| `blazer` | Blazer |
| `coat` | Coat |
| `vest` | Padded vest |
| `dress` | Dress |
| `skirt` | Top and skirt |
| `dungarees` | Dungarees |

## Uniforms

They are our own design. Each `job` has its own second colour: `pilot`, `engineer`, `gardener`, `medic` or `host`.

| `uniform` | What it is |
| --- | --- |
| `garden` | Wrapped jacket |
| `thunder` | Jacket with a bolt |
| `harbour` | Tunic with waves |
| `officer` | Ship's officer in white |
| `deck` | Deck crew |
