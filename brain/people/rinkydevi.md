# Rinky (@rinkydevi)

> Stub written by @adityacubicles45 on 2026-12-14 so the assignments have somewhere to live. Rinky: overwrite it freely, and if your GitHub username isn't `rinkydevi`, rename the file and fix the *Owner* cells in ROADMAP.md.

**Focus areas:** region packs (IN and AE), asset pipeline and 2D symbol packs, openings, rooms and areas, units.

Keep this file to *current state*; history goes in `brain/log/`. Overwrite these sections freely.

## Now
- `P1-G01`: vector plan symbols for 23 items merged (0020); 87 items still on PNGs.
- `F-07`: metadata standard merged (0017). Storage = Supabase (0021, this PR); next: apply the bucket, first curated CC0 assets.
- `P1-F01`: side-panel lengths in project units (this PR). Mixed mode (plan in ft-in, details in mm) still waits on what counts as a "detail".
- Fortune7: `DOT-29` supervisor board and `DOT-39` back-office panel, paired with Yash (due 2026-12-18).

## Next
- `F-07`: storage/CDN, ~20 curated CC0 assets, stop the hot-link to Pascal's catalog bucket. Needs the storage decision first.
- `P1-G02`–`P1-G03`: the India and UAE packs (need F-07 storage).

## Blocked / need help
- Licence of the 110 inherited Pascal catalog items: not stated in the repo.
- F-07: who applies the bucket migration to the live Supabase project (no keys locally); which ~20 CC0 assets to start with.
- From practising designers: confirm the region values, window/ventilator sizes and area rules (packs are `verified: false`), and what "details" means for mixed units.
- PR #5 (P1-H01) adds a second region module next to `lib/regions/`; it needs folding into the merged one.

## Recently done (last 5)
- 2026-12-21: `F-07` storage decided: Supabase Storage (0021)
- 2026-12-20: `P1-G01` first 24 vector plan symbols
- 2026-12-20: `F-07` asset metadata standard (G10), decision 0017
- 2026-12-20: `P1-F01` side-panel length fields in the project's units (also closes P1-A08's slider gap)
- 2026-12-18: merged #14 (window width, ventilators) and #15 (area statement per flat, duplex flats)
- 2026-12-18: merged #7–#12 to `main` (F-03, P1-D01–D04, P1-C01, P1-F01, and the 2D build-click fix #12)
- 2026-12-18: `#12` fix: 2D build tools ignored clicks inside rooms; doors and windows couldn't be placed in 2D (upstream bug)
- 2026-12-18: `P1-F01` units per project; `P1-D01` rooms from closed walls are zones
- 2026-12-17: `P1-D04` area statement; `P1-C01` region door and window sizes
- 2026-12-17: `F-03` region packs; `P1-D02`, `P1-D03` room types and labels
