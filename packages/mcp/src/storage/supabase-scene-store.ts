import { PostgrestClient, PostgrestError } from './postgrest'
import {
  assertGraphSize,
  assertValidName,
  DEFAULT_LIST_LIMIT,
  editorUrlForScene,
  hashGraphJson,
  parseGraph,
  resolveMaxSceneBytes,
  serializeGraph,
} from './scene-store-shared'
import { generateSlug, isValidSlug, sanitizeSlug } from './slug'
import {
  type ProjectCreateOptions,
  type ProjectStatus,
  type SceneEvent,
  type SceneEventAppendOptions,
  type SceneEventListOptions,
  SceneInvalidError,
  type SceneListOptions,
  type SceneMeta,
  type SceneMutateOptions,
  SceneNotFoundError,
  type SceneRevision,
  type SceneRevisionAuthorKind,
  type SceneRevisionListOptions,
  type SceneRevisionWithGraph,
  type SceneSaveMode,
  type SceneSaveOptions,
  type SceneStore,
  SceneVersionConflictError,
  type SceneWithGraph,
} from './types'

/** SQLSTATEs raised by the `save_scene` SQL function. See supabase/migrations. */
const SQLSTATE_VERSION_CONFLICT = 'PS001'
const SQLSTATE_SCENE_EXISTS = 'PS002'
const SQLSTATE_FOREIGN_KEY_VIOLATION = '23503'
const SQLSTATE_UNIQUE_VIOLATION = '23505'

const SCENE_COLUMNS =
  'id, name, project_id, owner_id, thumbnail_url, version, created_at, updated_at, size_bytes, node_count, graph_json'
const EVENT_COLUMNS = 'event_id, scene_id, version, kind, created_at, graph_json'
const REVISION_COLUMNS =
  'scene_id, version, author_kind, author_id, created_at, restored_from_version'
const DEFAULT_REVISION_LIMIT = 50
const MAX_REVISION_LIMIT = 200

export interface SupabaseSceneStoreOptions {
  /** Supabase project URL. Falls back to SUPABASE_URL / NEXT_PUBLIC_SUPABASE_URL. */
  url?: string
  /** Service-role key. Falls back to SUPABASE_SERVICE_ROLE_KEY, then the anon keys. */
  key?: string
  /** Env source for config and size-limit resolution. */
  env?: NodeJS.ProcessEnv
  /** Maximum UTF-8 byte length of graph JSON. Defaults to 10 MB. */
  maxSceneBytes?: number
  /** Per-request timeout in ms. */
  timeoutMs?: number
  /** Injectable for tests. */
  fetch?: typeof fetch
}

interface SceneRow {
  id: string
  name: string
  project_id: string | null
  owner_id: string | null
  thumbnail_url: string | null
  version: number
  created_at: string
  updated_at: string
  size_bytes: number
  node_count: number
  graph_json: string
}

/** `save_scene` returns the stored row plus whether it was an in-place draft. */
interface SaveSceneRow extends SceneRow {
  was_draft: boolean
}

interface SceneEventRow {
  event_id: number
  scene_id: string
  version: number
  kind: string
  created_at: string
  graph_json: string
}

interface SceneRevisionRow {
  scene_id: string
  version: number
  author_kind: string
  author_id: string | null
  created_at: string
  restored_from_version: number | null
}

interface ProjectRow {
  id: string
  name: string
  owner_id: string | null
  thumbnail_url: string | null
  created_at: string
  updated_at: string
}

export interface SupabaseConfig {
  url: string
  key: string
}

/**
 * Reads Supabase credentials from the environment.
 *
 * The service-role key is preferred: the scene tables have row level security
 * on with no policies, so the anon key reaches nothing. Anon is accepted only
 * so a misconfigured deploy fails on the first query with a clear PostgREST
 * error rather than silently falling back to disk.
 */
export function resolveSupabaseConfig(env: NodeJS.ProcessEnv = process.env): SupabaseConfig | null {
  const url = firstNonEmpty(env.SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_URL)
  const key = firstNonEmpty(
    env.SUPABASE_SERVICE_ROLE_KEY,
    env.SUPABASE_ANON_KEY,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  )
  if (!url || !key) return null
  return { url, key }
}

