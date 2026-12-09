---
title: Custom slab and shelf colors render white (cloning a node material drops color)
status: solved
area: viewer, materials
roadmap: F-06
reported: 2026-12-10 by @adi-21
solved: 2026-12-10 by @adi-21
---

## Symptom
A slab or shelf with a custom `node.material` (for example `properties.color: '#112233'`) renders default white. Found by the shelf test "user-set material is applied (not the default)", which had never run before F-06.

## Root cause
`packages/nodes/src/slab/geometry.ts` and `shelf/geometry.ts` did `createMaterial(node.material, shading).clone()`. The clone is there because `createMaterial` returns a shared cached material and the caller mutates it (`side`, `depthWrite`…).

`createMaterial` returns a three.js node material (`MeshStandardNodeMaterial`, or `MeshLambertNodeMaterial` for solid shading). `NodeMaterial.copy()` only copies base `Material` fields, so a clone loses `color`, `roughness`, `metalness` and `map`. Verified directly: the original's color is `112233`, the clone's is `ffffff`.

## Solution
In `packages/viewer/src/lib/materials.ts`, `createMaterial` is now the cache in front of a new exported `createUncachedMaterial`, which returns a fresh material the caller owns. Slab and shelf call it instead of `.clone()` (commit `8ca9393`).

Not changed: `DEFAULT_SLAB_MATERIAL(...).clone()` and `DEFAULT_SHELF_MATERIAL(...).clone()`. Those are white anyway; switching them would change the default surface's roughness, which is a visible change to make on purpose rather than in passing.

## Prevent it next time
**Never `.clone()` a node material** (`*NodeMaterial` from `three/webgpu`) to get a private copy: use `createUncachedMaterial`, or build a new one. Classic materials (`MeshBasicMaterial` and so on) clone fine; the skylight's glass material is one of those.
