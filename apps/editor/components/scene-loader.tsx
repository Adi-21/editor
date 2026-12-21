'use client'

// Node registry bootstrap is loaded once at the root via
// `<ClientBootstrap>` in `app/layout.tsx` — no per-page side-effect
// import here.
import {
  applySceneGraphToEditor,
  Editor,
  ItemsPanel,
  type SceneGraph,
  type SidebarTab,
} from '@pascal-app/editor'
import { Layers, Package, Settings } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { SceneTopBar } from './scene-topbar'
import { VersionHistory } from './version-history'
import { CommunityViewerToolbarLeft, CommunityViewerToolbarRight } from './viewer-toolbar'

export interface SceneMeta {
  id: string
  name: string
  projectId: string | null
  thumbnailUrl: string | null
  version: number
  createdAt: string
  updatedAt: string
  ownerId: string | null
  sizeBytes: number
  nodeCount: number
}

const SIDEBAR_TABS: (SidebarTab & { component: React.ComponentType })[] = [
  {
    id: 'site',
    label: 'Scene',
    component: () => null, // Built-in SitePanel handles this
    mobileDefaultSnap: 0.5,
    mobileIcon: <Layers className="h-5 w-5" />,
  },
  {
    id: 'items',
    label: 'Items',
    component: ItemsPanel,
    mobileDefaultSnap: 0.5,
    mobileIcon: <Package className="h-5 w-5" />,
  },
  {
    id: 'settings',
    label: 'Settings',
    component: () => null, // Built-in SettingsPanel handles this
    mobileDefaultSnap: 0.5,
    mobileIcon: <Settings className="h-5 w-5" />,
  },
]

interface SceneLoaderProps {
  initialScene: SceneGraph
  meta: SceneMeta
}

type SceneGraphWithCollections = SceneGraph & {
  collections?: Record<string, unknown>
}

interface LiveSceneEvent {
  eventId: number
  sceneId: string
  version: number
  kind: string
  createdAt: string
  graph: SceneGraphWithCollections
}

/**
 * How often a save becomes a restorable checkpoint rather than a draft.
 *
 * Every edit is persisted within a second either way — the difference is
 * history. Checkpointing each keystroke would bury the version a user
 * actually wants under thousands of near-identical ones, so routine saves
 * rewrite the working copy in place and a checkpoint is cut on this cadence.
 */
const CHECKPOINT_INTERVAL_MS = 5 * 60 * 1000

function sceneGraphSignature(graph: SceneGraphWithCollections): string {
  return JSON.stringify({
    nodes: graph.nodes,
    rootNodeIds: graph.rootNodeIds,
    collections: graph.collections,
  })
}

