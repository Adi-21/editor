import { describe, expect, test } from 'bun:test'
import {
  hasSupabaseConfig,
  resolveSupabaseConfig,
  SupabaseSceneStore,
} from './supabase-scene-store'
import { SceneInvalidError, SceneNotFoundError, SceneVersionConflictError } from './types'

interface StubRequest {
  method: string
  path: string
  query: URLSearchParams
  body: Record<string, unknown> | null
  headers: Record<string, string>
}

interface StubResponse {
  status?: number
  body?: unknown
}

const ENV = { SUPABASE_URL: 'https://proj.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'service-key' }

const GRAPH = {
  nodes: { 'node-1': { type: 'wall' } },
  rootNodeIds: ['node-1'],
} as unknown as never

function sceneRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'my-scene',
    name: 'My Scene',
    project_id: null,
    owner_id: null,
    thumbnail_url: null,
    version: 1,
    created_at: '2026-12-16T09:00:00+00:00',
    updated_at: '2026-12-16T09:00:00+00:00',
    size_bytes: 42,
    node_count: 1,
    graph_json: JSON.stringify({ nodes: { 'node-1': { type: 'wall' } }, rootNodeIds: ['node-1'] }),
    ...overrides,
  }
}

/** Records every call and answers from a handler, so no network is touched. */
function stubFetch(handler: (req: StubRequest) => StubResponse) {
  const calls: StubRequest[] = []
  const impl: typeof fetch = async (input, init) => {
    const url = new URL(String(input))
    const path = url.pathname.replace('/rest/v1/', '')
    const req: StubRequest = {
      method: init?.method ?? 'GET',
      path,
      query: url.searchParams,
      body: init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null,
      headers: (init?.headers ?? {}) as Record<string, string>,
    }
    calls.push(req)
    const { status = 200, body = [] } = handler(req)
    return new Response(body === undefined ? '' : JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    })
  }
  return { impl, calls }
}

function storeWith(handler: (req: StubRequest) => StubResponse) {
  const { impl, calls } = stubFetch(handler)
  const store = new SupabaseSceneStore({ env: ENV as NodeJS.ProcessEnv, fetch: impl })
  return { store, calls }
}

function pgError(code: string, message: string): StubResponse {
  return { status: 400, body: { code, message, details: null, hint: null } }
}

describe('resolveSupabaseConfig', () => {
  test('prefers the service-role key', () => {
    const config = resolveSupabaseConfig({
      SUPABASE_URL: 'https://a.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'service',
      SUPABASE_ANON_KEY: 'anon',
    } as NodeJS.ProcessEnv)
    expect(config).toEqual({ url: 'https://a.supabase.co', key: 'service' })
  })

  test('falls back to the NEXT_PUBLIC url and anon key', () => {
    const config = resolveSupabaseConfig({
      NEXT_PUBLIC_SUPABASE_URL: 'https://b.supabase.co',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon',
    } as NodeJS.ProcessEnv)
    expect(config).toEqual({ url: 'https://b.supabase.co', key: 'anon' })
  })

  test('ignores blank values', () => {
    expect(
      resolveSupabaseConfig({
        SUPABASE_URL: '  ',
        SUPABASE_SERVICE_ROLE_KEY: 'k',
      } as NodeJS.ProcessEnv),
    ).toBeNull()
    expect(hasSupabaseConfig({} as NodeJS.ProcessEnv)).toBe(false)
    expect(hasSupabaseConfig(ENV as NodeJS.ProcessEnv)).toBe(true)
  })
})

