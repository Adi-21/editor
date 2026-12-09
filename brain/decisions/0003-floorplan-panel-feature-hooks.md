---
id: 0003
title: The 2D floor plan panel is a thin component over ordered feature hooks
status: accepted
date: 2026-12-10
deciders: @adi-21
---

## Context
`FloorplanPanel` (the 2D editor) was one 8,643-line file, and the component alone was 4,770 lines. Almost every Phase 1 item edits it, so several people working on 2D at once would conflict on every change (F-09).

## Decision
- **Pure helpers, types, constants and SVG layers** live in `packages/editor/src/components/editor/floorplan/`, one module per topic (`geometry`, `walls`, `guides`, `grid`, `layers/*.tsx`…).
- **Component logic** lives in feature hooks in `floorplan/panel/use-*.ts`. `FloorplanPanel` (`floorplan-panel.tsx`) only calls them, then renders the JSX.
- **Hooks run in a fixed order**, top to bottom in `FloorplanPanel`. A hook may only use values from hooks called *before* it. Its input type is `Pick<UseFloorplanXResult, …>` of those hooks, never hand-written.
- **New 2D feature:** add a new hook file and call it at the right point in `FloorplanPanel`, rather than growing an existing hook.
- **Dependency arrays:** list setters and refs that arrive as hook parameters. Biome can't tell they're stable once they're parameters, and listing them never causes a re-run.

## Why (and the alternatives we rejected)
- **One React context holding all panel state** → rejected. Every consumer would re-render on every change, and the panel re-renders on each pointer move (G13, the 60 fps budget).
- **Regroup the code by feature first, then split** → rejected for now. The original code is ordered by hook kind (refs, then state, then effects…). Reordering changes the order effects run in, which can't be proven safe mechanically, so the split kept the order and cut at safe boundaries. Regrouping can happen feature by feature later, with tests.
- **Hand-picked props or types for each hook** → rejected. 22 hooks have about 500 inputs between them, and derived types can't drift.

## Consequences
- Most 2D changes now touch one hook file of 60–580 lines instead of the 8.6k-line panel.
- Hook boundaries follow the old code order, so some hooks mix concerns (`use-scene-entries` covers site and guides as well as walls). Split them further when someone works in that area.
- Adding a value that a later hook needs means returning it from its hook. The `Pick<>` type of the consumer then picks it up.
