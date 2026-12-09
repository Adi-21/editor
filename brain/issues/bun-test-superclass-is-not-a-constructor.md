---
title: bun test fails to load files with "The superclass is not a constructor" (three-mesh-bvh)
status: solved
area: tests, dependencies
roadmap: F-06
reported: 2026-12-10 by @adi-21
solved: 2026-12-10 by @adi-21
---

## Symptom
In `packages/nodes`, `bun test` reports "Unhandled error between tests" for `src/index.test.ts` and `src/shelf/__tests__/geometry.test.ts`, so those files' tests never run:

```
TypeError: The superclass is not a constructor.
  at .../three-mesh-bvh@0.9.9/node_modules/three-mesh-bvh/build/index.umd.cjs:6886:26
  at .../three-bvh-csg@0.0.18/node_modules/three-bvh-csg/build/index.umd.cjs:2:73
```

## Root cause
1. Tests import `@pascal-app/viewer`, which imports `three-bvh-csg`.
2. `three-bvh-csg` 0.0.18 has no `exports` map, so Bun loads its CommonJS `main` (`build/index.umd.cjs`).
3. That build `require`s `three-mesh-bvh`. three-mesh-bvh 0.9.9's CommonJS build requires its own package name, so it gets a half-initialised copy of itself, and `BVH` is undefined.

Browsers and Next.js use the ES module builds, so the app is unaffected; only Bun's runtime (tests, scripts) hits it.

## Tried (and failed)
- A `Bun.plugin` `onResolve` hook in a test preload: it fires for relative imports but never for the bare `three-bvh-csg` import from viewer's `dist/`.

## Solution
`packages/nodes/test/preload.ts` (wired in via `packages/nodes/bunfig.toml`) resolves `three-bvh-csg` the way viewer does, imports its ES module build (`src/index.js`), and registers it with `mock.module(<resolved CommonJS path>, …)`. All importers then get the ES module build.

21 tests that had never run in this repo now run. One of them exposed a real bug: [node-material-clone-drops-color](node-material-clone-drops-color.md).

## Prevent it next time
- If another package's tests import `@pascal-app/viewer`, copy the preload.
- Check again when bumping `three-bvh-csg` or `three-mesh-bvh`: if a newer version fixes its packaging, delete the preload.
