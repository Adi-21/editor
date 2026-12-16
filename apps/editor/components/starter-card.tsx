'use client'

import {
  formatArea,
  formatLength,
  type StarterSpec,
  starterBuiltArea,
  starterFootprint,
  starterPlotArea,
  starterSetbacks,
} from '@pascal-app/core'
import { ArrowRight, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { StarterPlan } from '@/components/starter-plan'

export interface StarterCardProps {
  starter: StarterSpec
  /** Metres the preview box stands for, shared across the grid. */
  fitExtent?: number
  onUse: (starter: StarterSpec) => Promise<void> | void
}

/** Indian plots are talked about in feet; UAE units in metres. */
function primaryArea(starter: StarterSpec, squareMetres: number): string {
  return starter.region === 'IN'
    ? formatArea(squareMetres, 'sqft', 0)
    : formatArea(squareMetres, 'sqm', 0)
}

function secondaryArea(starter: StarterSpec, squareMetres: number): string {
  return starter.region === 'IN'
    ? formatArea(squareMetres, 'sqm', 0)
    : formatArea(squareMetres, 'sqft', 0)
}

function size(starter: StarterSpec, { width, depth }: { width: number; depth: number }): string {
  // Feet and inches in India, where a site is "thirty by forty" and a room
  // is 12'6"; plain metres in the UAE.
  const unit = starter.region === 'IN' ? 'ft-in' : 'm'
  return `${formatLength(width, unit)} × ${formatLength(depth, unit)}`
}

export function StarterCard({ starter, fitExtent, onUse }: StarterCardProps) {
  const [isBusy, setIsBusy] = useState(false)

  const footprint = starterFootprint(starter)
  const plotArea = starterPlotArea(starter)
  const builtArea = starterBuiltArea(starter)
  const setbacks = starterSetbacks(starter)

  const handleUse = async () => {
    if (isBusy) return
    setIsBusy(true)
    try {
      await onUse(starter)
    } finally {
      setIsBusy(false)
    }
  }

  return (
    <div className="group flex flex-col overflow-hidden rounded-2xl border border-border/60 bg-background transition-all hover:border-border hover:shadow-elevation-4">
      <div className="flex items-center justify-center bg-muted/30 p-4">
        <div className="h-36 w-36">
          <StarterPlan fitExtent={fitExtent} starter={starter} />
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <div>
          <h3 className="font-semibold text-base">{starter.name}</h3>
          <p className="mt-1 text-muted-foreground text-sm">{starter.summary}</p>
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          {plotArea !== null && (
            <div>
              <dt className="text-muted-foreground text-xs">Plot</dt>
              <dd className="font-medium">{primaryArea(starter, plotArea)}</dd>
              <dd className="text-muted-foreground text-xs">{secondaryArea(starter, plotArea)}</dd>
            </div>
          )}
          {builtArea !== null && (
            <div>
              <dt className="text-muted-foreground text-xs">
                {starter.levels > 1 ? `Built-up · ${starter.levels} floors` : 'Built-up'}
              </dt>
              <dd className="font-medium">{primaryArea(starter, builtArea)}</dd>
              <dd className="text-muted-foreground text-xs">{secondaryArea(starter, builtArea)}</dd>
            </div>
          )}
          {footprint && (
            <div>
              <dt className="text-muted-foreground text-xs">Footprint</dt>
              <dd className="font-medium">{size(starter, footprint)}</dd>
            </div>
          )}
          {setbacks && (
            <div>
              <dt className="text-muted-foreground text-xs">Setbacks</dt>
              <dd className="font-medium">{formatLength(setbacks.front, 'm')} front</dd>
              <dd className="text-muted-foreground text-xs">
                {formatLength(setbacks.rear, 'm')} rear ·{' '}
                {setbacks.side === 0
                  ? 'built to sides'
                  : `${formatLength(setbacks.side, 'm')} sides`}
              </dd>
            </div>
          )}
        </dl>

        <button
          className="mt-auto inline-flex items-center justify-center gap-1.5 rounded-md bg-brand px-3 py-2 font-medium text-sm text-white transition-colors hover:bg-brand/90 disabled:opacity-60"
          disabled={isBusy}
          onClick={handleUse}
          type="button"
        >
          {isBusy ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Opening…
            </>
          ) : (
            <>
              Start on this
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </>
          )}
        </button>
      </div>
    </div>
  )
}
