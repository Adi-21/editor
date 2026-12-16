# Aditya (@adityacubicles45)

**Focus areas:** hosted app and storage, annotation and dimensions, output (PDF, images), quality bar.

Keep this file to *current state*; history goes in `brain/log/`. Overwrite these sections freely.

## Now
- `P1-E01`: in review. The dimension tool is built — aligned, linear and angular, anchored to wall and opening features, editable by its handles; see [0010](../decisions/0010-dimensions-anchor-to-features.md).
- `P1-E02`: in review. Dimension chains — one node per side, bands recomputed from the walls and openings every render; see [0011](../decisions/0011-dimension-chains-are-derived.md).
- `P1-K01`: in review (autosave + version history), waiting on its own PR.
- Blockers cleared (templates, 3D walls, the blank share page) after auditing the running app — see `brain/issues/`.
- `F-01`: in review. `SupabaseSceneStore` + the `/api/scenes/[id]/autosave` draft endpoint are written and tested; see [0007](../decisions/0007-hosted-scene-store-on-supabase.md). **The deploy is still on SQLite until the migration is applied to a Supabase project and the keys are set in Vercel** — DEPLOY.md → "Scene storage".

## Next
- The 2D plan shows no snap highlight while the dimension tool is armed (3D does). Belongs with the UX track, G14 / 1.L.
- The handle hover rings and glows in the 2D plan are drawn a fraction of a pixel wide — the same `unitsPerPixel` × `non-scaling-stroke` double-scale that broke the hit lines, left alone because fixing it restyles every handle. UX track.
- The share page's load time: `/present` no longer opens blank, but the scene still takes 13–20s to appear. Measure a production build first — that figure is a dev build with `react-scan` attached.
- `P1-J01` / `P1-J02`: PDF export (needs `P1-E05` title block) and WhatsApp/Instagram image export.
- `P1-H01`: plot starters for IN and AE, once `F-03` lands.

## Blocked / need help
- `P1-D04` area rules (carpet / built-up / super built-up, suite / balcony / BUA) and the `F-03` region defaults need confirming with practising designers in India and the UAE before they become defaults.
- @rinkysiwach has no access to `Adi-21/editor` yet, and her GitHub username here is a guess from her email — confirm it and rename this file's counterpart if it differs.

## Recently done (last 5)
- 2026-12-16: `P1-E02` — dimension chains, plus the two fixes under them: the 2D-only view mounted no registry tool (hidden 3D canvas had no size), and every plan hit line was 0.27px wide.
- 2026-12-16: `P1-E01` — the dimension tool, plus the floor-plan fix that lets any registry placement tool receive clicks that land on a node (the shelf tool gains from it too).
- 2026-12-16: fixed the three audit blockers — template crash (+ a registry test), walls invisible in 3D (`parentId` never set on the template graph), and the blank share page (arrival frame on `/present`).
- 2026-12-16: `F-01` — hosted scene store on Supabase behind `SceneStore`, draft autosave endpoint, migration with an atomic `save_scene`; closed [scenes-not-persisted-on-vercel](../issues/scenes-not-persisted-on-vercel.md) and [bun-test-fails-on-generic-arrow-in-tsx](../issues/bun-test-fails-on-generic-arrow-in-tsx.md).
- 2026-12-14: mirrored all ~124 roadmap items into Linear (one project per phase, IDs in issue titles) and split the ★ critical path three ways; wrote [0006](../decisions/0006-linear-mirrors-roadmap.md).
