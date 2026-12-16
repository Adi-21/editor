import { describe, expect, test } from 'bun:test'
import {
  type AnyNode,
  type AnyNodeId,
  DimensionNode,
  DoorNode,
  type FloorplanGeometry,
  type GeometryContext,
  WallNode,
} from '@pascal-app/core'
import { buildDimensionFloorplan } from './floorplan'

function contextFor(nodes: AnyNode[], overrides: Partial<GeometryContext> = {}): GeometryContext {
  const byId = new Map<string, AnyNode>(nodes.map((node) => [node.id as string, node]))
  return {
    resolve: ((id: AnyNodeId) => byId.get(id as string)) as GeometryContext['resolve'],
    children: [],
    siblings: [],
    parent: null,
    ...overrides,
  } as GeometryContext
}

/** Flattens the builder's group so tests can look for one primitive kind. */
function flatten(geometry: FloorplanGeometry | null): FloorplanGeometry[] {
  if (!geometry) return []
  if (geometry.kind === 'group') return geometry.children.flatMap(flatten)
  return [geometry]
}

function kindsOf(geometry: FloorplanGeometry | null): string[] {
  return flatten(geometry).map((part) => part.kind)
}

describe('buildDimensionFloorplan', () => {
  test('an aligned dimension draws one dimension line reading its length', () => {
    const node = DimensionNode.parse({ start: [0, 0], end: [3, 0], offset: 0.6 })
    const parts = flatten(buildDimensionFloorplan(node, contextFor([node])))
    const dimension = parts.find((part) => part.kind === 'dimension')

    expect(dimension).toBeDefined()
    expect(dimension && 'text' in dimension ? dimension.text : '').toBe('3m')
    // No projection, so the extension lines spring from the endpoints.
    expect(
      dimension && 'extendFrom' in dimension ? dimension.extendFrom : undefined,
    ).toBeUndefined()
  })

  test('a linear dimension measures its axis and keeps the real feature points', () => {
    const node = DimensionNode.parse({
      variant: 'linear',
      axis: 'x',
      start: [0, 0],
      end: [3, 4],
      offset: 0.6,
    })
    const parts = flatten(buildDimensionFloorplan(node, contextFor([node])))
    const dimension = parts.find((part) => part.kind === 'dimension')

    expect(dimension && 'text' in dimension ? dimension.text : '').toBe('3m')
    expect(dimension && 'extendFrom' in dimension ? dimension.extendFrom : undefined).toEqual([
      [0, 0],
      [3, 4],
    ])
  })

  test('an angular dimension draws an arc, two legs and a reading in degrees', () => {
    const node = DimensionNode.parse({
      variant: 'angular',
      vertex: [0, 0],
      start: [2, 0],
      end: [0, 2],
      offset: 0.7,
    })
    const geometry = buildDimensionFloorplan(node, contextFor([node]))
    const parts = flatten(geometry)

    expect(parts.filter((part) => part.kind === 'line')).toHaveLength(2)
    expect(parts.filter((part) => part.kind === 'path')).toHaveLength(1)
    const label = parts.find((part) => part.kind === 'dimension-label')
    expect(label && 'text' in label ? label.text : '').toBe('90°')
  })

  test('the text override replaces the measurement', () => {
    const node = DimensionNode.parse({ start: [0, 0], end: [3, 0], textOverride: 'VARIES' })
    const parts = flatten(buildDimensionFloorplan(node, contextFor([node])))
    const dimension = parts.find((part) => part.kind === 'dimension')
    expect(dimension && 'text' in dimension ? dimension.text : '').toBe('VARIES')
  })

  test('an anchored endpoint reads the wall, so moving the wall moves the reading', () => {
    const wall = WallNode.parse({ start: [0, 0], end: [4, 0] })
    const node = DimensionNode.parse({
      start: [0, 0],
      startAnchor: { nodeId: wall.id, feature: 'start' },
      end: [4, 0],
      endAnchor: { nodeId: wall.id, feature: 'end' },
    })

    const before = flatten(buildDimensionFloorplan(node, contextFor([wall, node]))).find(
      (part) => part.kind === 'dimension',
    )
    expect(before && 'text' in before ? before.text : '').toBe('4m')

    const longer = { ...wall, end: [6, 0] as [number, number] }
    const after = flatten(buildDimensionFloorplan(node, contextFor([longer, node]))).find(
      (part) => part.kind === 'dimension',
    )
    // The stored points never changed — only the wall did.
    expect(after && 'text' in after ? after.text : '').toBe('6m')
  })

  test('a dimension between a door’s jambs reads the opening width', () => {
    const wall = WallNode.parse({ start: [0, 0], end: [4, 0] })
    const door = DoorNode.parse({ position: [2, 0, 0], width: 0.9, parentId: wall.id })
    const node = DimensionNode.parse({
      start: [0, 0],
      startAnchor: { nodeId: door.id, feature: 'jamb-start' },
      end: [0, 0],
      endAnchor: { nodeId: door.id, feature: 'jamb-end' },
    })

    const dimension = flatten(buildDimensionFloorplan(node, contextFor([wall, door, node]))).find(
      (part) => part.kind === 'dimension',
    )
    expect(dimension && 'text' in dimension ? dimension.text : '').toBe('0.9m')
  })

  test('selection adds the endpoint and offset handles', () => {
    const node = DimensionNode.parse({ start: [0, 0], end: [3, 0] })
    const plain = kindsOf(buildDimensionFloorplan(node, contextFor([node])))
    expect(plain).not.toContain('endpoint-handle')

    const selected = kindsOf(
      buildDimensionFloorplan(
        node,
        contextFor([node], {
          viewState: {
            selected: true,
            highlighted: false,
            hovered: false,
            moving: false,
            palette: { selectedStroke: '#f97316', measurementStroke: '#64748b' },
            unitSystem: 'metric',
          },
        } as Partial<GeometryContext>),
      ),
    )
    // Two endpoints plus the offset handle.
    expect(selected.filter((kind) => kind === 'endpoint-handle')).toHaveLength(3)
  })

  test('a dimension is always grabbable, selected or not', () => {
    const node = DimensionNode.parse({ start: [0, 0], end: [3, 0] })
    expect(kindsOf(buildDimensionFloorplan(node, contextFor([node])))).toContain('hit-line')
  })

  test('a collapsed span draws nothing rather than a zero-length line', () => {
    const node = DimensionNode.parse({ start: [1, 1], end: [1, 1] })
    expect(buildDimensionFloorplan(node, contextFor([node]))).toBeNull()
  })

  test('an angular dimension with no vertex draws nothing', () => {
    const node = DimensionNode.parse({ variant: 'angular', start: [1, 0], end: [0, 1] })
    expect(buildDimensionFloorplan(node, contextFor([node]))).toBeNull()
  })
})