export function SceneLoader({ initialScene, meta }: SceneLoaderProps) {
  const router = useRouter()
  const versionRef = useRef(meta.version)
  const lastCheckpointAtRef = useRef(Date.now())
  const lastRemoteGraphJsonRef = useRef<string | null>(null)
  const suppressRemoteSaveUntilRef = useRef(0)
  const [conflict, setConflict] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const handleLoad = useCallback(async () => initialScene, [initialScene])

  const handleSave = useCallback(
    async (graph: SceneGraph) => {
      const graphJson = sceneGraphSignature(graph)
      const isRecentRemoteApply = Date.now() < suppressRemoteSaveUntilRef.current
      if (lastRemoteGraphJsonRef.current === graphJson) {
        lastRemoteGraphJsonRef.current = null
        suppressRemoteSaveUntilRef.current = 0
        return
      }
      if (isRecentRemoteApply) return

      const dueForCheckpoint = Date.now() - lastCheckpointAtRef.current >= CHECKPOINT_INTERVAL_MS

      try {
        const response = dueForCheckpoint
          ? await fetch(`/api/scenes/${meta.id}`, {
              method: 'PUT',
              headers: {
                'Content-Type': 'application/json',
                'If-Match': String(versionRef.current),
              },
              body: JSON.stringify({ name: meta.name, graph }),
            })
          : await fetch(`/api/scenes/${meta.id}/autosave`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'If-Match': String(versionRef.current),
              },
              body: JSON.stringify({ name: meta.name, graph }),
            })

        if (response.status === 409) {
          setConflict(true)
          return
        }

        if (!response.ok) {
          setSaveError(`Save failed (${response.status})`)
          return
        }

        const next = (await response.json()) as { version: number }
        versionRef.current = next.version
        if (dueForCheckpoint) lastCheckpointAtRef.current = Date.now()
        setSaveError(null)
      } catch (error) {
        setSaveError(error instanceof Error ? error.message : 'Save failed')
      }
    },
    [meta.id, meta.name],
  )

  /**
   * Restores a past version, then shows it. The server writes the old graph as
   * a new version, so this is additive — the state being restored over stays in
   * history and can itself be restored.
   */
  const handleRestore = useCallback(
    async (version: number) => {
      const response = await fetch(`/api/scenes/${meta.id}/revisions/${version}/restore`, {
        method: 'POST',
        headers: { 'If-Match': String(versionRef.current) },
      })
      if (response.status === 409) {
        setConflict(true)
        throw new Error('version_conflict')
      }
      if (!response.ok) {
        throw new Error(`restore_failed_${response.status}`)
      }

      const restored = (await response.json()) as { version: number }
      const sceneResponse = await fetch(`/api/scenes/${meta.id}`, { cache: 'no-store' })
      if (!sceneResponse.ok) {
        throw new Error(`reload_failed_${sceneResponse.status}`)
      }
      const scene = (await sceneResponse.json()) as { graph: SceneGraphWithCollections }

      versionRef.current = restored.version
      lastCheckpointAtRef.current = Date.now()
      // Applying the graph makes the editor store change, which would otherwise
      // bounce straight back as a save of what we just fetched.
      lastRemoteGraphJsonRef.current = sceneGraphSignature(scene.graph)
      suppressRemoteSaveUntilRef.current = Date.now() + 2500
      applySceneGraphToEditor(scene.graph)
      setConflict(false)
      setSaveError(null)
    },
    [meta.id],
  )

  useEffect(() => {
    const source = new EventSource(`/api/scenes/${meta.id}/events`)

    source.addEventListener('scene', (event) => {
      let payload: LiveSceneEvent
      try {
        payload = JSON.parse((event as MessageEvent<string>).data) as LiveSceneEvent
      } catch {
        return
      }
      if (payload.sceneId !== meta.id) return
      if (payload.version <= versionRef.current) return

      lastRemoteGraphJsonRef.current = sceneGraphSignature(payload.graph)
      suppressRemoteSaveUntilRef.current = Date.now() + 2500
      try {
        applySceneGraphToEditor(payload.graph)
      } catch (error) {
        // Typically a save from a newer app. Keep the old version so our next save hits a 409
        // instead of overwriting data we couldn't read.
        console.error('[scene] live update could not be applied', error)
        lastRemoteGraphJsonRef.current = null
        suppressRemoteSaveUntilRef.current = 0
        setConflict(true)
        return
      }
      versionRef.current = payload.version
      setConflict(false)
      setSaveError(null)
    })

    source.addEventListener('error', () => {
      if (source.readyState === EventSource.CLOSED) {
        setSaveError('Live scene connection closed')
      }
    })

    return () => source.close()
  }, [meta.id])

  const handleThumb = useCallback(
    async (_blob: Blob) => {
      // TODO(phase7): upload thumbnail via POST /api/scenes/[id]/thumbnail.
      // Stub endpoint is not yet implemented in v0.1 — skip upload for now.
      await fetch(`/api/scenes/${meta.id}/thumbnail`, {
        method: 'POST',
        // Intentionally no body — endpoint is a stub.
      }).catch(() => {
        // Swallow errors silently; thumbnail upload is best-effort.
      })
    },
    [meta.id],
  )

  return (
    <div className="relative h-screen w-screen">
      {conflict && (
        <div className="pointer-events-auto absolute top-4 left-1/2 z-50 w-full max-w-md -translate-x-1/2 rounded-lg border border-border bg-background p-4 shadow-xl">
          <h2 className="font-semibold text-sm">Another session saved first — refresh?</h2>
          <p className="mt-1 text-muted-foreground text-xs">
            Your changes haven&apos;t been saved. Reload to pick up the latest version.
          </p>
          <div className="mt-3 flex items-center gap-2">
            <button
              className="rounded-md border border-border bg-accent px-3 py-1.5 font-medium text-xs hover:bg-accent/80"
              onClick={() => router.refresh()}
              type="button"
            >
              Reload
            </button>
            <button
              className="rounded-md border border-border bg-background px-3 py-1.5 font-medium text-xs hover:bg-accent/40"
              onClick={() => setConflict(false)}
              type="button"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
      {saveError && !conflict && (
        <div className="pointer-events-auto absolute top-4 left-1/2 z-50 w-full max-w-md -translate-x-1/2 rounded-lg border border-destructive/50 bg-background p-3 shadow-xl">
          <p className="font-medium text-destructive text-xs">{saveError}</p>
        </div>
      )}
      <Editor
        layoutVersion="v2"
        navbarSlot={
          <SceneTopBar
            historySlot={<VersionHistory onRestored={handleRestore} sceneId={meta.id} />}
            sceneId={meta.id}
            sceneName={meta.name}
          />
        }
        onLoad={handleLoad}
        onSave={handleSave}
        onThumbnailCapture={handleThumb}
        projectId={meta.projectId ?? 'default'}
        sidebarTabs={SIDEBAR_TABS}
        viewerToolbarLeft={<CommunityViewerToolbarLeft />}
        viewerToolbarRight={<CommunityViewerToolbarRight />}
      />
    </div>
  )
}
