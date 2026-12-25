## 2026-12-25 · Waitlist backend and team dashboard

- **Did:** migration `20261225090000_waitlist.sql` (waitlist, attempts, team_members, `join_waitlist`, RLS); Edge Function `supabase/functions/waitlist/` (+ 6 handler tests, added to CI); `apps/dashboard` (magic-link sign-in for invited teammates, waitlist table, search, CSV export; 3 CSV tests). Decision [0022](../../decisions/0022-waitlist-and-team-dashboard.md). `supabase/config.toml` added (`supabase init`) for local runs.
- **Result (local Supabase via Docker):** all migrations apply, including #23's bucket. SQL: join / duplicate (any case) / invalid / 11th attempt rate-limited; anon can't call `join_waitlist`; anon and non-team users read 0 rows, team reads all, team can't insert. Function: preflight 204, join 201, repeat 409, bad email 422, other origin 403. Browser: landing form → "You're on the list", again → "already on the list"; dashboard sign-in via the emailed link shows the entry; search, CSV, sign-out; non-team user sees "not on the team list" and CSV 403; uninvited email gets no mail.
- **Not done:** nothing applied to the live project (no keys here); privacy page (needed before launch); dashboard hosting.

## 2026-12-21 · F-07 · Asset storage on Supabase

- **Decided (team, recorded by Rinky):** Supabase Storage, same project as the scene store. Decision [0021](../../decisions/0021-asset-storage-on-supabase.md).
- **Did:** `supabase/migrations/20261221090000_asset_storage.sql` (public `assets` bucket, service-role-only writes, 50 MB, GLB/PNG/WebP/JPEG/SVG); `.env.example` and `DEPLOY.md` say how to point `NEXT_PUBLIC_ASSETS_CDN_URL` at it. No code change: relative catalog paths already resolve against that URL (`packages/viewer/src/lib/asset-url.ts`).
- **Not done / not verified:** the migration isn't applied to the live project (no Supabase keys on this machine), so the SQL is untested against a real project. No assets moved: the inherited Pascal items' licence is still unknown.

## 2026-12-20 · P1-G01 · Vector plan symbols

- **Did:** `asset.planSymbol` + `PLAN_SYMBOLS` (16 kinds) in core; `planSymbolDetails` in `packages/nodes/src/item/plan-symbols.ts`; item floor-plan builder draws them (white fill, slate lines, orange when selected); 24 catalog items tagged. Decision [0020](../../decisions/0020-plan-symbols-drawn-from-size.md).
- **Result:** 18 symbol tests (every symbol inside its footprint at 3 sizes, pillows, sofa seats) + G10 gap test; unit tests, check-types, editor build, e2e 13/13 green. Browser (GPU): placed all 13 tagged kinds in 2D; back side matches Pascal's top-view PNGs; sofa rotated 90° turns the same way in 2D and 3D.
- **Got in the way:** the SVG group must rotate by `-rotation`; `rotateVec` (and three.js `rotation.y`) turn the other way to SVG `rotate`. At 0° both look the same, so only a rotated item shows it.
- **Not done:** the other 86 items (toys, lamps, cars, plants, detectors…); the washing machine wasn't placed in the browser check (catalog search didn't find it by name).

## 2026-12-20 · F-07 · Asset metadata standard (G10)

