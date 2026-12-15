import type { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { apiGraphSchema } from '@/lib/graph-schema'
import { guardSceneApiRequest, sceneApiJson, sceneApiPreflight } from '@/lib/scene-api-security'
import { getSceneOperations } from '@/lib/scene-store-server'

export const dynamic = 'force-dynamic'

type RouteParams = { params: Promise<{ id: string }> }

/**
 * Autosave body. `name` is required so the handler never has to read the scene
 * back before writing — autosave fires every few seconds, and one round trip
 * instead of two is the difference between background noise and a stutter.
 */
const autosaveSchema = z.object({
  name: z.string().min(1).max(200),
  graph: apiGraphSchema,
  thumbnailUrl: z.string().url().nullable().optional(),
  expectedVersion: z.number().int().nonnegative().optional(),
})

export function OPTIONS(request: NextRequest) {
  return sceneApiPreflight(request)
}

/**
 * Draft save of the working model: it rewrites the browser-visible scene in
 * place and leaves version history alone. Use PUT /api/scenes/:id for a
 * checkpoint the user should be able to restore later.
 */
export async function POST(request: NextRequest, { params }: RouteParams) {
  const guard = guardSceneApiRequest(request)
  if (guard) return guard

  const { id } = await params

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return sceneApiJson(
      request,
      { error: 'invalid_request', details: 'body must be valid JSON' },
      { status: 400 },
    )
  }

  const parsed = autosaveSchema.safeParse(body)
  if (!parsed.success) {
    return sceneApiJson(
      request,
      { error: 'invalid_request', details: parsed.error.issues },
      { status: 400 },
    )
  }

  const ifMatch = parseIfMatch(request.headers.get('If-Match'))
  const expectedVersion = ifMatch ?? parsed.data.expectedVersion
  if (expectedVersion === undefined) {
    return sceneApiJson(
      request,
      {
        error: 'precondition_required',
        details:
          'autosave needs If-Match or expectedVersion (0 for a scene that does not exist yet)',
      },
      { status: 428 },
    )
  }

  const operations = await getSceneOperations()
  try {
    const meta = await operations.saveScene({
      id,
      name: parsed.data.name,
      graph: parsed.data.graph as never,
      ...(parsed.data.thumbnailUrl === undefined ? {} : { thumbnailUrl: parsed.data.thumbnailUrl }),
      expectedVersion,
      saveMode: 'draft',
    })
    return sceneApiJson(
      request,
      { id: meta.id, version: meta.version, updatedAt: meta.updatedAt, graphHash: meta.graphHash },
      { headers: { ETag: `"${meta.version}"` } },
    )
  } catch (error) {
    return handleAutosaveError(request, error, id)
  }
}

/** Accepts `"<version>"` or weak `W/"<version>"`; ignores `*`. */
function parseIfMatch(raw: string | null): number | undefined {
  if (!raw) return undefined
  const trimmed = raw.trim()
  if (trimmed === '*') return undefined
  const match = trimmed.match(/^(?:W\/)?"([^"]+)"$/)
  const inner = match ? match[1] : trimmed
  if (!inner) return undefined
  const n = Number(inner)
  if (!(Number.isFinite(n) && Number.isInteger(n)) || n < 0) return undefined
  return n
}

async function handleAutosaveError(
  request: NextRequest,
  error: unknown,
  id: string,
): Promise<NextResponse> {
  const code = (error as { code?: string })?.code
  if (code === 'version_conflict') {
    // The client is behind: hand back the current version so it can reconcile
    // without a second request.
    let currentVersion: number | undefined
    try {
      const operations = await getSceneOperations()
      currentVersion = (await operations.loadStoredScene(id))?.version
    } catch {
      // Best-effort.
    }
    return sceneApiJson(
      request,
      currentVersion === undefined
        ? { error: 'version_conflict' }
        : { error: 'version_conflict', currentVersion },
      { status: 409 },
    )
  }
  if (code === 'not_found') {
    return sceneApiJson(request, { error: 'not_found' }, { status: 404 })
  }
  if (code === 'too_large') {
    return sceneApiJson(request, { error: 'too_large' }, { status: 413 })
  }
  if (code === 'invalid') {
    return sceneApiJson(request, { error: 'invalid' }, { status: 400 })
  }
  const message = error instanceof Error ? error.message : 'unexpected_error'
  return sceneApiJson(request, { error: 'internal_error', message }, { status: 500 })
}
