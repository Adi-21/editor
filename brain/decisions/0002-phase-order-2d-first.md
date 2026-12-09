---
id: 0002
title: Phase order — 2D floor plan first, then 2D→3D, tablet/AR/VR, app shell, agents, real-estate brain
status: accepted
date: 2026-12-10
deciders: @adi-21
---

## Context
Until now the work ran as two tracks: Track A, a designer UX redesign (`docs/ux-redesign.md`), and Track B, a tablet-first floorplan → 3D flow (`docs/market-v1-tablet.md`). The product now targets India and the UAE, and needs one ordered plan the whole team can follow.

## Decision
1. **Foundations + Phase 1, the 2D Floor Plan Studio.** Make everything doable in 2D Figma-smooth: assets, measurements, and India/UAE conventions. Ship most of 2D before moving on.
2. **Phase 2, 2D → 3D**, the top product focus after 2D: one-click 3D, image → plan, image/design → 3D, asset placement, auto-furnish, walkthrough, camera angles from every side, colours and composition, and new building elements (stairs, roofs, landscaping, structure, MEP).
3. **Phase 3:** tablet, then AR and VR.
4. **Phase 4:** app shell and hosting.
5. **Phase 5:** agents, harness, performance and automation.
6. **Phase 6:** the real-estate brain, a company platform with shared resources, data, access control, tasks and automations.

## Why (and the alternatives we rejected)
- The 2D plan is the source every later feature derives from (3D, auto-furnish, walkthroughs, area statements, brochures). If it isn't precise and pleasant, nothing downstream works.
- Tablet-first (the old Track B order) → moved to Phase 3. Touch support is kept cheap by guardrail G8 instead.

## Consequences
- `ROADMAP.md` supersedes the phase plans in `docs/ux-redesign.md` and `docs/market-v1-tablet.md`. Those stay as design reference.
- Because the later phases (teams, agents, the company brain) aren't built yet, the guardrails in `ROADMAP.md` (G1–G13) apply from day one so those phases arrive additively.
