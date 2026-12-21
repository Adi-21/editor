import type { WallNode } from '@pascal-app/core'
import {
  getAngleToSegmentReference,
  getSegmentAngleReferenceAtPoint,
  type SegmentAngleReference,
} from '../shared/segment-angle'
import {
  getWallAngleSnapStep,
  getWallGridStep,
  isWallLongEnough,
  snapScalarToGrid,
  snapWallDraftPoint,
  WALL_JOIN_TOLERANCE,
  type WallPlanPoint,
} from './wall-drafting'

const ANGLE_EPSILON = 1e-3
// How far off the run's first corner a wall may stop and still be lined up with it.
const MIN_ALIGN_DISTANCE = 0.1

export type WallDraftQuery = {
  /** Corners of the run so far; the next wall starts at the last one. */
  points: WallPlanPoint[]
  /** Unsnapped pointer position, or `null` if it hasn't moved since the last corner. */
  pointer: WallPlanPoint | null
  /** Shift held: any angle. */
  freeAngle: boolean
  /** Typed length in metres. */
  length: number | null
  /** Typed angle in radians, measured from `getWallDraftAngleReference`. */
  angle: number | null
  walls: WallNode[]
  /** The direction in plan coordinates that points right on the 2D plan. */
  screenRight: WallPlanPoint
}

export type WallDraftAngleReference = SegmentAngleReference & {
  /** False when the wall starts in the open, so the angle is from the horizontal. */
  isJoined: boolean
}

function subtract(a: WallPlanPoint, b: WallPlanPoint): WallPlanPoint {
  return [a[0] - b[0], a[1] - b[1]]
}

function distance(a: WallPlanPoint, b: WallPlanPoint) {
  return Math.hypot(a[0] - b[0], a[1] - b[1])
}

function headingOf(vector: WallPlanPoint) {
  return Math.atan2(vector[1], vector[0])
}

// cos(90°) isn't quite 0: keep the noise (1e-16 m) out of saved walls.
function stripNoise(value: number) {
  return Math.round(value * 1e9) / 1e9
}

function pointAlong(start: WallPlanPoint, heading: number, length: number): WallPlanPoint {
  return [
    stripNoise(start[0] + Math.cos(heading) * length),
    stripNoise(start[1] + Math.sin(heading) * length),
  ]
}

/** What the next wall's angle is measured from: the last wall of the run, else a wall it starts on. */
export function getWallDraftAngleReference({
  points,
  walls,
  screenRight,
}: Pick<WallDraftQuery, 'points' | 'walls' | 'screenRight'>): WallDraftAngleReference {
  const start = points[points.length - 1]
  const previous = points[points.length - 2]
  if (start && previous) {
    return { vector: subtract(previous, start), orientation: 'directed', isJoined: true }
  }
  if (start) {
    for (const wall of walls) {
      const reference = getSegmentAngleReferenceAtPoint(start, wall)
      if (reference) return { ...reference, isJoined: true }
    }
  }
  return { vector: screenRight, orientation: 'directed', isJoined: false }
}

/** 0–180°, and never folded back along the wall it starts from. */
export function isWallDraftAngleAllowed(angle: number, reference: WallDraftAngleReference) {
  if (angle < 0 || angle > Math.PI + ANGLE_EPSILON) return false
  if (!reference.isJoined) return true
  if (angle < ANGLE_EPSILON) return false
  return reference.orientation === 'directed' || angle < Math.PI - ANGLE_EPSILON
}

export function getWallDraftAngle(
  query: Pick<WallDraftQuery, 'points' | 'walls' | 'screenRight'>,
  end: WallPlanPoint,
): number | null {
  const start = query.points[query.points.length - 1]
  if (!(start && isWallLongEnough(start, end))) return null
  return getAngleToSegmentReference(subtract(end, start), getWallDraftAngleReference(query))
}

// With no pointer to choose a side, keep turning the way the run already turns (clockwise on
// screen at first), so a rectangle can be typed without touching the mouse.
function getTurnSide(points: WallPlanPoint[]) {
  const [a, b, c] = points.slice(-3)
  if (!(a && b && c)) return -1
  const before = subtract(b, a)
  const after = subtract(c, b)
  return before[0] * after[1] - before[1] * after[0] < 0 ? 1 : -1
}

