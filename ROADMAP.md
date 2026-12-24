# Beeaver Roadmap

> The single source of truth for **what we build, in what order, and who is on it**.
> The story of *how* it's going (logs, issues, experiments, decisions, ideas) lives in [`brain/`](brain/README.md).
> Reshaped 2026-12-10 by @adi-21. See [decision 0001](brain/decisions/0001-own-roadmap-no-upstream-sync.md) and [decision 0002](brain/decisions/0002-phase-order-2d-first.md).

## North star

Beeaver lets interior designers, architects, builders and real-estate teams in **India and the UAE** draw a precise floor plan as smoothly as designing in Figma. One click turns the plan into a furnished, lit, walkable 3D space. Eventually the whole company runs its design and property knowledge on Beeaver.

We build on our fork of the Pascal engine (MIT licence) but follow **our own roadmap**. We do not sync with upstream.

## How to use this file

1. **Pick** a `todo` item in the current phase. Right now that's **Foundations** and **Phase 1**. Items marked ★ are on the critical path, so do them first.
2. **Claim** it by putting your handle in *Owner* and setting *Status* to `in-progress`, then commit. One owner per item; to pair, write `adi-21+handle`. An *Owner* with status `todo` means the item is **assigned but not started** — set `in-progress` on the day you pick it up.
3. **Build** within the [Guardrails](#guardrails). Record problems, experiments and decisions in `brain/` as you go; agents do this with the `brain` skill.
4. **Finish**: set `review` when the PR is open and `done` when it's merged, and add the PR number to the item text.
5. **New idea?** Don't add rows yourself. Write `brain/ideas/<slug>.md`; it gets an ID at the weekly triage.

**Status:** `todo` · `in-progress` · `blocked` · `review` · `done` · `dropped`
**Today** (what the codebase has now): `exists` (works, may need polish) · `partial` · `new` (nothing yet) · `?` (not audited yet; see F-00)

We fill in the details of the next phase once the current one is about 70% done. Phases 3–6 are deliberately epics only.

### Linear mirrors this file

Every item here also exists as an issue in the **Dotslashlab** Linear team, one project per phase, so day-to-day assignment and status have a board. The mirror is one-directional: **this file stays the source of truth.** If the two disagree, this file wins and Linear gets corrected.

- The issue title starts with the item ID (`F-01`, `P1-B01`), so the two are always matchable. A `★` in the title and the `critical path` label mark the critical path.
- Phase 1 and Phase 2 use Linear milestones for their sub-sections (`1.A Canvas and feel`, `2.E Auto-furnish`…).
- When you claim, finish or drop an item, change **this file** in your PR and move the Linear issue to match. Don't add roadmap items in Linear — new ideas go to `brain/ideas/<slug>.md` and get an ID at triage (step 5 above).

---

## Phase overview

| Phase | Theme | Goal in one line | When |
|---|---|---|---|
| F | Foundations | Make every later phase *additive*, not a rewrite | **Now**, alongside Phase 1 |
| 1 | 2D Floor Plan Studio | Figma-smooth, precise plans built for India and the UAE | **Now** |
| 2 | 2D → 3D Design Studio | One click to a furnished, lit, walkable 3D space, plus image → plan | Next (top product focus after 2D) |
| 3 | Tablet, AR & VR | Design on a tablet; view in your room or a headset | Later |
| 4 | App shell & hosting | Accounts, teams, projects, sharing, billing, production infra | Later |
| 5 | Agents, harness, performance, automation | AI that designs with you; big projects; automated output | Later |
| 6 | Real-estate brain | A company's shared design and property knowledge, tasks and automations | Later |

---

## Guardrails

This is the future-proofing contract. **Every PR in every phase** follows it, so that later phases plug in without breaking what's already shipped. A reviewer should block a PR that breaks a guardrail.

| # | Rule | Protects |
|---|---|---|
| G1 | **One scene graph, many views.** 2D and 3D are views of the same model. Never store geometry that only 2D can see. Annotations (dimensions, tags, text) are their own node types, which 3D may ignore. | Phase 2's one-click 3D |
| G2 | **SI units inside, regional units at the edges.** Store metres, square metres and radians. Convert only for display and input, through the shared units module (F-02). No new ad-hoc formatters. | ft-in precision; every region |
| G3 | **Saved scenes never break.** A schema change is either additive (optional field with a default) or ships a migration plus a test that loads an old-format fixture (F-04). | Every user's existing work |
| G4 | **Edits go through scene actions.** Change nodes only through `useScene` create/update/delete actions, never by mutating them directly. That way every edit is undoable and replayable (F-10). | Collaboration (P4), agents (P5), audit trails (P6) |
| G5 | **Region packs, not if-statements.** India and UAE specifics (default units, wall thickness, door sizes, room names, area rules, Vastu, asset packs) live in data packs (`IN`, `AE`) (F-03). Adding a region means adding a pack. | New markets |
| G6 | **Tenancy-ready data.** Every persisted record carries `workspaceId` and `createdBy`, even while there's one user (F-05). | Teams (P4), company brain (P6) |
| G7 | **Storage behind an adapter.** UI and tools never talk to a database directly, only through the `SceneStore` interface (`packages/mcp/src/storage/`). | Hosting changes (P4) |
| G8 | **Input-agnostic interaction.** Use pointer events (mouse, touch and pen); no hover-only affordances; hit targets at least 32 px on desktop and 44 px on touch. | Tablet (P3) |
| G9 | **Ready for i18n and RTL.** New UI strings go through the string catalog (F-12); CSS uses logical properties (`margin-inline-start`, not `margin-left`). | Hindi and Arabic (P4) |
| G10 | **Asset metadata standard.** Every asset has true dimensions, category, room types, region tags, a 2D plan symbol, a 3D model and a licence; price and vendor are optional (F-07). | Auto-furnish (P2), cost estimates (P5), company libraries (P6) |
| G11 | **Experiments behind flags.** Risky features ship behind a feature flag (F-08). An experiment never changes the saved data shape without a migration. | Stability while we explore |
| G12 | **Layer boundaries.** `core` has no Three.js or UI, `viewer` knows nothing about the editor, and editor features are injected (see `AGENTS.md` and `wiki/architecture/`). | Embeds, agents, a headless engine |
| G13 | **Performance budget.** Pan and zoom stay at 60 fps on the budget scene (a 3BHK with 300 items) on a mid-range laptop. Check this before merging any canvas change (P1-K02). | The "Figma-smooth" promise |
| G14 | **One design system, no local styling.** Colour, type, spacing, radius, elevation and motion come from the tokens in `packages/ui` (F-14); shared UI comes from its primitives. A surface never defines its own palette, type scale or easing. | A product whose headline is the experience; one visual language across the content shell and the tool; per-brand theming later |

---

## Region pack reference: India (`IN`) and UAE (`AE`)

These are the defaults the region packs (F-03) will encode. ⚠ **These are typical values. Confirm each with practising designers before they become defaults.** Record what you learn in `brain/decisions/`.

| | India (IN) | UAE (AE) |
|---|---|---|
| Plan units | ft-in, with fractional inches (`12'6"`); mm for structure | mm and m on authority drawings; ft for sales material |
| Area units | sq ft (sales), sq m; land in sq yd (gaj), cents, guntha, acre | sq ft (sales), sq m |
| Area definitions | Carpet area (RERA), built-up area, super built-up area | Suite area + balcony area = total (apartments); BUA and plot area (villas) |
| Wall thickness | 230 mm (9") external brick, 115 mm (4.5") internal; 200/100 mm AAC block | 200 mm external, 100 mm internal blockwork |
| Floor height | ≈ 10 ft (3.0 m) floor to floor | ≈ 3.0–3.3 m ceiling in apartments, higher in villas |
| Doors | Main 3'6"×7', bedroom 3'×7', bathroom 2'6"×7' | Main 1000–1200 mm, internal 900 mm, bathroom 800 mm; height 2100–2400 mm |
| Windows | Sill ≈ 3' (900 mm), lintel ≈ 7'; ventilators in bathrooms | Sill 900–1100 mm; floor-to-ceiling glazing is common |
| Room names | Hall/Living, Dining, Kitchen, Pooja, Master bedroom, Bedroom, Toilet (attached/common), Utility/Wash area, Balcony, Sit-out, Foyer, Store, Servant room, Car porch, Terrace | Living, Dining, Majlis, Kitchen (closed) + show kitchen, Pantry, Master + ensuite, Bedroom, Maid's room + bath, Driver's room, Laundry, Powder room, Store, Balcony, Terrace, Courtyard, Garage |
| Starters | Plots of 20×30, 30×40, 30×50 and 40×60 ft; 1–4 BHK apartments | Studio–3BR apartments, townhouse, G+1 villa |
| Must-have assets | Sofa sets, diwan, pooja unit, shoe rack, queen (5'×6'6") and king (6'×6'6") beds, 2'-deep wardrobes, modular kitchen (L/U/parallel) with hob and chimney, Indian and western WC, health faucet, geyser, split AC, ceiling fan | Majlis seating, walk-in wardrobes, ensuite bath sets, maid's room set, laundry, large dining |
| Cultural layer | Vastu (directional rules from north) | Privacy zoning (guest majlis vs family areas); Qibla marker |
| Languages | English first; Hindi and regional languages later | English first; Arabic (RTL) later |
| Currency | INR | AED |

---

## Foundations (do now, alongside Phase 1)

These make Phases 2–6 additive instead of rewrites. Most are small; ★ items block Phase 1 work.

| ID | Item | Today | Status | Owner |
|---|---|---|---|---|
| F-00 | ★ Audit the 2D editor and fill in every `?` in the *Today* column of Phase 1 (30–60 min of clicking through `/scene` in 2D). Done 2026-12-10 from a code audit; see `brain/log/2026-12/adi-21.md` | — | done | adi-21 |
| F-01 | ★ Persistent scene storage for the hosted app: Postgres/Supabase (or similar) behind `SceneStore`, plus an autosave endpoint. Today scenes go to a local SQLite file, which doesn't persist on Vercel; see [issue](brain/issues/scenes-not-persisted-on-vercel.md) | partial | done | adityacubicles45 |
| F-02 | ★ Units module: one length/area formatter and parser (ft-in with fractions, mm/cm/m, sq ft/sq m/sq yd, expressions like `12' + 6"`) shared by 2D, 3D, panels and exports. It replaces `formatLength`/`formatArea` inside `floorplan-panel.tsx`. **Done (PR #5):** `packages/core/src/lib/units.ts` ([wiki](wiki/architecture/units.md), [0004](brain/decisions/0004-units-module.md)) replaced 7 copies of the ft-in formatter and every hard-coded `m`/`m²` label. Lengths and areas now follow the unit toggle in 2D, 3D, panels and the scene tree; length fields accept typed `10'6"`, `3.2m`, `12' + 6"` | exists | done | adi-21 |
| F-03 | ★ Region packs: the data shape, a loader, a project-level `region` setting, and `IN` and `AE` packs filled from the reference table. **Done (#7):** `packages/core/src/lib/regions/` ([0014](brain/decisions/0014-region-pack-shape.md)); `SiteNode.region` defaults to `IN`, picked in the site panel's Property Line section; packs are `verified: false` until designers confirm | new | done | rinkysiwach |
| F-04 | ★ Schema versioning: a version stamp on saved scenes, a migration runner, and fixture scenes in today's format that must keep loading in CI. **Done (branch `f-04-schema-versioning`):** `schemaVersion` on every saved scene, `sceneMigrations`, and fixtures for versions 0 and 1 in CI; a scene from a newer app is refused, not overwritten ([wiki](wiki/architecture/scene-versioning.md), [0018](brain/decisions/0018-scene-format-versioning.md)) (#20) | new | done | adi-21 |
| F-05 | Tenancy fields: `workspaceId`, `createdBy` and `updatedBy` on persisted scenes and assets, with one default workspace for now | new | todo | — |
| F-06 | ★ Tests and CI: a root `bun test`, Playwright for the 2D flows, and CI on every PR running `check-types`, `bun run build` and the tests. Today there are 79 unit test files, and CI covers only MCP and releases. **Done (PR #4):** `bun run test` runs 595 unit tests across 6 packages; `bun run test:e2e` runs Playwright 2D tests (render and zoom, draw a wall, select and delete). All green. CI (`.github/workflows/ci.yml`) runs Biome on changed files, then build, typecheck, unit tests and e2e, on every PR. Follow-ups: more 2D flows as Phase 1 lands; clean the ~19 older Biome errors so CI can lint the whole repo | exists | done | adi-21 |
| F-07 | ★ Our own asset pipeline: the asset metadata standard (G10), our own storage/CDN, licence fields. Stop hot-linking Pascal's catalog bucket. Start with about 20 curated CC0 assets, then the region packs **In progress:** metadata standard done: `regions`, `roomTypes`, `licence` on the asset schema and `assetMetadataGaps` ([0017](brain/decisions/0017-asset-metadata-standard.md)). Storage: Supabase Storage, public `assets` bucket in the scene store's project ([0021](brain/decisions/0021-asset-storage-on-supabase.md), #23); bucket not yet applied to the live project, no assets moved yet | partial | in-progress | rinkysiwach |
| F-08 | Feature flags (environment and per-user) for experiments | new | todo | — |
| F-09 | ★ Split `packages/editor/src/components/editor/floorplan-panel.tsx` (8.6k lines) into per-feature modules, so several people can work on 2D without constant merge conflicts. Do this **before** heavy Phase 1 work. **Done on branch `f-09-split-floorplan`:** 1,028 dead lines removed, helpers moved to `components/editor/floorplan/`, and `FloorplanPanel` split into 22 feature hooks in `floorplan/panel/`. `floorplan-panel.tsx` went from 8,643 to 785 lines; the largest new file is 584. Layout and conventions: [0003](brain/decisions/0003-floorplan-panel-feature-hooks.md). PR #3 | exists | done | adi-21 |
| F-10 | Edit log: every scene edit becomes a typed, serializable record. Today there's undo history only (zundo in `use-scene.ts`); this is the base for collaboration, agents and audit | partial | todo | — |
| F-11 | Error and usage telemetry (crash reporting plus product analytics events) | new | todo | — |
| F-12 | i18n scaffold: a string catalog, `t()`, and RTL-safe CSS conventions for new UI | new | todo | — |
| F-13 | Dependency and security updates. We no longer get them from upstream, so run them on a monthly cadence | new | todo | — |
| F-14 | ★ Design system in `packages/ui`: tokens (colour, type scale, spacing, radius, elevation, motion), the light content shell and the dark tool surface as two themes of one system, and the shared primitives. `packages/ui/src` is still the Turborepo starter (`button`, `card`, `code`) — see [audit §4](docs/ux-audit-2026-12.md) | new | todo | — |
| F-15 | ★ Apply the system to what exists: one accent, one typeface pair (four families are loaded today), consistent radii and elevation across `/start`, `/scenes`, `/templates` and the editor chrome. Retire ad-hoc styling as each surface is converted | partial | todo | — |
| F-16 | Motion and feedback system: standard durations and easings, and the shared patterns for enter, exit, loading, success and conflict; honours `prefers-reduced-motion` | new | todo | — |
| F-17 | UI copy and failure standard: every user-facing error is a human sentence plus a next step, never raw validator output. Pairs with the string catalog (F-12) | partial | todo | — |

---

## Phase 1: 2D Floor Plan Studio (now)

**Goal:** drawing a floor plan feels like designing in Figma (fast, precise, smooth) and speaks the language of Indian and UAE designers.

**Exit criteria:**
- A designer in Bengaluru or Dubai draws a 3BHK from a blank canvas in **under 15 minutes**, with exact ft-in (or mm) dimensions.
- The area statement matches a hand calculation: carpet and built-up area for IN, suite and balcony area for AE.
- One click exports a client-ready PDF and a WhatsApp-ready image.
- No lost work (autosave), and 60 fps pan and zoom on the budget scene.
- At least 5 practising designers (IN and AE) have tested it, and their top issues are fixed.

### 1.A Canvas and feel

| ID | Item | Today | Status | Owner |
|---|---|---|---|---|
| P1-A01 | ★ Smooth pan/zoom: trackpad pinch, two-finger pan, zoom-to-cursor, inertia, 60 fps on the budget scene | partial | todo | adi-21 |
| P1-A02 | ★ Snapping and smart guides: endpoints, midpoints, perpendicular, parallel, extension lines, equal spacing; guide lines stay visible; hold a key to disable | partial | todo | adi-21 |
| P1-A03 | Rulers and an adaptive grid (ft-in or metric ticks), configurable spacing. Today the grid adapts its minor/major steps to zoom (`getVisibleGridSteps`, `floorplan-panel.tsx:5369`) and has a show/hide toggle; there are no edge rulers and no custom spacing | partial | todo | — |
| P1-A04 | Multi-select (marquee and Shift), align and distribute, group/ungroup | partial | todo | — |
| P1-A05 | Copy, paste and duplicate with offset; mirror; rotate (90° and free) | partial | todo | — |
| P1-A06 | Arrow-key nudge: 1" or 10 mm; with Shift, 1' or 100 mm. Today arrow keys only step values inside number inputs | new | todo | — |
| P1-A07 | Layers panel: tree, lock, hide, rename, reorder | partial | todo | — |
| P1-A08 | ★ Properties panel with unit-aware numeric input and expressions (`10'6"`, `3.2m`, `12' + 6"`); needs F-02. Today every length field parses typed lengths and expressions (F-02), and since #19 (P1-F01, @rinkysiwach) `SliderControl` and `MetricControl` length fields show the project's units too | partial | todo | adi-21 |
| P1-A09 | Undo/redo that never loses work, including multi-step drags | exists | todo | — |
| P1-A10 | Keyboard shortcuts familiar to Figma and AutoCAD users, plus a cheat sheet | partial | todo | — |
| P1-A11 | Context menu (right-click or long-press) with common actions. Today a floating action menu appears on selection, but the context-menu UI primitive (`ui/primitives/context-menu.tsx`) is unused and right-click is suppressed in the plan (`floorplan-panel.tsx:8360`) | partial | todo | — |
| P1-A12 | Image/PDF underlay: import a plan, calibrate the scale from a known dimension, trace over it (reference-scale calibration exists in `floorplan-panel.tsx`) | partial | todo | — |

### 1.B Walls and structure

| ID | Item | Today | Status | Owner |
|---|---|---|---|---|
| P1-B01 | ★ Wall chaining: type the length and angle while drawing (`12'6"` then Enter); auto-close a room. One draft shared by 2D and 3D (`packages/editor/src/store/use-wall-draft.ts`) **Done (#21).** | exists | done | adi-21 |
| P1-B02 | ★ Region wall presets (230/115 mm IN, 200/100 mm AE) and wall alignment (centre, inner face, outer face) **In review (branch `p1-b02-wall-presets`):** the wall bar's Wall control picks External or Internal from the project's region pack, or a custom thickness, and the line you draw: centre, inner face or outer face. New walls get the thickness; walls stay stored as centrelines and corners mitre where neighbouring centrelines cross ([0022](brain/decisions/0022-aligned-walls-stored-as-centrelines.md)) | exists | review | adi-21 |
| P1-B03 | Clean L/T/X junctions; wall fill (poché) and hatch styles for print (fill done in `76be68a`) | partial | todo | — |
| P1-B04 | Split, merge, extend and trim walls. Today these only happen automatically: drawing into a wall splits it (`tools/wall/wall-drafting.ts:96`), and deleting a wall merges its collinear neighbours (`core/src/store/actions/node-actions.ts:161`). There are no manual tools | partial | todo | — |
| P1-B05 | Curved walls: drag a wall's midpoint handle to bend it (`curveOffset`, `packages/nodes/src/wall/curve-tool.tsx`); the handle is hidden on walls that host openings (`nodes/src/wall/floorplan.ts:146`) | exists | todo | — |
| P1-B06 | Columns and beams in plan; optional structural grid | partial | todo | — |
| P1-B07 | Parapets, low walls, half-height partitions, arches and doorless openings | partial | todo | — |
| P1-B08 | Multiple floors: add or copy a floor; show the floor below as a reference | partial | todo | — |

### 1.C Doors and windows

| ID | Item | Today | Status | Owner |
|---|---|---|---|---|
| P1-C01 | ★ One-tap door or window on a wall, using region size presets. **Done (#9, #12, #14):** the door and window tools take their size from the project's region: main door on a wall facing outside, bathroom door where a wet room is on either side at that spot, internal door otherwise; windows at the region's sill and head heights (`lib/regions/openings.ts`). **Also:** window width per region (IN 4 ft, AE 1.2 m) and India bathroom ventilators (2 ft × 1.5 ft, top at 7 ft). Sizes typical, unconfirmed; UAE floor-to-ceiling glazing not offered as a preset | partial | done | rinkysiwach |
| P1-C02 | Door types: single, double, sliding, folding, pocket, main door; tap to flip the swing | partial | todo | — |
| P1-C03 | Window types: sliding, casement, fixed, French, bay, ventilator; sill and lintel heights | partial | todo | — |
| P1-C04 | Tags (D1, W1…) and a door and window schedule table | new | todo | — |

### 1.D Rooms and areas

| ID | Item | Today | Status | Owner |
|---|---|---|---|---|
| P1-D01 | ★ Rooms detected automatically from closed walls, kept live as walls change. **Done (#10):** closed walls now also make a room zone (`Room N`) measured to the inside wall faces, kept in step as walls move (keeps its name and type), removed when the walls open, skipped where a zone is already drawn; the floor slab's label hides under a room ([0016](brain/decisions/0016-rooms-are-zones.md)) | exists | done | rinkysiwach |
| P1-D02 | ★ Room types from the region's vocabulary, with colour fills by type. **Done (#7):** `ZoneNode.roomType` (optional); picking a type in the Zones tab of the scene sidebar sets a fill colour by room kind, and the name unless someone typed their own (`lib/regions/rooms.ts`) | partial | done | rinkysiwach |
| P1-D03 | ★ Room labels showing name, L×W (ft-in) and area; placed automatically, never overlapping (always-on labels done in `76be68a`). **Done (#7):** each zone label shows L × W and area in the display unit; `zone/label-layout.ts` keeps the label inside its own room (off an L's notch), drops the size line when it won't fit, and moves a smaller overlapping zone's label off a bigger one's | partial | done | rinkysiwach |
| P1-D04 | ★ Area statement: carpet / built-up / super built-up (IN, RERA) and suite / balcony / total / BUA (AE), per unit and per floor, in sq ft, sq m or sq yd. **Done (#8, #15):** `computeAreaStatement` in `lib/regions/area-statement.ts`, lines defined as region data ([0015](brain/decisions/0015-area-statement-rules.md)); shown per floor and in total in the site panel, in sq ft, sq m or sq yd; loading % on the site. **Also:** per-flat split (mark a zone as "Flat"; shared walls half to each flat; a duplex adds up by name across floors). Rules typical, unconfirmed (0015) | new | done | rinkysiwach |
| P1-D05 | Room properties: floor finish, ceiling height, notes (notes exist) | partial | todo | — |

### 1.E Measurement and annotation

| ID | Item | Today | Status | Owner |
|---|---|---|---|---|
| P1-E01 | ★ Dimension tool: linear, aligned and angular; snaps to walls and openings; editable | exists | review | adityacubicles45 |
| P1-E02 | ★ Automatic dimension chains outside the plan: overall, openings, room by room | exists | review | adityacubicles45 |
| P1-E03 | Text, leaders/callouts, sticky notes | partial | todo | — |
| P1-E04 | North arrow (sets the project orientation, which Vastu and sunlight need), scale bar, level marks | new | todo | — |
| P1-E05 | Title block: project, client, designer, date, scale, sheet number | new | todo | — |

### 1.F Units and precision (needs F-02)

| ID | Item | Today | Status | Owner |
|---|---|---|---|---|
| P1-F01 | ★ ft-in with fractional inches (1/2", 1/4"), plus mm, cm and m; set per project; mixed mode (ft-in plan, mm details). Today there's only a metric/imperial toggle; the formatter already does fractional inches and mm/cm (F-02). **Done (#11):** `SiteNode.units` (length ft-in/ft/mm/cm/m, inch fraction 1"–⅛", area), defaulting to the region's plan units (India ft-in + sq ft, UAE mm + m²); picked in Site → Property Line; the m / ft toggle switches the project; every length label passes the fraction. Side-panel length fields (sliders and number fields) now show and take the project's units, e.g. `10'6 1/2"`, `3200mm` (#19). **Still open:** mixed mode — what counts as a "detail" isn't decided | partial | in-progress | rinkysiwach |
| P1-F02 | Precision and rounding settings for dimensions and areas | new | todo | — |
| P1-F03 | Land units: sq yd (gaj), cents, guntha, acre for IN | new | todo | — |

### 1.G 2D assets: plan symbols (needs F-07)

| ID | Item | Today | Status | Owner |
|---|---|---|---|---|
| P1-G01 | ★ True-size furniture symbols in a clean line style. All 110 catalog items have top-view PNGs today; upgrade them to crisp vector symbols **In progress (#22):** 24 common items (beds, sofas, chairs, tables, storage, bathroom, kitchen) now draw vector line symbols from their true size via `asset.planSymbol` ([0020](brain/decisions/0020-plan-symbols-drawn-from-size.md)); the rest still use PNGs | exists | in-progress | rinkysiwach |
| P1-G02 | ★ India pack (see the region table), including a modular kitchen kit (L, U, parallel and island, with sink, hob and chimney) | new | todo | rinkysiwach |
| P1-G03 | ★ UAE pack (see the region table) | new | todo | rinkysiwach |
| P1-G04 | Sanitary and electrical symbols (switchboards, lights, fans, AC, sockets) for an electrical layout sheet (stretch) | new | todo | — |
| P1-G05 | Clearance hints while placing: door swing, 3' (900 mm) walkways, space beside beds | new | todo | — |
| P1-G06 | Asset browser: search, categories, region filter, favourites, recents | partial | todo | — |

### 1.H Templates and starters

| ID | Item | Today | Status | Owner |
|---|---|---|---|---|
| P1-H01 | ★ Plot starters: IN (20×30, 30×40, 30×50, 40×60 ft) and AE (studio–3BR, townhouse, villa) | exists | review | adityacubicles45 |
| P1-H02 | BHK templates (1–4 BHK) as editable starting plans | new | todo | — |
| P1-H03 | Save a selection as a reusable block (a "component"), such as a kitchen or bathroom layout | new | todo | — |

### 1.I Vastu (India)

| ID | Item | Today | Status | Owner |
|---|---|---|---|---|
| P1-I01 | Vastu grid overlay (16 zones, oriented from the north arrow) | new | todo | — |
| P1-I02 | Vastu check (entrance, kitchen SE, master bedroom SW, pooja NE, toilets, staircase), with a score, suggestions and an on/off toggle | new | todo | — |

### 1.J Output and sharing

| ID | Item | Today | Status | Owner |
|---|---|---|---|---|
| P1-J01 | ★ PDF export: A4/A3, 1:50, 1:100 or fit-to-page, title block, black-and-white or colour. There's no PDF infrastructure yet | exists | review | adityacubicles45 |
| P1-J02 | ★ PNG/JPG export sized for WhatsApp and Instagram. Today "Take Screenshot" in the command palette saves the first `<canvas>` on the page (the 3D view) as a PNG at screen size (`ui/command-palette/editor-commands.tsx:403`); there's no 2D plan image, no JPG and no size presets | partial | todo | adityacubicles45 |
| P1-J03 | DXF export, for handing off to AutoCAD | new | todo | — |
| P1-J04 | DXF import: an architect's CAD plan becomes editable walls (stretch; overlaps P2-B) | new | todo | — |
| P1-J05 | Read-only share link (the Share menu exists from the redesign) | partial | todo | — |

### 1.K Quality bar

| ID | Item | Today | Status | Owner |
|---|---|---|---|---|
| P1-K01 | ★ Autosave and version history (restore any version); needs F-01 | partial | review | adityacubicles45 |
| P1-K02 | Performance test: the budget scene (3BHK + 300 items) at 60 fps, plus a 500-wall stress plan | new | todo | — |
| P1-K03 | End-to-end tests for the core 2D flows (draw a room, add a door, dimension, export); needs F-06 | new | todo | — |
| P1-K04 | Onboarding: a first-plan tutorial that takes under 3 minutes | new | todo | — |

### 1.L The buyer's experience (`/present`)

The share link is the product for everyone who never opens the editor: the buyer, the spouse, the family on WhatsApp. Today it opens on a blank page for 13–20 seconds and then offers them `GLB`, `USDZ` and a palette strip ([audit §2](docs/ux-audit-2026-12.md)). This section is what they should get instead. The camera work is shared with P2-F02 and P2-G01 — build it here for 2D/3D-lite, deepen it in Phase 2.

| ID | Item | Today | Status | Owner |
|---|---|---|---|---|
| P1-L01 | ★ Arrival: a branded frame and progressive load, never a blank page. First meaningful paint under 2s on a mid-range phone, with the scene revealed as it resolves (the frame landed 2026-12-16; the load time has not) | partial | todo | — |
| P1-L02 | ★ Property header in the viewer's own words: name, rooms, carpet / built-up area in the region's terms (needs P1-D04), floor, facing | new | todo | — |
| P1-L03 | ★ Room by room: tap a room for its name and size, and a guided path through the home that someone can follow without touching a 3D control | new | todo | — |
| P1-L04 | ★ Ask the builder: a contact action on the share page (call, WhatsApp, enquiry) carrying the sender's details | new | todo | — |
| P1-L05 | Mobile-first share layout: one-thumb reach, 44px targets (G8), safe-area aware, usable on patchy 4G | partial | todo | — |
| P1-L06 | Demote the file exports: GLB and USDZ move to a secondary menu; AR stays the hero action where the device supports it | exists | todo | — |
| P1-L07 | Link preview: an OG image rendered from the scene, so a forwarded link shows the home | new | todo | — |

### 1.M Craft and polish

The hundred small things that decide whether the tool feels made or assembled ([audit §3](docs/ux-audit-2026-12.md)).

| ID | Item | Today | Status | Owner |
|---|---|---|---|---|
| P1-M01 | ★ One hint at a time: a hint system that shows a single contextual hint, in order, and remembers dismissal. Today three cards greet a cold start and the wall-tool card never leaves | partial | todo | — |
| P1-M02 | ★ Every control named: accessible names on icon-only buttons, visible labels or tooltips, and shortcut hints at a readable size. Several toolbar buttons return no name to the accessibility tree today | partial | todo | — |
| P1-M03 | ★ A first move on an empty canvas: suggest the next action instead of an empty grid and "No elements on this level" | new | todo | — |
| P1-M04 | Save state you cannot miss: saved / saving / unsaved, and an invitation to name the scene (needs F-01) | partial | todo | — |
| P1-M05 | Chrome hierarchy: five competing regions (top bar, sidebar, floating toolbar, shape rail, tool rail) become a clear primary and secondary | partial | todo | — |
| P1-M06 | Template previews rendered from the scene instead of CSS gradients | partial | todo | — |
| P1-M07 | Beeaver's own mark in the editor identity chip; `scene-topbar.tsx` still shows Pascal's `P` | partial | todo | — |

**Cleared first:** three defects blocked the experience outright and were fixed on 2026-12-16, as issues rather than roadmap items — [templates crash on use](brain/issues/templates-crash-on-use.md), [walls missing in 3D](brain/issues/walls-missing-in-3d.md), [the blank present view](brain/issues/present-view-blank-while-loading.md). The last is half done: the blank page is gone, the load time is P1-L01.

---

## Phase 2: 2D → 3D Design Studio (next; top product focus after 2D)

**Goal:** from a finished plan, one click gives a furnished, lit, walkable 3D space the designer is proud to show a client.

**Exit criteria:**
- In at least 70% of rooms, one-click 3D plus auto-furnish needs no manual fixes.
- The walkthrough runs smoothly on a mid-range laptop.
- Renders work from every side (including a front elevation).
- Image → plan gets at least 80% of walls right on our test set.

*We'll refine this phase's items at the Phase 1 gate.*

### 2.A One-click 3D

| ID | Item | Today | Status | Owner |
|---|---|---|---|---|
| P2-A01 | ★ One click from plan to 3D with region defaults: wall height, slabs, ceilings, skirting, door and window models matching their 2D types (2D and 3D already share one scene graph) | partial | todo | — |
| P2-A02 | Smooth 2D ↔ 3D transition, and a split view (plan beside 3D) | new | todo | — |
| P2-A03 | Default finishes by room type and region (tiles in baths and kitchens, wood in bedrooms…) | new | todo | — |

### 2.B Image → 2D plan

| ID | Item | Today | Status | Owner |
|---|---|---|---|---|
| P2-B01 | ★ Upload a photo, scan or PDF of a plan. AI extracts walls, doors, windows, rooms and dimension text into an editable plan, with a review step that highlights low-confidence parts. Start in `brain/experiments/` | new | todo | — |
| P2-B02 | Scale taken from detected dimension text, falling back to manual calibration (P1-A12) | new | todo | — |
| P2-B03 | Hand sketch → plan (a photo of a paper sketch) | new | todo | — |

### 2.C Image or design → 3D

| ID | Item | Today | Status | Owner |
|---|---|---|---|---|
| P2-C01 | Reference image → style (palette, materials, furniture style) applied to a room | new | todo | — |
| P2-C02 | Room photo → approximate 3D room (research) | new | todo | — |

### 2.D Asset placement and library

| ID | Item | Today | Status | Owner |
|---|---|---|---|---|
| P2-D01 | ★ Smart placement: snap to walls, face into the room, respect clearances and collisions, magnetic alignment (placement strategies exist in `tools/item/`) | partial | todo | — |
| P2-D02 | ★ 3D asset packs for IN and AE, matching the P1-G packs (one asset = a 2D symbol plus a 3D model) | new | todo | — |
| P2-D03 | Asset pipeline: GLB optimisation, levels of detail, automatic thumbnails, licence metadata | partial | todo | — |

### 2.E Auto-furnish

| ID | Item | Today | Status | Owner |
|---|---|---|---|---|
| P2-E01 | ★ Room type → furniture rules (declarative, per region) that respect doors, windows and clearances. The approach is in `docs/market-v1-tablet.md` §4.5.3 | new | todo | — |
| P2-E02 | Style presets (Modern Indian, Contemporary, Minimal, Arabic/Majlis…) and "shuffle" variations | new | todo | — |
| P2-E03 | Budget-aware furnishing, using asset price fields | new | todo | — |

### 2.F Walkthrough

| ID | Item | Today | Status | Owner |
|---|---|---|---|---|
| P2-F01 | ★ First-person walkthrough of the whole plan: collision, stairs, eye height, keyboard and an on-screen joystick (a walkthrough mode exists) | partial | todo | — |
| P2-F02 | Guided tour along an automatic path through the rooms; export as video | new | todo | — |

### 2.G Cameras and presentation

| ID | Item | Today | Status | Owner |
|---|---|---|---|---|
| P2-G01 | ★ Automatic camera angles: per-room corner views, top and isometric, bird's-eye, and elevations from all four sides | partial | todo | — |
| P2-G02 | ★ Front elevation designer: facade materials, lighting and a final render ("3D front elevation" is a big ask in India) | new | todo | — |
| P2-G03 | Saved views, render quality modes, hero screenshots, turntable video | partial | todo | — |

### 2.H Colours, materials and composition

| ID | Item | Today | Status | Owner |
|---|---|---|---|---|
| P2-H01 | ★ Regional finishes in the material library: vitrified tiles, granite, Kota stone, marble, wood flooring, textured paints | partial | todo | — |
| P2-H02 | Palettes and themes applied to the whole scene | exists | todo | — |
| P2-H03 | Lighting: sun by orientation and time of day (uses the north arrow); artificial lights (cove, spots, fan lights) | partial | todo | — |
| P2-H04 | Composition helpers: designer presets, mood board, before/after | new | todo | — |

### 2.I Building elements

| ID | Item | Today | Status | Owner |
|---|---|---|---|---|
| P2-I01 | L- and U-shaped stairs with landings and railings (dog-legged stairs are the IN default). Straight, curved and spiral exist today | partial | todo | — |
| P2-I02 | Roofs: flat roof with terrace and parapet (the regional default), plus barrel, glazed and lean-to roofs, gutters and downspouts. Hip, gable, shed, gambrel, Dutch, mansard and flat exist today | partial | todo | — |
| P2-I03 | Terrain and landscaping: lawn, trees, hedges, paving, compound wall and gate | new | todo | — |
| P2-I04 | Structure: beams, structural grid, curtain walls, basements (columns exist) | partial | todo | — |
| P2-I05 | MEP: HVAC and plumbing layouts (last in this phase) | new | todo | — |

---

## Phase 3: Tablet, AR & VR (later; epics)

| ID | Epic | Today | Status | Owner |
|---|---|---|---|---|
| P3-01 | Touch-first editing on tablets: pencil drawing, gestures, palm rejection (G8 makes this mostly polish) | partial | todo | — |
| P3-02 | Sketch mode: a freehand stroke becomes straightened walls (`docs/market-v1-tablet.md` §6.2) | new | todo | — |
| P3-03 | AR: view the design in your own room (iOS Quick Look via a served USDZ route, Android Scene Viewer, WebXR). USDZ export exists | partial | todo | — |
| P3-04 | VR walkthrough on WebXR headsets | new | todo | — |
| P3-05 | On-site capture: LiDAR or RoomPlan scan → plan import | new | todo | — |
| P3-06 | Editing that copes with bad connectivity on site | new | todo | — |

## Phase 4: App shell & hosting (later; epics)

| ID | Epic | Today | Status | Owner |
|---|---|---|---|---|
| P4-01 | Accounts and sign-in (email and phone OTP, Google) | new | todo | — |
| P4-02 | Workspaces and teams; roles (owner, designer, viewer, client) | new | todo | — |
| P4-03 | Projects dashboard (rename, duplicate, archive, thumbnails) | partial | todo | — |
| P4-04 | Sharing and permissions: client links, comments, approvals, public embeds | partial | todo | — |
| P4-05 | Real-time collaboration (multiplayer), built on F-10 | new | todo | — |
| P4-06 | Billing in INR and AED (Razorpay for IN, Stripe for AE/international), plans and seats | new | todo | — |
| P4-07 | Production infrastructure: backups, monitoring, staging, data residency (IN/UAE); decide Vercel + managed DB vs containers | partial | todo | — |
| P4-08 | Localisation: Hindi and Arabic (RTL), built on F-12 | new | todo | — |

## Phase 5: Agents, harness, performance, automation (later; epics)

| ID | Epic | Today | Status | Owner |
|---|---|---|---|---|
| P5-01 | Agent API: every editor action available as a typed tool. Extend `packages/mcp`, building on F-10 | partial | todo | — |
| P5-02 | In-app AI design assistant ("make the kitchen L-shaped", "furnish bedroom 2 in modern Indian style") | new | todo | — |
| P5-03 | Agent harness: evaluation scenes, a regression suite, and quality scores for auto-furnish and image → plan | new | todo | — |
| P5-04 | Performance at scale: towers with 100+ units, web workers, levels of detail, streaming | new | todo | — |
| P5-05 | Automations: batch variants, BOQ and cost estimates (INR/AED), client presentation packs, brochures | new | todo | — |

## Phase 6: Real-estate brain (later; epics)

A company (a developer, a brokerage or a design firm) runs on Beeaver. Everyone works from shared resources; the company's data and know-how accumulate in one place; people access the data and tasks their role allows; routine work is automated.

| ID | Epic | Today | Status | Owner |
|---|---|---|---|---|
| P6-01 | Company workspace: shared asset libraries, templates, standards, brand kits | new | todo | — |
| P6-02 | Property data model: project → building → floor → unit inventory (type, areas, status, price) | new | todo | — |
| P6-03 | Knowledge base across all projects, plans, clients and decisions: searchable and AI-queryable ("which 2BHK layouts sold fastest?") | new | todo | — |
| P6-04 | Roles and data access (who sees which projects, units and clients), plus an audit log | new | todo | — |
| P6-05 | Tasks and workflows (assign, review, approve), with automations triggered by events (e.g. a new unit type generates its plan set and brochure) | new | todo | — |
| P6-06 | Integrations: CRM, WhatsApp Business, listing portals (99acres, MagicBricks, Bayut, Property Finder) | new | todo | — |

Phases 4–6 depend on guardrails G4, G6 and G7 being followed **from today**. That's why they're guardrails and not tasks for later.

---

## Appendix: prior art in upstream Pascal (reference only)

Upstream `pascalorg/editor` (MIT) kept building after we forked. We don't sync, but before building an item, look at how they did it; it can save days. To view their code:

```bash
git remote add upstream https://github.com/pascalorg/editor.git   # once
git fetch upstream
git log upstream/main --oneline --grep "#1249"                     # find a PR's commit
git show <sha>                                                     # read it
```

If you port code, keep the MIT copyright notice and name the source PR in the commit message.

| Our item | Upstream PR(s) |
|---|---|
| P1-B01 typed wall length/angle | #1249 |
| P1-D03 room labels that never overlap | #1042 |
| P1-E01/E02 dimensions and annotations | #505, #531, #549 |
| P1-J01 floor plan PDF export | #636 |
| P1-A02 alignment guides and snapping | #372, #458, #534 |
| P2-E01 auto-furnish (`furnish_room`) | #1086, #1098 |
| P2-D01 kitchen and magnetic placement | #1085, #753 |
| P2-I01 L/U stairs | #1073, #1000 |
| P2-I02 roofs and gutters | #1055, #651, #355 |
| P2-I03 landscaping | #1313 |
| P2-I05 HVAC and plumbing | #402, #769 |
| P3-01 touch walkthrough | #1287 |
| P3-03/P3-04 WebXR | #898 |
| P4-04 public embeds | #1032 |

---

## Roadmap changelog

- **2026-12-16**: `P1-K01` — the editor's autosave now writes drafts (`POST /api/scenes/[id]/autosave`) and cuts a restorable checkpoint every five minutes, so history is a short list of real points instead of one entry per keystroke. `SceneStore` gained `listRevisions` / `getRevision`, revisions record who wrote them and what a restore came from, and restoring writes the old graph as a **new** version, so nothing in the list can be lost by using it. `F-01` closed with it.
- **2026-12-16**: P1-H01 done — plot starters at `/starters`, with a region tab each for India and the UAE. India starts with the land: the four plot sizes, their setbacks and a shell on the buildable area. The UAE starts with the unit: studio to 3BR, plus a townhouse and a G+1 villa on their plots. The catalogue is region data in `packages/core/src/regions/`, keyed by `RegionId` (G5), which F-03 absorbs rather than duplicates — it is the slice the starters need and nothing more, written while F-03 itself is still todo, so @rinkysiwach inherits a module instead of starters tangled into the picker. The 2D plan now draws the property line in every phase, not only while the site is being edited, because a plot starter that hides the plot is pointless. Decision in [0012-starters-are-region-data](brain/decisions/0012-starters-are-region-data.md).
- **2026-12-16**: P1-E02 done — a `dimension-chain` annotation that measures one side of the plan in three stacked bands: openings (wall end to jamb to jamb), room to room, and the overall span. The node stores only which side, which bands and how far out; every segment is recomputed from the live walls and openings, so widening a door re-reads its band and no number can go stale. Two fixes came out of building it: the 2D-only view mounted no registry tool at all (the 3D canvas was `display: none`, so R3F never measured it and never built the tool tree), and every `hit-line` in the plan was a third of a pixel wide (`strokeWidthPx` was scaled by `unitsPerPixel` on top of `non-scaling-stroke`). Decision in [0011-dimension-chains-are-derived](brain/decisions/0011-dimension-chains-are-derived.md).
- **2026-12-16**: P1-E01 done — a `dimension` annotation kind (2D only, no 3D mesh) with aligned, axis-projected and angular variants. Endpoints anchor to wall ends and midpoints and to an opening's jambs and centre, so a measurement follows the model instead of freezing a number; the plan now routes clicks to whichever registry tool is active, which is what let the tool work in the 2D view at all. Decisions in [0010-dimensions-anchor-to-features](brain/decisions/0010-dimensions-anchor-to-features.md).
- **2026-12-16**: P1-J01 done — floor plan PDF from the Share menu: A4 or A3, portrait or landscape, 1:50, 1:100 or fit-to-page, colour or black-and-white, with a title block. The sheet is measured: a metre of building is twenty millimetres of paper at 1:50, so a print can be read with a scale rule. The plan is copied out of the live 2D SVG, whose user units are already metres, rather than re-derived — what you see is what prints. Upstream's own export (PR #636) was **not** ported: it is built on PDFKit and on two modules our fork never took. Scales that overflow the page are refused with the scale that fits, instead of a silently clipped drawing. The title block is the slice of P1-E05 the sheet needs, remembered per person until E05 gives it a home in the scene. Decision in [0013-the-pdf-is-the-plan-re-inked](brain/decisions/0013-the-pdf-is-the-plan-re-inked.md).
- **2026-12-16**: three blocking defects fixed after an experience audit of the running app — the six templates threw on click (`builders.ts` passed a node where an id belongs), walls rendered in 2D but not in 3D (the same builder never set `parentId`, which the 3D wall system groups by), and `/present` opened on a blank white page. Written up in [templates-crash-on-use](brain/issues/templates-crash-on-use.md), [walls-missing-in-3d](brain/issues/walls-missing-in-3d.md) and [present-view-blank-while-loading](brain/issues/present-view-blank-while-loading.md) — the last is half done: the blank page is gone, the load time is not.
- **2026-12-16**: UX track added after the [experience audit](docs/ux-audit-2026-12.md): guardrail **G14** (one design system), foundations **F-14**–**F-17** (design system, applying it, motion, failure copy) and Phase 1 sections **1.L The buyer's experience** and **1.M Craft and polish**. Unowned on purpose — claim at triage.
- **2026-12-14**: Every item mirrored into Linear (Dotslashlab team, one project per phase) and the ★ critical path split three ways: @adi-21 on schema, canvas and walls; @rinkysiwach on region packs, assets, openings, rooms and units; @adityacubicles45 on storage, annotation, output and quality. Unstarred items stay unowned for claiming.
- **2026-12-10**: Roadmap created by @adi-21. Phase order: 2D → 2D→3D → tablet/AR/VR → app shell → agents → real-estate brain. It replaces the Track A and Track B plans in `docs/`.
