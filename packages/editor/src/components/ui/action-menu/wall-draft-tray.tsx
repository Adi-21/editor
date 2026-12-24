'use client'

import {
  formatLength,
  isImperialSystem,
  lengthFormatFor,
  lengthUnitFor,
  parseLength,
  type SiteNode,
  type UnitSystem,
  useScene,
} from '@pascal-app/core'
import { useViewer } from '@pascal-app/viewer'
import {
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from 'react'
import { cn } from '../../../lib/utils'
import {
  cancelWallDraft,
  commitWallDraft,
  getWallThicknessPresets,
  setWallDraftSettings,
  typeWallDraft,
  useWallDraft,
  type WallThicknessPreset,
} from '../../../store/use-wall-draft'
import { formatAngleRadians } from '../../tools/shared/segment-angle'
import type { WallAlignment } from '../../tools/wall/wall-alignment'
import { Popover, PopoverContent, PopoverTrigger } from '../primitives/popover'

const MIN_WALL_THICKNESS = 0.05
const MAX_WALL_THICKNESS = 1

const THICKNESS_LABELS: Record<WallThicknessPreset, string> = {
  external: 'External',
  internal: 'Internal',
  custom: 'Custom',
}

const ALIGNMENTS: { value: WallAlignment; label: string; hint: string }[] = [
  { value: 'centre', label: 'Centre', hint: 'You draw the middle of the wall' },
  {
    value: 'inner',
    label: 'Inner face',
    hint: 'You draw the room side; the wall is built outward',
  },
  { value: 'outer', label: 'Outer face', hint: 'You draw the outside; the wall is built inward' },
]

const OPTION_CLASS =
  'h-8 rounded-md px-2.5 text-xs transition-colors hover:bg-white/10 aria-pressed:bg-white/15 aria-pressed:text-foreground text-muted-foreground pointer-coarse:h-11'

// Walls are specified in inches or millimetres, whatever the plan's units.
function formatWallThickness(metres: number, unit: UnitSystem) {
  return isImperialSystem(unit)
    ? formatLength(metres, 'ft-in', { inchFraction: 8 }).replace(/^0'/, '')
    : formatLength(metres, 'mm')
}

function parseWallThickness(text: string, unit: UnitSystem) {
  const metres = parseLength(text, isImperialSystem(unit) ? 'in' : 'mm')
  return metres !== null && metres >= MIN_WALL_THICKNESS && metres <= MAX_WALL_THICKNESS
    ? metres
    : null
}

/** Length and angle of the wall being drawn: shown live, typed to set them exactly. */
export function WallDraftTray() {
  const unit = useViewer((state) => state.unit)
  const { points, end, angle, lengthText, angleText, isLengthInvalid, isAngleInvalid } =
    useWallDraft()
  const lengthRef = useRef<HTMLInputElement>(null)
  const angleRef = useRef<HTMLInputElement>(null)
  const start = points[points.length - 1]
  const isDrawing = Boolean(start)

  useEffect(() => {
    if (!isDrawing) return

    // Focusing the field during keydown lets the browser type the key into it. Capture and stop,
    // because 1, 2 and 3 are also the shortcuts that switch phase.
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const isTyping =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        Boolean(target?.isContentEditable)
      const isInWallType = Boolean(target?.closest('[data-wall-type]'))
      if (isTyping || isInWallType || event.metaKey || event.ctrlKey || event.altKey) return

      if (/^[\d.]$/.test(event.key)) {
        event.stopImmediatePropagation()
        lengthRef.current?.focus()
      } else if (event.key === 'Tab') {
        event.preventDefault()
        event.stopImmediatePropagation()
        lengthRef.current?.focus()
      }
    }

    window.addEventListener('keydown', handleKeyDown, { capture: true })
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true })
  }, [isDrawing])

  const handleFieldKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      if (commitWallDraft()) event.currentTarget.blur()
    } else if (event.key === 'Escape') {
      event.preventDefault()
      if (lengthText || angleText) typeWallDraft({ lengthText: '', angleText: '' })
      else cancelWallDraft()
      event.currentTarget.blur()
    }
  }

  const length = start && end ? Math.hypot(end[0] - start[0], end[1] - start[1]) : null

  return (
    <div className="flex items-center justify-center gap-3" data-testid="wall-draft-tray">
      <DraftField
        disabled={!isDrawing}
        inputMode={isImperialSystem(unit) ? 'text' : 'decimal'}
        inputRef={lengthRef}
        isInvalid={isLengthInvalid}
        label="Length"
        onChange={(text) => typeWallDraft({ lengthText: text })}
        onKeyDown={handleFieldKeyDown}
        placeholder={
          length === null ? '—' : formatLength(length, lengthUnitFor(unit), lengthFormatFor(unit))
        }
        value={lengthText}
      />
      <DraftField
        disabled={!isDrawing}
        inputMode="decimal"
        inputRef={angleRef}
        isInvalid={isAngleInvalid}
        label="Angle"
        onChange={(text) => typeWallDraft({ angleText: text })}
        onKeyDown={handleFieldKeyDown}
        placeholder={angle === null ? '—' : formatAngleRadians(angle)}
        value={angleText}
      />
      <WallTypeControl unit={unit} />
      <button
        className="h-8 rounded-md px-3 font-medium text-foreground text-xs transition-colors hover:bg-white/10 disabled:pointer-events-none disabled:opacity-40 pointer-coarse:h-13 pointer-coarse:px-4"
        disabled={!isDrawing}
        onClick={() => cancelWallDraft()}
        type="button"
      >
        Finish
      </button>
    </div>
  )
}

