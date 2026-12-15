# Aditya (@adityacubicles45)

**Focus areas:** hosted app and storage, annotation and dimensions, output (PDF, images), quality bar.

Keep this file to *current state*; history goes in `brain/log/`. Overwrite these sections freely.

## Now
- Blockers cleared (templates, 3D walls, the blank share page) after auditing the running app — see `brain/issues/`.
- **UX track**: audited the running app (`docs/ux-audit-2026-12.md`) and turned it into G14 + F-14–F-17 + Phase 1 §§ 1.L and 1.M; see [0008](../decisions/0008-ux-is-a-tracked-track.md). Unowned at triage. G14 needs @adi-21's sign-off.
- `F-01`: in review. `SupabaseSceneStore` + the `/api/scenes/[id]/autosave` draft endpoint are written and tested; see [0007](../decisions/0007-hosted-scene-store-on-supabase.md). **The deploy is still on SQLite until the migration is applied to a Supabase project and the keys are set in Vercel** — DEPLOY.md → "Scene storage".

## Next
- The share page's load time: `/present` no longer opens blank, but the scene still takes 13–20s to appear. Measure a production build first — that figure is a dev build with `react-scan` attached.
- `P1-K01`: autosave and version history. `F-01` left the endpoint with no caller — the editor has no client-side autosave loop yet — and `scene_revisions` is ready to list and restore from.
- `P1-E01` / `P1-E02`: dimension tool, then automatic dimension chains outside the plan.
- `P1-J01` / `P1-J02`: PDF export (needs `P1-E05` title block) and WhatsApp/Instagram image export.
- `P1-H01`: plot starters for IN and AE, once `F-03` lands.

## Blocked / need help
- `P1-D04` area rules (carpet / built-up / super built-up, suite / balcony / BUA) and the `F-03` region defaults need confirming with practising designers in India and the UAE before they become defaults.
- @rinkysiwach has no access to `Adi-21/editor` yet, and her GitHub username here is a guess from her email — confirm it and rename this file's counterpart if it differs.

## Recently done (last 5)
- 2026-12-16: fixed the three audit blockers — template crash (+ a registry test), walls invisible in 3D (`parentId` never set on the template graph), and the blank share page (arrival frame on `/present`).
- 2026-12-16: experience audit of the running app, and the UX track it produced — guardrail G14, foundations F-14–F-17, Phase 1 §§ 1.L/1.M, mirrored as DOT-193 → DOT-210. [0008](../decisions/0008-ux-is-a-tracked-track.md).
- 2026-12-16: `F-01` — hosted scene store on Supabase behind `SceneStore`, draft autosave endpoint, migration with an atomic `save_scene`; closed [scenes-not-persisted-on-vercel](../issues/scenes-not-persisted-on-vercel.md) and [bun-test-fails-on-generic-arrow-in-tsx](../issues/bun-test-fails-on-generic-arrow-in-tsx.md).
- 2026-12-14: mirrored all ~124 roadmap items into Linear (one project per phase, IDs in issue titles) and split the ★ critical path three ways; wrote [0006](../decisions/0006-linear-mirrors-roadmap.md).
