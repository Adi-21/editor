---
title: In the 2D plan, build tools ignore clicks inside an existing room; doors and windows can't be placed
status: solved
area: 2d-canvas
roadmap: P1-C01 (one-tap door or window); P1-B (walls)
reported: 2026-12-18 by @rinkysiwach
solved: 2026-12-18 by @rinkysiwach
---

## Symptom
In the 2D plan, with the wall tool on, a wall that starts on empty canvas draws, but one that starts inside an existing room does nothing (4 walls before, 4 after). With the door or window tool on, tapping a wall places nothing; in 3D the same tap works. Same on `main` (b6b0a9b) and on the F-03 branch stack.

## Root cause
Two separate causes, each confirmed by changing it alone in a running build:
1. `floorplan-registry-layer.tsx`: every drawn node (room floor slab, wall, zone…) is wrapped in a `<g>` whose `onPointerDown` selects it and whose `onClick` stops propagation, in every mode. Once walls close a room, its auto slab sits under the pointer, so clicks never reach the plan's placement handlers (`use-background-clicks.ts`). In the browser, `document.elementFromPoint` at the click point returned `slab_…`.
2. `use-tool-state.ts`: `isRegistryToolBuildActive = mode === 'build' && tool && nodeRegistry.has(tool)` also matched `door` and `window` (they're registered kinds). That turns on `isFloorplanGridInteractionActive`, and `handlePointerMove` takes the grid branch and returns before the opening branch, so `wall:enter` / `wall:move` are never emitted and the door tool never makes its draft. Logged state at hover time: `isOpeningPlacementActive: true`, `isFloorplanGridInteractionActive: true`.

The line in (2) dates from Pascal upstream (`713ef500`, 2026-05-15); it moved into `use-tool-state.ts` in `517726cc` (F-09).

## Tried (and failed)
- Fixing (2) alone → the door preview appears on hover, but the tap still lands on the slab (or on the door preview itself) and nothing is saved.

## Solution
- Branch `fix-2d-build-clicks`. In build mode the node `<g>` no longer selects or stops the click, so the event reaches the active tool. Select and delete modes are unchanged.
- `placesOnFloorplanGrid` (`floorplan/panel/grid-placement.ts`) excludes wall-hosted tools (door, window) from grid events.

## Prevent it next time
- e2e: "a wall drawn inside an existing room splits it" fails without the fix and passes with it.
- Unit: `grid-placement.test.ts` (door and window aren't grid tools; shelf still is).
- Door and window placement can't be e2e-tested: their tools live in the 3D canvas, which doesn't start in headless Playwright (no GPU). Checked by hand in Chrome with a GPU: 2 doors (outside wall, new inside wall) and 1 window placed in 2D.
