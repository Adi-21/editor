---
id: 0017
title: The asset metadata standard (G10) is optional fields on the asset schema; region-tagged catalog items must be complete
status: accepted
date: 2026-12-20
deciders: @rinkysiwach
---

## Context
F-07, first half. G10 says every asset has true dimensions, category, room types, region tags, a 2D plan symbol, a 3D model and a licence; price and vendor optional. The asset schema (`packages/core/src/schema/nodes/item.ts`) already had `dimensions`, `category`, `floorPlanUrl` (2D symbol) and `src` (3D model). Missing: region tags, room types, licence. Assets are embedded in every saved `ItemNode`, so any change touches saved scenes (G3). The storage/CDN half of F-07 is still undecided and is not part of this.

## Decision
- `assetSchema` gains three optional fields: `regions` (`RegionIdSchema[]`), `roomTypes` (room type ids from those packs) and `licence` (`{ id, author?, source? }`, `id` an SPDX id such as `CC0-1.0`).
- `RegionIdSchema` is exported from `site.ts` and used by both the site and the asset, so schemas hold one region list (the existing drift test against `REGION_IDS` covers it).
- `assetMetadataGaps(asset)` lists the G10 fields an asset still lacks (`floorPlanUrl`, `regions`, `roomTypes`, `licence`).
- An editor test (`catalog-items.test.ts`) requires every catalog item tagged with a region to have no gaps and to use room types from its regions' packs. The 110 inherited Pascal items carry no region tag, so they are left as they are.

## Why (and the alternatives we rejected)
- Required fields → rejected: breaks every saved scene and the inherited catalog (G3), and a migration can't invent a licence.
- Filling in licences for the Pascal items → rejected: their licence isn't stated anywhere in the repo (ACKNOWLEDGMENTS.md covers the code, MIT). Guessing one would be worse than leaving it blank.
- A separate asset registry outside `ItemNode.asset` → rejected for now: one shape is enough until storage is picked.
- `price` and `vendor` → not added; nothing reads them until Phase 5 cost estimates.

## Consequences
- P1-G02/G03 assets are tagged with a region and so must be complete before they land.
- Still owed for F-07: the storage/CDN choice, moving assets off Pascal's bucket, and the licence of the inherited Pascal items (ask Pascal or replace them).
