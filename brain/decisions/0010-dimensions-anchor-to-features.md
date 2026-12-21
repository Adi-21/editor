---
id: 0010
title: A dimension stores the feature it measures, not just two points
status: accepted
date: 2026-12-16
deciders: @adityacubicles45
---

## Context

P1-E01 asked for a dimension tool that "snaps to walls and openings". The
cheap reading of that is pointer snapping: the click lands on the corner,
the two points get written down, done. That gives a correct number once
and a wrong number forever after, because the plan keeps moving — walls
get dragged, openings slide along their wall, a room gets widened late in
the day. A plan full of stale numbers is worse than a plan with none,
because nobody can tell which ones are stale.

Dimensions are annotations, so by G1 they are their own node type and 3D
ignores them. Nothing about G1 says what they must remember.

## Decision

A `DimensionNode` stores both: the two plan points **and**, when the
click caught one, a `DimensionAnchor` — `{ nodeId, feature }`, where the
feature is a wall's `start` / `end` / `center` or an opening's
`jamb-start` / `jamb-end` / `center`. The anchor wins when it resolves:
the floor-plan builder re-reads the anchored node on every render, so the
measurement follows the model. The stored points are the fallback, for a
free-placed dimension (Alt) or an anchor whose node has been deleted.

## Why (and the alternatives we rejected)

- **Points only** → rejected: the drawing lies as soon as anything moves,
  and silently.
- **Anchors only, no points** → rejected: deleting a wall would erase the
  dimension's position, so a measurement could not outlive what it was
  first attached to. Keeping the last resolved points degrades instead.
- **A separate "constraint" graph** → rejected as a Phase 1 answer; a
  real constraint solver is worth having when dimensions become editable
  *drivers* (type 4.2 m, the wall moves), not before.

## Consequences

- Dimension chains (P1-E02) get their anchors for free — a chain is a run
  of anchored spans along one wall.
- Driving the model from a dimension stays possible later: the anchor
  already names the node and the feature an edit would have to move.
- Every new anchorable feature has to be added in one place,
  `collectDimensionSnapCandidates` in `packages/core/src/services/dimensions.ts`,
  which also means a kind outside core cannot contribute features yet.
  When a third kind needs them, that function should move behind a
  registry hook rather than growing a longer `switch`.
