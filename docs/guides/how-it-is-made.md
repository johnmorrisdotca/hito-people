---
title: How the people are made
section: explanation
order: 9
description: One body, clothes drawn in code, and people who live by themselves.
---

## The body

Everybody starts from one body, the base mesh of MakeHuman, which its makers gave to the public domain (CC0). It is stored in the package as numbers and loaded once. The twenty joints and the way the skin hangs on them were measured and made for this package.

Height, weight, build and age then change that one body. A child is not a small adult: the head is larger, the limbs are shorter and the face is rounder.

## Clothes, hair and faces

Clothes are made from the body itself, moved outward and cut where a sleeve or a hem ends, so they bend with it. Hair, beards, glasses, masks and fins are drawn in code. There are no pictures in the package.

People close by have eyes that turn, lids that blink and a mouth that moves when they talk.

## Two levels of detail

A figure with `near` has a face and fingers and is meant for a few people close to the camera. The lighter one is for everybody else. A crowd shares a few looks and one material, so that a hundred people cost little more than their bones.

## How they live

Each person decides what to do next: look at something, turn to the person beside them, point for a moment, shift their weight, walk on. A raised arm comes down after a few seconds. In a hall, families keep together and walk round pillars and each other.

Chance decides all of it, and `seed` sets the chance. Two screens with the same seed and the same time show the same people doing the same.

```js
import { createPerson } from "@johnmorrisdotca/hito-people";

const [one, two] = [await createPerson({ seed: 8 }), await createPerson({ seed: 8 })];
one.update(2);
two.update(2);
console.log(one.bones.head.quaternion.equals(two.bones.head.quaternion));
```

## Aliens and robots

The Keepers and the robots have imports of their own, and use nothing of the people. A page that shows only them does not load the body.

`NOTICE.md` names every source and its licence.
