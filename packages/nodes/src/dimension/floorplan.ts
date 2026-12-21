import {
  angularDimensionGeometry,
  type DimensionNode,
  dimensionLineGeometry,
  type FloorplanGeometry,
  type FloorplanPoint,
  formatLength,
  type GeometryContext,
  lengthFormatFor,
  lengthUnitFor,
  measureDimension,
  resolveDimensionPoints,
} from '@pascal-app/core'

/** Plan-unit radius of the grab handles shown on a selected dimension. */
const HANDLE_HIT_PX = 18

/**
 * How the reading is written. Lengths go through the units module so a
 * dimension reads in the project's units (G2); angles are degrees
 * everywhere, which is what plans use regardless of region.
 */
function dimensionText(
  node: DimensionNode,
  ctx: GeometryContext,
  points: Parameters<typeof measureDimension>[1],
): string | null {
  if (node.textOverride) return node.textOverride
  const measured = measureDimension(node, points)
  if (!measured) return null
  if (measured.kind === 'angle') {
    return `${measured.degrees.toFixed(measured.degrees < 10 ? 1 : 0)}°`
  }
  const units = ctx.viewState?.unitSystem ?? 'metric'
  return formatLength(measured.meters, lengthUnitFor(units), lengthFormatFor(units))
}

/**
 * Dimensions are annotation nodes: 2D only, by design (G1). They carry
 * no `def.geometry`, so the 3D view ignores them entirely.
 */
export function buildDimensionFloorplan(
  node: DimensionNode,
  ctx: GeometryContext,
): FloorplanGeometry | null {
  const points = resolveDimensionPoints(node, (id) => ctx.resolve(id as never))
  const view = ctx.viewState
  const palette = view?.palette
  const isSelected = (view?.selected ?? false) || (view?.highlighted ?? false)
  const stroke = isSelected ? (palette?.selectedStroke ?? '#f97316') : palette?.measurementStroke
  const text = dimensionText(node, ctx, points)
  if (!text) return null

  const children: FloorplanGeometry[] = []

  if (node.variant === 'angular') {
    const vertex = points.vertex
    if (!vertex) return null
    const arc = angularDimensionGeometry(vertex, points.start, points.end, Math.abs(node.offset))
    if (!arc) return null

    // The two legs, dashed, from the corner out past the arc.
    for (const leg of [points.start, points.end]) {
      children.push({
        kind: 'line',
        x1: vertex[0],
        y1: vertex[1],
        x2: leg[0],
        y2: leg[1],
        stroke,
        strokeWidth: 1.35,
        strokeDasharray: '0.08 0.12',
        strokeOpacity: 0.95,
        strokeLinecap: 'round',
        vectorEffect: 'non-scaling-stroke',
      })
    }

    children.push({
      kind: 'path',
      d: arc.path,
      fill: 'none',
      stroke,
      strokeWidth: 1.35,
      strokeLinecap: 'round',
      vectorEffect: 'non-scaling-stroke',
    })

    children.push({
      kind: 'dimension-label',
      cx: arc.labelPoint[0],
      cy: arc.labelPoint[1],
      text,
      angle: 0,
    })
  } else {
    const line = dimensionLineGeometry(node, points)
    if (!line) return null

    children.push({
      kind: 'dimension',
      start: line.start,
      end: line.end,
      offsetNormal: line.offsetNormal,
      offsetDistance: line.offsetDistance,
      extensionOvershoot: 0.12,
      text,
      ...(node.variant === 'linear'
        ? { extendFrom: [line.anchorStart, line.anchorEnd] as const }
        : {}),
      ...(stroke ? { stroke } : {}),
    })
  }

  // A grabbable line along the dimension so it can be selected without
  // pixel-hunting the thin stroke.
  const hitStart = points.start
  const hitEnd = node.variant === 'angular' ? (points.vertex ?? points.end) : points.end
  children.push({
    kind: 'hit-line',
    x1: hitStart[0],
    y1: hitStart[1],
    x2: hitEnd[0],
    y2: hitEnd[1],
    strokeWidthPx: HANDLE_HIT_PX,
    cursor: 'pointer',
  })

  if (isSelected) {
    children.push({
      kind: 'endpoint-handle',
      point: points.start as FloorplanPoint,
      state: 'idle',
      affordance: 'move-dimension-endpoint',
      payload: { dimensionId: node.id, endpoint: 'start' as const },
    })
    children.push({
      kind: 'endpoint-handle',
      point: points.end as FloorplanPoint,
      state: 'idle',
      affordance: 'move-dimension-endpoint',
      payload: { dimensionId: node.id, endpoint: 'end' as const },
    })

    if (node.variant === 'angular') {
      if (points.vertex) {
        children.push({
          kind: 'endpoint-handle',
          point: points.vertex as FloorplanPoint,
          state: 'idle',
          variant: 'curve',
          affordance: 'move-dimension-endpoint',
          payload: { dimensionId: node.id, endpoint: 'vertex' as const },
        })
      }
    } else {
      // Teal handle on the dimension line itself — drag to set how far
      // the line sits off the measured span, and which side it's on.
      const line = dimensionLineGeometry(node, points)
      if (line) {
        const midX = (line.start[0] + line.end[0]) / 2 + line.offsetNormal[0] * line.offsetDistance
        const midY = (line.start[1] + line.end[1]) / 2 + line.offsetNormal[1] * line.offsetDistance
        children.push({
          kind: 'endpoint-handle',
          point: [midX, midY],
          state: 'idle',
          variant: 'curve',
          affordance: 'move-dimension-offset',
          payload: { dimensionId: node.id },
        })
      }
    }
  }

  return { kind: 'group', children }
}
