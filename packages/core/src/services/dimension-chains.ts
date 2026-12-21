import type { DimensionChainNode, DimensionChainSide } from '../schema/nodes/dimension-chain'
import type { DoorNode } from '../schema/nodes/door'
import type { WallNode } from '../schema/nodes/wall'
import type { WindowNode } from '../schema/nodes/window'
import type { AnyNode } from '../schema/types'
import type { PlanPoint } from './dimensions'

export type DimensionChainBand = 'openings' | 'rooms' | 'overall'

export type DimensionChainSegment = {
  /** Both ends on the side's base line, so a band reads as one run. */
  start: PlanPoint
  end: PlanPoint
  /** Metres. */
  length: number
}

export type DimensionChainBandLayout = {
  band: DimensionChainBand
  /** Metres out from the plan's edge. */
  distance: number
  segments: DimensionChainSegment[]
}

export type DimensionChainLayout = {
  /** The axis the chain measures along — `x` for north and south. */
  axis: 'x' | 'y'
  /** Unit vector pointing away from the plan; bands stack along it. */
  outward: PlanPoint
  /** The plan's edge on this side, the line the extension lines start from. */
  baseCoordinate: number
  bounds: PlanBounds
  bands: DimensionChainBandLayout[]
}

export type PlanBounds = {
  minX: number
  maxX: number
  minY: number
  maxY: number
}

type Opening = DoorNode | WindowNode

/** Within this (metres) two cut positions are the same cut. */
const CUT_TOLERANCE = 0.02

/** How far off a side's line a wall can sit and still face that side. */
const FACING_TOLERANCE = 0.35

/** Shorter than this and a segment is noise, not a measurement. */
const MIN_SEGMENT = 0.05

/** Bands read outwards in this order — nearest the building first. */
const BAND_ORDER: DimensionChainBand[] = ['openings', 'rooms', 'overall']

const OUTWARD: Record<DimensionChainSide, PlanPoint> = {
  north: [0, 1],
  south: [0, -1],
  east: [1, 0],
  west: [-1, 0],
}

function isWall(node: AnyNode): node is WallNode {
  return node.type === 'wall'
}

function isOpening(node: AnyNode): node is Opening {
  return node.type === 'door' || node.type === 'window'
}

/** The plan's extent, from wall centrelines. Null when there are no walls. */
export function planBoundsFromWalls(walls: readonly WallNode[]): PlanBounds | null {
  if (walls.length === 0) return null
  let minX = Number.POSITIVE_INFINITY
  let maxX = Number.NEGATIVE_INFINITY
  let minY = Number.POSITIVE_INFINITY
  let maxY = Number.NEGATIVE_INFINITY

  for (const wall of walls) {
    for (const point of [wall.start, wall.end]) {
      minX = Math.min(minX, point[0])
      maxX = Math.max(maxX, point[0])
      minY = Math.min(minY, point[1])
      maxY = Math.max(maxY, point[1])
    }
  }

  return { minX, maxX, minY, maxY }
}

/** `x` for the sides you read left to right, `y` for the other two. */
export function chainAxis(side: DimensionChainSide): 'x' | 'y' {
  return side === 'north' || side === 'south' ? 'x' : 'y'
}

/** Where the plan ends on this side — the base line of the whole chain. */
function baseCoordinateFor(side: DimensionChainSide, bounds: PlanBounds): number {
  switch (side) {
    case 'north':
      return bounds.maxY
    case 'south':
      return bounds.minY
    case 'east':
      return bounds.maxX
    case 'west':
      return bounds.minX
  }
}

/** Position along the chain's axis. */
function along(point: readonly [number, number], axis: 'x' | 'y'): number {
  return axis === 'x' ? point[0] : point[1]
}

/** Position across it — the one that says whether a wall faces the side. */
function across(point: readonly [number, number], axis: 'x' | 'y'): number {
  return axis === 'x' ? point[1] : point[0]
}

function sortedUnique(values: readonly number[]): number[] {
  const sorted = [...values].sort((a, b) => a - b)
  const out: number[] = []
  for (const value of sorted) {
    const last = out[out.length - 1]
    if (last === undefined || Math.abs(value - last) > CUT_TOLERANCE) out.push(value)
  }
  return out
}

/**
 * Walls that make up this side of the plan: running along the chain's
 * axis, and sitting on the side's edge rather than somewhere inside.
 */
function facingWalls(
  walls: readonly WallNode[],
  axis: 'x' | 'y',
  baseCoordinate: number,
): WallNode[] {
  return walls.filter((wall) => {
    const runsAlong = Math.abs(across(wall.end, axis) - across(wall.start, axis)) < FACING_TOLERANCE
    if (!runsAlong) return false
    const wallAcross = (across(wall.start, axis) + across(wall.end, axis)) / 2
    return Math.abs(wallAcross - baseCoordinate) < FACING_TOLERANCE
  })
}

/** Walls that cut across this side — the ones that divide it into rooms. */
function crossingWalls(walls: readonly WallNode[], axis: 'x' | 'y'): WallNode[] {
  return walls.filter(
    (wall) => Math.abs(along(wall.end, axis) - along(wall.start, axis)) < FACING_TOLERANCE,
  )
}

