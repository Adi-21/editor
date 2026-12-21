import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import * as fs from 'node:fs/promises'
import * as os from 'node:os'
import * as path from 'node:path'
import type { SceneGraph } from '@pascal-app/core/clone-scene-graph'
import { SCENE_SCHEMA_VERSION } from '@pascal-app/core/schema'
import { SqliteSceneStore } from '../storage/sqlite-scene-store'
import { SceneNotFoundError } from '../storage/types'
import { createSceneOperations, type SceneOperations } from './index'

function graphWith(ids: string[]): SceneGraph {
  const nodes: Record<string, unknown> = {}
  for (const id of ids) {
    nodes[id] = {
      object: 'node',
      id,
      type: 'site',
      parentId: null,
      visible: true,
      metadata: {},
    }
  }
  return {
    nodes: nodes as SceneGraph['nodes'],
    rootNodeIds: ids as SceneGraph['rootNodeIds'],
  }
}

describe('restoreSceneRevision', () => {
  let rootDir: string
  let store: SqliteSceneStore
  let operations: SceneOperations

  beforeEach(async () => {
    rootDir = await fs.mkdtemp(path.join(os.tmpdir(), 'pascal-restore-test-'))
    store = new SqliteSceneStore({
      databasePath: path.join(rootDir, 'scenes.sqlite'),
      env: {} as NodeJS.ProcessEnv,
    })
    operations = createSceneOperations({ store })
  })

  afterEach(async () => {
    store.close()
    await fs.rm(rootDir, { recursive: true, force: true })
  })

  test('is reported as available when the store keeps history', () => {
    expect(operations.canReadSceneRevisions).toBe(true)
  })

  test('upgrades a version saved before the current scene format', async () => {
    // Written straight to the store, the way a pre-F-04 build left it: no stamp.
    await store.save({ id: 'flat', name: 'Flat', graph: graphWith(['site_a']) })
    await operations.saveScene({
      id: 'flat',
      name: 'Flat',
      graph: graphWith(['site_b']),
      expectedVersion: 1,
    })
    const old = await store.getRevision('flat', 1)
    expect((old?.graph as { schemaVersion?: number }).schemaVersion).toBeUndefined()

    await operations.restoreSceneRevision('flat', 1, { authorKind: 'user' })

    const loaded = await operations.loadStoredScene('flat')
    expect(Object.keys(loaded?.graph.nodes ?? {})).toEqual(['site_a'])
    expect((loaded?.graph as { schemaVersion?: number }).schemaVersion).toBe(SCENE_SCHEMA_VERSION)
  })

  test('brings back an old graph as a new version without losing the newer one', async () => {
    await operations.saveScene({ id: 'flat', name: 'Flat', graph: graphWith(['site_a']) })
    await operations.saveScene({
      id: 'flat',
      name: 'Flat',
      graph: graphWith(['site_b']),
      expectedVersion: 1,
    })

    const restored = await operations.restoreSceneRevision('flat', 1, { authorKind: 'user' })
    expect(restored.version).toBe(3)

    const current = await operations.loadStoredScene('flat')
    expect(current?.graph.rootNodeIds).toEqual(['site_a'] as SceneGraph['rootNodeIds'])

    const history = await operations.listSceneRevisions('flat')
    expect(history.map((revision) => revision.version)).toEqual([3, 2, 1])
    expect(history[0]?.restoredFromVersion).toBe(1)
    expect(history[0]?.authorKind).toBe('user')

    // The version restored over is still there, so the restore itself can be undone.
    const undone = await operations.restoreSceneRevision('flat', 2)
    expect(undone.version).toBe(4)
    const afterUndo = await operations.loadStoredScene('flat')
    expect(afterUndo?.graph.rootNodeIds).toEqual(['site_b'] as SceneGraph['rootNodeIds'])
  })

  test('keeps the current name rather than the name at the time', async () => {
    await operations.saveScene({ id: 'flat', name: 'Flat', graph: graphWith(['site_a']) })
    await operations.renameStoredScene('flat', 'Penthouse')

    await operations.restoreSceneRevision('flat', 1)
    const current = await operations.loadStoredScene('flat')
    expect(current?.name).toBe('Penthouse')
  })

  test('refuses a version that is not there', async () => {
    await operations.saveScene({ id: 'flat', name: 'Flat', graph: graphWith(['site_a']) })
    expect(operations.restoreSceneRevision('flat', 9)).rejects.toThrow(SceneNotFoundError)
    expect(operations.restoreSceneRevision('missing', 1)).rejects.toThrow(SceneNotFoundError)
  })

  test('refuses when the scene moved on since the client last read it', async () => {
    await operations.saveScene({ id: 'flat', name: 'Flat', graph: graphWith(['site_a']) })
    await operations.saveScene({
      id: 'flat',
      name: 'Flat',
      graph: graphWith(['site_b']),
      expectedVersion: 1,
    })

    expect(operations.restoreSceneRevision('flat', 1, { expectedVersion: 1 })).rejects.toThrow(
      /version/i,
    )
  })
})
