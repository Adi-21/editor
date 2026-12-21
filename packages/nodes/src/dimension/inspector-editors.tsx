'use client'

import {
  type DimensionNode,
  formatLength,
  lengthFormatFor,
  lengthUnitFor,
  measureDimension,
  resolveDimensionPoints,
  useScene,
} from '@pascal-app/core'
import { useViewer } from '@pascal-app/viewer'

/**
 * The reading, and the override that replaces it. A plan often needs a
 * dimension to say "VARIES" or "2400 CLEAR" rather than the measured
 * number, so the override is a plain text field; emptying it goes back
 * to the live measurement.
 */
export function DimensionTextEditor({
  node,
  onUpdate,
}: {
  node: DimensionNode
  onUpdate: (patch: Partial<DimensionNode>) => void
}) {
  const nodes = useScene((state) => state.nodes)
  const unit = useViewer((state) => state.unit)

  const points = resolveDimensionPoints(node, (id) => nodes[id as keyof typeof nodes])
  const measured = measureDimension(node, points)
  const measuredText = !measured
    ? '—'
    : measured.kind === 'angle'
      ? `${measured.degrees.toFixed(measured.degrees < 10 ? 1 : 0)}°`
      : formatLength(measured.meters, lengthUnitFor(unit), lengthFormatFor(unit))

  return (
    <div className="flex w-full flex-col gap-1.5">
      <div className="flex items-center justify-between px-0.5">
        <span className="text-muted-foreground text-xs">Measured</span>
        <span className="font-medium text-foreground text-xs tabular-nums">{measuredText}</span>
      </div>
      <input
        className="h-10 w-full rounded-lg border border-border/50 bg-[#2C2C2E] px-3 text-foreground text-sm outline-none transition-colors placeholder:text-muted-foreground hover:bg-[#3e3e3e] focus:border-primary"
        onChange={(event) => onUpdate({ textOverride: event.target.value || null })}
        placeholder="Override text (optional)"
        value={node.textOverride ?? ''}
      />
    </div>
  )
}
