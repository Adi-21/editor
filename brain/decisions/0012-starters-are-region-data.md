---
id: 0012
title: Starters are region data, written before the region pack exists
status: accepted
date: 2026-12-16
deciders: @adityacubicles45
---

## Context

P1-H01 asks for plot starters in two markets: India's four plot sizes and
the UAE's unit types. It is marked **Needs F-03**, the region packs — and
F-03 is `todo`, owned by @rinkysiwach.

The two cheap ways out are both bad. Waiting blocks a ★ critical-path item
on someone else's queue. Hardcoding `if (region === 'IN')` in the picker
breaks G5 the day it is written, and G5 is the guardrail that decides how
much a third market costs us.

## Decision

Write the starters as region data now, in the shape F-03 will want, in the
place F-03 will live: `packages/core/src/regions/`, with the catalogue a
`Record<RegionId, StarterSpec[]>`. Nothing in the UI branches on a region —
the page reads `startersForRegion(region)` and renders whatever comes back,
so a third market is a key in that record and a tab appears.

What this file carries is only what the starters need: the plot or unit
sizes, the setbacks, floor height and wall thicknesses. It deliberately
does **not** attempt room names, area rules, Vastu, asset packs or the
units policy — those are F-03's, and guessing at them here would give
@rinkysiwach something to argue with instead of something to build on.
When F-03 lands it absorbs this module; `RegionId` is already the key it
will use.

Lengths are metres throughout (G2). Feet appear in the names and in the
cards, because an Indian site is "thirty by forty" and nobody says 9.14 m.

## The setbacks are the uncertain part

A plot starter has to put the house somewhere, and where it goes is the
setback. The table in `typicalIndianSetbacks` is banded by plot area, which
is how municipal tables are written, but it is **not** any one authority's
table: bye-laws differ by city, road width, corner plots and the number of
floors. The same is true of the UAE unit sizes, which are typical for the
type and not a developer's plan.

So the numbers are labelled as typical in the code, in a note under the
picker, and in the ROADMAP's region table, which already carries the
warning. They are good enough to start a drawing and not good enough to
sanction one. Confirming them with practising designers in both markets is
still open, and is the same open question the region table has.

## Consequences

- P1-H01 ships without waiting on F-03, and F-03 inherits a module and
  fifteen tests rather than a pile of starters to untangle from the UI.
- There are now two places that know a region exists — this module and,
  later, F-03's pack. That is a real cost, and it lasts exactly until F-03
  lands.
- A starter gives the shell, not the rooms. BHK layouts are P1-H02, and a
  starter that guessed at a layout would be in its way.
