---
id: 0011
title: A dimension chain stores a side, not a run of dimensions
status: accepted
date: 2026-12-16
deciders: @adityacubicles45
---

## Context

P1-E02 asks for the dimension runs that sit outside a plan on a working
drawing: the overall span, the room-to-room band, and the band that reads
wall end → jamb → opening → jamb → wall end. On a drawing these are three
parallel lines stacked away from the building, and together they are how a
builder reads a plan.

The obvious implementation is a command: press the button, generate a pile
of `dimension` nodes along that side, let the user tidy them. It is quick
to write and it is wrong by the second edit. Every one of those nodes is a
pair of anchors that has to be kept in step with a plan that keeps
changing, and the interesting changes are the ones that change the *number
of segments* — adding a door splits a band into three, deleting a partition
merges two rooms into one. Anchors ([0010](0010-dimensions-anchor-to-features.md))
keep a number honest; they cannot add or remove a segment.

## Decision

A chain is one node that stores the question, not the answer:

```
side        north | south | east | west   which edge of the plan
showOpenings / showRooms / showOverall    which bands
offset, bandGap                           how far out, how far apart
```

Everything else is recomputed on every render by
`buildDimensionChain(node, nodes)` in
`packages/core/src/services/dimension-chains.ts`, a pure function over the
level's walls and openings:

- **overall** — the plan's extent along the side's axis.
- **rooms** — cuts where a wall crosses that axis (a partition's
  centreline), dropped when the side has no divider, because a one-segment
  band is the overall band drawn twice.
- **openings** — the facing walls' ends plus the jambs of every opening on
  them, dropped when there is nothing to split.

Kept bands stack outwards in a fixed order, openings innermost, each at
`offset + index * bandGap`. A hidden band consumes no slot, so turning one
off closes the gap instead of leaving a hole.

## Consequences

- A chain cannot go stale. Widening a door re-reads its band in the same
  frame; deleting a partition takes a segment out of the rooms band.
- The scene stays small: three bands and a dozen segments are one node.
- Segments cannot be edited one by one — no nudging a single text, no
  overriding one reading. That is the price, and for a derived annotation
  it is the right one; P1-E01 dimensions are still there for the one-off
  measurement that needs a human's hand on it.
- The sides are named in plan space, not screen space, so on a rotated
  building the inspector's "North" is not the top of the screen. The tool
  picks the side from the click, so this only shows if someone edits the
  field by hand; P1-E04 brings the north arrow that makes the names mean
  something.
