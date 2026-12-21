'use client'

import {
  type StarterSpec,
  starterFootprint,
  starterFootprintOffset,
  starterSetbacks,
} from '@pascal-app/core'

const VIEW = 120
const PADDING = 10

/**
 * The starter, drawn to scale: the land dashed, the footprint filled, and
 * the gap between them is the setback. A number in a table takes a moment to
 * picture; this is the same information at a glance.
 */
export function StarterPlan({
  fitExtent,
  starter,
}: {
  /**
   * Metres the box stands for. Pass the largest in the grid and every card
   * is drawn to one scale, so a 40 × 60 plot looks four times a 20 × 30 —
   * which is the comparison someone choosing a plot is actually making.
   */
  fitExtent?: number
  starter: StarterSpec
}) {
  const footprint = starterFootprint(starter)
  if (!footprint) return null

  const land = starter.plot ?? footprint
  const extent = Math.max(fitExtent ?? 0, land.width, land.depth)
  const scale = (VIEW - PADDING * 2) / extent
  const [offsetX, offsetY] = starterFootprintOffset(starter)
  const setbacks = starterSetbacks(starter)

  const plotW = land.width * scale
  const plotD = land.depth * scale
  const houseW = footprint.width * scale
  const houseD = footprint.depth * scale

  const cx = VIEW / 2
  const cy = VIEW / 2
  // The plan is drawn with the road at the bottom, so a positive offset —
  // the house pushed away from the road — moves up the screen.
  const houseCy = cy - offsetY * scale

  return (
    <svg
      aria-hidden="true"
      className="h-full w-full"
      role="presentation"
      viewBox={`0 0 ${VIEW} ${VIEW}`}
    >
      {starter.plot && (
        <rect
          className="fill-muted/40 stroke-border"
          height={plotD}
          strokeDasharray="3 2"
          strokeWidth={1}
          width={plotW}
          x={cx - plotW / 2}
          y={cy - plotD / 2}
        />
      )}
      <rect
        className="fill-brand/20 stroke-brand"
        height={houseD}
        strokeWidth={1.5}
        width={houseW}
        x={cx - houseW / 2}
        y={houseCy - houseD / 2}
      />
      {starter.levels > 1 && (
        // A second floor over the same footprint, offset so the stack reads
        // as two storeys rather than one thick line.
        <rect
          className="fill-none stroke-brand/50"
          height={houseD}
          strokeDasharray="2 2"
          strokeWidth={1}
          width={houseW}
          x={cx - houseW / 2 + 3}
          y={houseCy - houseD / 2 - 3}
        />
      )}
      {setbacks && starter.plot && (
        <line
          className="stroke-muted-foreground/60"
          strokeDasharray="2 2"
          strokeWidth={0.75}
          x1={cx - plotW / 2}
          x2={cx - plotW / 2}
          y1={cy + plotD / 2}
          y2={houseCy + houseD / 2}
        />
      )}
    </svg>
  )
}