function DraftField({
  disabled,
  inputMode,
  inputRef,
  isInvalid,
  label,
  onChange,
  onKeyDown,
  placeholder,
  value,
}: {
  disabled: boolean
  inputMode: 'text' | 'decimal'
  inputRef: RefObject<HTMLInputElement | null>
  isInvalid: boolean
  label: string
  onChange: (text: string) => void
  onKeyDown: (event: ReactKeyboardEvent<HTMLInputElement>) => void
  placeholder: string
  value: string
}) {
  return (
    <label className={cn('flex items-center gap-2 text-xs', disabled && 'opacity-40')}>
      {/* A phone has no room for the words; the fields keep them as their names. */}
      <span className="text-muted-foreground max-sm:sr-only">{label}</span>
      <input
        aria-invalid={isInvalid}
        autoComplete="off"
        className={cn(
          'h-8 w-24 rounded-md border bg-black/20 px-2 text-foreground text-sm tabular-nums outline-none placeholder:text-foreground/70 focus:border-primary pointer-coarse:h-13',
          isInvalid ? 'border-red-500 focus:border-red-500' : 'border-border',
        )}
        disabled={disabled}
        inputMode={inputMode}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        ref={inputRef}
        spellCheck={false}
        type="text"
        value={value}
      />
    </label>
  )
}

/** Thickness and alignment of the walls drawn next. */
function WallTypeControl({ unit }: { unit: UnitSystem }) {
  const { thicknessPreset, customThickness, alignment } = useWallDraft()
  // Subscribed so the presets follow a change of the project's region.
  useScene(
    (state) =>
      (
        state.rootNodeIds.map((id) => state.nodes[id]).find((node) => node?.type === 'site') as
          | SiteNode
          | undefined
      )?.region,
  )
  const presets = getWallThicknessPresets()
  const [customText, setCustomText] = useState('')
  const isCustomInvalid = customText.trim() !== '' && parseWallThickness(customText, unit) === null
  const alignmentLabel = ALIGNMENTS.find((option) => option.value === alignment)!.label

  const choosePreset = (preset: WallThicknessPreset) => {
    if (preset === 'custom') setCustomText(formatWallThickness(customThickness, unit))
    setWallDraftSettings({ thicknessPreset: preset })
  }

  const typeCustom = (text: string) => {
    setCustomText(text)
    const metres = parseWallThickness(text, unit)
    if (metres !== null) setWallDraftSettings({ customThickness: metres })
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          aria-label={`Wall: ${THICKNESS_LABELS[thicknessPreset]}, ${formatWallThickness(presets[thicknessPreset], unit)}, ${alignmentLabel}`}
          className="flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs transition-colors hover:bg-white/10 pointer-coarse:h-13 pointer-coarse:px-4"
          data-testid="wall-type"
          type="button"
        >
          <span className="text-muted-foreground max-sm:hidden">Wall</span>
          <span className="text-foreground tabular-nums">
            {formatWallThickness(presets[thicknessPreset], unit)}
          </span>
          <span className="text-muted-foreground">· {alignmentLabel}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        className="flex w-auto flex-col gap-3 p-3"
        data-wall-type=""
        onEscapeKeyDown={(event) => event.stopPropagation()}
        side="top"
      >
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-muted-foreground text-xs">Thickness</legend>
          <div className="flex items-center gap-1">
            {(Object.keys(THICKNESS_LABELS) as WallThicknessPreset[]).map((preset) => (
              <button
                aria-pressed={thicknessPreset === preset}
                className={OPTION_CLASS}
                key={preset}
                onClick={() => choosePreset(preset)}
                type="button"
              >
                {THICKNESS_LABELS[preset]}
                {preset !== 'custom' && (
                  <span className="ms-1.5 tabular-nums">
                    {formatWallThickness(presets[preset], unit)}
                  </span>
                )}
              </button>
            ))}
          </div>
          {thicknessPreset === 'custom' && (
            <input
              aria-invalid={isCustomInvalid}
              aria-label="Custom thickness"
              autoComplete="off"
              className={cn(
                'h-8 w-28 rounded-md border bg-black/20 px-2 text-foreground text-sm tabular-nums outline-none focus:border-primary pointer-coarse:h-11',
                isCustomInvalid ? 'border-red-500 focus:border-red-500' : 'border-border',
              )}
              inputMode={isImperialSystem(unit) ? 'text' : 'decimal'}
              onChange={(event) => typeCustom(event.target.value)}
              placeholder={formatWallThickness(customThickness, unit)}
              spellCheck={false}
              type="text"
              value={customText}
            />
          )}
        </fieldset>
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-muted-foreground text-xs">Line you draw</legend>
          <div className="flex items-center gap-1">
            {ALIGNMENTS.map((option) => (
              <button
                aria-pressed={alignment === option.value}
                className={OPTION_CLASS}
                key={option.value}
                onClick={() => setWallDraftSettings({ alignment: option.value })}
                title={option.hint}
                type="button"
              >
                {option.label}
              </button>
            ))}
          </div>
          <p className="max-w-64 text-muted-foreground text-xs">
            {ALIGNMENTS.find((option) => option.value === alignment)!.hint}
          </p>
        </fieldset>
      </PopoverContent>
    </Popover>
  )
}
