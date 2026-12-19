---
title: Generate our own furniture: a parametric recipe engine
proposed: 2026-12-10 by @adi-21
status: new
phase-fit: F
---

## Problem or opportunity
Beeaver needs hundreds of 3D assets for bedrooms, living rooms, kitchens and bathrooms in India and the UAE. Today:
- There are about 110 GLBs, hot-linked from Pascal's bucket (F-07).
- None is Indian-specific: no modular kitchen units, pooja unit, loft wardrobe, or majlis seating.
- Every one has a fixed size. Indian interiors are mostly made to measure: modular kitchens, wardrobes, TV units, beds with storage and crockery units are built to the wall by a carpenter or factory. A fixed-size GLB can't show a 2.37 m wardrobe.
- Those made-to-measure items are also what a project is quoted on (P5-05 BOQ).

## Idea
Split assets by how they're made:

| Kind of item | Source | Why |
|---|---|---|
| Box-built carpentry: kitchen base, wall and tall units, wardrobes (hinged, sliding, loft), TV units, beds and storage beds, study and dining tables, shoe racks, crockery and pooja units, vanities, bookshelves, majlis bases | **Generate it ourselves** from parameters | Any size, owned by us, tiny download, exact 2D symbol, and a cut list and cost for free |
| Upholstered and organic items (sofas, armchairs, cushions), plants, lamps, decor, sanitaryware, appliances | **Source it:** CC0 libraries (Poly Haven, ambientCG for textures; check style fit for Kenney and Quaternius), AI image-to-3D for gaps (offline, reviewed, then optimised), and brand catalogues later | Procedural generation looks poor for soft, curved shapes |

**The engine:** a *recipe* is data (zod-validated JSON), not code:
- **Parameters:** each has a default, min, max and step, plus a type (length, count, enum or boolean). They map straight onto our existing `ParametricDescriptor`, so the inspector panel and the MCP create/update tools come for free.
- **Parts:** primitives (panel/box, rounded box, cylinder, an extruded 2D profile, and a lathe for legs and knobs). Each part has:
  - expressions over the parameters (`width - 2*board`);
  - placement relative to other parts (`on`, `align`);
  - optional `repeat` (`for i in drawers`), `mirror` and `when`;
  - a **tag** (`carcass`, `shutter`, `handle`, `countertop`, `leg`, `mattress`, `glass`).
- **Materials by tag:** a designer picks finishes per tag (shutter laminate, carcass ply, granite counter). This hooks into the paint tray and the regional finishes (P2-H01).
- **One generic kind**, `furniture { recipeId, params, finishes }`. Its geometry builder:
  - turns a recipe into parts, then into one merged geometry per material, for a few draw calls (G13);
  - caches by recipe + parameters hash;
  - instances identical modules.
- **2D symbol from the same recipe:** the top-view outline of the parts, plus hints for door swings, hob burners and sink bowls. That makes a true-size plan symbol automatic (P1-G01).
- **Cut list and cost:** tagged panels give a panel schedule, area per finish and an INR/AED estimate (P5-05).
- **Recipes live in region packs** (G5): an `IN` kitchen and wardrobe set, and `AE` majlis seating.

**Borrowed from sculta (ideas only; its code is GPL, see [0005](../decisions/0005-not-adopting-sculta.md)):**
- Parameters, small macros and repeats make one template cover a whole family of sizes.
- A semantic tag on every part means later steps (materials, BOM, selection) target "all shutters", not part indexes.
- Relative placement (`on`, `align`) plus a clearance check lets us test drawer and door fit numerically.
- Helper parts (name starts with `_`) shape the build but never reach the output.
- **Validate every generation:**
  - finite numbers and positive sizes;
  - parts inside the declared bounding box;
  - no floating parts (contact graph);
  - thin-panel and extreme-aspect warnings.

  Any failure rejects the result.
- **Short structured observation** back to an AI author (`OK` or `ERR` + parts + bounding box + warnings), so it can fix a recipe. This is how P5-02 ("make me a 2.4 m TV unit with 3 drawers") would create new recipes safely, with a human review before a recipe joins the library.
- **Deterministic output** (same recipe and parameters give the same mesh), with a seeded `rand(i, seed)` for natural variation.

**Already in our codebase:**
- `ParametricDescriptor` drives the auto inspector and MCP tools for 27 kinds.
- `packages/nodes/src/shelf` already builds four shelf styles from parameters with boxes; a recipe could replace it later.
- Units: F-02.
- Surface roles and the paint tray: `wiki/architecture/materials-and-themes.md`.
- GLB/USDZ export of the whole scene, generated items included.
- The arithmetic parser in `packages/core/src/lib/units.ts` is the starting point for a safe expression evaluator over named parameters (never `eval`).

## Rough effort and risks
**L overall, in steps:**
1. Recipe schema, expression evaluator, validator, and recipe → geometry builder, with unit tests (M).
2. The generic `furniture` kind: geometry, 2D symbol, inspector, placement tool, and MCP tool via `ParametricDescriptor` (M).
3. The first 6–8 IN recipes (kitchen base, wall and tall units; hinged wardrobe with loft; bed; TV unit), with finishes by tag (M).
4. Cut list and area export (S).

**Risks:**
- Looking "boxy". This needs bevelled edges, handle and leg profiles, and good materials; judge with a render test early.
- Standard sizes per region need practising designers, the existing blocker.
- Performance with 300 items (G13): merge, cache and instance from day 1.

**Unlocks:** P1-G02's modular kitchen kit and P2-D02's asset packs. Touches G2 (metres inside), G5 (packs), G10 (metadata) and G13.

## Triage decision
- 2026-12-10, @adi-21: wants us to generate our own assets ("if we generate it by ourselves that would be best") and to borrow sculta's engineering ideas. **Pending:** a go-ahead to add this to ROADMAP as a new Foundations item and start steps 1–2. `F-13` is taken (dependency updates), and branch `ux-track-plan` proposes F-14–F-17, so the next free ID is **F-18** if that branch merges first., with a kitchen base unit and a wardrobe as the first recipes.
