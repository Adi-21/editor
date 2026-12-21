---
id: 0020
title: Furniture plan symbols are drawn by code from the item's true size, picked by `asset.planSymbol`
status: accepted
date: 2026-12-20
deciders: @rinkysiwach
---

## Context
P1-G01. The 110 catalog items show top-view PNGs (`floorPlanUrl`) hosted on Pascal's bucket. They blur when zoomed, stretch when an item is resized, and don't follow the PDF's black-and-white ink (P1-J01).

## Decision
- `asset.planSymbol` (optional) names one of `PLAN_SYMBOLS` (`bed-single`, `bed-double`, `sofa`, `armchair`, `chair`, `table`, `wardrobe`, `cabinet`, `wc`, `basin`, `bathtub`, `shower`, `counter`, `hob`, `fridge`, `washer`).
- `planSymbolDetails` (`packages/nodes/src/item/plan-symbols.ts`) draws it as lines from the item's scaled width × depth, back at -z. The item builder draws the outline with a white fill (the hit target) in the door's quiet line style, orange when selected.
- When set, `planSymbol` wins over `floorPlanUrl`; items without one keep the PNG. In G10 terms either counts as the 2D symbol (`assetMetadataGaps` reports `planSymbol` when both are missing).
- First batch: 24 catalog items (beds, sofas, chairs, tables, wardrobe, dresser, bedside table, WC, basin, bathtub, shower, kitchen counter and cabinet, stove, fridge, washing machine).

## Why (and the alternatives we rejected)
- One SVG file per item → rejected by Rinky: 110 files to draw, fixed proportions that stretch on resize, no B/W ink.
- Keep PNGs → rejected: blurry, hosted on Pascal's bucket (F-07).

## Consequences
- Symbols are always to scale and stay sharp; no storage needed for them.
- New regional items (P1-G02/G03) pick an existing symbol or add one to `PLAN_SYMBOLS` + `planSymbolDetails`.
- The symbol group rotates by `-rotation` to match `rotateVec` (checked against 3D at 0° and 90°). The PNG overlay rotates by `+rotation`; whether rotated PNGs face the wrong way wasn't checked.
