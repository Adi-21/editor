import { describe, expect, test } from 'bun:test'
import { DimensionNode } from '../schema/nodes/dimension'
import { DoorNode } from '../schema/nodes/door'
import { WallNode } from '../schema/nodes/wall'
import type { AnyNode } from '../schema/types'
import {
  angularDimensionGeometry,
  collectDimensionSnapCandidates,
  defaultLinearAxis,
  dimensionLineGeometry,
  findDimensionSnap,
  measureDimension,
  resolveDimensionAnchorPoint,
  resolveDimensionPoints,
} from './dimensions'

/** A 4m wall running east along y = 0. */
function makeWall(overrides: Partial<WallNode> = {}): WallNode {
  return WallNode.parse({ start: [0, 0], end: [4, 0], ...overrides })
}

function resolverFor(nodes: AnyNode[]) {
  const byId = new Map<string, AnyNode>(nodes.map((node) => [node.id as string, node]))
  return (id: string) => byId.get(id)
}

describe('anchors', () => {
  test('follow a wall endpoint rather than the stored point', () => {
    const wall = makeWall()
    const dimension = DimensionNode.parse({
      start: [99, 99],
      end: [0, 0],
      startAnchor: { nodeId: wall.id, feature: 'end' },
    })

    const points = resolveDimensionPoints(dimension, resolverFor([wall]))
    expect(points.start).toEqual([4, 0])

    const moved = { ...wall, end: [6, 0] as [number, number] }
    expect(resolveDimensionPoints(dimension, resolverFor([moved])).start).toEqual([6, 0])
  })

  test('fall back to the stored point when the anchored node is gone', () => {
    const dimension = DimensionNode.parse({
      start: [1, 2],
      end: [3, 4],
      startAnchor: { nodeId: 'wall_deleted', feature: 'start' },
    })
    expect(resolveDimensionPoints(dimension, resolverFor([])).start).toEqual([1, 2])
  })

  test('read an opening off its host wall', () => {
    const wall = makeWall()
    // 0.9m-wide door centred 1m along the wall.
    const door = DoorNode.parse({ position: [1, 0, 0], width: 0.9, parentId: wall.id })
    const resolve = resolverFor([wall, door])

    expect(resolveDimensionAnchorPoint({ nodeId: door.id, feature: 'center' }, resolve)).toEqual([
      1, 0,
    ])
    expect(
      resolveDimensionAnchorPoint({ nodeId: door.id, feature: 'jamb-start' }, resolve),
    ).toEqual([0.55, 0])
    expect(resolveDimensionAnchorPoint({ nodeId: door.id, feature: 'jamb-end' }, resolve)).toEqual([
      1.45, 0,
    ])
  })

  test('an opening whose wall is missing resolves to nothing', () => {
    const door = DoorNode.parse({ position: [1, 0, 0], width: 0.9, parentId: 'wall_gone' })
    expect(
      resolveDimensionAnchorPoint({ nodeId: door.id, feature: 'center' }, resolverFor([door])),
    ).toBeNull()
  })
})

describe('snapping', () => {
  test('offers wall ends, wall midpoints, and both jambs of an opening', () => {
    const wall = makeWall()
    const door = DoorNode.parse({ position: [2, 0, 0], width: 1, parentId: wall.id })
    const candidates = collectDimensionSnapCandidates([wall, door])

    expect(candidates.map((candidate) => candidate.point)).toEqual([
      [0, 0],
      [4, 0],
      [2, 0],
      [1.5, 0],
      [2.5, 0],
      [2, 0],
    ])
    expect(candidates.filter((c) => c.label === 'Door jamb')).toHaveLength(2)
  })

  test('takes the nearest feature inside the radius and nothing outside it', () => {
    const wall = makeWall()
    const candidates = collectDimensionSnapCandidates([wall])

    const hit = findDimensionSnap([3.95, 0.05], candidates)
    expect(hit?.anchor.feature).toBe('end')

    expect(findDimensionSnap([2, 3], candidates)).toBeNull()
  })
})

