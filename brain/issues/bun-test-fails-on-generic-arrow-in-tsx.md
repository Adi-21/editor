---
title: bun test dies parsing a generic arrow function in a .tsx file
status: solved
area: tooling, tests
roadmap: F-01
reported: 2026-12-16 by @adityacubicles45
solved: 2026-12-16 by @adityacubicles45
---

## Symptom
`bun run test` failed in `@pascal-app/nodes` with no failing assertion:

```
error: Expected ">" but found "="
    at packages/editor/src/components/editor-2d/renderers/floorplan-registry-layer.tsx:1150:22
error: Unexpected :
    at packages/editor/src/components/editor-2d/renderers/floorplan-registry-layer.tsx:1152:51
 123 pass
 1 fail
 1 error
```

The named lines looked fine, and nothing in `packages/nodes` had changed. The
"1 fail" was the whole file failing to load, not a broken test.

## Root cause
```ts
const resolve = <N = AnyNode>(id: AnyNodeId): N | undefined => nodes[id] as N | undefined
```

In a `.tsx` file `<N ...>` is ambiguous with JSX, so bun's parser reads `<N` as
a tag and chokes on the `=`. Came in with F-02 (`a29236b3`); the same line
exists in `packages/viewer/src/systems/geometry/geometry-system.tsx`, which no
test imports, so only the editor copy surfaced. `tsc` and Next's SWC accept it,
which is why build and typecheck stayed green and CI never caught it.

## Tried (and failed)
- `<N = AnyNode,>` — the usual trailing-comma disambiguation. Still rejected by
  bun 1.2.19.

## Solution
A function declaration, which is unambiguous in `.tsx` and keeps the signature:

```ts
function resolve<N = AnyNode>(id: AnyNodeId): N | undefined {
  return nodes[id] as N | undefined
}
```

Applied to both copies. 126 tests pass where 123 did — three tests in that file
had never been running.

## Prevent it next time
Don't write generic **arrow** functions in `.tsx`; use a function declaration,
or move the helper to a `.ts` file. CI runs `bun run test`, so a repeat is
caught — but only if the file is imported by something under test.
