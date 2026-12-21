import { describe, expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import useScene from '../store/use-scene'
import type { SceneGraph } from '../utils/clone-scene-graph'
import { migrateSceneGraph, SCENE_SCHEMA_VERSION, stampSceneGraph } from './scene-version'
import { AnyNode } from './types'

// Saved scenes from every format version (G3, F-04). Never edit or delete one: if a schema change
// makes a fixture fail, the change needs a scene migration, not a new fixture.
// How to add one: wiki/architecture/scene-versioning.md.
const FIXTURE_DIR = path.join(import.meta.dir, '__fixtures__', 'scenes')
const fixtures = readdirSync(FIXTURE_DIR)
  .filter((file) => file.endsWith('.json'))
  .sort()
  .map((file) => ({
    file,
    version: Number(/^v(\d+)-/.exec(file)?.[1] ?? Number.NaN),
    graph: JSON.parse(readFileSync(path.join(FIXTURE_DIR, file), 'utf8')) as SceneGraph,
  }))

function loadedSnapshot() {
  const { nodes, rootNodeIds } = useScene.getState()
  return JSON.parse(JSON.stringify({ nodes, rootNodeIds })) as SceneGraph
}

describe('scene fixtures', () => {
  test('every format version up to the current one has a fixture', () => {
    const versions = new Set(fixtures.map((f) => f.version))
    for (let v = 0; v <= SCENE_SCHEMA_VERSION; v++) {
      expect(versions.has(v)).toBe(true)
    }
  })

  for (const { file, version, graph } of fixtures) {
    describe(file, () => {
      test('is named after the format it was saved in', () => {
        expect(Number.isInteger(version)).toBe(true)
        expect(graph.schemaVersion ?? 0).toBe(version)
      })

      test('migrates to the current version', () => {
        const result = migrateSceneGraph(graph)
        expect(result.fromVersion).toBe(version)
        expect(result.graph.schemaVersion).toBe(SCENE_SCHEMA_VERSION)
      })

      test('loads with every node valid under the current schemas', () => {
        useScene.getState().loadSceneGraph(graph)
        const invalid = Object.values(useScene.getState().nodes).flatMap((node) => {
          const result = AnyNode.safeParse(node)
          return result.success
            ? []
            : [
                `${node.type} ${node.id}: ${result.error.issues[0]?.path.join('.')} ${result.error.issues[0]?.message}`,
              ]
        })
        expect(invalid).toEqual([])
      })

      test('loses no saved node and keeps the roots', () => {
        useScene.getState().loadSceneGraph(graph)
        const loaded = useScene.getState()
        const lost = Object.keys(graph.nodes).filter((id) => !(id in loaded.nodes))
        expect(lost).toEqual([])
        expect(loaded.rootNodeIds).toEqual(graph.rootNodeIds)
      })

      test('saving and reopening changes nothing', () => {
        useScene.getState().loadSceneGraph(graph)
        const first = loadedSnapshot()
        useScene.getState().loadSceneGraph(stampSceneGraph(first))
        expect(loadedSnapshot()).toEqual(first)
      })
    })
  }
})
