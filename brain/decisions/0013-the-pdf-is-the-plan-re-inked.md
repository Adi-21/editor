---
id: 0013
title: The PDF is the plan on screen, re-inked for paper
status: accepted
date: 2026-12-16
deciders: @adityacubicles45
---

## Context

P1-J01 wants a measured sheet: A4 or A3, 1:50 / 1:100 / fit, a title
block, colour or black-and-white. It is a Phase 1 exit criterion, and the
roadmap points at upstream Pascal PR #636 as prior art.

That prior art turned out to be a dead end for us. #636 only *exports* a
function; the export itself is a 37 KB module plus a PDFKit document and
renderer, standing on `annotation-visibility` and on registry-layer
helpers our fork never took. Porting it means porting all of that, into a
fork that has since moved, and inheriting PDFKit — which wants fonts
shipped with it — for a sheet that needs one typeface.

## Decision

Draw the sheet from the plan that is already on screen.

The 2D panel's SVG has metres as its user units. That is the whole trick:
a metre of building becomes a millimetre of paper by one multiplication,
so 1:50 is exact and a print can be measured with a scale rule. The
export copies two layers out of the live SVG — the property line and the
registry layer, which is every committed node — and leaves the editing
furniture (grid, guides, drafts, marquee, handles) on screen. What you see
is what prints, and the sheet cannot drift away from the editor, because
there is no second renderer to keep in step.

The page itself is decided in `sheet-layout.ts`: pure millimetre maths,
no DOM, fully tested. `jspdf` + `svg2pdf.js` turn the copy into vector
PDF; both are MIT, both are loaded only when someone exports.

## Two things cannot be copied as they are

**Sizes that are screen sizes.** Line weights (`vector-effect="non-
scaling-stroke"`) and text are sized in screen pixels at the current zoom,
which says nothing about paper — copied verbatim, a 1px hairline becomes a
one-metre-wide stroke. Both are converted: pixels at the live zoom to a
printed weight in millimetres, then back into metres. The plan's own
hierarchy survives, clamped so nothing prints too fine to see.

**Colour.** The plan is drawn on the editor's surface, not on paper. The
export reads that surface and, when it is dark, flips lightness while
keeping hue, so a white wall prints black and a blue zone still prints
blue. Black-and-white resolves every stroke to black and lets pale fills
drop out to paper, which is what a site print wants.

## Where the sheet deliberately differs from the screen

Twice, because printing the screen exactly would be wrong:

- **Label halos are dropped.** On screen a halo keeps a label legible over
  the plan beneath it. PDF has no `paint-order`, so a halo would be
  painted over the letters rather than behind them — the first sheet came
  out with a blank white label where the area should be.
- **Upright labels are un-rotated.** The plan is drawn rotated 90°, which
  carries labels round with it, so an area read sideways. A label that
  defines no rotation of its own is meant to read upright, so the sheet
  undoes the view rotation for it. One that does carry a transform — a
  dimension running along its line — keeps it.

The screen has the same sideways-label problem and it is still there; it
belongs with the UX track's other plan-legibility items, not here.

## Overflow is refused, not clipped

A scale that does not fit the page is the one failure a drawing must not
hide: a clipped plan looks like a plan. The dialog draws the sheet it is
about to produce, turns it red when the drawing runs off, names the scale
that would fit, and will not export. Fit-to-page picks from the issued
scales (1:20 … 1:1000) rather than computing whatever fills the page,
because a sheet that says 1:87 cannot be measured against.

## Consequences

- The export is tied to the 2D panel being mounted. That is the right
  coupling — the sheet *is* the plan — but it means no server-side render,
  so P2's "email the client a PDF" will need this to run in a browser.
- `FloorplanSheetFields` is the title block P1-E05 will own. For now the
  fields are remembered per person in local storage, because the same
  designer issues sheet after sheet; E05 should move them into the scene
  and this dialog should then read them from there.
- Dimensions and dimension chains (P1-E01 / P1-E02) are not in this branch
  yet. They are registry geometry like everything else, so they will print
  — but the first sheet with dimensions on it is worth looking at.