export function hasSupabaseConfig(env: NodeJS.ProcessEnv = process.env): boolean {
  return resolveSupabaseConfig(env) !== null
}

function firstNonEmpty(...values: (string | undefined)[]): string | null {
  for (const value of values) {
    if (value !== undefined && value.trim().length > 0) return value.trim()
  }
  return null
}

/** Normalises Postgres timestamptz to the same ISO form the SQLite store emits. */
function toIso(value: string): string {
  return new Date(value).toISOString()
}

function rowToMeta(row: SceneRow): SceneMeta {
  const editorUrl = editorUrlForScene(row.id)
  return {
    id: row.id,
    name: row.name,
    projectId: row.project_id,
    ownerId: row.owner_id,
    thumbnailUrl: row.thumbnail_url,
    version: row.version,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
    sizeBytes: row.size_bytes,
    nodeCount: row.node_count,
    editorUrl,
    url: editorUrl,
    published: true,
    graphHash: hashGraphJson(row.graph_json),
  }
}

function rowToProjectStatus(row: SceneRow): ProjectStatus {
  const editorUrl = editorUrlForScene(row.id)
  return {
    id: row.id,
    projectId: row.project_id ?? row.id,
    name: row.name,
    editorUrl,
    url: editorUrl,
    ownerId: row.owner_id,
    thumbnailUrl: row.thumbnail_url,
    publishedVersion: row.version,
    latestVersion: row.version,
    draftVersion: null,
    browserVisibleVersion: row.version,
    version: row.version,
    isEmpty: row.node_count === 0,
    sizeBytes: row.size_bytes,
    nodeCount: row.node_count,
    graphHash: hashGraphJson(row.graph_json),
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  }
}

function projectRowToStatus(row: ProjectRow): ProjectStatus {
  const editorUrl = editorUrlForScene(row.id)
  return {
    id: row.id,
    projectId: row.id,
    name: row.name,
    editorUrl,
    url: editorUrl,
    ownerId: row.owner_id,
    thumbnailUrl: row.thumbnail_url,
    publishedVersion: null,
    latestVersion: null,
    draftVersion: null,
    browserVisibleVersion: null,
    version: 0,
    isEmpty: true,
    sizeBytes: 0,
    nodeCount: 0,
    graphHash: null,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  }
}

function toAuthorKind(raw: string): SceneRevisionAuthorKind {
  return raw === 'user' || raw === 'system' ? raw : 'mcp'
}

function rowToRevision(row: SceneRevisionRow): SceneRevision {
  return {
    sceneId: row.scene_id,
    version: Number(row.version),
    authorKind: toAuthorKind(row.author_kind),
    authorId: row.author_id ?? null,
    createdAt: toIso(row.created_at),
    restoredFromVersion:
      row.restored_from_version === null || row.restored_from_version === undefined
        ? null
        : Number(row.restored_from_version),
  }
}

function rowToSceneEvent(row: SceneEventRow): SceneEvent {
  return {
    eventId: Number(row.event_id),
    sceneId: row.scene_id,
    version: Number(row.version),
    kind: row.kind,
    createdAt: toIso(row.created_at),
    graph: parseGraph(row.graph_json, `${row.scene_id}@${row.version}`),
  }
}

/**
 * Supabase-backed implementation of `SceneStore` for the hosted app.
 *
 * Serverless functions have no shared disk, so the SQLite store loses scenes
 * on every cold start (brain/issues/scenes-not-persisted-on-vercel.md). This
 * store talks to Postgres over PostgREST, which needs no TCP pool and works
 * from any runtime.
 *
 * Concurrency: `save` runs inside the `save_scene` SQL function so the version
 * check, the scene write and the history row commit together. `rename` and
 * `delete` use version-filtered writes as their atomic gate instead.
 */
export class SupabaseSceneStore implements SceneStore {
  readonly backend = 'supabase' as const

  readonly url: string

