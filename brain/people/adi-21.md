# Adi (@adi-21)

**Focus areas:** product owner: owns the roadmap, runs the weekly triage, assigns Foundations and Phase 1 work.

## Now
- `F-04`: schema versioning. Ready for review on branch `f-04-schema-versioning`.

## Next
- `P1-B02`, `P1-B01`, `P1-A08` (check the overlap with `p1-f01-panel-units` first), `P1-A02`, `P1-A01`: one branch each.

## Blocked / need help
- Region defaults (wall thickness, door sizes, area rules) need confirming by practising designers in India and the UAE.

## Recently done (last 5)
- 2026-12-21 `F-04` (in review): saved scenes carry `schemaVersion`, migrations run on every reader, fixtures for each version in CI ([0018](../decisions/0018-scene-format-versioning.md))
- 2026-12-10 `F-02` (PR #5, merged): one units module; lengths and areas follow the m / ft toggle everywhere ([0004](../decisions/0004-units-module.md))
- 2026-12-10 `F-06` (PR #4, merged): `bun run test` (595 unit tests) and `bun run test:e2e` (Playwright, 2D) green; CI on every PR; fixed custom slab/shelf colors rendering white
- 2026-12-10 `F-09` (PR #3, merged): `floorplan-panel.tsx` 8,643 → 785 lines. Removed 1,028 dead lines, moved helpers to `components/editor/floorplan/`, and split the component into 22 hooks in `floorplan/panel/` ([0003](../decisions/0003-floorplan-panel-feature-hooks.md))
- 2026-12-10 `F-00`: audited the 2D editor and resolved all 7 `?` entries in ROADMAP (1 exists, 4 partial, 2 new)
