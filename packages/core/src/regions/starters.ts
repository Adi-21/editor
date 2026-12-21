/**
 * Plot and unit starters for India and the UAE (P1-H01).
 *
 * This is region data, not an if-statement (G5): everything specific to a
 * market lives in `REGION_STARTERS` keyed by `RegionId`, and adding a market
 * means adding a key. F-03's region pack (`lib/regions`) owns what a market
 * builds with — wall thicknesses, floor heights, units, room names — so those
 * are read from the pack here, never repeated. This file adds only what the
 * pack does not carry: setbacks, footprints and floors for each starter.
 *
 * All lengths are metres (G2). Feet appear only in the names, because that
 * is how Indian plots are spoken about.
 */

import { getRegionPack } from '../lib/regions'
import type { RegionId } from '../lib/regions/types'

export type { RegionId }

/**
 * `plot` starters hand over a piece of land and put the house inside the
 * setbacks; `unit` starters hand over the unit itself, which is how UAE
 * apartments are bought and sold.
 */
export type StarterKind = 'plot' | 'unit'

export interface StarterSetbacks {
  /** Towards the road. */
  readonly front: number
  readonly rear: number
  /** Each side, left and right. */
  readonly side: number
}

export interface StarterSize {
  readonly width: number
  readonly depth: number
}

export interface StarterSpec {
  readonly id: string
  readonly region: RegionId
  readonly name: string
  /** One line for the card: what this is and who builds it. */
  readonly summary: string
  readonly kind: StarterKind
  /** The land, for `plot` starters and for villas and townhouses. */
  readonly plot?: StarterSize
  /** Left out on a plot starter: the typical table below fills it in. */
  readonly setbacks?: StarterSetbacks
  /** The built footprint, for `unit` starters that have no plot. */
  readonly footprint?: StarterSize
  /** Floors. 2 is "G+1". */
  readonly levels: number
  readonly floorHeight: number
  readonly externalWall: number
  readonly internalWall: number
}

export interface RegionStarterDefaults {
  readonly label: string
  readonly floorHeight: number
  readonly externalWall: number
  readonly internalWall: number
}

function defaultsFromPack(id: RegionId, label: string): RegionStarterDefaults {
  const pack = getRegionPack(id)
  return {
    label,
    floorHeight: pack.heights.floorToFloor,
    externalWall: pack.walls.external,
    internalWall: pack.walls.internal,
  }
}

/**
 * What a starter in each market is built with, taken from its region pack so
 * the two can never disagree. The label is the short name for a tab.
 *
 * ⚠ Typical values, not law: the packs are `verified: false` until practising
 * designers confirm them.
 */
export const REGION_DEFAULTS: Record<RegionId, RegionStarterDefaults> = {
  IN: defaultsFromPack('IN', 'India'),
  AE: defaultsFromPack('AE', 'UAE'),
}

const FEET = 0.3048

/** A plot quoted in feet, as every Indian site is. */
function plotInFeet(width: number, depth: number): StarterSize {
  return { width: width * FEET, depth: depth * FEET }
}

/**
 * Setbacks by plot size, the way municipal tables in India are written.
 *
 * ⚠ These are the typical bands, and they are not the rule anywhere in
 * particular: every city's building bye-laws set their own, and they change
 * with road width, corner plots and the number of floors. A starter uses
 * them to put a sensible footprint on the land; the drawing that goes to a
 * sanction is checked against the local table.
 */
export function typicalIndianSetbacks(plotAreaSqm: number): StarterSetbacks {
  // Small plots are built to the side boundaries, which is what a 20×30
  // actually looks like on the ground.
  if (plotAreaSqm <= 100) return { front: 1.5, rear: 1, side: 0 }
  if (plotAreaSqm <= 200) return { front: 3, rear: 1.5, side: 1 }
  if (plotAreaSqm <= 500) return { front: 4.5, rear: 3, side: 1.5 }
  return { front: 6, rear: 4.5, side: 3 }
}

export function starterPlotArea(spec: StarterSpec): number | null {
  if (!spec.plot) return null
  return spec.plot.width * spec.plot.depth
}

/** The setbacks a starter actually uses: its own, else the typical table. */
export function starterSetbacks(spec: StarterSpec): StarterSetbacks | null {
  if (spec.setbacks) return spec.setbacks
  const plotArea = starterPlotArea(spec)
  if (plotArea === null) return null
  return typicalIndianSetbacks(plotArea)
}

/**
 * What can be built: the plot inset by its setbacks, or the unit's own
 * footprint. Null when the setbacks eat the plot, which the catalogue must
 * not contain and a test checks for.
 */
export function starterFootprint(spec: StarterSpec): StarterSize | null {
  if (spec.footprint) return spec.footprint
  const setbacks = starterSetbacks(spec)
  if (!spec.plot || !setbacks) return null
  const width = spec.plot.width - setbacks.side * 2
  const depth = spec.plot.depth - setbacks.front - setbacks.rear
  if (width <= 0 || depth <= 0) return null
  return { width, depth }
}

