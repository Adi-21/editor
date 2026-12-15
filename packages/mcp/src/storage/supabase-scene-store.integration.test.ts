import { describe, expect, test } from 'bun:test'
import type { SceneGraph } from '@pascal-app/core/clone-scene-graph'
import { generateSlug } from './slug'
import { hasSupabaseConfig, SupabaseSceneStore } from './supabase-scene-store'

/**
 * Round-trips a scene through a real Supabase project.
 *
 * Skipped unless SUPABASE_URL and a key are set, so CI and local runs stay
 * green without credentials. Run it against a scratch project:
 *
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... bun test integration
 *
 * It is the regression guard asked for in
 * brain/issues/scenes-not-persisted-on-vercel.md: save, throw the store away
 * as a cold start would, then read the scene back.
 */
const hasCredentials = hasSupabaseConfig()

function makeGraph(): SceneGraph {
  return {
    nodes: {
      site_abc: {
        object: 'node',
        id: 'site_abc',
        type: 'site',
        parentId: null,
        visible: true,
        metadata: {},
      },
    } as SceneGraph['nodes'],
    rootNodeIds: ['site_abc'] as SceneGraph['rootNodeIds'],
  }
}

describe.skipIf(!hasCredentials)('SupabaseSceneStore (live project)', () => {
  test('a saved scene survives a new store instance', async () => {
    const id = `it-${generateSlug()}`
    const writer = new SupabaseSceneStore()

    try {
      const saved = await writer.save({ id, name: 'Integration Scene', graph: makeGraph() })
      expect(saved.version).toBe(1)

      // A fresh instance stands in for the next serverless invocation.
      const reader = new SupabaseSceneStore()
      const loaded = await reader.load(id)

      expect(loaded?.id).toBe(id)
      expect(loaded?.version).toBe(1)
      expect(loaded?.graph.rootNodeIds).toEqual(['site_abc'])
      expect(loaded?.graphHash).toBe(saved.graphHash)
    } finally {
      await new SupabaseSceneStore().delete(id)
    }
  })

  test('drafts keep the version while checkpoints advance it', async () => {
    const id = `it-${generateSlug()}`
    const store = new SupabaseSceneStore()

    try {
      await store.save({ id, name: 'Draft Scene', graph: makeGraph() })
      const draft = await store.save({
        id,
        name: 'Draft Scene',
        graph: makeGraph(),
        expectedVersion: 1,
        saveMode: 'draft',
      })
      expect(draft.version).toBe(1)
      expect(draft.isDraft).toBe(true)

      const checkpoint = await store.save({
        id,
        name: 'Draft Scene',
        graph: makeGraph(),
        expectedVersion: 1,
        saveMode: 'checkpoint',
      })
      expect(checkpoint.version).toBe(2)
      expect(checkpoint.isDraft).toBe(false)
    } finally {
      await store.delete(id)
    }
  })
})
