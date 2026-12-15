---
id: 0006
title: Linear mirrors ROADMAP.md one-directionally; the file stays the source of truth
status: accepted
date: 2026-12-14
deciders: @adityacubicles45, @adi-21
---

## Context
Three people now work on Beeaver (@adi-21, @rinkysiwach, @adityacubicles45). ROADMAP.md holds ~124 items across Foundations and Phases 1–6, and claiming happens by editing a table row. That works for one person and gets slow for three: there is no way to see "everything assigned to me", no per-item history, and no board for standups. The team already runs Linear (Dotslashlab workspace, team `DOT`).

The risk of putting the roadmap in a tracker is two sources of truth that drift, which is exactly what `brain/` exists to prevent.

## Decision
Every roadmap item is mirrored into Linear, and **ROADMAP.md stays the source of truth**. The mirror is one-directional: when the two disagree, the file wins and Linear is corrected.

- One Linear project per phase: `Beeaver — Foundations`, `Beeaver — Phase 1: 2D Floor Plan Studio`, … `Beeaver — Phase 6: Real-estate brain`.
- Issue titles start with the roadmap ID (`F-01`, `P1-B01`), which is the join key between the two systems. `★` in the title and the `critical path` label carry over the roadmap's critical-path marker.
- Phase 1 and Phase 2 sub-sections become Linear milestones (`1.A Canvas and feel` … `2.I Building elements`).
- Issue descriptions carry the roadmap's *Today* state, the guardrails in play, the file/line evidence from F-00 and the upstream Pascal PR to read first — enough to start without re-reading the roadmap, never enough to replace it.
- Claiming, finishing and dropping still happen in ROADMAP.md, inside the PR that does the work; the Linear issue is moved to match.
- New ideas do not get created in Linear. They go to `brain/ideas/<slug>.md` and get an ID at the weekly triage, then a Linear issue.

## Why (and the alternatives we rejected)
- **Linear as the source of truth, roadmap deleted** → rejected: the roadmap's value is the ordering, the exit criteria, the guardrails and the *Today* audit read as one document. A board of 124 cards does not carry that, and agents read the file at the start of every task (`.agents/skills/brain/SKILL.md`).
- **Two-way sync (a bot or GitHub Action)** → rejected: the join is a markdown table; a sync bot is a build-and-maintain cost before we have a single paying user, and merge conflicts in ROADMAP.md would become bot-vs-human conflicts.
- **Only mirror the current phases (F and Phase 1)** → rejected: Phases 2–6 are what the board is for when someone asks "what comes after 2D". Their issues sit in Backlog at no priority, so they cost nothing to carry; Phase 2 is rewritten at the Phase 1 gate anyway.
- **Nothing: keep claiming by editing the table** → rejected: with three people this gives no "assigned to me", and stale claims only surface at the weekly sync.

## Consequences
- Easier: per-person queues, standups, and seeing the critical path at a glance.
- Harder: two places to update when an item changes state. The cost is one extra click per transition, and it is only acceptable while the direction stays one-way.
- We owe: at the weekly triage, a 2-minute reconciliation — walk the ★ rows and fix any Linear issue whose status or owner disagrees with the file.
- When a phase gate reshapes a phase (Phase 2 at the Phase 1 gate), the Linear project is rebuilt from the file, not patched issue by issue.
