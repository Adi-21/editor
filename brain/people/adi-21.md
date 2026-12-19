# Adi (@adi-21)

**Focus areas:** product owner: owns the roadmap, runs the weekly triage, assigns Foundations and Phase 1 work.

## Now
- Nothing in progress (paused 2026-12-12). **Open decision:** add the parametric furniture engine ([idea](../ideas/parametric-furniture-engine.md)) as a new Foundations item and start it, or do `F-04` (scene schema versioning) first. Still assigned and open: `F-04`, `P1-A01`, `P1-A02`, `P1-A08`, `P1-B01`, `P1-B02` (the last needs `F-03`).

## Next
- Assign owners to the ★ Foundations items (F-00, F-01, F-02, F-03, F-06, F-07, F-09) and the first Phase 1 ★ items.
- Line up 5 practising designers (IN and AE) to test Phase 1.

## Blocked / need help
- Region defaults (wall thickness, door sizes, area rules) need confirming by practising designers in India and the UAE.

## Recently done (last 5)
- 2026-12-10 `F-02` (PR #5, merged): `packages/core/src/lib/units.ts`. Lengths and areas follow the unit toggle in 2D, 3D, panels and the tree; length fields accept `10'6"`
- 2026-12-10 `F-06` (PR #4, merged): `bun run test` (595 unit tests) and `bun run test:e2e` (Playwright, 2D) green; CI on every PR; fixed custom slab/shelf colors rendering white
- 2026-12-10 `F-09` (PR #3, merged): `floorplan-panel.tsx` 8,643 → 785 lines. Removed 1,028 dead lines, moved helpers to `components/editor/floorplan/`, and split the component into 22 hooks in `floorplan/panel/` ([0003](../decisions/0003-floorplan-panel-feature-hooks.md))
- 2026-12-10 `F-00`: audited the 2D editor and resolved all 7 `?` entries in ROADMAP (1 exists, 4 partial, 2 new)
- 2026-12-10: created `ROADMAP.md` and `brain/`; decided to stop syncing with upstream ([0001](../decisions/0001-own-roadmap-no-upstream-sync.md)) and set the phase order ([0002](../decisions/0002-phase-order-2d-first.md)).