/**
 * Where the footprint sits on the plot. The front setback is measured from
 * the road, which is the −y edge, so a deeper front than rear pushes the
 * house back; sides are symmetric, so x stays 0.
 */
export function starterFootprintOffset(spec: StarterSpec): readonly [number, number] {
  const setbacks = starterSetbacks(spec)
  if (!spec.plot || !setbacks) return [0, 0]
  return [0, (setbacks.front - setbacks.rear) / 2]
}

/** Built-up area: the footprint on every floor. */
export function starterBuiltArea(spec: StarterSpec): number | null {
  const footprint = starterFootprint(spec)
  if (!footprint) return null
  return footprint.width * footprint.depth * spec.levels
}

function inStarter(id: string, widthFt: number, depthFt: number, summary: string): StarterSpec {
  return {
    id,
    region: 'IN',
    name: `${widthFt} × ${depthFt} ft plot`,
    summary,
    kind: 'plot',
    plot: plotInFeet(widthFt, depthFt),
    levels: 1,
    floorHeight: REGION_DEFAULTS.IN.floorHeight,
    externalWall: REGION_DEFAULTS.IN.externalWall,
    internalWall: REGION_DEFAULTS.IN.internalWall,
  }
}

function aeStarter(
  spec: Omit<StarterSpec, 'region' | 'floorHeight' | 'externalWall' | 'internalWall'>,
): StarterSpec {
  return {
    ...spec,
    region: 'AE',
    floorHeight: REGION_DEFAULTS.AE.floorHeight,
    externalWall: REGION_DEFAULTS.AE.externalWall,
    internalWall: REGION_DEFAULTS.AE.internalWall,
  }
}

/**
 * The catalogue. India is sold by the site, so its starters are the four
 * plot sizes every layout is cut into; the UAE is sold by the unit, so its
 * starters are the unit types, with land only where the buyer gets land.
 *
 * ⚠ The UAE footprints are typical sizes for the type, not any developer's
 * plan — same warning as the setbacks.
 */
export const REGION_STARTERS: Record<RegionId, readonly StarterSpec[]> = {
  IN: [
    inStarter('in-plot-20x30', 20, 30, 'The small city site — built to both side boundaries.'),
    inStarter('in-plot-30x40', 30, 40, 'The standard site. A 2–3 BHK fits comfortably.'),
    inStarter('in-plot-30x50', 30, 50, 'Deeper site — room for a car porch and a rear utility.'),
    inStarter('in-plot-40x60', 40, 60, 'The large site: wide frontage, generous setbacks.'),
  ],
  AE: [
    aeStarter({
      id: 'ae-studio',
      name: 'Studio apartment',
      summary: 'One room, kitchenette and bath — the standard rental unit.',
      kind: 'unit',
      footprint: { width: 7.5, depth: 6 },
      levels: 1,
    }),
    aeStarter({
      id: 'ae-1br',
      name: '1 bedroom apartment',
      summary: 'Living, kitchen and one ensuite bedroom.',
      kind: 'unit',
      footprint: { width: 10, depth: 7.5 },
      levels: 1,
    }),
    aeStarter({
      id: 'ae-2br',
      name: '2 bedroom apartment',
      summary: 'Two bedrooms with a closed kitchen and a powder room.',
      kind: 'unit',
      footprint: { width: 12, depth: 9 },
      levels: 1,
    }),
    aeStarter({
      id: 'ae-3br',
      name: '3 bedroom apartment',
      summary: 'Three bedrooms, a maid’s room and a laundry.',
      kind: 'unit',
      footprint: { width: 14, depth: 10.5 },
      levels: 1,
    }),
    aeStarter({
      id: 'ae-townhouse',
      name: 'Townhouse (G+1)',
      summary: 'Two floors on a narrow plot, built to the party walls.',
      kind: 'plot',
      plot: { width: 9, depth: 15 },
      // A townhouse shares its side walls with its neighbours, so the only
      // open ground is the front garden and the back yard.
      setbacks: { front: 2.5, rear: 2, side: 0 },
      levels: 2,
    }),
    aeStarter({
      id: 'ae-villa',
      name: 'Villa (G+1)',
      summary: 'A detached villa with garden on all four sides.',
      kind: 'plot',
      plot: { width: 18, depth: 25 },
      setbacks: { front: 5, rear: 4, side: 2.5 },
      levels: 2,
    }),
  ],
}

export function startersForRegion(region: RegionId): readonly StarterSpec[] {
  return REGION_STARTERS[region]
}

export function findStarter(id: string): StarterSpec | undefined {
  for (const region of Object.keys(REGION_STARTERS) as RegionId[]) {
    const match = REGION_STARTERS[region].find((starter) => starter.id === id)
    if (match) return match
  }
  return undefined
}
