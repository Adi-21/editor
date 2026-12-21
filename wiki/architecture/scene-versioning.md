# Scene versioning

Every saved scene carries a format version, so a scene saved today still opens after the schemas change (guardrail G3, roadmap F-04). The code lives in `packages/core/src/schema/scene-version.ts`, and the reasoning is in [decision 0018](../../brain/decisions/0018-scene-format-versioning.md).

## The stamp

- A saved graph is `{ nodes, rootNodeIds, collections?, schemaVersion }`.
- `schemaVersion` is `SCENE_SCHEMA_VERSION`. A scene with no stamp is **version 0**: it was saved before F-04.
- The scene's format version is not the store's `version` (how many times the scene was saved), and not `NodeDefinition.schemaVersion` (see below).

## Repairs vs migrations

There are two kinds of compatibility code, and they do different jobs.

| | Repairs | Migrations |
|---|---|---|
| Where | `repairNodes` in `packages/core/src/store/use-scene.ts` | `sceneMigrations` in `scene-version.ts` |
| Runs | On every load, whatever the version | Once, for steps above the scene's version |
| For | Shapes that any producer may still write (agents, imports, old builders): a missing `children`, a missing `scale` | Changes an older reader would misread: renames, unit changes, restructuring |
| Must be | Idempotent. The fixture test reloads every fixture and fails if a second load changes anything | Pure: JSON in, JSON out. No store, no registry, no Three.js |

## Changing a node schema

1. **Prefer additive.** Add an optional field with a default (`z.string().optional()` or `.optional().default(x)`). `setScene` does not run zod on loaded nodes, so code reading the field must handle it being missing.
2. **Otherwise, write a migration:**
   - bump `SCENE_SCHEMA_VERSION` to N;
   - append `{ to: N, description, up }` to `sceneMigrations`;
   - export a scene from the app in the new format and add it as `vN-<what>.json` in `packages/core/src/schema/__fixtures__/scenes/`.

   Every older fixture now runs through your step in CI, which is the test G3 asks for. If the step is non-trivial, add specific assertions to `scene-version.test.ts`.
3. **Never edit or delete a fixture.** If one stops loading, the change needs a migration, not a new fixture.

```ts
// scene-version.ts
export const SCENE_SCHEMA_VERSION = 2

export const sceneMigrations = [
  { to: 1, description: '…', up: (graph) => graph },
  {
    to: 2,
    description: 'Door swing angle stored in radians instead of degrees',
    up: (graph) => ({
      ...graph,
      nodes: Object.fromEntries(
        Object.entries(graph.nodes).map(([id, node]) =>
          node.type === 'door' ? [id, { ...node, swing: (node.swing * Math.PI) / 180 }] : [id, node],
        ),
      ),
    }),
  },
]
```

## Who stamps and who migrates

**The rule:** code that builds a graph in memory stamps it with `stampSceneGraph`. Code that receives a graph from storage, a file, the network or an agent migrates it with `migrateSceneGraph` or `useScene.loadSceneGraph`. `useScene.setScene` is only for nodes already in the current format.

| Stamps (writers) | Migrates (readers) |
|---|---|
| Autosave and the on-exit flush (`use-auto-save.ts`) | Editor load, live updates and version preview (`applySceneGraphToEditor`) |
| Both JSON exports (settings panel, command palette) | The share page (`present-view.tsx`) |
| MCP `exportJSON` / `exportSceneGraph` | JSON import (`validateBuildJson`, then `loadSceneGraph`) |
| Templates: `apps/editor/lib/templates.ts`, `create-scene-with-palette.ts`, MCP `create_from_template`, `create_house_from_brief`, `photo_to_scene` | MCP `loadJSON`, `save_scene` with a `graph` argument, `generate_variants` from a stored scene |
| | Every MCP save (`SceneOperations.saveScene`) and every `/api/scenes` write (`apiGraphSchema`) |

The stores (`SqliteSceneStore`, `SupabaseSceneStore`) keep the stamp exactly as given, including versions newer than the app. Refusing a format is the reader's job.

## A scene from a newer app

`readSceneSchemaVersion` throws `SceneSchemaVersionError` (`isNewer: true`) instead of guessing at data it can't read. That happens when, say, a teammate on a newer branch saves to a shared database.

- **Editor:** shows "This scene needs a newer version of the app" and keeps autosave off for the session. A failed load never falls back to an empty scene, because that empty scene would be autosaved over the real one.
- **Live update** from a newer app: the editor keeps its old `If-Match` version, so its next save gets a 409 instead of overwriting.
- **Share page:** shows a message instead of the walkthrough.
- **API writes:** 400 with an issue at `schemaVersion`.
- **MCP tools:** `graph_version_unsupported` / `scene_version_unsupported`.

## Per-kind versions

`NodeDefinition.schemaVersion` and `migrate` are still not run by the host. Built-in kinds change through scene migrations, which also work in headless contexts like the MCP server, where the node registry isn't loaded. Per-kind migration remains the planned route for third-party plugins ([plugin-authoring](plugin-authoring.md#versioning)).
