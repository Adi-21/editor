'use client'

import { type LevelNode, useScene } from '@pascal-app/core'
import { useViewer } from '@pascal-app/viewer'
import { FileText } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  exportFloorplanPdf,
  type FloorplanContentMeasure,
  type FloorplanSheetFields,
  measureFloorplanContent,
} from '../../lib/floorplan/floorplan-export'
import {
  formatSheetScale,
  type PaperSize,
  resolveSheetLayout,
  SHEET_SCALE_DENOMINATORS,
  type SheetColourMode,
  type SheetOrientation,
  type SheetScale,
  type SheetSizeMm,
} from '../../lib/floorplan/sheet-layout'
import { cn } from '../../lib/utils'
import { Button } from './primitives/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './primitives/dialog'
import { Input } from './primitives/input'

/**
 * Who the drawing is for travels with the person, not the scene: the same
 * designer issues sheet after sheet. Remembered here until P1-E05 gives
 * the title block a home in the scene itself.
 */
const SHEET_PREFS_KEY = 'beeaver.sheet-preferences'

interface SheetPreferences {
  client: string
  designer: string
  paper: PaperSize
  orientation: SheetOrientation
  scale: SheetScale
  colourMode: SheetColourMode
}

const DEFAULT_PREFERENCES: SheetPreferences = {
  client: '',
  designer: '',
  paper: 'A4',
  orientation: 'landscape',
  scale: 'fit',
  colourMode: 'colour',
}

function readPreferences(): SheetPreferences {
  if (typeof window === 'undefined') return DEFAULT_PREFERENCES
  try {
    const stored = window.localStorage.getItem(SHEET_PREFS_KEY)
    if (!stored) return DEFAULT_PREFERENCES
    return { ...DEFAULT_PREFERENCES, ...(JSON.parse(stored) as Partial<SheetPreferences>) }
  } catch {
    return DEFAULT_PREFERENCES
  }
}

function writePreferences(preferences: SheetPreferences): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(SHEET_PREFS_KEY, JSON.stringify(preferences))
  } catch {
    // A sheet is still exportable without remembering anything.
  }
}

export interface FloorplanExportDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The scene's name, which is the project name until someone edits it. */
  projectName?: string
}