/** An opening's two jamb positions along the axis of its host wall. */
function openingJambPositions(
  opening: Opening,
  wall: WallNode,
  axis: 'x' | 'y',
): [number, number] | null {
  const dx = wall.end[0] - wall.start[0]
  const dy = wall.end[1] - wall.start[1]
  const length = Math.hypot(dx, dy)
  if (length < MIN_SEGMENT) return null

  const centre = along(
    [
      wall.start[0] + (dx / length) * opening.position[0],
      wall.start[1] + (dy / length) * opening.position[0],
    ],
    axis,
  )
  // The opening's width is measured along its wall, and a facing wall
  // runs along the chain's axis, so the width maps onto the axis 1:1.
  const half = opening.width / 2
  return [centre - half, centre + half]
}

function segmentsFromCuts(
  cuts: readonly number[],
  axis: 'x' | 'y',
  baseCoordinate: number,
): DimensionChainSegment[] {
  const segments: DimensionChainSegment[] = []
  for (let index = 0; index < cuts.length - 1; index += 1) {
    const from = cuts[index] as number
    const to = cuts[index + 1] as number
    const length = to - from
    if (length < MIN_SEGMENT) continue
    segments.push({
      start: axis === 'x' ? [from, baseCoordinate] : [baseCoordinate, from],
      end: axis === 'x' ? [to, baseCoordinate] : [baseCoordinate, to],
      length,
    })
  }
  return segments
}

/**
 * Lays out one chain: which bands it shows, how far out each one sits,
 * and the run of measurements inside it. Everything is read from the
 * walls and openings given, so the chain is never stale — it has nothing
 * of its own to go stale.
 *
 * Returns null when there is nothing to measure.
 */
export function buildDimensionChain(
  node: Pick<
    DimensionChainNode,
    'side' | 'showOpenings' | 'showRooms' | 'showOverall' | 'offset' | 'bandGap'
  >,
  nodes: readonly AnyNode[],
): DimensionChainLayout | null {
  const walls = nodes.filter(isWall)
  const bounds = planBoundsFromWalls(walls)
  if (!bounds) return null

  const axis = chainAxis(node.side)
  const baseCoordinate = baseCoordinateFor(node.side, bounds)
  const extentMin = axis === 'x' ? bounds.minX : bounds.minY
  const extentMax = axis === 'x' ? bounds.maxX : bounds.maxY
  if (extentMax - extentMin < MIN_SEGMENT) return null

  const byId = new Map<string, AnyNode>()
  for (const candidate of nodes) byId.set(candidate.id, candidate)

  const wanted: DimensionChainBand[] = BAND_ORDER.filter((band) => {
    if (band === 'openings') return node.showOpenings
    if (band === 'rooms') return node.showRooms
    return node.showOverall
  })

  const bands: DimensionChainBandLayout[] = []

  for (const band of wanted) {
    let segments: DimensionChainSegment[] = []

    if (band === 'overall') {
      segments = segmentsFromCuts([extentMin, extentMax], axis, baseCoordinate)
    }

    if (band === 'rooms') {
      const cuts = crossingWalls(walls, axis).map(
        (wall) => (along(wall.start, axis) + along(wall.end, axis)) / 2,
      )
      segments = segmentsFromCuts(
        sortedUnique([extentMin, extentMax, ...cuts]),
        axis,
        baseCoordinate,
      )
      // One segment means no wall divides this side — the rooms band
      // would just repeat the overall one.
      if (segments.length < 2) segments = []
    }

    if (band === 'openings') {
      const facing = facingWalls(walls, axis, baseCoordinate)
      const cuts: number[] = []
      for (const wall of facing) {
        cuts.push(along(wall.start, axis), along(wall.end, axis))
        for (const candidate of nodes) {
          if (!isOpening(candidate)) continue
          if ((candidate.wallId ?? candidate.parentId) !== wall.id) continue
          const jambs = openingJambPositions(candidate, wall, axis)
          if (jambs) cuts.push(jambs[0], jambs[1])
        }
      }
      segments = segmentsFromCuts(sortedUnique(cuts), axis, baseCoordinate)
      // Nothing is pierced on this side, so every opening band segment
      // would duplicate a wall run already shown elsewhere.
      if (segments.length < 2) segments = []
    }

    if (segments.length === 0) continue

    bands.push({
      band,
      distance: node.offset + bands.length * node.bandGap,
      segments,
    })
  }

  if (bands.length === 0) return null

  return {
    axis,
    outward: OUTWARD[node.side],
    baseCoordinate,
    bounds,
    bands,
  }
}

/** The side of the plan a point sits nearest to — what the tool clicks pick. */
export function nearestChainSide(point: PlanPoint, bounds: PlanBounds): DimensionChainSide {
  const distances: [DimensionChainSide, number][] = [
    ['north', Math.abs(point[1] - bounds.maxY)],
    ['south', Math.abs(point[1] - bounds.minY)],
    ['east', Math.abs(point[0] - bounds.maxX)],
    ['west', Math.abs(point[0] - bounds.minX)],
  ]
  // Outside the plan on one axis, that axis decides: a point beyond the
  // east wall belongs to the east side even when it is nearer the north
  // one in raw distance.
  const outsideX = point[0] > bounds.maxX || point[0] < bounds.minX
  const outsideY = point[1] > bounds.maxY || point[1] < bounds.minY
  const eligible =
    outsideX && !outsideY
      ? distances.filter(([side]) => side === 'east' || side === 'west')
      : outsideY && !outsideX
        ? distances.filter(([side]) => side === 'north' || side === 'south')
        : distances

  let best = eligible[0] as [DimensionChainSide, number]
  for (const entry of eligible) {
    if (entry[1] < best[1]) best = entry
  }
  return best[0]
}
