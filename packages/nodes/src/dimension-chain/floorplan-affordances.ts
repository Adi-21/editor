import {
  type AnyNode,
  type AnyNodeId,
  buildDimensionChain,
  type DimensionChainNode,
  type FloorplanAffordance,
  planBoundsFromWalls,
  useScene,
} from '@pascal-app/core'

/** The chain can be pulled in this close to the building, and no closer. */
const MIN_OFFSET = 0.2

/**
 * Drag the innermost band to set how far the whole stack sits from the
 * plan. Only the distance moves — which side the chain is on is the
 * node's `side`, changed in the inspector, because a chain that could
 * be dragged around the building would be re-deriving its segments
 * mid-gesture.
 */
export const chainMoveOffsetAffordance: FloorplanAffordance<DimensionChainNode> = {
  start({ node, nodes }) {
    const walls = Object.values(nodes).filter(
      (candidate): candidate is AnyNode => candidate.type === 'wall',
    )
    const bounds = planBoundsFromWalls(walls as never)

    return {
      affectedIds: [node.id as AnyNodeId],
      apply({ planPoint }) {
        if (!bounds) return
        const scene = useScene.getState()
        const current = scene.nodes[node.id as AnyNodeId] as DimensionChainNode | undefined
        if (!current) return

        const layout = buildDimensionChain(current, walls)
        if (!layout) return

        // Distance from the plan's edge, measured along the side's own
        // outward direction, so dragging back past the building clamps
        // instead of flipping the chain inside out.
        const offset =
          layout.axis === 'x'
            ? (planPoint[1] - layout.baseCoordinate) * layout.outward[1]
            : (planPoint[0] - layout.baseCoordinate) * layout.outward[0]

        scene.updateNode(
          node.id as AnyNodeId,
          { offset: Math.max(MIN_OFFSET, offset) } as Partial<AnyNode>,
        )
      },
      canCommit() {
        return true
      },
    }
  },
}
