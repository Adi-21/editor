## 2026-12-17 — P1-J02, the plan image

**What it is.** Share → Plan image, and `Export Plan as Image` in the
palette. Five sizes: WhatsApp, Instagram post (4:5), Instagram square,
Story (9:16) and a 3000px hi-res PNG. The caption under the drawing is
the project and the level, and it can be turned off.

**It is the PDF's sheet, rasterised.** `sheet-source.ts` already did the
hard part for J01: it clones the property line and the registry layer out
of the live 2D panel and hands back an SVG whose user units are metres.
J02 takes the same sheet and the same `prepareForOutput`, and the only
new code is the part that turns an SVG into pixels. One source, two
outputs; nothing had to be rendered twice.

**A raster is kinder than a PDF.** The PDF has to resolve text to one of
fourteen built-in faces and has no paint-order, so J01 drops label halos
and falls back to Helvetica. An image is drawn by the browser, so the
plan keeps the real font stack and the whole colour stack. There is no
mono mode here either: these go to a phone, not a plotter.

**Two ways to fit, because the destinations differ.** A fixed frame
(`canvas`) fits the plan inside the exact pixel size a feed wants — 4:5,
1:1, 9:16 — and accepts whitespace on the short axis. `longest-edge` does
the opposite: it caps the long side and cuts the frame to the plan, so
nothing is padded and nothing is cropped. WhatsApp recompresses what it
is given, so the right thing to send it is a frame with no slack.

**What "Take Screenshot" actually did.** It called `toDataURL` on the
first `<canvas>` on the page — the 3D view — at whatever size the window
happened to be. That is a real feature, so it stays, but it is now
labelled `Screenshot the 3D View`, because the thing people were looking
for under "screenshot" was the plan.

**Re-inking is inherited and still right.** `print-ink` flips lightness
and keeps hue when the plan was drawn on a dark surface. Paper is white
whether it is paper or a JPEG, so the image wants exactly the same
treatment, and gets it for free.

**Verified in the app** on the Living room template: WhatsApp 1388×1663
JPG, Instagram square 1080×1080, hi-res 2602×3000 PNG with no caption
band, walls re-inked to black on white, the area label and the caption
both rendered. The PDF still writes `%PDF-1.3`, so J01 did not move.

## 2026-12-16 — P1-J01, the floor plan PDF

**What it is.** Share → Floor plan PDF. A4 or A3, portrait or landscape,
1:50 / 1:100 / fit, colour or black-and-white, title block, and a preview
of the sheet you are about to get. Measured properly: at 1:50 a metre of
building is twenty millimetres of paper, so the print can be read with a
scale rule.

**The prior art was a dead end.** Upstream #636 only exports a function;
the export behind it is 37 KB plus a PDFKit document and renderer standing
on modules our fork never took. Porting that is a bigger job than writing
ours, and it buys a second renderer to keep in step with the first.

**The trick is that the plan is already to scale.** The 2D panel's SVG has
metres as its user units, so the sheet is a copy of two of its layers and
one multiplication. Reasoning in
[0013](../../decisions/0013-the-pdf-is-the-plan-re-inked.md).

**Three bugs the first sheets taught me.**
1. Two walls were missing. `getBBox` on a group reports its contents
   *before* that group's own transform, and the plan is drawn `rotate(90)`
   — so the page was sized for a building lying the other way round and
   the viewBox cut off what stuck out. Fixed by putting the rotation on an
   inner group and measuring the outer one. Worth remembering: this will
   bite anything else that measures the plan.
2. The area label printed blank-white. It is drawn with a white halo and
   `paint-order: stroke`, and PDF has no paint-order, so the halo painted
   over the letters. The sheet drops halos — on white paper they buy
   nothing.
3. The label read sideways, because the view rotation carries labels round
   with it. The sheet un-rotates labels that define no rotation of their
   own. **The screen still reads sideways** — that is a UX-track item, not
   mine today.

**Also for the UX track:** the site boundary is drawn with
`stroke-width="0.08"` under `vector-effect="non-scaling-stroke"`, which
means 0.08 of a screen pixel — a property line you can barely see. Same
family as the handle hover rings from P1-E02. The PDF is immune (it
re-weights every screen-space stroke), but the screen is not.

