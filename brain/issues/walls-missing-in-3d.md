---
title: Walls render in 2D but not in 3D or the present view
status: solved
area: viewer, renderers
roadmap: P2-A01, P1-L01 (proposed in PR #8)
reported: 2026-12-16 by @adityacubicles45
solved: 2026-12-16 by @adityacubicles45
---

## Symptom
Load a template room (5 × 4 m, four walls, slab, ceiling):

- The scene tree lists `Wall ×4`, `Slab (20.0 m²)`, `Ceiling (20.0 m²)`.
- **2D** draws the rectangle correctly, walls and all.
- **3D** shows only the floor slab on empty ground. No walls.
- **`/scene/<id>/present`** shows the same: a grey plate, no walls.

Same scene, same data, default camera in each view. Reproduced on a scene saved
through `POST /api/scenes` (id `4e7825b9dd38` locally).

## Root cause
**The template graph left `parentId` null on every node.** 2D traverses
`children`, so it drew the room; the 3D wall system goes the other way.

`packages/viewer/src/systems/wall/wall-system.tsx:353`:

```ts
const levelId = node.parentId
if (!levelId) return   // wall silently dropped
```

and `resolveLevelId` (`packages/core/src/hooks/spatial-grid/spatial-grid-sync.ts:10`)
walks the parent chain, returning `'default'` for an orphan — so even a wall
that got that far would look up slab elevation against a level that isn't
there.

The hierarchy has to be wired in **both** directions. `photo-to-scene.ts:234`
already knew this — "Link parent ids so downstream traversal works" — and the
store's `createNode` always sets `parentId`. Only the template builder, which
hand-assembles a graph, skipped it.

## Tried (and failed)
- Waiting (up to 20s) and resizing — the walls never appear.

## Solution
`builders.ts` now sets `parentId` on every node: walls, slab and ceiling to the
level, the level to the building, the building to the site. Walls render in 3D
and in `/present`. Verified in the running app on a fresh template scene.

## Prevent it next time
`templates.test.ts` asserts that every node listed as a child points back at
its parent, and the comment in `builders.ts` says why both directions matter.

A render test that loads a fixture room and asserts the 3D scene contains wall
meshes would catch the renderer-side version of this; nothing covers that yet.
Worth doing with P1-K02's performance fixtures.
