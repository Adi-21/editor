'use client'

import { History, Loader2, RotateCcw } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

export interface SceneRevisionSummary {
  sceneId: string
  version: number
  authorKind: 'user' | 'mcp' | 'system'
  authorId: string | null
  createdAt: string
  restoredFromVersion: number | null
}

interface VersionHistoryProps {
  sceneId: string
  /** Called after a successful restore so the editor can show the restored graph. */
  onRestored: (version: number) => Promise<void>
}

const AUTHOR_LABEL: Record<SceneRevisionSummary['authorKind'], string> = {
  user: 'You',
  mcp: 'Assistant',
  system: 'Automatic',
}

/**
 * Version history for a saved scene. Restoring writes the old graph as a new
 * version rather than rewinding, so nothing in this list can be lost by using
 * it — including the version you restored over.
 */
export function VersionHistory({ sceneId, onRestored }: VersionHistoryProps) {
  const [open, setOpen] = useState(false)
  const [revisions, setRevisions] = useState<SceneRevisionSummary[] | null>(null)
  const [currentVersion, setCurrentVersion] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [restoring, setRestoring] = useState<number | null>(null)
  const panelRef = useRef<HTMLDivElement | null>(null)

  const load = useCallback(async () => {
    setError(null)
    try {
      const response = await fetch(`/api/scenes/${sceneId}/revisions`)
      if (response.status === 501) {
        setError('This scene store keeps no version history.')
        setRevisions([])
        return
      }
      if (!response.ok) {
        setError("We couldn't load the history. Try again in a moment.")
        return
      }
      const data = (await response.json()) as {
        currentVersion: number
        revisions: SceneRevisionSummary[]
      }
      setCurrentVersion(data.currentVersion)
      setRevisions(data.revisions)
    } catch {
      setError("We couldn't load the history. Try again in a moment.")
    }
  }, [sceneId])

  useEffect(() => {
    if (open) void load()
  }, [open, load])

  useEffect(() => {
    if (!open) return
    function onPointerDown(event: PointerEvent) {
      if (!panelRef.current?.contains(event.target as Node)) setOpen(false)
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const restore = useCallback(
    async (version: number) => {
      setRestoring(version)
      setError(null)
      try {
        await onRestored(version)
        await load()
      } catch (restoreError) {
        setError(
          restoreError instanceof Error && restoreError.message === 'version_conflict'
            ? 'Someone saved while you were looking. Reload, then try again.'
            : "We couldn't restore that version.",
        )
      } finally {
        setRestoring(null)
      }
    },
    [onRestored, load],
  )

  return (
    <div className="relative" ref={panelRef}>
      <button
        aria-expanded={open}
        aria-label="Version history"
        className="flex h-8 items-center gap-1.5 rounded-lg px-2 font-medium text-muted-foreground text-xs transition-colors hover:bg-white/8 hover:text-foreground"
        onClick={() => setOpen((value) => !value)}
        title="Version history"
        type="button"
      >
        <History className="h-4 w-4" />
        <span className="hidden sm:inline">History</span>
      </button>

      {open && (
        <div className="absolute top-10 right-0 z-50 w-80 overflow-hidden rounded-xl border border-border bg-background shadow-2xl">
          <div className="border-border/60 border-b px-3 py-2.5">
            <h2 className="font-semibold text-sm">Version history</h2>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Saved points you can go back to. Restoring keeps everything — it adds a new version
              rather than rewinding.
            </p>
          </div>

          {error && (
            <p className="border-destructive/30 border-b bg-destructive/10 px-3 py-2 text-destructive text-xs">
              {error}
            </p>
          )}

          <ul className="max-h-80 overflow-y-auto">
            {revisions === null && (
              <li className="px-3 py-6 text-center text-muted-foreground text-xs">Loading…</li>
            )}
            {revisions?.length === 0 && !error && (
              <li className="px-3 py-6 text-center text-muted-foreground text-xs">
                No saved versions yet. One is kept every few minutes while you work.
              </li>
            )}
            {revisions?.map((revision) => {
              const isCurrent = revision.version === currentVersion
              return (
                <li
                  className="flex items-center justify-between gap-2 border-border/40 border-b px-3 py-2.5 last:border-b-0"
                  key={revision.version}
                >
                  <div className="min-w-0">
                    <p className="font-medium text-xs">
                      {formatWhen(revision.createdAt)}
                      {isCurrent && <span className="ml-1.5 text-brand">· current</span>}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      v{revision.version} · {AUTHOR_LABEL[revision.authorKind]}
                      {revision.restoredFromVersion !== null &&
                        ` · restored from v${revision.restoredFromVersion}`}
                    </p>
                  </div>
                  {!isCurrent && (
                    <button
                      className="flex flex-shrink-0 items-center gap-1 rounded-md border border-border px-2 py-1 font-medium text-[11px] transition-colors hover:bg-accent disabled:opacity-50"
                      disabled={restoring !== null}
                      onClick={() => void restore(revision.version)}
                      type="button"
                    >
                      {restoring === revision.version ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <RotateCcw className="h-3 w-3" />
                      )}
                      Restore
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}

/** "4 minutes ago" beats a timestamp when you're looking for what you just lost. */
function formatWhen(iso: string): string {
  const then = new Date(iso).getTime()
  if (Number.isNaN(then)) return iso
  const seconds = Math.round((Date.now() - then) / 1000)
  if (seconds < 60) return 'Just now'
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`
  return new Date(then).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}
