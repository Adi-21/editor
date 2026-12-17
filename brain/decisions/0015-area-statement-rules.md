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
- No "per unit" split yet: there is no unit grouping in the scene. One floor = one unit for now.
- Still owed: confirm every rule with practising designers in India and the UAE.
