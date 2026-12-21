# Aditya (@adityacubicles45)

**Focus areas:** hosted app and storage, annotation and dimensions, output (PDF, images), quality bar.

Keep this file to *current state*; history goes in `brain/log/`. Overwrite these sections freely.

## Now
- `P1-J02`: in review. Plan image — WhatsApp, the three Instagram sizes and a hi-res PNG, rasterised from the same sheet the PDF is built from.
- `P1-E01` / `P1-E02` / `P1-H01` / `P1-J01`: in review. Dimension tool, dimension chains, plot starters, and the floor plan PDF — A4/A3, 1:50/1:100/fit, title block, colour or mono; the sheet is a copy of the live plan, see [0013](../decisions/0013-the-pdf-is-the-plan-re-inked.md).
- Blockers cleared (templates, 3D walls, the blank share page) after auditing the running app — see `brain/issues/`.
- **UX track**: audited the running app (`docs/ux-audit-2026-12.md`) and turned it into G14 + F-14–F-17 + Phase 1 §§ 1.L and 1.M; see [0008](../decisions/0008-ux-is-a-tracked-track.md). Unowned at triage. G14 needs @adi-21's sign-off.
- `P1-K01`: in review. Draft autosave + five-minute checkpoints + a version history panel that restores additively. **The deploy is still on SQLite until the two migrations are applied to a Supabase project and the keys are set in Vercel** — DEPLOY.md → "Scene storage". `F-01` is done.

## Next
- The 2D plan shows no snap highlight while the dimension tool is armed (3D does). Belongs with the UX track, G14 / 1.L.
- The handle hover rings and glows in the 2D plan are drawn a fraction of a pixel wide — the same `unitsPerPixel` × `non-scaling-stroke` double-scale that broke the hit lines, left alone because fixing it restyles every handle. UX track.
- The share page's load time: `/present` no longer opens blank, but the scene still takes 13–20s to appear. Measure a production build first — that figure is a dev build with `react-scan` attached.
- `P1-E05`: the title block's real home in the scene. Both outputs keep their fields per person until it lands.

## Blocked / need help
- `P1-D04` area rules (carpet / built-up / super built-up, suite / balcony / BUA) and the `F-03` region defaults need confirming with practising designers in India and the UAE before they become defaults.
- Rinky's GitHub handle is `@rinkydevi`, confirmed — the earlier `@rinkysiwach` was a guess from her email and is a 404. She and @Adi-21 both have push on the new repo.

## Recently done (last 5)
- 2026-12-17: `P1-J02` — the plan image, five sizes, sharing the PDF's sheet so there is still only one renderer; `Take Screenshot` renamed to say it grabs the 3D view.
- 2026-12-16: `P1-J01` — the floor plan PDF, drawn to a real scale from the plan already on screen rather than ported from upstream's PDFKit stack.
- 2026-12-16: `P1-E02` — dimension chains, plus the two fixes under them: the 2D-only view mounted no registry tool (hidden 3D canvas had no size), and every plan hit line was 0.27px wide.
- 2026-12-16: `P1-E01` — the dimension tool, plus the floor-plan fix that lets any registry placement tool receive clicks that land on a node (the shelf tool gains from it too).
- 2026-12-16: `P1-K01` — autosave writes drafts and checkpoints every five minutes; `listRevisions`/`getRevision` on both stores, three revision routes, and a history panel whose Restore adds a version instead of rewinding.
- 2026-12-16: `P1-H01` — plot starters for both markets, written as region data before F-03 exists, plus the property line now showing in every phase of the 2D plan.
- 2026-12-16: fixed the three audit blockers — template crash (+ a registry test), walls invisible in 3D (`parentId` never set on the template graph), and the blank share page (arrival frame on `/present`).
- 2026-12-16: experience audit of the running app, and the UX track it produced — guardrail G14, foundations F-14–F-17, Phase 1 §§ 1.L/1.M, mirrored as DOT-193 → DOT-210. [0008](../decisions/0008-ux-is-a-tracked-track.md).
- 2026-12-16: `F-01` — hosted scene store on Supabase behind `SceneStore`, draft autosave endpoint, migration with an atomic `save_scene`; closed [scenes-not-persisted-on-vercel](../issues/scenes-not-persisted-on-vercel.md) and [bun-test-fails-on-generic-arrow-in-tsx](../issues/bun-test-fails-on-generic-arrow-in-tsx.md).
