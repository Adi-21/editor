import { describe, expect, test } from 'bun:test'
import { SCENE_SCHEMA_VERSION } from '@pascal-app/core/schema'
import { apiGraphSchema } from './graph-schema'

const siteId = 'site_api00000001'
const site = {
  object: 'node',
  id: siteId,
  type: 'site',
  parentId: null,
  visible: true,
  metadata: {},
  children: [],
}

describe('apiGraphSchema', () => {
  test('returns an unstamped graph migrated to the current format', () => {
    const parsed = apiGraphSchema.safeParse({ nodes: { [siteId]: site }, rootNodeIds: [siteId] })
    expect(parsed.success).toBe(true)
    expect(parsed.data?.schemaVersion).toBe(SCENE_SCHEMA_VERSION)
  })

  test('keeps a current stamp', () => {
    const parsed = apiGraphSchema.safeParse({
      nodes: { [siteId]: site },
      rootNodeIds: [siteId],
      schemaVersion: SCENE_SCHEMA_VERSION,
    })
    expect(parsed.data?.schemaVersion).toBe(SCENE_SCHEMA_VERSION)
  })

  test('rejects a graph from a newer app at schemaVersion', () => {
    const parsed = apiGraphSchema.safeParse({
      nodes: { [siteId]: site },
      rootNodeIds: [siteId],
      schemaVersion: SCENE_SCHEMA_VERSION + 1,
    })
    expect(parsed.success).toBe(false)
    expect(parsed.error?.issues[0]?.path).toEqual(['schemaVersion'])
  })

  test('still rejects nodes that fail the schema after migration', () => {
    const parsed = apiGraphSchema.safeParse({
      nodes: { [siteId]: { ...site, visible: 'yes' } },
      rootNodeIds: [siteId],
    })
    expect(parsed.success).toBe(false)
    expect(parsed.error?.issues[0]?.path.slice(0, 2)).toEqual(['nodes', siteId])
  })
})
