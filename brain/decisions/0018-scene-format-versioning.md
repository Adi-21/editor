---
id: 0018
title: Saved scenes carry one format version; writers stamp it, readers migrate it
status: accepted
date: 2026-12-21
deciders: @adi-21
---

## Context
G3 says saved scenes never break, but a saved scene didn't say which format it was in. Compatibility lived in ad-hoc per-load patches (`migrateNodes` in `use-scene.ts`), and nothing stopped an older app from opening, and then autosaving over, a scene written by a newer one. Worse, any failed load fell back to an empty scene, which the next autosave wrote over the real one.

## Decision
- A saved graph carries `schemaVersion` (`SCENE_SCHEMA_VERSION`, now 1). No stamp means version 0, saved before F-04.
- `packages/core/src/schema/scene-version.ts` holds an ordered list of migrations. A scene from a newer app throws `SceneSchemaVersionError` instead of being guessed at.
- **Writers stamp, readers migrate.** Code that builds a graph uses `stampSceneGraph`; code that receives one from storage, a file, the network or an agent uses `migrateSceneGraph` or `useScene.loadSceneGraph`. Stores keep the stamp as given.
- The per-load patches stay as idempotent *repairs* (`repairNodes`), for shapes producers still emit. A format change an older reader would misread is a *migration*.
- A failed load shows an error and keeps autosave off. It never falls back to an empty scene.
- Fixture scenes for every version (`packages/core/src/schema/__fixtures__/scenes/`) load in CI, and are never edited after merge.

Full rules: [wiki/architecture/scene-versioning.md](../../wiki/architecture/scene-versioning.md).

## Why (and the alternatives we rejected)
- Per-kind versions (`NodeDefinition.schemaVersion` + `migrate`) → rejected for built-in kinds: the MCP server never loads the node registry, so those migrations wouldn't run there. The wiki keeps them for third-party plugins.
- Stamping only in the database → rejected: JSON exports, share links and agents carry graphs outside the store.
- Migrating inside the store → rejected: a store that rewrites what it's given hides which format was actually saved, and an old server would silently drop a newer stamp.
- Folding all the per-load repairs into migration 0→1 → rejected: agents and old builders still emit those shapes with a current stamp, so the repairs must run on every load.

## Consequences
- Changing a node schema non-additively now means a migration plus a new fixture; CI fails otherwise.
- Every new code path that writes or reads scenes must stamp or migrate. That includes version history (P1-K01, unmerged): its checkpoints should be stamped when written and loaded with `loadSceneGraph`.
- An old app refuses newer scenes, so when a format bump ships, deploy every server that shares a database together.
