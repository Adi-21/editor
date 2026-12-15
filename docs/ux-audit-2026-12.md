# Beeaver — UX audit, 2026-12-16

**Audited by:** @adityacubicles45 · **Build:** `f-01-scene-storage` (= `main` + F-01) · **How:** dev server on `localhost:3002`, Chromium, desktop 800×600 and mobile 375×812, walking the real flows end to end.

**Why now:** the product's headline is the experience — the person on the other end of a link is looking at a home, not a CAD file. This is what that experience is today.

> **Not findings:** the FPS badge, the purple render outlines and the annotation widget are `react-scan` and `agentation`, both correctly gated to `NODE_ENV === 'development'` in `apps/editor/app/layout.tsx:50,57`. They don't ship. The low FPS readings are react-scan's overhead, not the app's. Ignore all of it.

---

## The short version

The first minute of this product, as a new person experiences it:

1. `/start` offers two doors: **"Start from a template"** (pushed first) and "Blank canvas".
2. Templates show six cards. **Every one of them fails on click** and prints a raw Zod error array onto the page.
3. The other door drops you into an empty dark grid with three floating hint cards, five chrome regions and a dev-tool aesthetic.
4. Share a scene and the person you sent it to gets a **blank white screen for 13 seconds on desktop, ~20 on mobile**, then a grey rectangle on grey ground. No walls. No loading state. Nothing that reads as a home.

The engine underneath is strong — WebGPU, a real scene graph, a clean 2D plan. The experience layer on top of it is unfinished in ways that are mostly cheap to fix. Four of the five blockers below are small.

---

## 1. Blocking defects

### 1.1 Every template is dead on click — the primary entry path

Clicking any "Use template" shows:

```
[ { "expected": "string", "code": "invalid_type", "path": [ "children", 0 ],
    "message": "Invalid input: expected string, received object" } ]
```

**Cause:** `packages/editor/src/components/ui/panels/presets/templates/builders.ts:51` passes a node *object* where every sibling passes an id:

```ts
const site = SiteNode.parse({ children: [building], … })   // building is the node
```

`buildRoom()` throws at `SiteNode.parse` — before any network call. All six templates share this builder, so all six are dead.

**Fix:** `children: [building.id]`. I applied it locally to verify: the template then builds and saves (`201`, 9 nodes). The one-line change is sitting uncommitted in the working tree for you to accept or drop.

**Why it survived:** nothing covers the template path. The e2e suite is 2D-floorplan only.

### 1.2 The error UI shows users a JSON dump

`apps/editor/app/templates/page.tsx:50` renders `err.message` verbatim, and that message is a serialised Zod issue array. Whatever broke, a person choosing a bedroom template should never see `"code": "invalid_type"`. Every user-facing catch in the app needs a human sentence plus a way out; the raw detail belongs in the console.

### 1.3 Walls don't render in 3D

Load a template room: the sidebar lists four Walls, a Slab and a Ceiling. **2D draws the rectangle correctly. 3D and Present show only the floor slab.** Same scene, same data. The 2D plan proves the geometry is sound, so this is a renderer or parenting problem, not bad input. This is the single biggest reason the product doesn't look like a home.

### 1.4 The share view is a blank white page for 13–20 seconds

`/scene/<id>/present` — the buyer-facing surface — renders **nothing** while it loads: no skeleton, no progress, no brand moment, not even a background. 13s desktop, ~20s mobile (measured by screenshot, cold cache). On a phone in a site office on patchy 4G, that link is a bounce. Whatever we do about load time, the blank frame has to go first.

### 1.5 Pascal's initial is still the brand mark

`apps/editor/components/scene-topbar.tsx:39` hardcodes `P` in the identity chip, top-left of every editor screen. The product is Beeaver.

---

## 2. The buyer's experience — the gap that matters most

`/present` is the money screen, and today it's a 3D file viewer:

- **The actions are file formats.** `GLB`, `USDZ`, "Copy link" and a "SCENE PALETTE" swatch strip. A homebuyer does not know what a GLB is. They want to walk through it, see room sizes, know what it costs, and ask a question.
- **No property context at all.** No carpet area, no room count, no address, no floor, no builder name, no contact. The roadmap plans RERA area statements (`P1-D04`) for the *editor* — the buyer never sees them.
- **No sense of arrival.** Default grey-on-grey, a hard horizon line, a static camera, no shadows, no sky, no entry motion. Compare it to what a buyer is used to from a portal listing.
- **No guided path.** For a real-estate experience, the person should be *taken somewhere*: a short orbit, a room-by-room walkthrough, hotspots. Today they get an orbit control and an empty room.
- **Nothing responsive-first.** The mobile layout is the desktop layout: a palette strip and four buttons stacked at the bottom of an empty screen.

