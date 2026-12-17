---
id: 0015
title: Area statement lines are region data built from five measured parts
status: accepted
date: 2026-12-17
deciders: @rinkysiwach
---

## Context
P1-D04. India (RERA) and the UAE define sale areas differently, and the Phase 1 exit asks for a statement that matches a hand calculation. The ROADMAP names the lines but not the rules.

## Decision
- Each `RegionAreaStatement` says what it adds up: `adds` (from `rooms`, `balconies`, `internal-walls`, `all-walls`, `plot`), `sumOf` other lines, and `loading` (× (1 + the project's loading %)). `computeAreaStatement` (`packages/core/src/lib/regions/area-statement.ts`) never branches on the region (G5).
- Room types say how they count with `area`: unset = an enclosed room, `'balcony'`, or `'open'` (counted nowhere). A zone without a room type counts as a room.
- Walls count as centreline length × thickness, the way a hand calculation does. A wall is internal unless one of its faces is `exterior`. (Space detection leaves a wall between two rooms as `unknown` on both faces, so "both `interior`" never matched a real partition; caught on 2026-12-18 by a test that runs detection on a split room.)
- Rules used (typical, unconfirmed):
  - IN carpet = rooms + internal walls (RERA 2016: net usable area with internal partitions, without external walls or balconies). Built-up = rooms + all walls + balconies. Super built-up = built-up × (1 + loading %).
  - AE suite = rooms + all walls. Balcony = balconies (terraces too). Total = suite + balcony. BUA = suite summed over floors. Plot = site polygon.
- Loading % lives on `SiteNode.areaLoading` (optional). Super built-up shows `—` until someone enters it; there is no default loading.
- Statements are per floor (level) and for the whole building.

## Why (and the alternatives we rejected)
- A switch on the statement id → rejected: a third region would need code.
- A default loading (e.g. 25–35%) → rejected: it varies by project, and a made-up number in a sale document is worse than a blank.
- The mitred wall footprint → rejected for now: it double-counts nothing but doesn't match how people check the number by hand.

## Consequences
- Rooms drawn only as walls (auto slabs) don't count until P1-D01 turns them into zones.
- Per-flat split (added 2026-12-18): a zone marked as a flat (`zoneKind: 'flat'`, "Flat (group of rooms)" in the room-type list) is an outline around one flat. A room belongs to exactly one flat: the outline covering most of it (sampled across the room's area, so an L-shaped room whose centre sits in its notch, or a room under two overlapping outlines, is still counted once and in the right flat). A wall counts in full to a flat when both sides are that flat's rooms, or one side is that flat and the other side has no room (outside); it counts half when the other side is another flat or a common room. Flats add up to the floor when every room is in a flat. Flat outlines are never rooms, never block auto-detected rooms, and stop following walls if they started as a detected room. A flat across floors (duplex): outlines with the same name on different floors add up to one building-level row (names match ignoring case and surrounding spaces); new flats are numbered across the building so floors only combine when someone names them alike on purpose. (Typical rule, unconfirmed.)
- Still owed: confirm every rule with practising designers in India and the UAE.