describe('SupabaseSceneStore', () => {
  describe('version history', () => {
    function revisionRow(version: number, overrides: Record<string, unknown> = {}) {
      return {
        scene_id: 'my-scene',
        version,
        author_kind: 'user',
        author_id: null,
        created_at: '2026-12-16T09:00:00+00:00',
        restored_from_version: null,
        ...overrides,
      }
    }

    test('asks for revisions newest first, capped', async () => {
      const { store, calls } = storeWith(() => ({ body: [revisionRow(2), revisionRow(1)] }))
      const revisions = await store.listRevisions('my-scene', { limit: 500, beforeVersion: 3 })

      expect(revisions.map((revision) => revision.version)).toEqual([2, 1])
      expect(calls[0]?.path).toBe('scene_revisions')
      expect(calls[0]?.query.get('order')).toBe('version.desc')
      expect(calls[0]?.query.get('limit')).toBe('200')
      expect(calls[0]?.query.get('version')).toBe('lt.3')
    })

    test('normalises an unexpected author kind rather than trusting the row', async () => {
      const { store } = storeWith(() => ({ body: [revisionRow(1, { author_kind: 'robot' })] }))
      const [revision] = await store.listRevisions('my-scene')
      expect(revision?.authorKind).toBe('mcp')
    })

    test('getRevision parses the stored graph', async () => {
      const { store } = storeWith(() => ({
        body: [
          revisionRow(1, {
            graph_json: JSON.stringify({ nodes: { 'node-1': { type: 'wall' } }, rootNodeIds: [] }),
            restored_from_version: 4,
          }),
        ],
      }))

      const revision = await store.getRevision('my-scene', 1)
      expect(revision?.restoredFromVersion).toBe(4)
      expect(Object.keys(revision?.graph.nodes ?? {})).toEqual(['node-1'])
    })

    test('a missing version is null, and version 0 never reaches the network', async () => {
      const { store, calls } = storeWith(() => ({ body: [] }))
      expect(await store.getRevision('my-scene', 7)).toBeNull()
      expect(await store.getRevision('my-scene', 0)).toBeNull()
      expect(calls).toHaveLength(1)
    })

    test('save passes authorship to the SQL function', async () => {
      const { store, calls } = storeWith(() => ({ body: [sceneRow({ version: 2 })] }))
      await store.save({
        id: 'my-scene',
        name: 'My Scene',
        graph: GRAPH,
        expectedVersion: 1,
        authorKind: 'user',
        restoredFromVersion: 1,
      })

      expect(calls[0]?.body?.p_author_kind).toBe('user')
      expect(calls[0]?.body?.p_restored_from_version).toBe(1)
    })
  })

  test('backend is "supabase"', () => {
    const { store } = storeWith(() => ({ body: [] }))
    expect(store.backend).toBe('supabase')
  })

  test('refuses to construct without credentials', () => {
    expect(() => new SupabaseSceneStore({ env: {} as NodeJS.ProcessEnv })).toThrow(
      SceneInvalidError,
    )
  })

  test('save calls the save_scene function with checkpoint defaults', async () => {
    const { store, calls } = storeWith((req) => {
      if (req.path === 'rpc/save_scene') return { body: [sceneRow({ was_draft: false })] }
      return { body: [] }
    })

    const meta = await store.save({
      id: 'my-scene',
      name: 'My Scene',
      graph: GRAPH,
      expectedVersion: 0,
    })

    const rpc = calls.find((c) => c.path === 'rpc/save_scene')
    expect(rpc?.body?.p_save_mode).toBe('checkpoint')
    expect(rpc?.body?.p_expected_version).toBe(0)
    expect(rpc?.body?.p_require_absent).toBe(false)
    expect(meta.version).toBe(1)
    expect(meta.isDraft).toBe(false)
    expect(meta.published).toBe(true)
    expect(meta.createdAt).toBe('2026-12-16T09:00:00.000Z')
    expect(meta.editorUrl).toBe('/editor/my-scene')
  })

  test('save reports a draft when the function kept the version', async () => {
    const { store } = storeWith((req) =>
      req.path === 'rpc/save_scene'
        ? { body: [sceneRow({ version: 3, was_draft: true })] }
        : { body: [] },
    )

    const meta = await store.save({
      id: 'my-scene',
      name: 'My Scene',
      graph: GRAPH,
      expectedVersion: 3,
      saveMode: 'draft',
    })

    expect(meta.version).toBe(3)
    expect(meta.isDraft).toBe(true)
    expect(meta.saveMode).toBe('draft')
    expect(meta.published).toBe(false)
  })

  test('save asks the function to refuse an id that already exists', async () => {
    const { store, calls } = storeWith((req) =>
      req.path === 'rpc/save_scene' ? { body: [sceneRow({ was_draft: false })] } : { body: [] },
    )
    await store.save({ id: 'my-scene', name: 'My Scene', graph: GRAPH })
    expect(calls.find((c) => c.path === 'rpc/save_scene')?.body?.p_require_absent).toBe(true)
  })

  test('maps PS001 to a version conflict and PS002 to invalid', async () => {
    const conflict = storeWith(() => pgError('PS001', 'Scene "my-scene" version mismatch'))
    await expect(
      conflict.store.save({ id: 'my-scene', name: 'My Scene', graph: GRAPH, expectedVersion: 2 }),
    ).rejects.toBeInstanceOf(SceneVersionConflictError)

    const exists = storeWith(() => pgError('PS002', 'Scene with id "my-scene" already exists'))
    await expect(
      exists.store.save({ id: 'my-scene', name: 'My Scene', graph: GRAPH }),
    ).rejects.toBeInstanceOf(SceneInvalidError)
  })

  test('load returns the scene graph, or null when absent', async () => {
    const found = storeWith(() => ({ body: [sceneRow()] }))
    const scene = await found.store.load('my-scene')
    expect(scene?.graph.rootNodeIds).toEqual(['node-1'])
    expect(scene?.graphHash).toHaveLength(64)

    const missing = storeWith(() => ({ body: [] }))
    expect(await missing.store.load('nope')).toBeNull()
  })

  test('list filters, orders newest first, and short-circuits limit 0', async () => {
    const { store, calls } = storeWith(() => ({ body: [sceneRow(), sceneRow({ id: 'other' })] }))
    const scenes = await store.list({ projectId: 'proj-1', ownerId: 'owner-1', limit: 25 })

    const call = calls[0]
    expect(call?.query.get('project_id')).toBe('eq.proj-1')
    expect(call?.query.get('owner_id')).toBe('eq.owner-1')
    expect(call?.query.get('order')).toBe('updated_at.desc,id.asc')
    expect(call?.query.get('limit')).toBe('25')
    expect(scenes).toHaveLength(2)

    const empty = storeWith(() => ({ body: [sceneRow()] }))
    expect(await empty.store.list({ limit: 0 })).toEqual([])
    expect(empty.calls).toHaveLength(0)
  })

  test('delete reports false for a missing scene and guards on version', async () => {
    const missing = storeWith(() => ({ body: [] }))
    expect(await missing.store.delete('nope')).toBe(false)

    const stale = storeWith(() => ({ body: [sceneRow({ version: 5 })] }))
    await expect(stale.store.delete('my-scene', { expectedVersion: 4 })).rejects.toBeInstanceOf(
      SceneVersionConflictError,
    )

    const removed = storeWith((req) =>
      req.method === 'DELETE' ? { body: [sceneRow()] } : { body: [sceneRow()] },
    )
    expect(await removed.store.delete('my-scene')).toBe(true)
    expect(removed.calls.at(-1)?.query.get('version')).toBe('eq.1')
  })

  test('rename bumps the version and writes a history row', async () => {
    const { store, calls } = storeWith((req) => {
      if (req.method === 'PATCH') return { body: [sceneRow({ name: 'Renamed', version: 2 })] }
      if (req.path === 'scene_revisions') return { body: [{}] }
      return { body: [sceneRow()] }
    })

    const meta = await store.rename('my-scene', 'Renamed')

    expect(meta.name).toBe('Renamed')
    expect(meta.version).toBe(2)
    const patch = calls.find((c) => c.method === 'PATCH')
    expect(patch?.query.get('version')).toBe('eq.1')
    expect(calls.find((c) => c.path === 'scene_revisions')?.body?.version).toBe(2)
  })

  test('rename rejects a name the store would not accept', async () => {
    const { store } = storeWith(() => ({ body: [sceneRow()] }))
    await expect(store.rename('my-scene', '   ')).rejects.toBeInstanceOf(SceneInvalidError)
  })

  test('appendSceneEvent maps a missing parent scene to not found', async () => {
    const { store } = storeWith(() => pgError('23503', 'violates foreign key constraint'))
    await expect(
      store.appendSceneEvent({ sceneId: 'ghost', version: 1, kind: 'save_scene', graph: GRAPH }),
    ).rejects.toBeInstanceOf(SceneNotFoundError)
  })

  test('listSceneEvents pages with event_id', async () => {
    const { store, calls } = storeWith(() => ({
      body: [
        {
          event_id: 7,
          scene_id: 'my-scene',
          version: 1,
          kind: 'save_scene',
          created_at: '2026-12-16T09:00:00+00:00',
          graph_json: JSON.stringify({ nodes: { a: { type: 'wall' } }, rootNodeIds: ['a'] }),
        },
      ],
    }))

    const events = await store.listSceneEvents('my-scene', { afterEventId: 4, limit: 10 })

    expect(events[0]?.eventId).toBe(7)
    expect(calls[0]?.query.get('event_id')).toBe('gt.4')
    expect(calls[0]?.query.get('order')).toBe('event_id.asc')
  })

  test('sends the service-role key on every request', async () => {
    const { store, calls } = storeWith(() => ({ body: [] }))
    await store.load('my-scene')
    expect(calls[0]?.headers.apikey).toBe('service-key')
    expect(calls[0]?.headers.Authorization).toBe('Bearer service-key')
  })
})
