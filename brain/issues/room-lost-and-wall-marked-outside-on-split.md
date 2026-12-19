---
title: Splitting a room loses its name/type and can leave an inside wall marked "outside"
status: solved
area: 2d-canvas, space-detection
roadmap: P1-D01, P1-C01, P1-D04
reported: 2026-12-18 by @rinkysiwach (post-merge QA)
solved: 2026-12-18 by @rinkysiwach
---

## Symptom
Splitting a named room with a new wall: both halves come out as new `Room N` zones (the name and type are lost; slabs are renamed too). On the same plan, a door on the wall between a master bedroom and a toilet got the main-door size (1.07 m instead of 0.76 m), and carpet area read 385 sq ft against a hand check of ~390.6 (one partition missing).

## Root cause
`createWallOnCurrentLevel` (`packages/editor/src/components/tools/wall/wall-drafting.ts`) makes up to five separate store writes: create the halves of the wall it lands on, delete the old wall, the same for the other end, then create the new wall. Space detection runs after each write. Replaying those writes through detection:
- step 1 (old wall + overlapping halves): the room vanishes, so its zone is deleted;
- the partition next to it is labelled `exterior` on one side.

Separately, `resolveWallSurfaceSides` (`packages/core/src/lib/space-detection.ts`) keeps a wall's old labels when both sides are inside rooms, so the stale `exterior` stays. That gives the wrong door preset and leaves the wall out of carpet area.

## Solution
- `deferSpaceDetection(edit)` in core: detection waits until the whole edit is done, then runs once. The wall tool's `createWallOnCurrentLevel` uses it.
- `resolveWallSurfaceSides`: a wall with a room on both sides is `interior/interior` (this also repairs scenes saved with a stale label).

## Prevent it next time
- core `space-detection-sync.test.ts`: the five-step split against the real store; fails without the deferral (`Room 2, Room 3, Room 4`, no "Hall / Living").
- core: stale-label test for `resolveWallSurfaceSides`.
- e2e: "splitting a named room keeps its name on one half"; fails without the fix (3 new rooms).
- Other multi-write edits (e.g. moving walls) may need `deferSpaceDetection` too. Not audited yet.
