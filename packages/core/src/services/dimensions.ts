import type { DimensionAnchor, DimensionNode } from '../schema/nodes/dimension'
import type { DoorNode } from '../schema/nodes/door'
import type { WallNode } from '../schema/nodes/wall'
import type { WindowNode } from '../schema/nodes/window'
import type { AnyNode } from '../schema/types'

export type PlanPoint = readonly [x: number, y: number]

/** What a dimension endpoint can be dropped onto, with the anchor to store. */
export type DimensionSnapCandidate = {
  point: PlanPoint
  anchor: DimensionAnchor
  /** Shown while snapping: "Wall end", "Door jamb". */
  label: string
}

export type ResolvedDimensionPoints = {
  start: PlanPoint
  end: PlanPoint
  vertex: PlanPoint | null
}

/** Dimension-line geometry, in the shape the 2D `dimension` primitive wants. */
export type DimensionLineGeometry = {
  /** Span the dimension line is drawn along (projected, for `linear`). */
  start: PlanPoint
  end: PlanPoint
  /** The measured features — extension lines spring from these. */
  anchorStart: PlanPoint
  anchorEnd: PlanPoint
  /** Unit normal the line offsets along, already carrying `offset`'s sign. */
  offsetNormal: PlanPoint
  offsetDistance: number
  /** Metres. */
  length: number
}

export type NodeResolver = (id: string) => AnyNode | undefined

const EPSILON = 1e-9

/**
 * How close (metres) a point must be to a feature to snap onto it. Wide
 * enough to still catch the feature after the plan has snapped the
 * pointer to its own grid, which at the default half-metre step can
 * move a click 0.25 m away from the corner it was aimed at.
 */
export const DIMENSION_SNAP_RADIUS = 0.6

type Opening = DoorNode | WindowNode

function isWall(node: AnyNode | undefined): node is WallNode {
  return node?.type === 'wall'
}

function isOpening(node: AnyNode | undefined): node is Opening {
  return node?.type === 'door' || node?.type === 'window'
}

function wallDirection(wall: WallNode): { dirX: number; dirY: number; length: number } | null {
  const dx = wall.end[0] - wall.start[0]
  const dy = wall.end[1] - wall.start[1]
  const length = Math.hypot(dx, dy)
  if (length < EPSILON) return null
  return { dirX: dx / length, dirY: dy / length, length }
}

/**
 * An opening stores `position[0]` as the distance from its wall's start
 * along the wall, so its plan features are that distance stepped out
 * along the wall direction. Mirrors `buildDoorFloorplan`.
 */
function openingFeaturePoint(
  opening: Opening,
  wall: WallNode,
  feature: DimensionAnchor['feature'],
): PlanPoint | null {
  const direction = wallDirection(wall)
  if (!direction) return null
  const { dirX, dirY } = direction
  const distance = opening.position[0]
  const centerX = wall.start[0] + dirX * distance
  const centerY = wall.start[1] + dirY * distance
  const half = opening.width / 2

  switch (feature) {
    case 'center':
      return [centerX, centerY]
    case 'jamb-start':
      return [centerX - dirX * half, centerY - dirY * half]
    case 'jamb-end':
      return [centerX + dirX * half, centerY + dirY * half]
    default:
      return null
  }
}

function wallFeaturePoint(wall: WallNode, feature: DimensionAnchor['feature']): PlanPoint | null {
  switch (feature) {
    case 'start':
      return [wall.start[0], wall.start[1]]
    case 'end':
      return [wall.end[0], wall.end[1]]
    case 'center':
      return [(wall.start[0] + wall.end[0]) / 2, (wall.start[1] + wall.end[1]) / 2]
    default:
      return null
  }
}

/**
 * Reads the live plan position an anchor points at. Returns null when the
 * anchored node is gone or no longer has that feature — callers fall back
 * to the dimension's own stored point, so deleting a wall leaves its
 * dimensions in place rather than collapsing them.
 */
export function resolveDimensionAnchorPoint(
  anchor: DimensionAnchor | null,
  resolve: NodeResolver,
): PlanPoint | null {
  if (!anchor) return null
  const node = resolve(anchor.nodeId)
  if (isWall(node)) return wallFeaturePoint(node, anchor.feature)
  if (isOpening(node)) {
    const wall = resolve(node.wallId ?? node.parentId ?? '')
    if (!isWall(wall)) return null
    return openingFeaturePoint(node, wall, anchor.feature)
  }
  return null
}