- **Did:** `assetSchema` gains optional `regions`, `roomTypes`, `licence` (`{ id: SPDX, author?, source? }`); `assetMetadataGaps`; `RegionIdSchema` shared by site and asset. Decision [0017](../../decisions/0017-asset-metadata-standard.md).
- **Result:** 5 core tests (gaps, old items still load, round-trip, bad region / empty licence rejected) + 2 editor tests (region-tagged catalog items must be complete and use their packs' room types). All unit tests, check-types and the editor build green.
- **Found:** catalog models, thumbnails and plan PNGs load from Pascal's Supabase project (`byrpxoiotywskoojsrzd`); our Supabase holds scenes only (0007). The Pascal items' licence isn't stated anywhere in the repo, so it's left blank.
- **Not done:** storage/CDN choice; moving assets off Pascal's bucket.
## 2026-12-20 · P1-F01 · Side-panel lengths in the project's units

- **Did:** `useLengthDisplay` (`packages/editor/src/components/ui/controls/use-length-display.ts`) formats `unit="m"` fields with `formatLength` + the project's units; `SliderControl` (192 length fields) and `MetricControl` (stair panel) show it and parse typed text in that unit (bare `3200` in a mm project = 3200 mm). Typed slider lengths keep 0.1 mm instead of rounding to the field's precision, so a typed ½" survives. Dragging still steps in m (or ft in `MetricControl`).
- **Review fix (2026-12-21):** metre fields first rounded to 2 decimals, so 61 fields with `precision={3}` lost a mm (a 115 mm wall showed `0.12m`); they now keep the field's precision. e2e added; it fails without the fix.
- **Overlap:** the `SliderControl` part was P1-A08's (@adi-21) open gap; done here with Rinky's OK, A08 row updated.
- **Result:** e2e 13/13 (imperial wall Length field now reads `10'6"`; mm project field reads and takes mm); unit tests, check-types green.

## 2026-12-18 · P1-D04 · Area statement per flat

- **Did:** `ZoneNode.zoneKind` ('room' | 'flat'); `markAsFlat`; "Flat (group of rooms)" at the top of the room-type list; `computeAreaStatement` returns `flats` per floor (rooms by centre; walls full, or half when shared with another flat or a common room); flat outlines skipped by room detection and by room areas. Decision 0015 updated.
- **Result:** tests first: 3 area-statement tests (two flats, a shared wall, a partition, worked by hand), 1 detection test, 1 schema/helper test, 1 e2e (draw a room, outline it, mark it a flat, flat carpet = floor carpet). Unit tests green; e2e 12/12. Browser: two flats split by a party wall → 124 + 124 = 248 sq ft carpet.
- **Got in the way:** in e2e the Zones tab must be clicked by its button name, and the build toolbar briefly shows two "Zone" buttons while it closes.
## 2026-12-18 · P1-C01 · Window width per region; bathroom ventilators (IN)

- **Did:** `RegionPack.windows` gains `width` (IN 4 ft, AE 1.2 m) and an optional `ventilator` (IN 2 ft × 1.5 ft, top at the 7 ft head line; AE none). `windowPresetForWall` gives a ventilator where a wet room is on either side at that spot, otherwise a normal window; the window tool follows the pointer like the door tool. Doors and windows share one "rooms beside this spot" helper.
- **Values:** typical and unconfirmed (packs stay `verified: false`); chosen by Rinky on 2026-12-18 pending designer confirmation.
- **Result:** tests first: 5 core + 1 tool test. All unit tests green, e2e 11/11. Browser (GPU): toilet wall → 0.61 × 0.46 m, top 2.13 m; bedroom wall → 1.22 × 1.22 m from 3 ft to 7 ft.

## 2026-12-18 · P1-F01 · Units set per project

- **Did:** `ProjectUnits` + `UnitSystem` now also takes a project's units; `lengthFormatFor` carries the inch fraction to every `formatLength` call; `SiteNode.units`; `resolveProjectUnits` (region default) and `toggleUnitSystem`; an editor sync keeps `useViewer.unit` equal to the project's units; Units picker in Site → Property Line; the m / ft toggle writes to the project.
- **Result:** tests first: 4 core tests + 2 new e2e (½" fractions show a typed 10'6 1/2" exactly; mm labels), and the unit e2e tests now set units through the toggle. All unit tests green; e2e 10/10.
- **Decided with Rinky:** units live on the site, default from the region. Mixed mode ("details" in another unit) is left until someone decides what a detail is; side-panel fields stay in m or decimal ft.
- **Heads-up:** a new or old project in India now opens in ft-in (the region default) instead of the per-person metric toggle.

## 2026-12-18 · P1-D01 · Rooms from closed walls are zones

- **Did:** `planAutoZonesForLevel` + sync in space detection; slab matching pulled out into `matchAutoPolygons` and shared; rooms inset to inner wall faces; `ZoneNode.autoFromWalls`; slab label hidden under a room; `Room N` counts as a default name. Decision [0016](../../decisions/0016-rooms-are-zones.md).
- **Result:** tests first: 8 core tests (slab behaviour pinned, inset, mixed thickness, keep name/type on move, delete, skip under a drawn zone, naming, renaming) + 2 slab-label tests + the e2e for a closed room updated (one label, size line, listed under Zones). All unit tests green; e2e 8/8.
- **Got in the way:** `space-detection.ts` has its own `pointInPolygon(point, polygon)`, which quietly won over an imported one with a different signature; no type error.

## 2026-12-17 · P1-C01 · Doors and windows sized from the region pack

- **Did:** `doorPresetForWall` and `windowPreset` (core); the door and window tools use them through `nodes/src/shared/region-openings.ts`. The door preset is re-checked as the pointer moves along a wall.
- **Result:** tests first: 6 core tests (main / bathroom / internal door, position along the wall, UAE sizes, window heights) and 2 tool tests against a real scene store. Browser (GPU): one tap on an outside wall in 3D places a 1.07 m (3'6") India main door.
- **Got in the way:** the door and window tools live inside the 3D canvas, which doesn't start in headless Playwright (no GPU), so there can't be an e2e test for placement. A tap on a wall in the 2D plan placed nothing in my check; I haven't confirmed whether main does the same.
- **Not done:** window width (the packs give no width); the bathroom ventilator flag isn't used yet.

## 2026-12-17 · P1-D04 · Area statement (IN and AE), per floor and total

- **Did:**
  - `computeAreaStatement` (core): each statement line in the region pack lists what it adds up (`adds`, `sumOf`, `loading`); room types say how they count (`area: 'balcony' | 'open'`). Decision [0015](../../decisions/0015-area-statement-rules.md).
  - `SiteNode.areaLoading` (optional %). Super built-up shows `—` until it's set.
  - Site panel → Property Line: Area statement in sq ft / sq m / sq yd, per floor and total.
- **Result:** tests written first: 6 unit tests against a hand-worked flat, plus one Playwright test (draw a room, read carpet area, set loading, switch units). `bun run test` all green; e2e 8/8.
- **Not done:** per-unit split (no unit grouping in the scene); wall-only rooms count once P1-D01 makes them zones. Rules unconfirmed by designers.

## 2026-12-17 · P1-D02, P1-D03 · Room types with colour fills; L × W and area on room labels, placed without overlap

- **Did:**
  - `ZoneNode.roomType` (optional, so old scenes load). `applyRoomType` and `ROOM_KIND_COLORS` in `packages/core/src/lib/regions/rooms.ts`.
  - Zones tab (scene sidebar, `site-panel` `ZoneItem`): a room-type picker listing the region pack's room names; picking one sets name, type and colour.
  - 2D zone label (`packages/nodes/src/zone/floorplan.ts`): second line with L × W and area in the display unit. `roomSize` finds the smallest rectangle around the room, so rotated rooms read right.
  - Placement (`packages/nodes/src/zone/label-layout.ts`): centroid if the label fits inside the room, else the nearest point inside that does; drops the size line before giving up. Hand-drawn overlapping zones: the smaller zone's label moves off the bigger one's.
- **Result:** `bun run test` 713 pass across 6 packages; `check-types` 9/9.
- **Checked in the browser:** drew rooms in 2D; picked India and UAE room types (names and colours change); the region switch changes the list; small rooms drop the size line; an L-shaped room's label sits inside the L.
- **Got in the way:** `zone-panel/index.tsx` is not mounted anywhere; the real zone list is `ZoneItem` in `site-panel/index.tsx`.
- **Not done:** area statement (P1-D04). Text width is estimated (0.58 × font size), not measured.

## 2026-12-17 · F-03 · Region packs (IN and AE) and the project region setting

- **Did:**
  - Added `packages/core/src/lib/regions/` with the `RegionPack` type, the `IN` and `AE` packs filled from the ROADMAP reference table, and a loader (`getRegionPack`, `resolveRegionPack`, `listRegionPacks`).
  - Added `SiteNode.region` (`'IN' | 'AE'`, optional, default `'IN'`), so old scenes still load, and a region picker in the site panel (Property Line section).
  - Decision: [0014](../../decisions/0014-region-pack-shape.md).
- **Result:** 8 new tests.
- **Got in the way:** PR #5 (P1-H01) adds its own `packages/core/src/regions/` with starters and wall defaults; the two need folding into one module once either lands.
- **Next:** P1-D02/P1-D03 on the same branch. Values are still unconfirmed by designers (`verified: false`).
