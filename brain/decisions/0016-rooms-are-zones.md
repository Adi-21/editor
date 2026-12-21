---
id: 0016
title: A room is a zone; closed walls make one and keep it in step
status: accepted
date: 2026-12-18
deciders: @rinkysiwach
---

## Context
P1-D01. Closed walls already made an auto floor slab ("Room 1 Slab") with its own plan label, while room types (P1-D02), size labels (P1-D03) and the area statement (P1-D04) work on zones. Two "room" concepts meant wall-drawn rooms had no type and didn't count in the area statement.

## Decision
- A room is a zone. Space detection now also keeps one `autoFromWalls` zone per room the walls close (`planAutoZonesForLevel`, next to auto slabs and ceilings in `packages/core/src/lib/space-detection.ts`). The slab stays the floor.
- Auto rooms are measured to the inside faces of their walls (each edge pulled in by half its wall's thickness), so room areas are net of walls.
- An auto room keeps its id, name, type and colour while its walls move; only `polygon` is updated. It goes when the walls stop closing it.
- No auto room is made where a hand-drawn zone already covers that room.
- A slab's plan label is hidden when a zone covers its centre, so each room is labelled once.
- Auto rooms are named `Room N`; picking a room type renames them like a default `Zone N`.
- Chosen by @rinkysiwach on 2026-12-18 over "make the slab the room".

## Why (and the alternatives we rejected)
- Slabs as rooms → rejected: slabs are floors (elevation, holes, materials); room type and area rules would sit on the wrong node, and hand-drawn zones would stay a second room concept.
- One matcher for slabs and zones: the slab matching was pulled out into `matchAutoPolygons` and is shared (behaviour pinned by a test).

## Consequences
- Old scenes gain `Room N` zones for their closed rooms the first time they load.
- Editing an auto room's outline by hand is overwritten the next time its walls change (same as auto slabs).
