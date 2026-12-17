import {
  type AnyNode,
  areaUnitFor,
  type FloorplanGeometry,
  type FloorplanPoint,
  formatArea,
  formatLength,
  type GeometryContext,
  lengthFormatFor,
  lengthUnitFor,
  polygonArea,
  roomSize,
  type UnitSystem,
  type ZoneNode,
} from '@pascal-app/core'
import {
  boxesOverlap,
  type LabelBox,
  labelLineOffsets,
  layoutZoneLabel,
  ZONE_LABEL_FONT_SIZE,
  ZONE_SIZE_FONT_SIZE,
} from './label-layout'

/**
 * Stage C floor-plan builder for zone. Zones are colored polygons —
 * fill + outline both come from `zone.color`. Selection adds an
 * accent-colored outline.
 *
 * The zone's `name` renders as a centered text label at the polygon's
 * geometric centroid. The registry layer sorts zones before every
 * other kind so the label + polygon sit *under* walls / slabs /
 * furniture in the SVG document order (= z-order).
 */
export function buildZoneFloorplan(node: ZoneNode, ctx: GeometryContext): FloorplanGeometry | null {
  const ring = node.polygon
  if (!ring || ring.length < 3) return null

  const view = ctx.viewState
  const palette = view?.palette
  const isSelected = view?.selected ?? false
  const isHighlighted = view?.highlighted ?? false
  const showSelectedChrome = isSelected || isHighlighted

  const points: FloorplanPoint[] = ring.map(([x, z]) => [x, z] as FloorplanPoint)
  const stroke = showSelectedChrome && palette ? palette.selectedStroke : node.color
  const fillOpacity = isSelected ? 0.28 : 0.16

  const children: FloorplanGeometry[] = [
    {
      kind: 'polygon',
      points,
      fill: node.color,
      fillOpacity,
      stroke,
      strokeWidth: showSelectedChrome ? 0.08 : 0.05,
      strokeOpacity: showSelectedChrome ? 0.96 : 0.72,
      strokeLinejoin: 'round',
      vectorEffect: 'non-scaling-stroke',
    },
  ]

  // Polygon editor — emitted only when the zone is the active
  // selection. Same three handle types slabs / ceilings expose:
  // edge-handle (drag whole edge), midpoint-handle (insert a vertex),
  // endpoint-handle (drag an existing vertex). Order matters for
  // hit-test layering: edges (large hit area) first, then midpoints,
  // then vertices on top.
  if (isSelected) {
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i]!
      const b = ring[(i + 1) % ring.length]!
      children.push({
        kind: 'edge-handle',
        x1: a[0],
        y1: a[1],
        x2: b[0],
        y2: b[1],
        affordance: 'move-edge',
        payload: { edgeIndex: i },
      })
    }
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i]!
      const b = ring[(i + 1) % ring.length]!
      children.push({
        kind: 'midpoint-handle',
        point: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
        affordance: 'add-vertex',
        payload: { edgeIndex: i },
      })
    }
    for (let i = 0; i < ring.length; i++) {
      const [x, z] = ring[i]!
      children.push({
        kind: 'endpoint-handle',
        point: [x, z],
        state: 'idle',
        affordance: 'move-vertex',
        payload: { vertexIndex: i },
      })
    }
  }

  // Name label — white fill inside a zone-colored stroke (`paintOrder:
  // 'stroke'` paints the stroke first so the fill reads cleanly through
  // it). Mirrors the legacy `FloorplanZoneLabel` so the look is
  // consistent. Placed by `layoutZoneLabel`: the centroid when the label
  // fits there, otherwise the nearest spot inside the room that does.
  const unitSystem = view?.unitSystem ?? 'metric'
  const label = zoneLabel(node, unitSystem, labelsToAvoid(node, ctx.siblings, unitSystem))
  if (label) {
    const offsets = labelLineOffsets(label.showSize)
    const labelStyle = {
      fill: '#ffffff',
      stroke: node.color,
      paintOrder: 'stroke' as const,
      fontFamily: 'system-ui, -apple-system, sans-serif',
      textAnchor: 'middle' as const,
      dominantBaseline: 'central' as const,
      opacity: showSelectedChrome ? 1 : 0.92,
    }
    children.push({
      kind: 'text',
      x: label.x,
      y: label.y + offsets.name,
      text: label.name,
      fontSize: ZONE_LABEL_FONT_SIZE,
      strokeWidth: ZONE_LABEL_FONT_SIZE * 0.35,
      fontWeight: 500,
      ...labelStyle,
    })
    if (label.showSize) {
      children.push({
        kind: 'text',
        x: label.x,
        y: label.y + offsets.size,
        text: label.size,
        fontSize: ZONE_SIZE_FONT_SIZE,
        strokeWidth: ZONE_SIZE_FONT_SIZE * 0.35,
        fontWeight: 400,
        ...labelStyle,
      })
    }
  }

  return { kind: 'group', children }
}

