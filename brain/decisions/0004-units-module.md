---
id: 0004
title: One units module in core; display unit reaches 2D builders through viewState
status: accepted
date: 2026-12-10
deciders: @adi-21
---

## Context
F-02. Seven copies of the same ft-in formatter lived in `editor` and `nodes`. Areas were hard-coded to m², and floor-plan wall, fence and opening labels ignored the unit toggle. Typed lengths went through `parseFloat`, so `10'6"` was rejected. Phase 1 (rooms with L×W and area, dimensions, unit-aware inputs, precision, land units) needs a single place for all of this.

## Decision
- `packages/core/src/lib/units.ts` holds every conversion: `formatLength`, `formatArea`, `parseLength`, `lengthToUnit`, `lengthUnitFor` / `areaUnitFor`, and the `UnitSystem` / `LengthUnit` / `AreaUnit` types. Rules for using it are in `wiki/architecture/units.md`.
- The setting stays `useViewer.unit` (`'metric' | 'imperial'`). `lengthUnitFor` maps it to `m` / `ft-in`, and `areaUnitFor` to `sqm` / `sqft`.
- `def.floorplan` builders receive it as `GeometryContext.viewState.unitSystem`, next to `palette`, so `nodes` never subscribes to the viewer store.
- Typed input: `MetricControl` and `SliderControl` parse with `parseLength` for `unit="m"` fields. The defaults are feet for `MetricControl` in imperial, and metres for `SliderControl`, which still displays metres.

## Why (and the alternatives we rejected)
- Builders read `useViewer.getState().unit` → rejected: `FloorplanRegistryLayer` memoises geometry, so the plan wouldn't redraw on toggle. It would also be a second route besides `viewState.palette`.
- A units module in `editor` → rejected: `nodes` builders and future exports need it too, and it is pure logic, which belongs in `core`.
- Bare numbers are read in the default unit (`12' + 6` = 18 ft) rather than inches. It is predictable and matches how the fields are labelled.

## Consequences
- P1-F01 (per-project units, fractions, mixed mode) replaces the `'metric' | 'imperial'` setting with a richer one and passes `LengthUnit` plus `inchFraction` into the same functions. No formatter changes are needed.
- `SliderControl` (261 fields) still *shows* metres in imperial mode; showing ft-in there is P1-A08.
- P1-F03 land units (gaj, cents, guntha, acre) add `AreaUnit`s here.