export function FloorplanExportDialog({
  onOpenChange,
  open,
  projectName,
}: FloorplanExportDialogProps) {
  const [preferences, setPreferences] = useState<SheetPreferences>(DEFAULT_PREFERENCES)
  const [project, setProject] = useState('')
  const [sheet, setSheet] = useState('01')
  const [measure, setMeasure] = useState<FloorplanContentMeasure>({ status: 'plan-not-open' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const levelId = useViewer((state) => state.selection.levelId)
  const levelNode = useScene((state) => (levelId ? state.nodes[levelId] : undefined)) as
    | LevelNode
    | undefined
  const levelName = levelNode ? (levelNode.name ?? `Level ${levelNode.level}`) : 'Level 0'

  useEffect(() => {
    if (!open) return
    setPreferences(readPreferences())
    setProject(projectName ?? 'Untitled')
    setError(null)
    // Measured on open rather than on every change: the plan does not
    // move while the dialog is over it.
    setMeasure(measureFloorplanContent())
  }, [open, projectName])

  const update = useCallback((patch: Partial<SheetPreferences>) => {
    setPreferences((current) => {
      const next = { ...current, ...patch }
      writePreferences(next)
      return next
    })
  }, [])

  const content: SheetSizeMm | null = measure.status === 'ok' ? measure.size : null

  const layout = useMemo(
    () =>
      resolveSheetLayout({
        content: content ?? { width: 0, height: 0 },
        paper: preferences.paper,
        orientation: preferences.orientation,
        scale: preferences.scale,
      }),
    [content, preferences.paper, preferences.orientation, preferences.scale],
  )

  const runExport = async () => {
    if (busy) return
    setBusy(true)
    setError(null)

    const fields: FloorplanSheetFields = {
      project,
      client: preferences.client,
      designer: preferences.designer,
      sheet,
      level: levelName,
      date: new Date(),
    }

    try {
      const result = await exportFloorplanPdf({
        paper: preferences.paper,
        orientation: preferences.orientation,
        scale: preferences.scale,
        colourMode: preferences.colourMode,
        fields,
      })

      const url = URL.createObjectURL(result.blob)
      const link = Object.assign(document.createElement('a'), {
        href: url,
        download: result.fileName,
      })
      link.click()
      URL.revokeObjectURL(url)
      onOpenChange(false)
    } catch (cause) {
      console.error('[export] floor plan PDF failed', cause)
      setError(
        cause instanceof Error
          ? cause.message
          : 'The sheet could not be written. Nothing was downloaded.',
      )
    } finally {
      setBusy(false)
    }
  }

  const nothingToDraw = measure.status !== 'ok'

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Export floor plan</DialogTitle>
          <DialogDescription>
            A measured sheet of {levelName} — print it, or send it to a client.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-6 sm:grid-cols-[1fr_15rem]">
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Project">
                <Input onChange={(event) => setProject(event.target.value)} value={project} />
              </Field>
              <Field label="Client">
                <Input
                  onChange={(event) => update({ client: event.target.value })}
                  placeholder="Who it's for"
                  value={preferences.client}
                />
              </Field>
              <Field label="Drawn by">
                <Input
                  onChange={(event) => update({ designer: event.target.value })}
                  placeholder="Your name or studio"
                  value={preferences.designer}
                />
              </Field>
              <Field label="Sheet number">
                <Input onChange={(event) => setSheet(event.target.value)} value={sheet} />
              </Field>
            </div>

            <Field label="Paper">
              <div className="flex gap-2">
                <Choices
                  onChange={(paper) => update({ paper })}
                  options={[
                    { value: 'A4' as const, label: 'A4' },
                    { value: 'A3' as const, label: 'A3' },
                  ]}
                  value={preferences.paper}
                />
                <Choices
                  onChange={(orientation) => update({ orientation })}
                  options={[
                    { value: 'landscape' as const, label: 'Landscape' },
                    { value: 'portrait' as const, label: 'Portrait' },
                  ]}
                  value={preferences.orientation}
                />
              </div>
            </Field>

            <Field label="Scale">
              <div className="flex flex-wrap gap-2">
                <Choices
                  onChange={(scale) => update({ scale })}
                  options={[
                    { value: 'fit' as const, label: 'Fit to page' },
                    ...SHEET_SCALE_DENOMINATORS.filter((d) => d === 50 || d === 100).map((d) => ({
                      value: d as SheetScale,
                      label: formatSheetScale(d),
                    })),
                  ]}
                  value={preferences.scale}
                />
                <Choices
                  onChange={(colourMode) => update({ colourMode })}
                  options={[
                    { value: 'colour' as const, label: 'Colour' },
                    { value: 'mono' as const, label: 'Black & white' },
                  ]}
                  value={preferences.colourMode}
                />
              </div>
            </Field>
          </div>

          <div className="flex flex-col gap-3">
            <SheetPreview
              drawing={layout.drawing}
              fits={layout.fits}
              page={layout.page}
              titleBlock={layout.titleBlock}
            />
            <p className="text-[11px] text-muted-foreground leading-4">
              {measure.status === 'plan-not-open' ? (
                'Open the 2D plan — the sheet is drawn from it.'
              ) : measure.status === 'empty' ? (
                'Nothing on this level to draw yet.'
              ) : layout.fits ? (
                <>
                  Drawn at <span className="text-foreground">{formatSheetScale(layout.scaleDenominator)}</span>{' '}
                  on {preferences.paper} {preferences.orientation} —{' '}
                  {Math.round(layout.drawing.width)} × {Math.round(layout.drawing.height)} mm of
                  paper.
                </>
              ) : (
                <>
                  {formatSheetScale(layout.scaleDenominator)} runs off {preferences.paper}.{' '}
                  {layout.suggestedDenominator
                    ? `${formatSheetScale(layout.suggestedDenominator)} fits.`
                    : 'Try A3, or a coarser scale.'}
                </>
              )}
            </p>
          </div>
        </div>

        {error && (
          <p className="rounded-md bg-destructive/10 px-3 py-2 text-destructive text-xs">{error}</p>
        )}

        <DialogFooter>
          <Button onClick={() => onOpenChange(false)} type="button" variant="ghost">
            Cancel
          </Button>
          <Button
            disabled={busy || nothingToDraw || !layout.fits}
            onClick={runExport}
            type="button"
          >
            <FileText className="h-4 w-4" />
            {busy ? 'Writing…' : 'Download PDF'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Field({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="font-medium text-[11px] text-muted-foreground uppercase tracking-wide">
        {label}
      </span>
      {children}
    </label>
  )
}

function Choices<T extends string | number>({
  onChange,
  options,
  value,
}: {
  onChange: (value: T) => void
  options: { value: T; label: string }[]
  value: T
}) {
  return (
    <div className="flex items-center gap-1 rounded-lg border border-border bg-background/60 p-1">
      {options.map((option) => (
        <button
          className={cn(
            'h-7 rounded-md px-2.5 font-medium text-xs transition-colors',
            option.value === value
              ? 'bg-foreground text-background'
              : 'text-muted-foreground hover:bg-white/8 hover:text-foreground',
          )}
          key={String(option.value)}
          onClick={() => onChange(option.value)}
          type="button"
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

/** The sheet as it will come out: page, where the drawing lands, title block. */
function SheetPreview({
  drawing,
  fits,
  page,
  titleBlock,
}: {
  drawing: { x: number; y: number; width: number; height: number }
  fits: boolean
  page: SheetSizeMm
  titleBlock: { x: number; y: number; width: number; height: number }
}) {
  return (
    <div className="flex items-center justify-center rounded-lg border border-border bg-muted/30 p-4">
      <svg
        className="w-full"
        role="img"
        aria-label="Sheet preview"
        viewBox={`0 0 ${page.width} ${page.height}`}
        style={{ maxHeight: '13rem' }}
      >
        <rect fill="#ffffff" height={page.height} width={page.width} x="0" y="0" />
        <rect
          fill={fits ? 'rgba(16,185,129,0.18)' : 'rgba(239,68,68,0.18)'}
          height={drawing.height}
          stroke={fits ? '#10b981' : '#ef4444'}
          strokeWidth="0.8"
          width={drawing.width}
          x={drawing.x}
          y={drawing.y}
        />
        <rect
          fill="none"
          height={titleBlock.height}
          stroke="#94a3b8"
          strokeWidth="0.8"
          width={titleBlock.width}
          x={titleBlock.x}
          y={titleBlock.y}
        />
      </svg>
    </div>
  )
}