export function resolveDimensionPoints(
  node: DimensionNode,
  resolve: NodeResolver,
): ResolvedDimensionPoints {
  return {
    start: resolveDimensionAnchorPoint(node.startAnchor, resolve) ?? node.start,
    end: resolveDimensionAnchorPoint(node.endAnchor, resolve) ?? node.end,
    vertex: resolveDimensionAnchorPoint(node.vertexAnchor, resolve) ?? node.vertex,
  }
}

/** Every feature in a level a dimension endpoint can snap to. */
export function collectDimensionSnapCandidates(
  nodes: readonly AnyNode[],
): DimensionSnapCandidate[] {
  const byId = new Map<string, AnyNode>()
  for (const node of nodes) byId.set(node.id, node)

  const candidates: DimensionSnapCandidate[] = []

  for (const node of nodes) {
    if (isWall(node)) {
      candidates.push(
        {
          point: [node.start[0], node.start[1]],
          anchor: { nodeId: node.id, feature: 'start' },
          label: 'Wall end',
        },
        {
          point: [node.end[0], node.end[1]],
          anchor: { nodeId: node.id, feature: 'end' },
          label: 'Wall end',
        },
        {
          point: [(node.start[0] + node.end[0]) / 2, (node.start[1] + node.end[1]) / 2],
          anchor: { nodeId: node.id, feature: 'center' },
          label: 'Wall midpoint',
        },
      )
      continue
    }

    if (isOpening(node)) {
      const wall = byId.get(node.wallId ?? node.parentId ?? '')
      if (!isWall(wall)) continue
      const label = node.type === 'door' ? 'Door' : 'Window'
      for (const feature of ['jamb-start', 'jamb-end', 'center'] as const) {
        const point = openingFeaturePoint(node, wall, feature)
        if (!point) continue
        candidates.push({
          point,
          anchor: { nodeId: node.id, feature },
          label: feature === 'center' ? `${label} centre` : `${label} jamb`,
        })
      }
    }
  }

  return candidates
}

/** Nearest candidate within `radius`, or null to fall back to the grid. */
export function findDimensionSnap(
  point: PlanPoint,
  candidates: readonly DimensionSnapCandidate[],
  radius: number = DIMENSION_SNAP_RADIUS,
): DimensionSnapCandidate | null {
  let best: DimensionSnapCandidate | null = null
  let bestDistance = radius * radius

  for (const candidate of candidates) {
    const dx = candidate.point[0] - point[0]
    const dy = candidate.point[1] - point[1]
    const distance = dx * dx + dy * dy
    if (distance < bestDistance) {
      best = candidate
      bestDistance = distance
    }
  }

  return best
}

/** The axis a `linear` dimension projects onto when the node doesn't say. */
export function defaultLinearAxis(start: PlanPoint, end: PlanPoint): 'x' | 'y' {
  return Math.abs(end[0] - start[0]) >= Math.abs(end[1] - start[1]) ? 'x' : 'y'
}

/**
 * Turns a resolved dimension into the line the plan draws.
 *
 * `aligned` runs parallel to the span. `linear` projects the span onto
 * one axis first, so the two extension lines differ in length — which is
 * why the geometry carries the real feature points separately.
 */
export function dimensionLineGeometry(
  node: Pick<DimensionNode, 'variant' | 'axis' | 'offset'>,
  points: Pick<ResolvedDimensionPoints, 'start' | 'end'>,
): DimensionLineGeometry | null {
  const { start, end } = points
  const anchorStart: PlanPoint = [start[0], start[1]]
  const anchorEnd: PlanPoint = [end[0], end[1]]

  let spanStart: PlanPoint = anchorStart
  let spanEnd: PlanPoint = anchorEnd

  if (node.variant === 'linear') {
    const axis = node.axis ?? defaultLinearAxis(start, end)
    if (axis === 'x') {
      // Measure horizontally, along the edge nearer the offset side.
      const y = node.offset >= 0 ? Math.max(start[1], end[1]) : Math.min(start[1], end[1])
      spanStart = [start[0], y]
      spanEnd = [end[0], y]
    } else {
      const x = node.offset >= 0 ? Math.max(start[0], end[0]) : Math.min(start[0], end[0])
      spanStart = [x, start[1]]
      spanEnd = [x, end[1]]
    }
  }

  const dx = spanEnd[0] - spanStart[0]
  const dy = spanEnd[1] - spanStart[1]
  const length = Math.hypot(dx, dy)
  if (length < EPSILON) return null

  // Left-hand normal of the span; the offset's sign picks the side.
  const sign = node.offset >= 0 ? 1 : -1
  const offsetNormal: PlanPoint = [(-dy / length) * sign, (dx / length) * sign]

  return {
    start: spanStart,
    end: spanEnd,
    anchorStart,
    anchorEnd,
    offsetNormal,
    offsetDistance: Math.abs(node.offset),
    length,
  }
}