**What I did not test:** openings and dimensions on a sheet. Dimensions
(E01/E02) are not in this branch, and my hand-built door graph was
rejected by the schema. Both are registry geometry like the walls, so they
should print — but the first sheet with a door and a dimension chain on it
is worth a look.


## 2026-12-16 — P1-E02, dimension chains

**What it is.** A `dimension-chain` kind: pick a side of the plan, get the
three bands a working drawing carries — openings (wall end → jamb → jamb →
wall end), room to room, and the overall span — stacked outwards from the
building. One click places it; the tool reads the pointer against the plan
bounds and takes the nearest side.

**It stores the question, not the answer.** The node holds a side, three
band toggles and two distances. Every segment comes out of
`buildDimensionChain` in `packages/core/src/services/dimension-chains.ts`,
recomputed each render from the live walls and openings — so widening a
door from 0.9 to 1.4 redrew its band as 2.3 / 1.4 / 1.3 with nothing to
refresh. A band with fewer than two segments is dropped rather than drawn
as the overall span twice, and hidden bands close the gap instead of
leaving a hole. Reasoning in [0011](../../decisions/0011-dimension-chains-are-derived.md).
18 tests on the service.

**Two things were broken underneath, both found by the feature not working.**

The 2D-only view mounts no registry tool at all. The 3D pane is kept
mounted "to avoid destroying the WebGL context" but hidden with
`display: none`, and R3F only builds the canvas tree once it measures a
non-zero box — so with the plan alone on screen there was no `ToolManager`,
and the dimension tool from P1-E01 had the same problem the moment anyone
left split view. The pane is now hidden with `position: absolute;
visibility: hidden` instead, which keeps its size.

Every `hit-line` in the plan was a third of a pixel wide.
`floorplan-registry-layer` multiplied `strokeWidthPx` by `unitsPerPixel`
*and* set `vector-effect="non-scaling-stroke"`, which already means screen
pixels — 16px became 0.27px. Walls hid it because their body polygon is
clickable; a chain is nothing but its hit line, so it could not be
selected at all. The same double-scale was on the endpoint and edge-handle
hit strokes. The visible hover rings have it too, but fixing those changes
how every handle in the editor looks, so they are left for the UX track.

**And the bridge from P1-E01 was too wide.** The capture-phase handler
that routes plan clicks to the armed registry tool fired for *any* kind in
the registry — and wall, slab and the openings are registry kinds, so
arming the wall tool meant every click was swallowed and re-emitted as
`grid:click` with nothing left for the panel's own wall flow. Six e2e
tests caught it on CI, which is the first time that suite has earned its
keep. It now uses a narrower flag: a registry tool with no plan-side flow
of its own.

**Open.** The inspector names sides by compass while the plan draws the
building rotated, so "North" need not be the top of the screen. Waiting on
P1-E04's north arrow rather than inventing screen-relative names.


**2026-12-21, on meeting project units and wall chaining.** Merged `main`
(P1-F01 project units, P1-B01 wall chaining, F-04). The units setting can now
be a `ProjectUnits` object, so the three places that typed it as
`'metric' | 'imperial'` no longer compiled: the dimension text, the chain
bands and the inspector take `UnitSystem` and pass `lengthFormatFor`, so a
reading honours the project's inch fraction like a wall label does. In
`use-tool-state.ts`, `main`'s `placesOnFloorplanGrid` defines the grid-tool
flag and the click bridge's narrower flag is derived from it.

Tried in the app on the merged code, 2D view, a four-wall room: an aligned
dimension between two wall corners reads 9'10" and 14'9", and a chain on one
side reads 6'7" + 14'9" over 21'4". Drawing walls with the chaining tray still
works beside it.

Seen while testing, not caused by the merge: a click made in the instant
after choosing a tool can reach the tool that was active before, because the
tools live in the 3D canvas tree and swap a render later. In a background
tab running at 1 FPS that window is about a second, and stray clicks went
to the wall tool and split an existing wall. Worth closing by having the plan drop clicks until the new tool has
mounted.

## 2026-12-16 — P1-E01, the dimension tool

**What it is.** A `dimension` kind: aligned (measures the span), linear
(projects it onto x or y) and angular (two legs from a corner). It ships
`floorplan` and no `geometry` — an annotation, 2D only, invisible to 3D
per G1. Everything hangs off `packages/core/src/services/dimensions.ts`,
which is pure: resolve anchors, collect snap candidates, build the
geometry, measure. 17 tests there, 10 on the builder.

