'use client'

import { type LevelNode, useScene } from '@pascal-app/core'
import { useViewer } from '@pascal-app/viewer'
import { FileText, Image as ImageIcon } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  exportFloorplanPdf,
  type FloorplanContentMeasure,
  type FloorplanSheetFields,
  measureFloorplanContent,
} from '../../lib/floorplan/floorplan-export'
import { exportFloorplanImage } from '../../lib/floorplan/floorplan-image'
import {
  findImagePreset,
  IMAGE_PRESETS,
  type ImagePresetId,
  resolveImageLayout,
} from '../../lib/floorplan/image-layout'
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

/** Which of the two outputs the dialog is set to produce. */
export type ExportMode = 'pdf' | 'image'

interface SheetPreferences {
  client: string
  designer: string
  paper: PaperSize
  orientation: SheetOrientation
  scale: SheetScale
  colourMode: SheetColourMode
  mode: ExportMode
  imagePreset: ImagePresetId
  imageCaption: boolean
}

const DEFAULT_PREFERENCES: SheetPreferences = {
  client: '',
  designer: '',
  paper: 'A4',
  orientation: 'landscape',
  scale: 'fit',
  colourMode: 'colour',
  mode: 'pdf',
  imagePreset: 'whatsapp',
  imageCaption: true,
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
  /**
   * Which output to open on. The entry points are separate — "Floor plan
   * PDF" and "Plan image" — so each opens the dialog already on its own
   * side rather than on whichever was used last.
   */
  defaultMode?: ExportMode
}

export function FloorplanExportDialog({
  defaultMode,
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
    setPreferences({ ...readPreferences(), ...(defaultMode ? { mode: defaultMode } : {}) })
    setProject(projectName ?? 'Untitled')
    setError(null)
    // Measured on open rather than on every change: the plan does not
    // move while the dialog is over it.
    setMeasure(measureFloorplanContent())
  }, [open, projectName, defaultMode])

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

  const preset = findImagePreset(preferences.imagePreset)

  const imageLayout = useMemo(
    () =>
      resolveImageLayout({
        content: content ?? { width: 0, height: 0 },
        preset,
        caption: preferences.imageCaption,
      }),
    [content, preset, preferences.imageCaption],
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
      const result =
        preferences.mode === 'image'
          ? await exportFloorplanImage({
              preset,
              caption: preferences.imageCaption,
              fields: { project, level: levelName },
            })
          : await exportFloorplanPdf({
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
      console.error(`[export] floor plan ${preferences.mode} failed`, cause)
      setError(
        cause instanceof Error
          ? cause.message
          : 'Nothing was downloaded — the export did not finish.',
      )
    } finally {
      setBusy(false)
    }
  }

  const nothingToDraw = measure.status !== 'ok'
  const isImage = preferences.mode === 'image'
  // Only paper can run out of room; an image frame is cut to fit.
  const blocked = nothingToDraw || (!isImage && !layout.fits)

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Export floor plan</DialogTitle>
          <DialogDescription>
            {isImage
              ? `${levelName} as a picture — sized to send without being re-cut.`
              : `A measured sheet of ${levelName} — print it, or send it to a client.`}
          </DialogDescription>
        </DialogHeader>

        <Choices
          onChange={(mode) => update({ mode })}
          options={[
            { value: 'pdf' as const, label: 'PDF sheet' },
            { value: 'image' as const, label: 'Image' },
          ]}
          value={preferences.mode}
        />

        <div className="grid gap-6 sm:grid-cols-[1fr_15rem]">
          <div className="flex flex-col gap-4">
            {isImage ? (
              <>
                <Field label="Project">
                  <Input onChange={(event) => setProject(event.target.value)} value={project} />
                </Field>

                <Field label="Size">
                  <div className="grid gap-1.5">
                    {IMAGE_PRESETS.map((option) => (
                      <button
                        className={cn(
                          'flex items-baseline justify-between gap-3 rounded-lg border px-3 py-2 text-left transition-colors',
                          option.id === preferences.imagePreset
                            ? 'border-foreground/30 bg-foreground/10'
                            : 'border-border hover:bg-white/5',
                        )}
                        key={option.id}
                        onClick={() => update({ imagePreset: option.id })}
                        type="button"
                      >
                        <span className="flex flex-col gap-0.5">
                          <span className="font-medium text-xs">{option.label}</span>
                          <span className="text-[11px] text-muted-foreground">{option.note}</span>
                        </span>
                        <span className="shrink-0 font-mono text-[10px] text-muted-foreground uppercase">
                          {option.format === 'jpeg' ? 'JPG' : 'PNG'}
                        </span>
                      </button>
                    ))}
                  </div>
                </Field>

                <Field label="Caption">
                  <Choices
                    onChange={(imageCaption) => update({ imageCaption })}
                    options={[
                      { value: true as const, label: 'Project and level' },
                      { value: false as const, label: 'No caption' },
                    ]}
                    value={preferences.imageCaption}
                  />
                </Field>
              </>
            ) : (
              <>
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
              </>
            )}
          </div>

          <div className="flex flex-col gap-3">
            {isImage ? (
              <ImagePreview canvas={imageLayout.canvas} drawing={imageLayout.drawing} />
            ) : (
              <SheetPreview
                drawing={layout.drawing}
                fits={layout.fits}
                page={layout.page}
                titleBlock={layout.titleBlock}
              />
            )}
            <p className="text-[11px] text-muted-foreground leading-4">
              {measure.status === 'plan-not-open' ? (
                'Open the 2D plan — the output is drawn from it.'
              ) : measure.status === 'empty' ? (
                'Nothing on this level to draw yet.'
              ) : isImage ? (
                <>
                  <span className="text-foreground">
                    {imageLayout.canvas.width} × {imageLayout.canvas.height}
                  </span>{' '}
                  pixels, {preset.format === 'jpeg' ? 'JPG' : 'PNG'}
                  {preset.fit === 'longest-edge'
                    ? ' — the frame is cut to the plan.'
                    : ' — the plan is fitted to the frame.'}
                </>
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
          <Button disabled={busy || blocked} onClick={runExport} type="button">
            {isImage ? <ImageIcon className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
            {busy
              ? 'Writing…'
              : isImage
                ? `Download ${preset.format === 'jpeg' ? 'JPG' : 'PNG'}`
                : 'Download PDF'}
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

function Choices<T extends string | number | boolean>({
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

/** The image as it will come out: the frame, and the plan inside it. */
function ImagePreview({
  canvas,
  drawing,
}: {
  canvas: { width: number; height: number }
  drawing: { x: number; y: number; width: number; height: number }
}) {
  return (
    <div className="flex items-center justify-center rounded-lg border border-border bg-muted/30 p-4">
      <svg
        aria-label="Image preview"
        className="w-full"
        role="img"
        style={{ maxHeight: '13rem' }}
        viewBox={`0 0 ${canvas.width} ${canvas.height}`}
      >
        <rect fill="#ffffff" height={canvas.height} width={canvas.width} x="0" y="0" />
        <rect
          fill="rgba(16,185,129,0.18)"
          height={drawing.height}
          stroke="#10b981"
          strokeWidth={Math.max(2, canvas.width * 0.004)}
          width={drawing.width}
          x={drawing.x}
          y={drawing.y}
        />
      </svg>
    </div>
  )
}
