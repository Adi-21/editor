---
title: The user experience gets its own tracked track, and a design-system guardrail
date: 2026-12-16
status: proposed
deciders: adityacubicles45 (proposing), adi-21 (G14 sign-off), rinkysiwach
---

## Context

The product's headline is the experience: the person who matters most is a
buyer being shown a home, and the thing they see is `/scene/<id>/present`.

The hands-on audit (`docs/ux-audit-2026-12.md`, 2026-12-16) found that nothing
in the roadmap owned that. Phases 1 and 2 build the authoring tool across 85
items; the viewing experience appeared only as a Phase 3 epic. Meanwhile
`packages/ui/src` was still the Turborepo starter, so there was no shared
substance to raise the visual bar with — each surface styles itself, and
`docs/ux-redesign.md` diagnosed exactly that in May without the design work
ever being built.

Three things were therefore true at once: the buyer's screen had no owner, the
craft layer had no home, and the design system had no existence.

## Decision

1. **Guardrail G14 — one design system, no local styling.** Colour, type,
   spacing, radius, elevation and motion come from the tokens in `packages/ui`;
   shared UI comes from its primitives. A surface never defines its own
   palette, type scale or easing. Like every guardrail, a reviewer blocks a PR
   that breaks it. *Proposed — needs @adi-21's sign-off, since the guardrail
   list is a contract we all signed.*

2. **Foundations F-14 → F-17.** The design system itself (F-14), applying it to
   what already exists (F-15), motion and feedback (F-16), and a UI copy and
   failure standard (F-17). They are foundations, not polish: everything built
   after them either uses them or has to be redone.

3. **Phase 1 § 1.L — The buyer's experience.** Seven items covering arrival, a
   property header in the viewer's own words, room-by-room with a guided path,
   contacting the builder, the mobile layout, demoting the file exports, and
   the link preview. In Phase 1 rather than Phase 3 because the share link
   already exists and is already how anyone sees our work.

4. **Phase 1 § 1.M — Craft and polish.** Seven items for the editor's small
   things: one hint at a time, every control named, a first move on an empty
   canvas, save state, chrome hierarchy, rendered previews, our own mark.

5. **Nobody owns them yet.** The Owner column is `—` across all eighteen.
   Claim at triage — the three of us already hold 24 critical-path items, and
   assigning this on top without a conversation would be fiction.

## Alternatives considered

- **Leave the buyer's experience in Phase 3.** Rejected: that was the status
  quo, and it means every link we send between now and then is the version the
  audit describes.
- **Fix the surface problems one by one as they are noticed.** Rejected: it is
  what produced the current state. Without F-14 each fix is another local
  style, and G14 exists to stop that.
- **A whole new phase for UX.** Rejected: a separate phase implies UX happens
  after the features, which is the mistake. It belongs inside the phase that is
  running now.

## Consequences

- Phase 1 grows from 57 items to 71, so "70% done" moves further away.
  Deliberate: the extra items are things we would have had to do anyway before
  anyone could be shown this product.
- F-14 is upstream of P1-M05 and most of 1.L's visual work, so it should start
  before the craft items, not alongside them.
- The three audit blockers — `templates-crash-on-use`,
  `walls-missing-in-3d`, `present-view-blank-while-loading` — are issues, not
  roadmap items. They came first, and were fixed the same day (PR #9): none of
  this track would have been visible while the primary entry path threw and 3D
  showed no walls. P1-L01 starts at `partial` because its arrival frame went in
  with that fix; its load-time half is untouched.
- Linear now mirrors all of it: DOT-193 → DOT-210, in the Foundations project
  and under two new Phase 1 milestones, per [0006](0006-linear-mirrors-roadmap.md).
