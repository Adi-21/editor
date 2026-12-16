import {
  type AnyNode,
  type AnyNodeId,
  collectDimensionSnapCandidates,
  type DimensionNode,
  dimensionLineGeometry,
  type FloorplanAffordance,
  findDimensionSnap,
  resolveDimensionPoints,
  snapPointToGrid,
  useScene,
} from '@pascal-app/core'

const GRID_STEP = 0.05

type EndpointPayload = {
  dimensionId: string
  endpoint: 'start' | 'end' | 'vertex'
}

/**
 * Drag an endpoint. Dropping it on a wall end, wall midpoint or an
 * opening's jamb re-anchors the dimension there, so the measurement
 * keeps following that feature afterwards; dropping it anywhere else
 * clears the anchor and leaves a plain point.
 */
export const dimensionMoveEndpointAffordance: FloorplanAffordance<DimensionNode> = {
  start({ node, payload, nodes }) {
    const endpoint = (payload as EndpointPayload)?.endpoint ?? 'start'
    const candidates = collectDimensionSnapCandidates(
      Object.values(nodes).filter((other): other is AnyNode => other.id !== node.id),
    )

    return {
      affectedIds: [node.id as AnyNodeId],
      apply({ planPoint, modifiers }) {
        const snap = modifiers.altKey ? null : findDimensionSnap(planPoint, candidates)
        const point = snap?.point ?? snapPointToGrid([planPoint[0], planPoint[1]], GRID_STEP)
        const anchor = snap?.anchor ?? null

        const patch =
          endpoint === 'vertex'
            ? { vertex: [point[0], point[1]] as [number, number], vertexAnchor: anchor }
            : endpoint === 'start'
              ? { start: [point[0], point[1]] as [number, number], startAnchor: anchor }
              : { end: [point[0], point[1]] as [number, number], endAnchor: anchor }

        useScene.getState().updateNode(node.id as AnyNodeId, patch as Partial<AnyNode>)
      },
      canCommit() {
        const current = useScene.getState().nodes[node.id as AnyNodeId] as DimensionNode | undefined
        if (!current) return false
        const points = resolveDimensionPoints(
          current,
          (id) => useScene.getState().nodes[id as AnyNodeId],
        )
        if (current.variant === 'angular') {
          return Boolean(points.vertex)
        }
        return Math.hypot(points.end[0] - points.start[0], points.end[1] - points.start[1]) >= 0.01
      },
    }
  },
}

/**
 * Drag the dimension line itself: how far off the span it sits, and
 * which side. The sign of the projection onto the span's normal is the
 * side, so dragging across the span flips it.
 */
export const dimensionMoveOffsetAffordance: FloorplanAffordance<DimensionNode> = {
  start({ node }) {
    return {
      affectedIds: [node.id as AnyNodeId],
      apply({ planPoint }) {
        const scene = useScene.getState()
        const current = scene.nodes[node.id as AnyNodeId] as DimensionNode | undefined
        if (!current) return
        const points = resolveDimensionPoints(current, (id) => scene.nodes[id as AnyNodeId])

        if (current.variant === 'angular') {
          const vertex = points.vertex
          if (!vertex) return
          const radius = Math.hypot(planPoint[0] - vertex[0], planPoint[1] - vertex[1])
          scene.updateNode(
            node.id as AnyNodeId,
            { offset: Math.max(0.05, radius) } as Partial<AnyNode>,
          )
          return
        }

        // Measure against the unoffset span, so the drag reads as
        // "where is the line relative to what it measures".
        const line = dimensionLineGeometry({ ...current, offset: 1 }, points)
        if (!line) return
        const midX = (line.start[0] + line.end[0]) / 2
        const midY = (line.start[1] + line.end[1]) / 2
        const offset =
          (planPoint[0] - midX) * line.offsetNormal[0] +
          (planPoint[1] - midY) * line.offsetNormal[1]

        scene.updateNode(node.id as AnyNodeId, { offset } as Partial<AnyNode>)
      },
      canCommit() {
        return true
      },
    }
  },
}
