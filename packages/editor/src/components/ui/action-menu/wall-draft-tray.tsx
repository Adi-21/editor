'use client'

import { formatLength, isImperialSystem, lengthFormatFor, lengthUnitFor } from '@pascal-app/core'
import { useViewer } from '@pascal-app/viewer'
import { type KeyboardEvent as ReactKeyboardEvent, type RefObject, useEffect, useRef } from 'react'
import { cn } from '../../../lib/utils'
import {
  cancelWallDraft,
  commitWallDraft,
  typeWallDraft,
  useWallDraft,
} from '../../../store/use-wall-draft'
import { formatAngleRadians } from '../../tools/shared/segment-angle'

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
      if (isTyping || event.metaKey || event.ctrlKey || event.altKey) return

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
      <span className="text-muted-foreground">{label}</span>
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
