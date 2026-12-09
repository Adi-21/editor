## 2026-12-10 · F-09 (part 2, done) · FloorplanPanel → 22 feature hooks; file is 785 lines

- **Did:** split the 4,770-line `FloorplanPanel` body, in its original order, into 22 hooks in `packages/editor/src/components/editor/floorplan/panel/` (`517726c`). `FloorplanPanel` now calls them in order, then renders the unchanged JSX. Layout and rules: [0003](../../decisions/0003-floorplan-panel-feature-hooks.md). Done on the same branch as part 1, at @adi-21's request: one branch for all of F-09.
- **Result:** F-09 done; PR pending.
  - `floorplan-panel.tsx` 5,019 → 785 lines (8,643 at the start of F-09); the largest hook is 584 lines.
  - Same 375 statements, same order, so the same hooks and effects run in the same sequence.
  - tsc 0 errors; biome 0 diagnostics even at info level; production build passes.
  - Headless smoke test of the built app in 2D: plan renders, hover, wheel zoom, drew a wall ("Wall 1"), Escape back to select. No errors except the 3D viewer's GPU init in a GPU-less browser.
- **Hit:** moving code into hooks gave 167 `useExhaustiveDependencies` infos. Setters and refs passed in as parameters no longer look stable to Biome. Fixed by appending exactly those names (105 setters, 50 refs, 1 constant) to the dependency arrays; identity is stable, so nothing re-runs. Never use Biome's "unsafe fix" here: it adds `ref.current`, which does change behaviour.
- **Learned:**
  - A component can be cut into hooks safely at any statement boundary where no earlier statement references a later binding. The TypeScript checker finds those boundaries in seconds; here, there were no forward references at all.
  - Typing hook inputs as `Pick<ReturnType<typeof useEarlierHook>, …>` gave 0 type errors on the first try, with no hand-written types.
  - Playwright's cached `chrome-headless-shell` plus a ~60-line Chrome DevTools Protocol script works as a smoke test even when the Chrome extension is unreachable.
- **Found (not fixed, out of scope):** in `floorplan/panel/use-scene-entries.ts`, `hasPendingItemMeshFootprints` is the constant `false`. That makes its effect in `use-move-previews.ts` dead, and the legacy stair list is always empty (registry-driven now). Candidates for a cleanup pass.
- **Next:** open the PR for `f-09-split-floorplan` (3 code commits + brain); set F-09 to `done` when merged.
- **Refs:** `836267a`, `77bb6b5`, `517726c`

## 2026-12-10 · F-09 (part 1) · floorplan-panel.tsx 8,643 → 5,019 lines

- **Did:** branch `f-09-split-floorplan`, two commits.
  - `836267a`: deleted 62 unreachable declarations (1,028 lines: zone label components, panel-layout persistence, roof/fence helpers, `formatArea`…), leftovers from when drawing moved to `packages/nodes`.
  - `77bb6b5`: moved the 211 remaining helpers into `packages/editor/src/components/editor/floorplan/` (12 modules plus 6 `layers/*.tsx`). `FloorplanPanel` keeps its file and its export.
- **Result:** part 1 done. tsc 0 errors (baseline 0), biome lint clean (baseline clean), production build passes (14 routes), no import cycles, and all 212 declarations unchanged (whitespace-insensitive diff; only two signatures re-wrapped).
- **Hit:** a fresh clone's app build fails with `Can't resolve '@pascal-app/mcp/storage'` until the packages are built. Logged as [app-build-cant-resolve-workspace-package](../../issues/app-build-cant-resolve-workspace-package.md); `AGENTS.md` now says to validate with `bunx turbo run build --filter=editor`.
- **Learned:**
  - For big mechanical moves, use the TypeScript compiler (`checker.getSymbolAtLocation` on every identifier) to get each top-level declaration's dependencies. That gives the dead-code set (anything unreachable from the exports) and lets you generate imports per module. Prove the move by comparing each declaration's text before and after.
  - Two traps: identifiers inside `typeof X` must count as type uses (or you get value imports in `types.ts`), and shorthand `{ foo }` needs `getShorthandAssignmentValueSymbol`.
  - The scripts lived in the session scratchpad and aren't committed.
- **Next:** part 2: split `FloorplanPanel` (~4,770 lines, one component) into hooks (viewport/pan-zoom, selection, drafting, guides) and sub-components. That needs a careful read, as its own PR.
- **Refs:** `836267a`, `77bb6b5`

## 2026-12-10 · F-00 · Audited the 2D editor; resolved every `?` in ROADMAP

- **Did:** audited the code (not a click-through) for the 7 unknown items and wrote each verdict, with `file:line` evidence, into its ROADMAP row.
- **Result:** done. 1 exists, 4 partial, 2 new:
  - P1-B05 curved walls **exists** (midpoint handle, `packages/nodes/src/wall/curve-tool.tsx`)
  - P1-A03 grid **partial**: adapts to zoom, no rulers, no custom spacing
  - P1-A11 context menu **partial**: floating action menu only; right-click suppressed (`floorplan-panel.tsx:8360`)
  - P1-B04 wall ops **partial**: auto split and merge only (`wall-drafting.ts:96`, `node-actions.ts:161`)
  - P1-J02 image export **partial**: 3D-canvas PNG screenshot only (`editor-commands.tsx:403`)
  - P1-A06 arrow nudge **new**
  - F-04 schema versioning **new**: no schema stamp; the store's `version` is a save counter
- **Hit:** nothing blocking. With zsh, quote `--include='*.ts'` in grep, or it fails with "no matches found".
- **Learned:** the 2D plan is SVG, but "Take Screenshot" grabs the first `<canvas>` (3D), so 2D image export (P1-J02) needs its own SVG → raster path, not that command. Wall merging happens inside `deleteNodesAction`, so manual merge/trim tools (P1-B04) can reuse `buildWallMergePlans`.
- **Next:** a designer should still click through `/scene` in 2D during Phase 1 testing to confirm the "partial" verdicts feel right. Assign the other ★ Foundations items (F-01, F-02, F-03, F-06, F-07, F-09).
- **Refs:** ROADMAP rows F-04, P1-A03, P1-A06, P1-A11, P1-B04, P1-B05, P1-J02

## 2026-12-10 · roadmap · Own roadmap and team brain set up

- **Did:** compared our fork with upstream `pascalorg/editor`: 1,465 commits behind at v1.1.6, with 35 conflicting files in a trial merge. Decided to build on our own roadmap. Wrote `ROADMAP.md` (Foundations, Phases 1–6, guardrails G1–G13, the India/UAE region reference, an upstream prior-art appendix) and set up `brain/` with templates, two decisions and three known issues. Added the `brain` skill and the brain rules to `AGENTS.md`. Pointed `open-pr` at our fork.
- **Result:** done.
- **Hit:** older notes said scene storage was in-memory. It's actually SQLite on local disk, which still doesn't persist on Vercel. Logged as [scenes-not-persisted-on-vercel](../../issues/scenes-not-persisted-on-vercel.md).
- **Learned:** `floorplan-panel.tsx` is 8.6k lines, a merge-conflict magnet for a team. Split it early (F-09).
- **Next:** assign the ★ Foundations items; F-00 (audit the 2D editor) first.
- **Refs:** [decision 0001](../../decisions/0001-own-roadmap-no-upstream-sync.md), [decision 0002](../../decisions/0002-phase-order-2d-first.md)
