import type { SceneGraph } from '@pascal-app/core/clone-scene-graph'
import { AnyNode, isSceneSchemaVersionError, migrateSceneGraph } from '@pascal-app/core/schema'
import { z } from 'zod'

/**
 * Validates a SceneGraph at an untrusted API boundary and returns it in the
 * current saved format (F-04): the graph is migrated first, then every node is
 * re-run through `AnyNode.safeParse`, which enforces the `AssetUrl` allowlist
 * in core (closes the Phase 3 SSRF / arbitrary-URL risk on
 * scan/guide/item/material fields). A graph from a newer app is rejected
 * rather than stored in a format this server can't check.
 *
 * Shared between `POST /api/scenes` and `PUT /api/scenes/[id]` so neither
 * route can silently accept malicious URLs via the `graph` payload.
 *
 * Phase 8 P4 found the POST bypass; Phase 10 A2 found the PUT bypass.
 */
export const apiGraphSchema = z
  .object({
    nodes: z.record(z.string(), z.unknown()),
    rootNodeIds: z.array(z.string()),
    collections: z.unknown().optional(),
    schemaVersion: z.unknown().optional(),
  })
  .transform((value, ctx) => {
    let graph: SceneGraph & { schemaVersion: number }
    try {
      graph = migrateSceneGraph(value as SceneGraph).graph
    } catch (error) {
      if (!isSceneSchemaVersionError(error)) throw error
      ctx.addIssue({ code: 'custom', path: ['schemaVersion'], message: error.message })
      return z.NEVER
    }
    for (const [nodeId, node] of Object.entries(graph.nodes)) {
      const res = AnyNode.safeParse(node)
      if (!res.success) {
        for (const issue of res.error.issues) {
          ctx.addIssue({
            code: 'custom',
            path: ['nodes', nodeId, ...issue.path],
            message: issue.message,
          })
        }
      }
    }
    return graph
  })
