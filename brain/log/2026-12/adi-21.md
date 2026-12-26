## 2026-12-26 · F-15 · Landing page fixes after the walnut rebrand

- **Did:** in `apps/landing-page`:
  - The cookie question waits until the visitor scrolls past the hero, because it covered the 2D / 3D / Walk dock. The dock says 2D again instead of Plan.
  - The sound for "Ask MetaSiti" is set up once scrolling stops, not during it.
  - Pink and purple left in `hero-palm-grove.png`, `living-room.png`, `evening.png` and `editor.webp` is now oak.
  - The recolouring had left green specks in the clouds of the 61 footage frames. The sky is the original again.
  - `hero-wide.webp` and `hero-tall.webp` retaken from the live scene: the old ones had a green umbrella and wall edges.
  - Phones held upright load `public/media/house-tall/`, 5.1 MB instead of 13.4 MB, at the same height.
- **Result:** scripted full scroll on a Mac: no frame over 33 ms (0.1 to 0.2 s pause before). Typecheck and unit tests pass.
- **Hit:** [the pause](../../issues/landing-3d-freezes-and-flicker.md).
- **Next:** try it on a real Android phone. `wiki/brand/metasiti-theme.md` still names the first view Plan: agree on one word.

## 2026-12-25 · F-15 · Landing page hero, joins between sections and smooth scrolling

- **Did:** in `apps/landing-page`:
  - Hero: words on the left, the live house on the right, and a dock (`components/hero-dock.tsx`) that switches it between 2D, 3D and Walk. The "Experience the impossible" opening is gone.
  - Sections: the film dissolves into the tower, and everything below the tower shares one night background.
  - Rounded shapes throughout, arrows in circles, a larger mark in the bar and footer, and a rounded editor picture.
  - Car model 4.99 MB to 0.56 MB, editor picture 1.4 MB to 0.12 MB.
- **Result:** ready for review. Scripted full scroll on a Mac: longest freeze 2.6 s before, none after. No shader programs built mid-scroll (about 90 before).
- **Hit:** [freezes and flicker](../../issues/landing-3d-freezes-and-flicker.md).
- **Next:** try it on a real, low-cost Android phone. A phone still downloads about 11 MB. The links in the README's "What still needs connecting" are still open.

## 2026-12-21 · P1-B01 · Wall chaining, typed length and angle, room auto-close