describe('dimension lines', () => {
  test('aligned runs parallel to the span, offset to the chosen side', () => {
    const geometry = dimensionLineGeometry(
      { variant: 'aligned', axis: null, offset: 0.5 },
      { start: [0, 0], end: [3, 4] },
    )
    expect(geometry?.length).toBeCloseTo(5)
    expect(geometry?.offsetDistance).toBe(0.5)
    // Left-hand normal of (3,4)/5.
    expect(geometry?.offsetNormal[0]).toBeCloseTo(-0.8)
    expect(geometry?.offsetNormal[1]).toBeCloseTo(0.6)
  })

  test('a negative offset flips the side, not the length', () => {
    const positive = dimensionLineGeometry(
      { variant: 'aligned', axis: null, offset: 0.5 },
      { start: [0, 0], end: [2, 0] },
    )
    const negative = dimensionLineGeometry(
      { variant: 'aligned', axis: null, offset: -0.5 },
      { start: [0, 0], end: [2, 0] },
    )
    expect(negative?.length).toBeCloseTo(positive?.length ?? 0)
    expect(negative?.offsetNormal[1]).toBeCloseTo(-(positive?.offsetNormal[1] ?? 0))
  })

  test('linear measures the axis span and keeps the real feature points', () => {
    const geometry = dimensionLineGeometry(
      { variant: 'linear', axis: 'x', offset: 0.5 },
      { start: [0, 0], end: [3, 4] },
    )
    expect(geometry?.length).toBeCloseTo(3)
    expect(geometry?.start).toEqual([0, 4])
    expect(geometry?.end).toEqual([3, 4])
    // Extension lines still spring from where the user actually clicked.
    expect(geometry?.anchorStart).toEqual([0, 0])
    expect(geometry?.anchorEnd).toEqual([3, 4])
  })

  test('linear with no axis picks the longer one', () => {
    expect(defaultLinearAxis([0, 0], [3, 1])).toBe('x')
    expect(defaultLinearAxis([0, 0], [1, 3])).toBe('y')

    const geometry = dimensionLineGeometry(
      { variant: 'linear', axis: null, offset: 0.5 },
      { start: [0, 0], end: [1, 3] },
    )
    expect(geometry?.length).toBeCloseTo(3)
  })

  test('a zero-length span has no geometry', () => {
    expect(
      dimensionLineGeometry(
        { variant: 'aligned', axis: null, offset: 0.5 },
        {
          start: [1, 1],
          end: [1, 1],
        },
      ),
    ).toBeNull()
  })
})

describe('angular dimensions', () => {
  test('reads the smaller angle between the two legs', () => {
    const geometry = angularDimensionGeometry([0, 0], [1, 0], [0, 1], 0.5)
    expect(Math.abs(geometry?.sweep ?? 0)).toBeCloseTo(Math.PI / 2)
    expect(geometry?.path.startsWith('M ')).toBe(true)
  })

  test('never reports the reflex angle', () => {
    // Legs 270° apart the long way round are 90° apart the short way.
    const geometry = angularDimensionGeometry([0, 0], [1, 0], [0, -1], 0.5)
    expect(Math.abs(geometry?.sweep ?? 0)).toBeCloseTo(Math.PI / 2)
  })

  test('clamps the arc radius to the shorter leg', () => {
    const geometry = angularDimensionGeometry([0, 0], [0.3, 0], [0, 2], 1.5)
    expect(geometry?.radius).toBeCloseTo(0.3)
  })

  test('collapsed legs have no arc', () => {
    expect(angularDimensionGeometry([0, 0], [0, 0], [0, 1], 0.5)).toBeNull()
    expect(angularDimensionGeometry([0, 0], [1, 0], [2, 0], 0.5)).toBeNull()
  })
})

describe('measureDimension', () => {
  test('returns metres for a span and degrees for an angle', () => {
    const length = measureDimension(
      { variant: 'aligned', axis: null, offset: 0.5 },
      { start: [0, 0], end: [3, 4], vertex: null },
    )
    expect(length).toEqual({ kind: 'length', meters: 5 })

    const angle = measureDimension(
      { variant: 'angular', axis: null, offset: 0.5 },
      { start: [1, 0], end: [0, 1], vertex: [0, 0] },
    )
    expect(angle?.kind).toBe('angle')
    expect(angle && 'degrees' in angle ? angle.degrees : 0).toBeCloseTo(90)
  })

  test('an angular dimension with no vertex measures nothing', () => {
    expect(
      measureDimension(
        { variant: 'angular', axis: null, offset: 0.5 },
        {
          start: [1, 0],
          end: [0, 1],
          vertex: null,
        },
      ),
    ).toBeNull()
  })
})
