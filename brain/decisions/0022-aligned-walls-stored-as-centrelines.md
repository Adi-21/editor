---
id: 0022
title: Aligned walls are stored as centrelines; the draft keeps the lines drawn
status: accepted
date: 2026-12-24
deciders: @adi-21
---

## Context
P1-B02 adds wall alignment: the line a designer draws can be the wall's centre, its inner face (room side) or its outer face. Everything downstream (mitering, room detection, openings, the area statement, 3D) reads `WallNode.start`/`end` as the centreline. P1-B01 commits each wall of a run as soon as its corner is placed, before the next wall's direction is known.

## Decision
- `WallNode` keeps meaning centreline; no schema change. Alignment is a drawing setting in `useWallDraft`, not saved on the wall.
- The draft stores the lines drawn (`points`) plus, per wall of the run, its id and its offset toward the room (`offsets`). Snapping, angle references and closing work on the lines drawn (`getWallDraftWalls` stands the run's walls in as those lines).
- On each commit, `getRunCentreline` (`components/tools/wall/wall-alignment.ts`) recomputes the run's centreline corners: neighbouring walls meet where their centrelines cross (so mixed thicknesses still join), and a run end on another wall slides along that wall. Earlier walls of the run are moved in the same `applyNodeChanges` write as the new wall, so one undo takes back one corner.
- The room side comes from the run's shape (signed area); before the first turn it's assumed to be the side a typed run turns to (clockwise on screen). If the run turns the other way, its earlier walls move across.
- Thickness presets come from `RegionPack.walls` (G5); new walls always get a `thickness`. Walls without one still render at `DEFAULT_WALL_THICKNESS`.

## Why (and the alternatives we rejected)
- Store the face line and an alignment on the wall → rejected: every reader of `start`/`end` would need to learn it, and saved scenes would need a migration (G3).
- Offset each wall on its own → rejected: adjacent offset walls don't meet at the corner, so rooms don't close.
- Side fixed by drawing direction (draw clockwise, as Revit does) → rejected: drawing a room the other way would silently put inner-face walls inside the room.
- Create the whole run only when it ends → rejected: P1-B01 shows each wall as it's placed and detects rooms per corner.

## Consequences
- Centre alignment (the default) leaves P1-B01's behaviour exactly as it was: no offsets, no updates.
- P1-A02 (guides) should snap in drawn-line space too, via the same `getWallDraftWalls`.
- A run that starts on an existing wall and later flips side re-joins that wall at the new point; the old split point stays as a collinear joint.
- Known limits: a run end on another wall's corner whose centreline can't be reached stays square, which can leave a small gap; very sharp corners (mitre over 10× the offset) fall back to a square end.
