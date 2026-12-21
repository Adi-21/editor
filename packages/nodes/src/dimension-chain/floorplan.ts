import {
  type AnyNode,
  type AnyNodeId,
  buildDimensionChain,
  type DimensionChainBandLayout,
  type DimensionChainNode,
  type FloorplanGeometry,
  type FloorplanPoint,
  formatLength,
  type GeometryContext,
  lengthFormatFor,
  lengthUnitFor,
  type UnitSystem,
} from '@pascal-app/core'

/** Plan-unit radius of the grab handle on a selected chain. */
const HANDLE_HIT_PX = 16

/** How far the extension lines run past the dimension line. */
const EXTENSION_OVERSHOOT = 0.1

/**
 * Everything on the chain's own level. A chain measures the plan around
 * it, and `ctx.siblings` only carries nodes of the same kind, so the
 * walls have to come off the parent level.
 */
function levelNodes(ctx: GeometryContext): AnyNode[] {
  const parent = ctx.parent
  if (!parent || !('children' in parent) || !Array.isArray(parent.children)) return []

  const nodes: AnyNode[] = []
  for (const childId of parent.children as AnyNodeId[]) {
    const child = ctx.resolve(childId)
    if (!child) continue
    nodes.push(child as AnyNode)
    // Openings hang off their wall, not off the level, so a chain that
    // only read the level's own children would never see a door.
    if ('children' in child && Array.isArray((child as { children?: unknown }).children)) {
      for (const grandchildId of (child as { children: AnyNodeId[] }).children) {
        const grandchild = ctx.resolve(grandchildId)
        if (grandchild) nodes.push(grandchild as AnyNode)
      }
    }
  }
  return nodes
}

function bandGeometry(
  band: DimensionChainBandLayout,
  outward: FloorplanPoint,
  unitSystem: UnitSystem,
  stroke: string | undefined,
): FloorplanGeometry[] {
  const parts: FloorplanGeometry[] = []

  for (const segment of band.segments) {
    parts.push({
      kind: 'dimension',
      start: segment.start as FloorplanPoint,
      end: segment.end as FloorplanPoint,
      offsetNormal: outward,
      offsetDistance: band.distance,
      extensionOvershoot: EXTENSION_OVERSHOOT,
      text: formatLength(segment.length, lengthUnitFor(unitSystem), lengthFormatFor(unitSystem)),
      ...(stroke ? { stroke } : {}),
    })
  }

  return parts
}

/**
 * A chain is derived, not stored: every render re-reads the walls and
 * openings, so a new door grows the openings band a segment and moving
 * a wall moves the whole run. Annotation only — no `def.geometry`, so
 * 3D never sees it (G1).
 */
export function buildDimensionChainFloorplan(
  node: DimensionChainNode,
  ctx: GeometryContext,
): FloorplanGeometry | null {
  const layout = buildDimensionChain(node, levelNodes(ctx))
  if (!layout) return null

  const view = ctx.viewState
  const palette = view?.palette
  const isSelected = (view?.selected ?? false) || (view?.highlighted ?? false)
  const stroke = isSelected ? (palette?.selectedStroke ?? '#f97316') : palette?.measurementStroke
  const unitSystem = view?.unitSystem ?? 'metric'
  const outward = layout.outward as FloorplanPoint

  const children: FloorplanGeometry[] = []

  for (const band of layout.bands) {
    children.push(...bandGeometry(band, outward, unitSystem, stroke))
  }

  const first = layout.bands[0]
  const last = layout.bands[layout.bands.length - 1]
  if (!first || !last) return null

  // One grabbable line along the outermost band: the chain is a single
  // annotation, so it selects as one however many segments it drew.
  const extentStart = first.segments[0]?.start
  const extentEnd = last.segments[last.segments.length - 1]?.end
  if (extentStart && extentEnd) {
    children.push({
      kind: 'hit-line',
      x1: extentStart[0] + outward[0] * last.distance,
      y1: extentStart[1] + outward[1] * last.distance,
      x2: extentEnd[0] + outward[0] * last.distance,
      y2: extentEnd[1] + outward[1] * last.distance,
      strokeWidthPx: HANDLE_HIT_PX,
      cursor: 'pointer',
    })
  }

  if (isSelected && extentStart && extentEnd) {
    // Teal handle on the innermost band — drag it to push the whole
    // stack further from the building or pull it closer.
    const midX = (extentStart[0] + extentEnd[0]) / 2 + outward[0] * first.distance
    const midY = (extentStart[1] + extentEnd[1]) / 2 + outward[1] * first.distance
    children.push({
      kind: 'endpoint-handle',
      point: [midX, midY],
      state: 'idle',
      variant: 'curve',
      affordance: 'move-chain-offset',
      payload: { chainId: node.id },
    })
  }

  return { kind: 'group', children }
}
