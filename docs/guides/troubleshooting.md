---
title: Troubleshooting
section: troubleshooting
order: 10
description: People who stand still, a dark picture, an empty tag, a slow phone.
---

## The people do not move

Call `update` for every picture, with the time in seconds. `requestAnimationFrame` and `setAnimationLoop` give milliseconds, so divide by 1000.

`createPerson` holds its pose and only breathes and sways. For somebody who lives, add them to a crowd or use `createVisitors`.

The element stands still while it is out of view, while it is paused, and for people who asked their system for less motion. They can press Play.

## The people are dark

The figures bring no light. Add a sky light and a sun to your scene, as in [Getting started](getting-started.md#in-your-own-scene).

## The tag stays empty

Import `@johnmorrisdotca/hito-people/element` in code that runs in the browser. The element tells you what went wrong with the event `hito-error`; the reason is in `detail.error`. Without WebGL it says so in words.

## "Failed to resolve module specifier three"

The browser does not know where three.js is. Use the import map from [From a CDN](from-a-cdn.md), or a bundler.

## It is slow on a phone

- Use `near` for a few people only, and `looks` to share fewer different ones in a [crowd](api:CrowdOptions).
- Set the pixel ratio of your renderer to 2 at most.
- Give the crowd a smaller number, and let fewer lights throw shadows.

## Somebody is missing at the edge of the picture

People stay inside `areas`. If a door or a window is outside it, let the outline reach nearer to it.
