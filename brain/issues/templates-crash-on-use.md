---
title: Every template fails on "Use template" with a raw Zod error
status: solved
area: templates, ux
roadmap: P1-H01, F-17 (F-17 proposed in PR #8)
reported: 2026-12-16 by @adityacubicles45
solved: 2026-12-16 by @adityacubicles45
---

## Symptom
Clicking "Use template" on any of the six cards at `/templates` leaves the user
on the page with this printed above the grid:

```
[ { "expected": "string", "code": "invalid_type", "path": [ "children", 0 ],
    "message": "Invalid input: expected string, received object" } ]
```

No scene is created. This is the path `/start` offers first, so the product's
primary entry is dead for a new user.

## Root cause
`packages/editor/src/components/ui/panels/presets/templates/builders.ts:51`
passes a node object where every sibling passes an id:

```ts
const building = BuildingNode.parse({ children: [level0.id] })  // id
const site = SiteNode.parse({ children: [building], … })        // object
```

`buildRoom()` throws at `SiteNode.parse` — before `createSceneFromTemplate`
makes any network call. All six templates use this builder.

Two things kept it hidden: nothing tests the template path (the e2e suite is
2D-floorplan only), and `apps/editor/app/templates/page.tsx:50` renders
`err.message` verbatim, so the ZodError's serialised issue array became the
user-facing message.

## Tried (and failed)
- Nothing; the cause was clear from a one-line reproduction.

## Solution
`builders.ts:51` now passes the id:

```ts
const site = SiteNode.parse({ children: [building.id], … })
```

`buildRoom()` returns a 9-node graph, `POST /api/scenes` answers 201, and
clicking a card lands on `/scene/<id>`. Verified in the running app.

The page no longer prints the raw failure either: `templates/page.tsx` logs the
detail to the console and shows "We couldn't open <name>. Try another template,
or start a blank plan." — the small end of F-17.

Note that the same builder also left `parentId` null on every node, which is
[walls-missing-in-3d](walls-missing-in-3d.md). Same commit, same file, separate
bug: one broke the API boundary, the other broke rendering.

## Prevent it next time
`templates.test.ts` walks the registry and asserts, per template, that every
node passes `AnyNode` (what `apiGraphSchema` runs), that children are ids that
resolve, that every node is reachable from a root, and that each child points
back at its parent. Putting the old `children: [building]` back fails 16 of the
23 tests.