**The anchors are the point.** A dimension that stores two numbers is
lying the moment someone drags the wall. So an endpoint also stores
`{ nodeId, feature }` — a wall's end or midpoint, an opening's jamb or
centre — and the builder re-reads that node every render. Written up in
[0010](../../decisions/0010-dimensions-anchor-to-features.md).

**What took the time: the 2D plan swallowed the clicks.** The tool is a
registry `def.tool` driven by the event bus, and the floor-plan panel does
bridge its pointer events onto `grid:*` — but only from
`handleBackgroundClick`, so only for clicks that land on empty plan. A
dimension is aimed at a wall corner, which is a node, whose own handler
selects it and stops the event. Fixed at the panel's SVG with an
`onClickCapture` that forwards the click to whichever registry tool is in
build mode, ahead of any node handler. That also fixes the shelf tool
(clicking a slab to place a shelf used to select the slab), and it is why
every registry-driven placement tool now works in the 2D view, not just
in 3D.

Two follow-ons from that same handler: a click that lands on a drag
handle has to be left alone, or releasing a handle drops a stray point —
hence `data-floorplan-handle` on the handle groups in the registry layer.
And the capture runs in the capture phase on purpose: the handles'
`onClick` stop is a bubble-phase stop and would never have seen it.

**Three smaller things worth remembering.**

- `LevelNode.children` is a hand-written union of child id types. A new
  kind that lives on a level has to be added to it or every save fails
  the API's `AnyNode` re-validation with a 400 — and the editor shows
  "Save failed (400)" with nothing to say which node was at fault.
- Committing the node from inside a `setPlaced` updater creates a scene
  node during React's render pass. React says so ("Cannot update a
  component while rendering a different component"). The click handler
  now keeps its points in a ref and commits outside the updater.
- The plan snaps the pointer to its own grid *before* the tool sees it,
  so at the default half-metre step a click can arrive 0.25 m from the
  corner it was aimed at. A 0.35 m feature radius missed; 0.6 m catches
  it. A screen-space radius would be better still, but the affordance
  contract has no `unitsPerPixel` to compute one from.

**Left undone.** The 2D plan draws no snap highlight while the tool is
armed — you get the grid crosshair the panel already draws, not "this
will attach to that wall's midpoint". The 3D view does show it (the
cursor dot turns teal). That gap belongs with the UX track, G14 / 1.L.

## 2026-12-16 — the three blockers, fixed

**Templates.** One line: `builders.ts` passed a node object where every sibling
passes an id, so `buildRoom()` threw at `SiteNode.parse` before any network
call, and the page printed the Zod issue array at the user. Fixed, plus a human
message with the detail going to the console instead.

**Walls in 3D.** Same file, different bug, and the more interesting one. The
template graph set `children` but never `parentId`, and the hierarchy is
load-bearing in both directions: 2D traverses `children` (so the plan looked
right), while `wall-system.tsx:353` groups dirty walls by `parentId` and
returns early without one, and `resolveLevelId` walks the parent chain and
falls back to `'default'`. Four walls, invisible. `photo-to-scene.ts` already
had a comment saying exactly this — "Link parent ids so downstream traversal
works" — so the knowledge existed, just not in the template builder.

