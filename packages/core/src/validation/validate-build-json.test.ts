import { describe, expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { SCENE_SCHEMA_VERSION } from '../schema/scene-version'
import { validateBuildJson } from './validate-build-json'

const site = {
  object: 'node',
  id: 'site_a',
  type: 'site',
  parentId: null,
  visible: true,
  metadata: {},
  children: [],
}

const file = (extra: Record<string, unknown> = {}) => ({
  nodes: { site_a: site },
  rootNodeIds: ['site_a'],
  ...extra,
})

describe('validateBuildJson format version', () => {
  test('an unstamped file is migrated and parsed at the current version', () => {
    const result = validateBuildJson(file())
    expect(result.ok).toBe(true)
    expect(result.parsed?.schemaVersion).toBe(SCENE_SCHEMA_VERSION)
  })

  test('a file from a newer app is blocked with a clear error', () => {
    const result = validateBuildJson(file({ schemaVersion: SCENE_SCHEMA_VERSION + 1 }))
    expect(result.ok).toBe(false)
    expect(result.parsed).toBeNull()
    expect(result.errors.map((e) => e.code)).toEqual(['newer_schema_version'])
  })

  test('a corrupt stamp is blocked as invalid, not as newer', () => {
    const result = validateBuildJson(file({ schemaVersion: 'two' }))
    expect(result.errors.map((e) => e.code)).toEqual(['invalid_schema_version'])
  })

  // A scene file from any version must be importable: the import check judges what loadSceneGraph loads.
  const fixtureDir = path.join(import.meta.dir, '..', 'schema', '__fixtures__', 'scenes')
  for (const fixture of readdirSync(fixtureDir).filter((f) => f.endsWith('.json'))) {
    test(`imports the ${fixture} fixture without errors`, () => {
      const result = validateBuildJson(
        JSON.parse(readFileSync(path.join(fixtureDir, fixture), 'utf8')),
      )
      expect(result.errors).toEqual([])
      expect(result.schemaIssues).toEqual([])
      expect(result.parsed?.schemaVersion).toBe(SCENE_SCHEMA_VERSION)
    })
  }
})
