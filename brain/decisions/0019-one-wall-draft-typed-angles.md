---
id: 0019
title: One wall draft shared by 2D and 3D; typed angles are measured from the wall before
status: accepted
date: 2026-12-21
deciders: @adi-21
---

## Context
The 2D plan and the 3D wall tool each kept their own draft and each created walls. P1-B01 adds chaining and typed values, which would have doubled that logic again.

## Decision
- **One draft.** `useWallDraft` (`packages/editor/src/store/use-wall-draft.ts`) holds the run. Views send it pointer moves and clicks and draw what it holds; only `commitWallDraft` creates walls. The geometry is pure, in `tools/wall/wall-draft-geometry.ts`.
- **Angles** are the angle between the new wall and the one before it (0–180°), as the 3D label already showed. 90 is always a square corner; the pointer picks the side. The first wall is measured from the horizontal of the plan, or from the wall it starts on.
- **Typed values are exact.** They beat the pointer, the grid and wall snapping. `createWallOnCurrentLevel` joins only walls the point is already on (1 mm).
- **A run ends** when a wall closes a room (the room count goes up, so partitions count too), on double-click, Esc or Finish.

## Alternatives
- Absolute angles, as in AutoCAD: precise, but a designer has to work out 270° for a left turn.
- Keep two drafts and sync them with grid events: this is what drew every wall twice in split view.

## Consequences
- P1-B02 adds thickness and alignment to this draft and its bar; P1-A02 adds guides in `resolveWallDraftEnd`.
- The slab and fence tools still keep two drafts: [split-view-draws-slabs-and-fences-twice](../issues/split-view-draws-slabs-and-fences-twice.md).
