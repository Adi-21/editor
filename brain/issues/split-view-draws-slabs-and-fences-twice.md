---
title: In split view, slabs and fences drawn on the 2D plan are created twice (walls too, until P1-B01)
status: open  # walls solved in P1-B01; slab and fence remain
area: 2d-canvas, tools
roadmap: P1-B01
reported: 2026-12-21 by @adi-21
---

## Symptom
Split view, 3D running, drawing on the 2D side:
- Slab: one outline gives `Slab 1` and `Slab 2`, identical and stacked.
- Fence: two separate fences give three; the extra one joins them diagonally.
- Wall (before P1-B01): two separate walls gave four.
- Ceiling is fine (1 made).

2D-only view is fine until 3D has been opened once, because the 3D canvas has no size and its tool isn't mounted.

## Root cause
`use-floorplan-background-placement.ts` handles the click with the plan's own draft **and** emits `grid:click`, which the mounted 3D tool also turns into a node. For fences and walls the 3D tool chains and the plan didn't, hence the diagonal.

## Solution
- Walls: both views share `useWallDraft`, and the plan no longer emits grid events for walls ([0019](../decisions/0019-one-wall-draft-typed-angles.md)).
- Slab, fence: not fixed. Same approach: one draft, one place that creates.

## Prevent it next time
A tool that works in both views needs one draft store. CI can't catch this (no GPU, so no 3D tool). On a Mac, Playwright runs 3D with `channel: 'chromium'` and `--enable-gpu --use-angle=metal --enable-unsafe-webgpu`.
