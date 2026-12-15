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

## 2026-12-16 — UX audit, then a UX track

Ran the app myself before writing anything: cold start, `/start`, `/templates`,
a template room, the editor, `/scene/<id>/present` on desktop and on a 375px
phone. Wrote it up in `docs/ux-audit-2026-12.md` with screenshots.

What it found, shortest first: all six templates throw a ZodError on click and
print it onto the page; walls render in 2D but not in 3D; the share link is a
blank white page for 13s on desktop and ~20s on mobile; the buyer's primary
actions are `GLB`, `USDZ` and a palette strip; `packages/ui/src` is still the
Turborepo starter. Ruled out `react-scan` and `agentation` as shipping problems
— both are gated to `NODE_ENV=development`; the low FPS readings are their own
overhead.

Then turned it into a plan rather than a to-do list: guardrail **G14** (one
design system, no local styling), foundations **F-14**–**F-17**, and two new
Phase 1 sections — **1.L The buyer's experience** and **1.M Craft and polish**.
Eighteen items, mirrored to Linear as DOT-193 → DOT-210. Left every Owner as
`—`; the three of us already hold 24 critical-path items and assigning more
without a conversation would be fiction. Reasoning in
`brain/decisions/0008-ux-is-a-tracked-track.md`.

G14 is marked *proposed*, not decided — the guardrail list is a contract all
three of us signed, so @adi-21 signs it off or it doesn't land.

The three blockers went to `brain/issues/` instead of the roadmap. They are
bugs with known or nearly-known causes, and they come before the track: none of
1.L or 1.M is visible while the templates throw and 3D drops the walls.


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
