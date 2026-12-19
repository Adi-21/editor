---
id: 0014
title: Region packs are typed data in core; the project region lives on the site node, default IN
status: accepted
date: 2026-12-17
deciders: @rinkysiwach
---

## Context
F-03. India and UAE specifics (units, wall thickness, door sizes, room names, area rules, assets, cultural layer) must live in data, not `if (region === ...)` (ROADMAP G5). Many Phase 1 items (P1-B02, P1-C01, P1-D02, P1-D04, P1-G02, P1-G03, P1-H01) read from it.

## Decision
- `packages/core/src/lib/regions/`: `types.ts` (`RegionPack`), `in.ts`, `ae.ts`, and `index.ts` with `getRegionPack`, `resolveRegionPack`, `listRegionPacks`, `isRegionId`, `REGION_IDS`, `DEFAULT_REGION_ID`.
- Every length is in metres and every area in m² inside the packs (G2). `units` only names the preferred display unit.
- The project-level setting is `SiteNode.region` (`'IN' | 'AE'`, optional, default `'IN'`). Change it with `useScene` `updateNode` on the site (G4); the site panel has a picker for it.
- `DEFAULT_REGION_ID` is `IN`: scenes saved before F-03 carry no region, and were drawn with India defaults (G3, no migration needed).
- Every pack has `verified: false` until practising designers confirm the values.

## Why (and the alternatives we rejected)
- Region on the viewer store → rejected: it must be saved with the scene.
- Region as a new root node type → rejected: needs a schema bump and a migration for one string.
- JSON files per pack → rejected for now: TypeScript gives checked ids and no loader cost; the shape is JSON-safe if packs ever come from a CDN.

## Consequences
- Consumers read `resolveRegionPack(site.region)` and never branch on the id.
- The `site` zod enum and `REGION_IDS` are two lists; a test fails if they drift.
- Adding a region = one pack file, one line in `index.ts`, one id in the site enum.
- PR #5 (P1-H01) adds a separate `packages/core/src/regions/` with its own `RegionId`, starters and wall defaults. Whichever lands second folds its data into the other so there is one region module.
- Still owed: confirm the values with designers (flip `verified`).