  private readonly client: PostgrestClient
  private readonly maxSceneBytes: number

  constructor(opts: SupabaseSceneStoreOptions = {}) {
    const env = opts.env ?? process.env
    const resolved = resolveSupabaseConfig(env)
    const url = opts.url ?? resolved?.url
    const key = opts.key ?? resolved?.key
    if (!url || !key) {
      throw new SceneInvalidError(
        'Supabase scene store needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (see .env.example)',
      )
    }
    this.url = url
    this.maxSceneBytes = resolveMaxSceneBytes(env, opts.maxSceneBytes)
    this.client = new PostgrestClient({
      url,
      key,
      ...(opts.timeoutMs !== undefined ? { timeoutMs: opts.timeoutMs } : {}),
      ...(opts.fetch !== undefined ? { fetch: opts.fetch } : {}),
    })
  }

  async createProject(opts: ProjectCreateOptions): Promise<ProjectStatus> {
    assertValidName(opts.name)
    const id = opts.id ? sanitizeSlug(opts.id) : await this.generateUniqueId()
    if (!isValidSlug(id)) {
      throw new SceneInvalidError(`Invalid project id after sanitization: "${id}"`)
    }
    if (await this.getSceneRow(id)) {
      throw new SceneInvalidError(`Project with id "${id}" already exists`)
    }

    const now = new Date().toISOString()
    try {
      const row = await this.client.insert<ProjectRow>('scene_projects', {
        id,
        name: opts.name,
        owner_id: opts.ownerId ?? null,
        is_private: opts.isPrivate ?? false,
        created_at: now,
        updated_at: now,
      })
      return projectRowToStatus(row)
    } catch (error) {
      if (error instanceof PostgrestError && error.code === SQLSTATE_UNIQUE_VIOLATION) {
        throw new SceneInvalidError(`Project with id "${id}" already exists`)
      }
      throw error
    }
  }

  async getProjectStatus(id: string): Promise<ProjectStatus | null> {
    const safeId = sanitizeSlug(id)
    const scene = await this.getSceneRow(safeId)
    if (scene) return rowToProjectStatus(scene)
    const project = await this.client.selectOne<ProjectRow>('scene_projects', [
      ['id', 'eq', safeId],
    ])
    return project ? projectRowToStatus(project) : null
  }

  async save(opts: SceneSaveOptions): Promise<SceneMeta> {
    assertValidName(opts.name)
    if (!opts.graph || typeof opts.graph !== 'object') {
      throw new SceneInvalidError('graph is required')
    }

    const providedId = opts.id
    const id = providedId ? sanitizeSlug(providedId) : await this.generateUniqueId()
    if (!isValidSlug(id)) {
      throw new SceneInvalidError(`Invalid scene id after sanitization: "${id}"`)
    }

    const graphJson = serializeGraph(opts.graph)
    const sizeBytes = assertGraphSize(id, graphJson, this.maxSceneBytes)
    const saveMode: SceneSaveMode = opts.saveMode ?? 'checkpoint'
    const nodeCount = Object.keys(opts.graph.nodes ?? {}).length

    try {
      const rows = await this.client.rpc<SaveSceneRow[] | SaveSceneRow>('save_scene', {
        p_id: id,
        p_name: opts.name,
        p_project_id: opts.projectId ?? null,
        p_owner_id: opts.ownerId ?? null,
        p_thumbnail_url: opts.thumbnailUrl ?? null,
        p_graph_json: graphJson,
        p_size_bytes: sizeBytes,
        p_node_count: nodeCount,
        p_expected_version: opts.expectedVersion ?? null,
        p_save_mode: saveMode,
        // An explicit id with no expectedVersion must not clobber a scene that
        // already exists; the SQL function enforces that server-side.
        p_require_absent: providedId !== undefined && opts.expectedVersion === undefined,
        p_author_kind: opts.authorKind ?? 'mcp',
        p_restored_from_version: opts.restoredFromVersion ?? null,
      })
      const row = Array.isArray(rows) ? rows[0] : rows
      if (!row) throw new SceneInvalidError(`save_scene returned no row for "${id}"`)
      return {
        ...rowToMeta(row),
        published: !row.was_draft,
        isDraft: row.was_draft,
        saveMode,
      }
    } catch (error) {
      throw this.translateError(error, id)
    }
  }

