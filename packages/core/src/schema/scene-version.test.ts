import { describe, expect, test } from 'bun:test'
import type { SceneGraph } from '../utils/clone-scene-graph'
import { cloneSceneGraph } from '../utils/clone-scene-graph'
import {
  isSceneSchemaVersionError,
  migrateSceneGraph,
  readSceneSchemaVersion,
  SCENE_SCHEMA_VERSION,
  SceneSchemaVersionError,
  sceneMigrations,
  stampSceneGraph,
} from './scene-version'

const site = {
  object: 'node',
  id: 'site_a',
  type: 'site',
  parentId: null,
  visible: true,
  metadata: {},
  children: [],
}

function graph(extra: Partial<SceneGraph> = {}): SceneGraph {
  return { nodes: { site_a: site } as never, rootNodeIds: ['site_a'] as never, ...extra }
}

describe('sceneMigrations', () => {
  test('steps produce every version from 1 to SCENE_SCHEMA_VERSION, in order', () => {
    expect(sceneMigrations.map((step) => step.to)).toEqual(
      Array.from({ length: SCENE_SCHEMA_VERSION }, (_, i) => i + 1),
    )
  })
})

describe('readSceneSchemaVersion', () => {
  test('an unstamped scene is version 0', () => {
    expect(readSceneSchemaVersion(graph())).toBe(0)
  })

  test('reads a valid stamp', () => {
    expect(readSceneSchemaVersion(graph({ schemaVersion: 1 }))).toBe(1)
  })

  test.each([[-1], [1.5], ['1'], [null], [Number.NaN]])('rejects the stamp %p', (bad) => {
    expect(() => readSceneSchemaVersion({ schemaVersion: bad })).toThrow(SceneSchemaVersionError)
  })

  test('rejects a scene from a newer app and says so', () => {
    try {
      readSceneSchemaVersion({ schemaVersion: SCENE_SCHEMA_VERSION + 1 })
      throw new Error('expected a throw')
    } catch (error) {
      expect(isSceneSchemaVersionError(error)).toBe(true)
      expect((error as SceneSchemaVersionError).isNewer).toBe(true)
      expect((error as Error).message).toContain('Update the app')
    }
  })

  test('a corrupt stamp is not reported as newer', () => {
    try {
      readSceneSchemaVersion({ schemaVersion: -3 })
      throw new Error('expected a throw')
    } catch (error) {
      expect((error as SceneSchemaVersionError).isNewer).toBe(false)
    }
  })
})

describe('migrateSceneGraph', () => {
  test('brings an unstamped scene to the current version through every step', () => {
    const result = migrateSceneGraph(graph())
    expect(result.fromVersion).toBe(0)
    expect(result.graph.schemaVersion).toBe(SCENE_SCHEMA_VERSION)
    expect(result.applied).toHaveLength(SCENE_SCHEMA_VERSION)
  })

  test('applies nothing to a current scene', () => {
    const result = migrateSceneGraph(graph({ schemaVersion: SCENE_SCHEMA_VERSION }))
    expect(result.fromVersion).toBe(SCENE_SCHEMA_VERSION)
    expect(result.applied).toEqual([])
  })

  test('does not mutate its input', () => {
    const input = graph()
    const before = JSON.stringify(input)
    migrateSceneGraph(input)
    expect(JSON.stringify(input)).toBe(before)
    expect('schemaVersion' in input).toBe(false)
  })

  test('keeps collections and other graph fields', () => {
    const collections = { col_a: { id: 'col_a', name: 'Kitchen', nodeIds: [] } } as never
    const result = migrateSceneGraph(graph({ collections }))
    expect(result.graph.collections).toEqual(collections)
    expect(result.graph.rootNodeIds).toEqual(['site_a'] as never)
  })

  test('refuses a scene from a newer app', () => {
    expect(() => migrateSceneGraph(graph({ schemaVersion: SCENE_SCHEMA_VERSION + 1 }))).toThrow(
      SceneSchemaVersionError,
    )
  })
})

describe('stampSceneGraph', () => {
  test('stamps the current version without touching nodes', () => {
    const input = graph()
    const stamped = stampSceneGraph(input)
    expect(stamped.schemaVersion).toBe(SCENE_SCHEMA_VERSION)
    expect(stamped.nodes).toBe(input.nodes)
  })
})

describe('cloneSceneGraph', () => {
  test('keeps the stamp, so a duplicated project is not re-migrated', () => {
    expect(cloneSceneGraph(graph({ schemaVersion: 1 })).schemaVersion).toBe(1)
  })

  test('leaves an unstamped scene unstamped', () => {
    expect('schemaVersion' in cloneSceneGraph(graph())).toBe(false)
  })
})
