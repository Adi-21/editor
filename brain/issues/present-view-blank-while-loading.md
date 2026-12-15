---
title: The share link shows a blank white page for 13–20 seconds
status: open
area: present, performance, ux
roadmap: P1-L01 (proposed in PR #8)
reported: 2026-12-16 by @adityacubicles45
solved:
---

## Symptom
`/scene/<id>/present` — the page a buyer receives — renders no scene and no
loading state while it boots. Measured by screenshot, cold cache, dev build:

| Viewport | Time to anything in the canvas |
|---|---|
| Desktop 800×600 | ~13s |
| Mobile 375×812 | ~20s |

Until then the visitor sees a white page with the title chip and a bottom bar.
No skeleton, no progress, no background, no brand moment.

## Half fixed
The **blank page** is gone; the **wait** is not.

`present-view.tsx` now renders an arrival frame — Beeaver, the scene name,
"Preparing your walkthrough…" and an indeterminate sweep — as the page's
server-rendered first paint, and fades it out four rendered frames after the
canvas comes alive (or after 8s, if no frame ever arrives because WebGL is
unavailable). Four frames rather than one: the wall system builds its geometry
over the following frames, and a buyer shouldn't watch the room assemble
itself.

So nobody stares at white any more. The scene still takes as long as it took to
appear, and that half is P1-L01 / DOT-197.

## Root cause
Of the remaining wait — not separated into its parts. Candidates, in the order
worth checking:

- The WebGPU viewer, Three.js and the node registry are all on the critical
  path before the first frame; nothing is streamed or deferred.
- `[viewer/post-processing] Building pipeline` logs four times on a single
  load, twice at each of two sizes — the pipeline is rebuilt on resize.
- Dev build with `react-scan` attached, so production is faster, but the blank
  frame is a design problem at any speed.

## Tried (and failed)
- Nothing on the load time itself yet.

## Solution
Partial, as above. What's left is the load time: P1-L01 wants first meaningful
paint under 2s on a mid-range phone, which probably needs the viewer split so a
lightweight first view paints before the full pipeline arrives.

Measure before optimising, and measure a production build — the 13–20s figures
in this file are a dev build with `react-scan` attached.

## Prevent it next time
Measure it: a Playwright trace of `/present` that fails if the canvas has
nothing in it after N seconds, run on a throttled profile.