  async load(id: string): Promise<SceneWithGraph | null> {
    const row = await this.getSceneRow(sanitizeSlug(id))
    if (!row) return null
    return {
      ...rowToMeta(row),
      graph: parseGraph(row.graph_json, row.id),
    }
  }

  async list(opts: SceneListOptions = {}): Promise<SceneMeta[]> {
    const filters: [string, string, string][] = []
    if (opts.projectId !== undefined) filters.push(['project_id', 'eq', opts.projectId])
    if (opts.ownerId !== undefined) filters.push(['owner_id', 'eq', opts.ownerId])

    const requestedLimit = opts.limit ?? DEFAULT_LIST_LIMIT
    const limit = Number.isInteger(requestedLimit) && requestedLimit >= 0 ? requestedLimit : 0
    if (limit === 0) return []

    const rows = await this.client.select<SceneRow>('scenes', {
      columns: SCENE_COLUMNS,
      filters,
      order: 'updated_at.desc,id.asc',
      limit,
    })
    return rows.map(rowToMeta)
  }

  async delete(id: string, opts: SceneMutateOptions = {}): Promise<boolean> {
    const safeId = sanitizeSlug(id)
    const existing = await this.getSceneRow(safeId)
    if (!existing) return false
    if (opts.expectedVersion !== undefined && existing.version !== opts.expectedVersion) {
      throw new SceneVersionConflictError(
        `Scene "${safeId}" version mismatch: expected ${opts.expectedVersion}, got ${existing.version}`,
      )
    }

    // Filtering on the version makes the delete the atomic gate: a concurrent
    // save between the read above and this call leaves zero rows deleted.
    const deleted = await this.client.delete<SceneRow>('scenes', [
      ['id', 'eq', safeId],
      ['version', 'eq', existing.version],
    ])
    if (deleted.length === 0) {
      if (opts.expectedVersion !== undefined) {
        throw new SceneVersionConflictError(`Scene "${safeId}" changed during delete`)
      }
      return (await this.getSceneRow(safeId)) === null
    }
    return true
  }

  async rename(id: string, newName: string, opts: SceneMutateOptions = {}): Promise<SceneMeta> {
    assertValidName(newName)
    const safeId = sanitizeSlug(id)
    const existing = await this.getSceneRow(safeId)
    if (!existing) {
      throw new SceneNotFoundError(`Scene "${safeId}" not found`)
    }
    if (opts.expectedVersion !== undefined && existing.version !== opts.expectedVersion) {
      throw new SceneVersionConflictError(
        `Scene "${safeId}" version mismatch: expected ${opts.expectedVersion}, got ${existing.version}`,
      )
    }

    const now = new Date().toISOString()
    const nextVersion = existing.version + 1
    const updated = await this.client.update<SceneRow>(
      'scenes',
      { name: newName, version: nextVersion, updated_at: now },
      [
        ['id', 'eq', safeId],
        ['version', 'eq', existing.version],
      ],
    )
    const row = updated[0]
    if (!row) {
      throw new SceneVersionConflictError(`Scene "${safeId}" changed during rename`)
    }

    // History row for the rename. It carries the unchanged graph, so losing it
    // to a failure here costs a history entry, never scene data.
    await this.client.insert<unknown>('scene_revisions', {
      scene_id: safeId,
      version: nextVersion,
      graph_json: existing.graph_json,
      author_kind: opts.authorKind ?? 'mcp',
      author_id: existing.owner_id,
      created_at: now,
      restored_from_version: null,
    })

    return rowToMeta(row)
  }