**The blank share page.** Split it: the blank is a design problem at any speed,
the 13–20s is a performance problem. Fixed the first — `/present` now
server-renders an arrival frame (Beeaver, scene name, "Preparing your
walkthrough…", indeterminate sweep) and fades it four rendered frames after the
canvas wakes, since the wall geometry builds over the following frames. Left
the second — the load time itself — open, and said so in the issue rather
than calling the blocker closed.

`templates.test.ts` is the guard — 23 tests over the registry: every node
passes `AnyNode`, children are ids that resolve, every node is reachable from a
root, every child points back at its parent. Putting the old `children:
[building]` back fails 16 of them, and dropping `parentId` fails the parent
test. Nothing covered this path before; the e2e suite is 2D-only.

One wasted detour worth remembering: after editing `present-view.tsx` the
browser kept showing a hydration mismatch where the server HTML had the old
component. Not a bug in the change — the long-running dev server was serving a
stale SSR module. Restarting it cleared it. `curl | grep` on the page is the
quick way to tell the two apart.

## 2026-12-16 · F-01 · hosted scene store on Supabase, plus a draft autosave endpoint

- **Did:** `SupabaseSceneStore` (`packages/mcp/src/storage/supabase-scene-store.ts`) implementing `SceneStore` over PostgREST, with `postgrest.ts` as a ~160-line `fetch` transport and no new dependency. Extracted the validation/hashing/limit helpers both stores share into `scene-store-shared.ts`. `createSceneStore()` now picks a backend (`PASCAL_SCENE_STORE`, else Supabase when the keys are set, else SQLite). Schema + the atomic `save_scene` function in `supabase/migrations/20261216090000_scene_store.sql`, RLS on with no policies. Taught both stores to honour `saveMode: 'draft'` (rewrite in place, no history row) and added `POST /api/scenes/[id]/autosave`. Wrote `brain/decisions/0007`; rewrote DEPLOY.md's storage section and the `.env.example` block.
- **Result:** done, pending someone applying the migration to a real Supabase project and setting the keys in Vercel — the code alone still runs on SQLite. 20 new unit tests (stub PostgREST) + 3 draft tests for SQLite; the live round-trip test skips without credentials.
- **Hit:** `bun run test` was already broken on `main` — a generic arrow function in a `.tsx` file kills bun's parser, so 3 tests in `floorplan-registry-layer.tsx` had never run. Fixed both copies (editor + viewer); see [issue](../../issues/bun-test-fails-on-generic-arrow-in-tsx.md). Also: PostgREST has no multi-statement transactions, hence the SQL function for `save`.
- **Learned:** the contract was already Supabase-shaped before any code existed — `SceneStore.backend` is typed `'sqlite' | 'supabase'`, `turbo.json` passes the keys through, `.env.example` promised the adapter. Worth reading the env and type surface before choosing a backend. And `saveMode` had been plumbed from the MCP tool to the store for a while with no store honouring it.
- **Next:** P1-K01 (autosave UI + version history) can build on `scene_revisions` and the autosave route. The editor has no client-side autosave loop yet — the endpoint is there, nothing calls it.
- **Refs:** branch `f-01-scene-storage` (stacked on `roadmap-owners-linear-sync`); [0007](../../decisions/0007-hosted-scene-store-on-supabase.md); closes [scenes-not-persisted-on-vercel](../../issues/scenes-not-persisted-on-vercel.md).

## 2026-12-14 · ROADMAP (all items) · mirrored the roadmap into Linear and split the critical path

- **Did:** created 7 Linear projects in team `DOT` (one per phase) with 20 milestones for the Phase 1 and Phase 2 sub-sections, and 124 issues — Foundations 14, Phase 1 57, Phase 2 28, Phases 3–6 25 as epics. Issue titles start with the roadmap ID; `★` items carry a new `critical path` label. Set the *Owner* cell on 24 ★ rows in `ROADMAP.md`, added the "Linear mirrors this file" section and a changelog entry, and wrote `brain/decisions/0006-linear-mirrors-roadmap.md`. Added `brain/people/adityacubicles45.md` and a stub `brain/people/rinkysiwach.md`.
- **Result:** done. Statuses left as `todo` — the items are assigned, not started. `F-00`, `F-02`, `F-06`, `F-09` carried over as `done` with their PR numbers.
- **Hit:** `brain-furniture-plan` (unmerged, 2026-12-12) already fixes the `F-02` row to `done (PR #5)`, takes decision number `0005`, and edits @adi-21's log and person file. Left all four alone so this PR doesn't conflict with it — that branch should merge first.
- **Learned:** Linear's `save_project` rejects most icon names (`Ruler`, `Mobile`, `Bot`, `Building` all 400); `Rocket`, `Box` and `Server` work. Pass `&` literally in a project name — an escaped `&amp;` is stored verbatim and shows up in the title and slug.
- **Next:** @rinkysiwach needs collaborator access on `Adi-21/editor`, and her GitHub username needs confirming (the handle here is inferred from her email). Then `F-01` storage: pick Postgres/Supabase vs the existing SQLite shape behind `SceneStore`.
- **Refs:** PR for this change; [0006](../../decisions/0006-linear-mirrors-roadmap.md); Linear team `DOT`, projects `P-DOT-2` … `P-DOT-8`, issues `DOT-69`–`DOT-192`.