Nothing in the roadmap owns this. Phases 1–2 build the authoring tool thoroughly; the viewing experience appears only as `/present` share links and AR/VR in Phase 3. **For a product whose highlight is the experience, the buyer's screen deserves its own phase-1 section, not a Phase 3 epic.**

---

## 3. The editor's craft layer

Observed on a cold `/`:

- **Three floating hint cards at once** — the "Level 0" chip, the Pan/Rotate/Zoom card and "Set wall start / end · Shift · Esc" — before the user has done anything. The wall-tool card never dismisses on its own.
- **Five competing chrome regions**: top bar, left sidebar, floating top-centre toolbar, a shape rail and a tool rail at the bottom. No visual hierarchy says which one matters now.
- **Icon-only controls with no accessible names.** The accessibility tree returns a run of unnamed buttons (`button [ref_4986]`, `[ref_4988]`, `[ref_5014]`…). Shortcut badges (`v`, `B`, `P`, `F`, `Z`, `D`) are rendered at ~7px. This is both an a11y failure and the reason the tool feels expert-only.
- **An empty canvas offers nothing.** "No elements on this level" and a grid. No first move suggested, no "draw your first wall", no sample.
- **The save state is a whisper.** "Local · not saved" in grey 10px next to "Untitled". Nothing invites naming or saving — and until F-01's backend is wired, nothing persists.
- **Room labels are rotated 90°** and read vertically. `ROADMAP P1-D03` asks for horizontal labels with name + L×W + area; today it's a sideways area figure with no room name.
- **The plan says 21 m², the sidebar says 20.0 m²** for the same 5×4 m room. Likely inside-face vs slab polygon, but a 5% disagreement shown with no decimals is a problem for a market where carpet area is a legal term (`P1-D04`).
- **Template previews are CSS gradients**, not renders (`apps/editor/components/template-card.tsx:47`). The moment where we promise "studio-grade rooms" shows abstract colour smears.
- **`editorUrl` points at a route that doesn't exist.** The store returns `/editor/<id>` (`scene-store-shared.ts`), the app routes `/scene/<id>`. Anything following that URL — MCP agents included — gets a 404.

---

## 4. There is no design system

`packages/ui/src` is still the Turborepo starter: `button.tsx`, `card.tsx`, `code.tsx`. Consequences visible on screen:

- **Two visual worlds.** `/start`, `/scenes` and `/templates` are light, airy, teal-accented. The editor and 2D plan are dark with an indigo accent. Moving between them feels like two products. (A light marketing shell around a dark tool is a legitimate choice — but then the two need shared type, spacing, radii and motion, and a deliberate transition. Right now they share nothing.)
- **Four typefaces loaded**: Geist Sans, Geist Mono, Geist Pixel Square and Barlow (`app/layout.tsx`). Fonts accrete when no type scale exists.
- **Two accent colours** with no stated roles.
- Every surface styles itself, so there is no single place to raise the bar.

`docs/ux-redesign.md` (May 2026) already diagnosed this — "it currently feels like an engineering tool, not a designer tool" — and its personas, visual language and palette sections still stand as the reference. Its phase plan was superseded; the design substance was never built.

---

## 5. What I'd do, in order

**This week — stop the bleeding (all small):**

| # | Fix | Where |
|---|---|---|
| 1 | `children: [building.id]` | `builders.ts:51` — unblocks all six templates |
| 2 | Human error messages, never raw Zod | `templates/page.tsx:50` and every user-facing catch |
| 3 | Walls render in 3D | renderer/parenting — the one that makes it look like a home |
| 4 | A real loading state for `/present` | brand frame, progress, then a reveal |
| 5 | Beeaver mark, not `P` | `scene-topbar.tsx:39` |
| 6 | Horizontal room labels with name + L×W + area; reconcile 21 vs 20 m² | `P1-D03`, `P1-D04` |

**Next — the two things that decide whether the product lands:**

- **A buyer-facing presentation experience**, specified and owned: arrival moment, guided walkthrough, room-by-room with areas in Indian/UAE terms, a contact action, mobile-first. This needs new roadmap items in Phase 1, not Phase 3.
- **A design system in `packages/ui`**: tokens (colour, type scale, spacing, radii, elevation, motion), the primitives both worlds share, and a guardrail — *every surface uses the system; nothing styles itself* — so this can't drift again.

**Then — the editor's craft pass:** one hint at a time, named controls, a first-move for the empty canvas, a save state you can't miss, and 44px touch targets honoured throughout (`G8`).

---

## Method notes

Walked: `/`, `/start`, `/templates`, `/scenes`, `/scene/<id>` in 3D and 2D, `/scene/<id>/present` at desktop and mobile. Scenes were created through `POST /api/scenes` because the template path was broken. Not covered: `/palettes`, the Items catalog, the Settings tab, keyboard-only navigation, screen readers, colour-contrast measurement, real-device touch, and anything behind AR ("View in AR" is inert in a desktop browser). Those are worth a second pass once the blockers above are gone.