  async appendSceneEvent(opts: SceneEventAppendOptions): Promise<SceneEvent> {
    const safeId = sanitizeSlug(opts.sceneId)
    const graphJson = serializeGraph(opts.graph)
    const now = new Date().toISOString()
    try {
      const row = await this.client.insert<SceneEventRow>('scene_events', {
        scene_id: safeId,
        version: opts.version,
        kind: opts.kind,
        created_at: now,
        graph_json: graphJson,
      })
      return {
        eventId: Number(row.event_id),
        sceneId: safeId,
        version: opts.version,
        kind: opts.kind,
        createdAt: toIso(row.created_at),
        graph: opts.graph,
      }
    } catch (error) {
      if (error instanceof PostgrestError && error.code === SQLSTATE_FOREIGN_KEY_VIOLATION) {
        throw new SceneNotFoundError(`Scene "${safeId}" not found`)
      }
      throw error
    }
  }

  /** Newest first, so a history panel can render without re-sorting. */
  async listRevisions(
    sceneId: string,
    opts: SceneRevisionListOptions = {},
  ): Promise<SceneRevision[]> {
    const requestedLimit = opts.limit ?? DEFAULT_REVISION_LIMIT
    const limit =
      Number.isInteger(requestedLimit) && requestedLimit > 0
        ? Math.min(requestedLimit, MAX_REVISION_LIMIT)
        : DEFAULT_REVISION_LIMIT

    const filters: [string, string, string | number][] = [['scene_id', 'eq', sanitizeSlug(sceneId)]]
    if (opts.beforeVersion !== undefined && Number.isInteger(opts.beforeVersion)) {
      filters.push(['version', 'lt', opts.beforeVersion])
    }

    const rows = await this.client.select<SceneRevisionRow>('scene_revisions', {
      columns: REVISION_COLUMNS,
      filters,
      order: 'version.desc',
      limit,
    })
    return rows.map(rowToRevision)
  }

  async getRevision(sceneId: string, version: number): Promise<SceneRevisionWithGraph | null> {
    if (!(Number.isInteger(version) && version >= 1)) return null
    const safeId = sanitizeSlug(sceneId)
    const row = await this.client.selectOne<SceneRevisionRow & { graph_json: string }>(
      'scene_revisions',
      [
        ['scene_id', 'eq', safeId],
        ['version', 'eq', version],
      ],
    )
    if (!row) return null
    return {
      ...rowToRevision(row),
      graph: parseGraph(row.graph_json, `${safeId}@${version}`),
    }
  }

  async listSceneEvents(sceneId: string, opts: SceneEventListOptions = {}): Promise<SceneEvent[]> {
    const afterEventId = Math.max(0, opts.afterEventId ?? 0)
    const requestedLimit = opts.limit ?? 100
    const limit = Number.isInteger(requestedLimit) && requestedLimit > 0 ? requestedLimit : 100
    const rows = await this.client.select<SceneEventRow>('scene_events', {
      columns: EVENT_COLUMNS,
      filters: [
        ['scene_id', 'eq', sanitizeSlug(sceneId)],
        ['event_id', 'gt', afterEventId],
      ],
      order: 'event_id.asc',
      limit,
    })
    return rows.map(rowToSceneEvent)
  }

  private async getSceneRow(id: string): Promise<SceneRow | null> {
    return this.client.selectOne<SceneRow>('scenes', [['id', 'eq', id]])
  }

  private async generateUniqueId(): Promise<string> {
    for (let attempt = 0; attempt < 20; attempt++) {
      const id = generateSlug()
      if (!(await this.getSceneRow(id))) return id
    }
    throw new SceneInvalidError('Failed to generate a unique scene id')
  }

  private translateError(error: unknown, id: string): Error {
    if (!(error instanceof PostgrestError)) {
      return error instanceof Error ? error : new Error(String(error))
    }
    if (error.code === SQLSTATE_VERSION_CONFLICT) {
      return new SceneVersionConflictError(error.message)
    }
    if (error.code === SQLSTATE_SCENE_EXISTS) {
      return new SceneInvalidError(error.message)
    }
    if (error.code === SQLSTATE_UNIQUE_VIOLATION) {
      return new SceneInvalidError(`Scene with id "${id}" already exists`)
    }
    return error
  }
}