// Name on the first line; L × W and area in the display unit on the second (P1-D03).
function zoneLabel(node: ZoneNode, unitSystem: UnitSystem, avoid: LabelBox[] = []) {
  const ring = node.polygon
  const name = node.name?.trim()
  if (!name || !ring || ring.length < 3) return null
  const lengthUnit = lengthUnitFor(unitSystem)
  const { length, width } = roomSize(ring)
  const format = lengthFormatFor(unitSystem)
  const size = `${formatLength(length, lengthUnit, format)} × ${formatLength(width, lengthUnit, format)} · ${formatArea(polygonArea(ring), areaUnitFor(unitSystem))}`
  return { name, size, ...layoutZoneLabel(ring, polygonCentroid(ring), name, size, avoid) }
}

// Zones can overlap when drawn by hand. The bigger zone keeps its spot and the smaller one
// moves. ponytail: one pass, so two smaller zones can still collide with each other;
// lay out all zones of a level together if that shows up.
function labelsToAvoid(node: ZoneNode, siblings: AnyNode[], unitSystem: UnitSystem): LabelBox[] {
  const area = polygonArea(node.polygon)
  const bounds = ringBounds(node.polygon)
  const boxes: LabelBox[] = []
  for (const s of siblings) {
    if (s.type !== 'zone' || s.polygon.length < 3) continue
    // Rooms that only share a wall can't have overlapping labels; skip the layout work.
    if (!boxesOverlap(bounds, ringBounds(s.polygon))) continue
    const sArea = polygonArea(s.polygon)
    if (sArea < area || (sArea === area && s.id > node.id)) continue
    const l = zoneLabel(s, unitSystem)
    if (l) boxes.push(l.box)
  }
  return boxes
}

function ringBounds(ring: ReadonlyArray<readonly [number, number]>): LabelBox {
  const xs = ring.map(([x]) => x)
  const ys = ring.map(([, y]) => y)
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }
}

/**
 * Area-weighted centroid of a simple polygon (Shoelace formula). Falls
 * back to the bounding-box center when the signed area is degenerate
 * (collinear vertices, zero-area polygon) so the label still has a
 * sensible anchor.
 */
function polygonCentroid(ring: ReadonlyArray<readonly [number, number]>): [number, number] {
  let area = 0
  let cx = 0
  let cy = 0
  for (let i = 0; i < ring.length; i++) {
    const [x0, y0] = ring[i]!
    const [x1, y1] = ring[(i + 1) % ring.length]!
    const cross = x0 * y1 - x1 * y0
    area += cross
    cx += (x0 + x1) * cross
    cy += (y0 + y1) * cross
  }
  area *= 0.5
  if (Math.abs(area) < 1e-9) {
    // Degenerate — fall back to bbox center.
    let minX = Infinity
    let maxX = -Infinity
    let minY = Infinity
    let maxY = -Infinity
    for (const [x, y] of ring) {
      if (x < minX) minX = x
      if (x > maxX) maxX = x
      if (y < minY) minY = y
      if (y > maxY) maxY = y
    }
    return [(minX + maxX) / 2, (minY + maxY) / 2]
  }
  return [cx / (6 * area), cy / (6 * area)]
}
