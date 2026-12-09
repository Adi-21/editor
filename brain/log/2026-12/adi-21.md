## 2026-12-10 · roadmap · Own roadmap and team brain set up

- **Did:** compared our fork with upstream `pascalorg/editor`: 1,465 commits behind at v1.1.6, with 35 conflicting files in a trial merge. Decided to build on our own roadmap. Wrote `ROADMAP.md` (Foundations, Phases 1–6, guardrails G1–G13, the India/UAE region reference, an upstream prior-art appendix) and set up `brain/` with templates, two decisions and three known issues. Added the `brain` skill and the brain rules to `AGENTS.md`. Pointed `open-pr` at our fork.
- **Result:** done.
- **Hit:** older notes said scene storage was in-memory. It's actually SQLite on local disk, which still doesn't persist on Vercel. Logged as [scenes-not-persisted-on-vercel](../../issues/scenes-not-persisted-on-vercel.md).
- **Learned:** `floorplan-panel.tsx` is 8.6k lines, a merge-conflict magnet for a team. Split it early (F-09).
- **Next:** assign the ★ Foundations items; F-00 (audit the 2D editor) first.
- **Refs:** [decision 0001](../../decisions/0001-own-roadmap-no-upstream-sync.md), [decision 0002](../../decisions/0002-phase-order-2d-first.md)
