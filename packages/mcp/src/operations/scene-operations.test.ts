import { describe, expect, test } from 'bun:test'
import type { SceneGraph } from '@pascal-app/core/clone-scene-graph'
import { SCENE_SCHEMA_VERSION, SceneSchemaVersionError } from '@pascal-app/core/schema'
import { createTestSceneOperations } from '../tools/scene-lifecycle/test-utils'

const unstamped = {
  nodes: {
    site_ops0000001: {
      object: 'node',
      id: 'site_ops0000001',
      type: 'site',
      parentId: null,
      visible: true,
      metadata: {},
      children: [],
    },
  },
  rootNodeIds: ['site_ops0000001'],
} as unknown as SceneGraph

describe('SceneOperations.saveScene', () => {
  test('stores any graph in the current format, whatever tool produced it', async () => {
    const { operations, store } = createTestSceneOperations()
    const meta = await operations.saveScene({ name: 'Forked', graph: unstamped })
    expect((await store.load(meta.id))?.graph.schemaVersion).toBe(SCENE_SCHEMA_VERSION)
  })

  test('refuses to store a graph from a newer app', async () => {
    const { operations, store } = createTestSceneOperations()
    await expect(
      operations.saveScene({
        name: 'Future',
        graph: { ...unstamped, schemaVersion: SCENE_SCHEMA_VERSION + 1 },
      }),
    ).rejects.toBeInstanceOf(SceneSchemaVersionError)
    expect(await store.list()).toEqual([])
  })
})
