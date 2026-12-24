import type { WallPlanPoint } from './wall-drafting'

/** Which line of the wall the drawn line is: its centreline, or the face toward or away from the room. */
export type WallAlignment = 'centre' | 'inner' | 'outer'

// A corner sharper than this would put the mitre point far off; fall back to a square end.
const MAX_MITRE_RATIO = 10
const PARALLEL_EPSILON = 1e-9

/** How far the centreline sits from the drawn line, toward the room (negative: away from it). */
export function getWallAlignmentOffset(alignment: WallAlignment, thickness: number): number {
  if (alignment === 'centre') return 0
  return alignment === 'outer' ? thickness / 2 : -thickness / 2
}

/**
 * Which side of the drawn line the room is on: 1 for the left in plan coordinates, -1 for the
 * right. Taken from the run's shape; a run that hasn't turned yet is assumed to turn the way a
 * typed run does, clockwise on screen (left in plan coordinates).
 */
export function getRunRoomSide(points: WallPlanPoint[]): 1 | -1 {
  let doubleArea = 0
  for (let index = 0; index < points.length; index += 1) {
    const [x1, y1] = points[index]!
    const [x2, y2] = points[(index + 1) % points.length]!
    doubleArea += x1 * y2 - x2 * y1
  }
  return doubleArea < -PARALLEL_EPSILON ? -1 : 1
}

type OffsetLine = { point: WallPlanPoint; direction: WallPlanPoint }

// Computed corners carry float noise (1e-16 m); keep it out of saved walls.
function stripNoise([x, y]: WallPlanPoint): WallPlanPoint {
  return [Math.round(x * 1e9) / 1e9, Math.round(y * 1e9) / 1e9]
}

function offsetLine(a: WallPlanPoint, b: WallPlanPoint, offset: number, side: 1 | -1): OffsetLine {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  const direction: WallPlanPoint = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
  return {
    point: [a[0] - direction[1] * side * offset, a[1] + direction[0] * side * offset],
    direction,
  }
}

function pointOnLine(line: OffsetLine, along: WallPlanPoint): WallPlanPoint {
  const t =
    (along[0] - line.point[0]) * line.direction[0] + (along[1] - line.point[1]) * line.direction[1]
  return stripNoise([line.point[0] + line.direction[0] * t, line.point[1] + line.direction[1] * t])
}

function isOnSegment(point: WallPlanPoint, { start, end }: WallRunAnchor) {
  const length = Math.hypot(end[0] - start[0], end[1] - start[1])
  const t =
    ((point[0] - start[0]) * (end[0] - start[0]) + (point[1] - start[1]) * (end[1] - start[1])) /
    length
  return t >= -1e-6 && t <= length + 1e-6
}

function intersect(a: OffsetLine, b: OffsetLine): WallPlanPoint | null {
  const cross = a.direction[0] * b.direction[1] - a.direction[1] * b.direction[0]
  if (Math.abs(cross) < PARALLEL_EPSILON) return null
  const dx = b.point[0] - a.point[0]
  const dy = b.point[1] - a.point[1]
  const t = (dx * b.direction[1] - dy * b.direction[0]) / cross
  return stripNoise([a.point[0] + a.direction[0] * t, a.point[1] + a.direction[1] * t])
}

function mitre(
  before: OffsetLine,
  after: OffsetLine,
  corner: WallPlanPoint,
  reach: number,
): WallPlanPoint {
  const point = intersect(before, after)
  if (point && Math.hypot(point[0] - corner[0], point[1] - corner[1]) <= reach * MAX_MITRE_RATIO) {
    return point
  }
  return pointOnLine(after, corner)
}

export type WallRunAnchor = { start: WallPlanPoint; end: WallPlanPoint }

/**
 * The centreline corners of a run drawn along `points`: wall `i` goes from corner `i` to corner
 * `i + 1`. Each wall sits `offsets[i]` toward the room from its drawn line; neighbouring walls
 * meet where their centrelines cross, so the run stays joined. A run end that lies on another
 * wall (`anchors`) slides along that wall's centreline instead of leaving it.
 */
export function getRunCentreline({
  points,
  offsets,
  closed,
  anchors = {},
}: {
  points: WallPlanPoint[]
  offsets: number[]
  closed: boolean
  anchors?: { start?: WallRunAnchor | null; end?: WallRunAnchor | null }
}): WallPlanPoint[] {
  const wallCount = points.length - 1
  if (wallCount < 1 || offsets.every((offset) => offset === 0)) return points

  const side = getRunRoomSide(closed ? points.slice(0, -1) : points)
  const lines = Array.from({ length: wallCount }, (_, index) =>
    offsetLine(points[index]!, points[index + 1]!, offsets[index] ?? 0, side),
  )
  const reachAt = (before: number, after: number) =>
    Math.max(Math.abs(offsets[before] ?? 0), Math.abs(offsets[after] ?? 0))

  const runEnd = (wall: number, point: WallPlanPoint, anchor?: WallRunAnchor | null) => {
    if (offsets[wall] === 0) return point
    const line = lines[wall]!
    const onAnchor = anchor && intersect(line, offsetLine(anchor.start, anchor.end, 0, side))
    return onAnchor && isOnSegment(onAnchor, anchor) ? onAnchor : pointOnLine(line, point)
  }

  const corners: WallPlanPoint[] = points.map((point, index) => {
    if (index === 0) return runEnd(0, point, anchors.start)
    if (index === wallCount) return runEnd(wallCount - 1, point, anchors.end)
    if (offsets[index - 1] === 0 && offsets[index] === 0) return point
    return mitre(lines[index - 1]!, lines[index]!, point, reachAt(index - 1, index))
  })

  if (closed) {
    const first = lines[0]!
    const last = lines[wallCount - 1]!
    const corner =
      offsets[0] === 0 && offsets[wallCount - 1] === 0
        ? points[0]!
        : mitre(last, first, points[0]!, reachAt(wallCount - 1, 0))
    corners[0] = corner
    corners[wallCount] = corner
  }

  return corners
}