function getTypedHeading(query: WallDraftQuery, start: WallPlanPoint, typed: number | null) {
  const reference = getWallDraftAngleReference(query)
  const angle = typed ?? (reference.isJoined ? Math.PI / 2 : 0)
  const base = headingOf(reference.vector)
  const side = getTurnSide(query.points)
  const headings = [base + side * angle, base - side * angle]
  if (reference.orientation === 'axis') {
    headings.push(base + Math.PI + side * angle, base + Math.PI - side * angle)
  }
  const { pointer } = query
  if (!(pointer && isWallLongEnough(start, pointer))) return headings[0]!

  const towardsPointer = headingOf(subtract(pointer, start))
  return headings.reduce((best, heading) =>
    Math.cos(heading - towardsPointer) > Math.cos(best - towardsPointer) + 1e-9 ? heading : best,
  )
}

function getPointerHeading({ pointer, freeAngle }: WallDraftQuery, start: WallPlanPoint) {
  if (!(pointer && isWallLongEnough(start, pointer))) return null
  const heading = headingOf(subtract(pointer, start))
  if (freeAngle) return heading
  const step = getWallAngleSnapStep()
  return Math.round(heading / step) * step
}

// Walls typed to a length leave the grid, so the grid alone can't bring the run back level with
// its first corner, and the closing wall would come out crooked.
function alignWithFirstCorner(
  end: WallPlanPoint,
  { points, pointer }: WallDraftQuery,
  start: WallPlanPoint,
): WallPlanPoint {
  const first = points[0]
  if (!(first && pointer) || points.length < 3 || !isWallLongEnough(start, end)) return end
  const heading = headingOf(subtract(end, start))
  const direction: WallPlanPoint = [Math.cos(heading), Math.sin(heading)]
  const project = ([x, y]: WallPlanPoint) =>
    (x - start[0]) * direction[0] + (y - start[1]) * direction[1]
  const level = project(first)
  const reach = Math.max(getWallGridStep() / 2, MIN_ALIGN_DISTANCE)
  if (level < reach || Math.abs(project(pointer) - level) > reach) return end
  return pointAlong(start, heading, level)
}

// Room detection matches corners by rounded coordinates, so a typed corner that meets an existing
// one has to be that same point, not one a rounding error away.
function weldToCorner(end: WallPlanPoint, { points, walls }: WallDraftQuery): WallPlanPoint {
  const corners = [...points.slice(0, 1), ...walls.flatMap((wall) => [wall.start, wall.end])]
  return corners.find((corner) => distance(corner, end) <= WALL_JOIN_TOLERANCE) ?? end
}

/**
 * Where the wall being drawn ends (or, before the first corner, where it would start).
 * Typed values win over the pointer and are exact: nothing pulls them to the grid or a nearby wall.
 */
export function resolveWallDraftEnd(query: WallDraftQuery): WallPlanPoint | null {
  const { points, pointer, freeAngle, length, angle, walls } = query
  const start = points[points.length - 1]

  if (!start) return pointer && snapWallDraftPoint({ point: pointer, walls })

  if (length === null && angle === null) {
    if (!pointer) return null
    const snapped = snapWallDraftPoint({ point: pointer, walls, start, angleSnap: !freeAngle })
    const isOnWall = walls.some((wall) => getSegmentAngleReferenceAtPoint(snapped, wall))
    return freeAngle || isOnWall ? snapped : alignWithFirstCorner(snapped, query, start)
  }

  // A length alone follows the pointer; with no pointer it turns a right angle.
  const heading =
    (angle === null ? getPointerHeading(query, start) : null) ??
    getTypedHeading(query, start, angle)

  let distanceAlong = length
  if (distanceAlong === null) {
    if (!pointer) return null
    const [dx, dy] = subtract(pointer, start)
    distanceAlong = snapScalarToGrid(
      dx * Math.cos(heading) + dy * Math.sin(heading),
      getWallGridStep(),
    )
    if (distanceAlong <= 0) return null
  }
  return weldToCorner(pointAlong(start, heading, distanceAlong), query)
}