export type AngularDimensionGeometry = {
  vertex: PlanPoint
  radius: number
  startAngle: number
  endAngle: number
  /** Signed sweep, radians. Always the angle ≤ π between the two legs. */
  sweep: number
  /** Where the reading sits — just outside the arc's midpoint. */
  labelPoint: PlanPoint
  /** Arc as an SVG path, ready for a `path` primitive. */
  path: string
  /** Leg ends, so the plan can draw the two extension lines. */
  legStart: PlanPoint
  legEnd: PlanPoint
}

/**
 * The arc between two legs meeting at `vertex`. Always reports the
 * smaller of the two angles — the one a reader means by "the angle
 * between these walls".
 */
export function angularDimensionGeometry(
  vertex: PlanPoint,
  start: PlanPoint,
  end: PlanPoint,
  radius: number,
): AngularDimensionGeometry | null {
  const startAngle = Math.atan2(start[1] - vertex[1], start[0] - vertex[0])
  const endAngle = Math.atan2(end[1] - vertex[1], end[0] - vertex[0])
  const startLength = Math.hypot(start[0] - vertex[0], start[1] - vertex[1])
  const endLength = Math.hypot(end[0] - vertex[0], end[1] - vertex[1])
  if (startLength < EPSILON || endLength < EPSILON) return null

  let sweep = endAngle - startAngle
  while (sweep <= -Math.PI) sweep += Math.PI * 2
  while (sweep > Math.PI) sweep -= Math.PI * 2
  if (Math.abs(sweep) < EPSILON) return null

  const safeRadius = Math.max(0.05, Math.min(radius, startLength, endLength))
  const arcStart: PlanPoint = [
    vertex[0] + Math.cos(startAngle) * safeRadius,
    vertex[1] + Math.sin(startAngle) * safeRadius,
  ]
  const arcEnd: PlanPoint = [
    vertex[0] + Math.cos(startAngle + sweep) * safeRadius,
    vertex[1] + Math.sin(startAngle + sweep) * safeRadius,
  ]
  const midAngle = startAngle + sweep / 2
  const labelRadius = safeRadius + 0.22

  // Sweep is never more than π here, so the large-arc flag is always 0.
  const sweepFlag = sweep > 0 ? 1 : 0
  const path = [
    `M ${arcStart[0]} ${arcStart[1]}`,
    `A ${safeRadius} ${safeRadius} 0 0 ${sweepFlag} ${arcEnd[0]} ${arcEnd[1]}`,
  ].join(' ')

  return {
    vertex,
    radius: safeRadius,
    startAngle,
    endAngle,
    sweep,
    labelPoint: [
      vertex[0] + Math.cos(midAngle) * labelRadius,
      vertex[1] + Math.sin(midAngle) * labelRadius,
    ],
    path,
    legStart: arcStart,
    legEnd: arcEnd,
  }
}

/**
 * What the dimension reads: metres for a span, degrees for an angle.
 * Formatting is the units module's job (G2) — this only measures.
 */
export function measureDimension(
  node: Pick<DimensionNode, 'variant' | 'axis' | 'offset'>,
  points: ResolvedDimensionPoints,
): { kind: 'length'; meters: number } | { kind: 'angle'; degrees: number } | null {
  if (node.variant === 'angular') {
    if (!points.vertex) return null
    const geometry = angularDimensionGeometry(points.vertex, points.start, points.end, 1)
    if (!geometry) return null
    return { kind: 'angle', degrees: Math.abs((geometry.sweep * 180) / Math.PI) }
  }

  const geometry = dimensionLineGeometry(node, points)
  if (!geometry) return null
  return { kind: 'length', meters: geometry.length }
}
