import type { NextRequest } from 'next/server'
import { parseIfMatchVersion } from '@/lib/if-match'
import { guardSceneApiRequest, sceneApiJson, sceneApiPreflight } from '@/lib/scene-api-security'
import { getSceneOperations } from '@/lib/scene-store-server'

export const dynamic = 'force-dynamic'

type RouteParams = { params: Promise<{ id: string; version: string }> }

export function OPTIONS(request: NextRequest) {
  return sceneApiPreflight(request)
}

/**
 * Restores a past version by writing its graph as a NEW checkpoint. Nothing is
 * deleted or rewritten: the version you restored over is still in history, so
 * a restore can be undone by restoring the version before it.
 *
 * Send `If-Match: "<version>"` to refuse the restore if someone else saved in
 * the meantime.
 */
export async function POST(request: NextRequest, { params }: RouteParams) {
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

  const expectedVersion = parseIfMatchVersion(request.headers.get('If-Match'))

  try {
    const meta = await operations.restoreSceneRevision(id, version, {
      authorKind: 'user',
      ...(expectedVersion === undefined ? {} : { expectedVersion }),
    })
    return sceneApiJson(
      request,
      {
        id: meta.id,
        version: meta.version,
        restoredFromVersion: version,
        updatedAt: meta.updatedAt,
      },
      { headers: { ETag: `"${meta.version}"` } },
    )
  } catch (error) {
    const code = (error as { code?: string })?.code
    if (code === 'not_found') {
      return sceneApiJson(request, { error: 'not_found' }, { status: 404 })
    }
    if (code === 'version_conflict') {
      return sceneApiJson(request, { error: 'version_conflict' }, { status: 409 })
    }
    if (code === 'too_large') {
      return sceneApiJson(request, { error: 'too_large' }, { status: 413 })
    }
    const message = error instanceof Error ? error.message : 'unexpected_error'
    return sceneApiJson(request, { error: 'internal_error', message }, { status: 500 })
  }
}