- **Did:** F-04 merged (PR #20) → `done`. Swapped the order of P1-B01 and P1-B02: alignment needs to know the run's direction.
  - `packages/editor/src/store/use-wall-draft.ts`: one draft for 2D and 3D ([0019](../../decisions/0019-one-wall-draft-typed-angles.md)). `tools/wall/wall-draft-geometry.ts`: the pure part.
  - Bar in the bottom menu (`action-menu/wall-draft-tray.tsx`): live length and angle, typed to set them, and Finish. Any digit goes to Length, Tab to Angle, Enter places. With no pointer movement a typed length turns a right angle, so four lengths make a room. On phones the bar shows only while drawing.
  - The 2D plan shows the length on the wall being drawn. `parseAngle` added to the units module.
- **Result:** ready for review. Unit tests 899 pass (32 new), check-types 9/9, build passes, e2e 16/16 (3 new). Checked with a GPU in 2D, 3D, split and a 390 px touch screen: 3 walls drawn in split give 3; a room typed in 3D at 30° closes; undo mid-run steps back one corner.
- **Fixed on the way:**
  - Split view created every 2D-drawn wall twice. Slab and fence still do: [issue](../../issues/split-view-draws-slabs-and-fences-twice.md).
  - Walls from an off-grid corner came out crooked, because the angle snap rounded to the grid afterwards. Fences share the fix.
  - A corner within rounding error of a wall's end split that wall and left a zero-length one.
- **Learned:** Playwright can run 3D on a Mac (flags in the issue above), so 3D tools can be checked without Chrome by hand.
- **Next:** P1-B02 on top of this draft.

## 2026-12-21 · F-04 · Saved scenes carry a format version; migrations and fixtures in CI

- **Did:** development now happens in Dotslashlab/metasiti. Local `main` fast-forwarded to its `dc6b0564a`, no conflicts.
  - Core: `packages/core/src/schema/scene-version.ts` (`SCENE_SCHEMA_VERSION = 1`, `sceneMigrations`, `migrateSceneGraph`, `stampSceneGraph`, `SceneSchemaVersionError`) and `useScene.loadSceneGraph`. `migrateNodes` is now `repairNodes`: idempotent, runs on every load.
  - Every writer stamps and every reader migrates: autosave, both JSON exports, templates, the share page, live updates, `/api/scenes`, and the MCP save/load/variant/photo tools. The table is in the [wiki page](../../../wiki/architecture/scene-versioning.md).
  - Fixtures: 3 pre-F-04 scenes (a real May-2026 scene with neutral names, a walls-only plan with nested site children, generated legacy shapes) and 1 in today's format. Each must migrate, load with every node valid, lose nothing, and reload unchanged.
- **Result:** ready for review. Unit tests 867 pass, check-types 9/9, build passes, e2e 13/13, Biome clean on changed files. Checked in headless Chromium: template and drawn room stored with the stamp, export stamped, old file imports, a version-99 scene shows a message with no write and unchanged data.
- **Fixed on the way:**
  - A scene that failed to load was replaced by an empty one, which autosave then wrote over the real scene. A failed load now shows an error and keeps autosave off.
  - Settings → Load Build refused old exports the editor itself can open, because it validated nodes before the load-time repairs.
  - A roof segment saved with `roofHeight` and no `children` lost its pitch repair (`use-scene.ts`, `repairNodes`).
  - A live update that failed to apply still advanced the editor's save version, so the next save could overwrite it.
- **Learned:**
  - zod strips unknown keys, so every schema a graph passes through has to list `schemaVersion`.
  - The MCP server never registers node kinds, so per-kind `NodeDefinition.migrate` can't cover it ([0018](../../decisions/0018-scene-format-versioning.md)).
- **Next:** PR for F-04. P1-K01 (version history, unmerged) should stamp its checkpoints and load them with `loadSceneGraph`. Then P1-B02.

## 2026-12-10 · F-02 · Units module; lengths and areas follow the unit toggle everywhere

- **Did:** F-06 merged (PR #4) → `done`.
  - Built `packages/core/src/lib/units.ts`:
    - `formatLength`: ft-in with ½…1/16" fractions, plus ft, in, m, cm and mm.
    - `formatArea`: m², sq ft and sq yd.
    - `parseLength`: `10'6"`, `10'-6"`, `5'6`, `6 1/2"`, `3.2m`, `1m 20cm`, `+ - * /` and brackets.
  - Replaced 7 copies of `formatMeasurement`, 6 hard-coded `m`/`m²` label sites and 2 copies of the conversion constants.
  - The 2D builders (wall, fence, opening dimensions, room labels) get the unit via `GeometryContext.viewState.unitSystem` ([0004](../../decisions/0004-units-module.md)).
  - `MetricControl` and `SliderControl` parse typed lengths.
  - The reference-scale "Real length" field accepts `12'6"`.
  - Wiki page: `wiki/architecture/units.md`.
- **Result:**
  - 60 new unit tests (core 166 → 226; all 655 pass).
  - e2e 3 → 7 tests (metric and imperial wall labels, typed `10'6"` resizes a wall, closed room labelled in sq ft); 21/21 over `--repeat-each=3`.
  - check-types 9/9; build passes.
  - Metric labels keep their values. Only spacing and trailing zeros changed in a few places: tree names `Zone (12.5 m²)`, site `Perimeter 45.3m`, stair/roof `1.2m×3.5m`, solar panel `1.7m × 1m`, and the reference label `3.5m`.
- **Fixed on the way:**
  - In imperial mode, 2D wall/fence/opening labels and every area showed metric.
  - The reference-scale field pre-filled the drawn length in metres while its dropdown said Feet.
  - An invalid reference length was silently replaced with `0.0001` on blur; it now shows an error instead.
- **Learned:**
  - `biome.json` excludes `**/components/ui`, so files there are never formatted or linted; format them by hand.
  - The wall dimension in 2D only renders while the wall is selected.
  - The wall tool takes two clicks per wall, and Escape leaves the tool.
- **Not done (by design):** `SliderControl` fields (261 of them, e.g. wall Length/Height) still *show* metres in imperial mode. That's P1-A08, whose row now says so.
- **Next:** PR for F-02. Next candidates: F-04 (schema versioning), or P1-F01/P1-A08, which build directly on this.

## 2026-12-10 · F-06 (done) · Playwright 2D tests in CI; F-06 ready for review

- **Did:**
  - @adi-21 approved and installed `@playwright/test` 1.65.2. It uses Chromium build 1255, which was already cached, so nothing downloaded.
  - Added `apps/editor/playwright.config.ts` and `apps/editor/e2e/floorplan.e2e.ts`: render + wheel zoom; draw a wall → "Wall 1"; click the wall + Delete → level empty. They run against the production build (`next start` on port 3100).
  - CI installs headless Chromium (`--only-shell`), runs the suite, and uploads the report and traces on failure (`4ca23a2`).
- **Result:** F-06 done; PR pending.
  - e2e 3/3 pass, and 15/15 with `--repeat-each=5`.
  - Unit tests 595/595; check-types 9/9; build passes; Biome clean on changed files.
- **Learned:**
  - The toolbar's tool buttons are icon-only with no accessible names. Tests open the editor in a known state by seeding `localStorage['pascal-editor-ui-preferences']` (`{ phase, mode, tool, viewMode }`) rather than clicking icons. Giving tool buttons `aria-label`s would help users (G8/G9) and tests alike.
  - Failing tests on any console error except the known no-GPU one catches runtime regressions that assertions miss.
  - CI has only been run locally (same commands); its first real run is the F-06 PR itself.
- **Next:** merge F-06 → set `done`. New 2D features should add an e2e test next to `floorplan.e2e.ts`.
- **Refs:** `8ca9393`, `e147a9d`, `c74eec26`, `4ca23a2`

## 2026-12-10 · F-06 · Root `bun run test` green (595 tests) + CI on every PR; Playwright pending

- **Did:** F-09 merged as PR #3; set to `done`. Started F-06 on branch `f-06-tests-ci` (3 commits so far).
  - `8ca9393`: fixed custom slab/shelf colors rendering white ([issue](../../issues/node-material-clone-drops-color.md)).
  - `e147a9d`: `bun run test` runs every package's tests. Also made `check-types` depend on `^build`.
  - `c74eec26`: `.github/workflows/ci.yml` runs Biome on changed files, then build, typecheck and tests, on every PR. It replaces `mcp-ci.yml`.
- **Result:** 595 unit tests pass (core 166, mcp 281, nodes 126, editor 11, apps/editor 8, viewer 3). Before: 7 failures, 2 test files that couldn't load, and 3 packages with no test script. `bun run check-types` (9 packages) and `bun run build` (7 tasks) pass; no env vars needed.
- **Hit:**
  - `three-mesh-bvh` 0.9.9's CommonJS build crashes under Bun: [bun-test-superclass-is-not-a-constructor](../../issues/bun-test-superclass-is-not-a-constructor.md).
  - `bun test` in `core` and `viewer` also ran the compiled tests in `dist/`, doubling every count. `bunfig.toml` `[test] root = "src"` fixes it.
  - Three tests were stale against deliberate upstream changes:
    - stair openings grew in `3800bd7`;
    - the spawn icon became an image in `6a1d853`;
    - the registry drift test compared nothing, because `z.literal().default()` has no `.value`.

    Each was confirmed by running the tests against the historical code before changing them.
- **Blocked:** adding `@playwright/test` (a new dependency) was refused by Claude's permission check; it needs @adi-21's approval.
- **Learned:**
  - `bun test` is Bun's runner for the current folder; the repo-wide script is `bun run test`. Likewise, `bun build` is the bundler, not our build (SETUP.md had this wrong).
  - Biome's `ci --changed --since=origin/<base>` lets CI enforce lint without first cleaning ~19 old errors in untouched files.
- **Next:** with Playwright approved, port the headless 2D smoke test (render, zoom, draw a wall, Escape) to `apps/editor/e2e/` and add a CI job. Then open the PR.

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
