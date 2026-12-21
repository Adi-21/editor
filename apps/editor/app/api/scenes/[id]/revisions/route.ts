import type { NextRequest } from 'next/server'
import { guardSceneApiRequest, sceneApiJson, sceneApiPreflight } from '@/lib/scene-api-security'
import { getSceneOperations } from '@/lib/scene-store-server'

export const dynamic = 'force-dynamic'

type RouteParams = { params: Promise<{ id: string }> }

const DEFAULT_LIMIT = 50
const MAX_LIMIT = 200

export function OPTIONS(request: NextRequest) {
  return sceneApiPreflight(request)
}

/**
 * The scene's version history, newest first. Draft autosaves don't appear here
 * — only checkpoints, which are the points a user can go back to.
 *
 * `?before=<version>` pages further back; `?limit=` caps the page.
 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  const guard = guardSceneApiRequest(request)
  if (guard) return guard

  const { id } = await params
  const url = new URL(request.url)
  const limit = parsePositiveInt(url.searchParams.get('limit'), DEFAULT_LIMIT, MAX_LIMIT)
  const before = parsePositiveInt(
    url.searchParams.get('before'),
    undefined,
    Number.MAX_SAFE_INTEGER,
  )

  const operations = await getSceneOperations()
  if (!operations.canReadSceneRevisions) {
    return sceneApiJson(
      request,
      { error: 'unsupported', details: 'this scene store keeps no version history' },
      { status: 501 },
    )
  }

  try {
    const scene = await operations.loadStoredScene(id)
    if (!scene) {
      return sceneApiJson(request, { error: 'not_found' }, { status: 404 })
    }

    const revisions = await operations.listSceneRevisions(id, {
      limit,
      ...(before === undefined ? {} : { beforeVersion: before }),
    })

    return sceneApiJson(request, {
      sceneId: scene.id,
      currentVersion: scene.version,
      revisions,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'unexpected_error'
    return sceneApiJson(request, { error: 'internal_error', message }, { status: 500 })
  }
}

function parsePositiveInt(
  raw: string | null,
  fallback: number | undefined,
  max: number,
): number | undefined {
  if (raw === null) return fallback
  const value = Number(raw)
  if (!(Number.isInteger(value) && value > 0)) return fallback
  return Math.min(value, max)
}
