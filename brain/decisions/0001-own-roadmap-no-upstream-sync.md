---
id: 0001
title: Build on our own roadmap; stop syncing with upstream Pascal
status: accepted
date: 2026-12-10
deciders: @adi-21
---

## Context
This repo is a fork of `pascalorg/editor` (MIT). The last sync was at upstream commit `bb5ce68` (2026-05-22); our package versions are 0.8.0. By 2026-12-09:
- Upstream was **1,465 commits / 806 PRs ahead**, at v1.1.6.
- A trial merge (`git merge-tree`) showed **35 conflicting files**: the app shell, `floorplan-panel.tsx`, camera controls, lights, and the items/settings panels.
- Upstream deleted the `/scene` routes our redesign lives in, dropped Vercel for Docker + SQLite, and is mid-way through a large core refactor.

Their direction (AI agents, US-style houses, a self-hosted engine) differs from ours: 2D-first plans for India and the UAE, then 2D → 3D, then a real-estate company platform.

## Decision
We follow `ROADMAP.md` and do not merge or rebase onto upstream. Upstream is a **read-only reference**: before building an item, check how they did it (see the ROADMAP appendix) and port specific code when that's cheaper.

## Why (and the alternatives we rejected)
- Re-applying our 15 commits onto upstream 1.1.6 → rejected. We would inherit their app shell, hosting model and an ongoing refactor that doesn't serve our roadmap, and we would have to repeat the exercise every few months.
- Merging upstream into our branch → rejected for the same reasons, with worse conflicts.

## Consequences
- Bug fixes, security updates and dependency upgrades are now our job (F-13).
- Code we port must keep the MIT copyright notice, and the commit message must name the source PR.
- Package names stay `@pascal-app/*` internally for now. Renaming them is a separate decision, when we publish anything.
