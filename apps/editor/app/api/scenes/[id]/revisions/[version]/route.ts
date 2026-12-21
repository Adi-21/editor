import type { NextRequest } from 'next/server'
import { guardSceneApiRequest, sceneApiJson, sceneApiPreflight } from '@/lib/scene-api-security'
import { getSceneOperations } from '@/lib/scene-store-server'

export const dynamic = 'force-dynamic'

type RouteParams = { params: Promise<{ id: string; version: string }> }

export function OPTIONS(request: NextRequest) {
  return sceneApiPreflight(request)
}

/**
 * One past version, graph included, so the editor can preview it before the
 * user decides whether to restore.
 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  const guard = guardSceneApiRequest(request)
  if (guard) return guard

  const { id, version: rawVersion } = await params
  const version = Number(rawVersion)
  if (!(Number.isInteger(version) && version >= 1)) {
    return sceneApiJson(
      request,
      { error: 'invalid_request', details: 'version must be a positive integer' },
      { status: 400 },
    )
  }

  const operations = await getSceneOperations()
  if (!operations.canReadSceneRevisions) {
    return sceneApiJson(
      request,
      { error: 'unsupported', details: 'this scene store keeps no version history' },
      { status: 501 },
    )
  }

  try {
    const revision = await operations.getSceneRevision(id, version)
    if (!revision) {
      return sceneApiJson(request, { error: 'not_found' }, { status: 404 })
    }
    return sceneApiJson(request, revision)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'unexpected_error'
    return sceneApiJson(request, { error: 'internal_error', message }, { status: 500 })
  }
}
