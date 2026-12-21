import { describe, expect, test } from 'bun:test'
import { DimensionChainNode } from '../schema/nodes/dimension-chain'
import { DoorNode } from '../schema/nodes/door'
import { WallNode } from '../schema/nodes/wall'
import type { AnyNode } from '../schema/types'
import {
  buildDimensionChain,
  chainAxis,
  nearestChainSide,
  planBoundsFromWalls,
} from './dimension-chains'

/**
 * A 6 × 4 room with a wall dividing it at x = 2, so the south side reads
 * 2 m then 4 m room to room, and 6 m overall.
 *
 *   (0,4) ─────────────── (6,4)
 *     │        │            │
 *     │   x=2 ─┤            │
 *   (0,0) ─────────────── (6,0)
 */
function dividedRoom(): WallNode[] {
  return [
    WallNode.parse({ start: [0, 0], end: [6, 0] }), // south
    WallNode.parse({ start: [6, 0], end: [6, 4] }), // east
    WallNode.parse({ start: [6, 4], end: [0, 4] }), // north
    WallNode.parse({ start: [0, 4], end: [0, 0] }), // west
    WallNode.parse({ start: [2, 0], end: [2, 4] }), // the divider
  ]
}

function chain(overrides: Partial<DimensionChainNode> = {}) {
  return DimensionChainNode.parse({ side: 'south', ...overrides })
}

function lengths(segments: readonly { length: number }[]): number[] {
  return segments.map((segment) => Number(segment.length.toFixed(3)))
}

describe('plan bounds', () => {
  test('cover every wall endpoint', () => {
    expect(planBoundsFromWalls(dividedRoom())).toEqual({ minX: 0, maxX: 6, minY: 0, maxY: 4 })
  })

  test('are null with no walls, which is what makes a chain impossible', () => {
    expect(planBoundsFromWalls([])).toBeNull()
  })
})

describe('axis', () => {
  test('north and south read along x, east and west along y', () => {
    expect(chainAxis('north')).toBe('x')
    expect(chainAxis('south')).toBe('x')
    expect(chainAxis('east')).toBe('y')
    expect(chainAxis('west')).toBe('y')
  })
})

describe('bands', () => {
  test('the overall band is the plan end to end', () => {
    const layout = buildDimensionChain(
      chain({ showOpenings: false, showRooms: false }),
      dividedRoom(),
    )
    expect(layout?.bands).toHaveLength(1)
    expect(lengths(layout?.bands[0]?.segments ?? [])).toEqual([6])
  })

  test('the rooms band breaks at the walls crossing the side', () => {
    const layout = buildDimensionChain(
      chain({ showOpenings: false, showOverall: false }),
      dividedRoom(),
    )
    expect(lengths(layout?.bands[0]?.segments ?? [])).toEqual([2, 4])
  })

  test('the rooms band is dropped when nothing divides the plan', () => {
    const undivided = dividedRoom().slice(0, 4)
    const layout = buildDimensionChain(
      chain({ showOpenings: false, showOverall: false }),
      undivided,
    )
    // Not an empty band at an offset — no band at all.
    expect(layout).toBeNull()
  })

  test('the openings band runs wall end, jamb, jamb, wall end', () => {
    const walls = dividedRoom()
    const south = walls[0] as WallNode
    const door = DoorNode.parse({ position: [2, 0, 0], width: 1, parentId: south.id })
    const layout = buildDimensionChain(chain({ showRooms: false, showOverall: false }), [
      ...walls,
      door,
    ] as AnyNode[])
    // 0 → 1.5 (jamb), 1.5 → 2.5 (the door), 2.5 → 6 (jamb to wall end).
    expect(lengths(layout?.bands[0]?.segments ?? [])).toEqual([1.5, 1, 3.5])
  })

  test('an opening on the far side of the plan is not in this side’s band', () => {
    const walls = dividedRoom()
    const north = walls[2] as WallNode
    const door = DoorNode.parse({ position: [3, 0, 0], width: 1, parentId: north.id })
    const layout = buildDimensionChain(
      chain({ side: 'south', showRooms: false, showOverall: false }),
      [...walls, door] as AnyNode[],
    )
    expect(layout).toBeNull()
  })

  test('bands stack outwards: openings, then rooms, then overall', () => {
    const walls = dividedRoom()
    const south = walls[0] as WallNode
    const door = DoorNode.parse({ position: [2, 0, 0], width: 1, parentId: south.id })
    const layout = buildDimensionChain(chain({ offset: 1, bandGap: 0.7 }), [
      ...walls,
      door,
    ] as AnyNode[])

    expect(layout?.bands.map((band) => band.band)).toEqual(['openings', 'rooms', 'overall'])
    expect(layout?.bands.map((band) => band.distance)).toEqual([1, 1.7, 2.4])
  })

  test('a hidden band leaves no gap in the stack', () => {
    const layout = buildDimensionChain(
      chain({ showOpenings: false, offset: 1, bandGap: 0.7 }),
      dividedRoom(),
    )
    expect(layout?.bands.map((band) => band.band)).toEqual(['rooms', 'overall'])
    expect(layout?.bands.map((band) => band.distance)).toEqual([1, 1.7])
  })
})

describe('sides', () => {
  test('every segment sits on the side’s own edge of the plan', () => {
    const north = buildDimensionChain(chain({ side: 'north' }), dividedRoom())
    expect(north?.baseCoordinate).toBe(4)
    expect(north?.outward).toEqual([0, 1])
    expect(north?.bands.every((band) => band.segments.every((s) => s.start[1] === 4))).toBe(true)

    const west = buildDimensionChain(chain({ side: 'west' }), dividedRoom())
    expect(west?.baseCoordinate).toBe(0)
    expect(west?.outward).toEqual([-1, 0])
    expect(west?.bands.every((band) => band.segments.every((s) => s.start[0] === 0))).toBe(true)
  })

  test('the east side reads along y', () => {
    const layout = buildDimensionChain(
      chain({ side: 'east', showOpenings: false, showRooms: false }),
      dividedRoom(),
    )
    expect(layout?.axis).toBe('y')
    expect(lengths(layout?.bands[0]?.segments ?? [])).toEqual([4])
  })
})

describe('nearestChainSide', () => {
  const bounds = { minX: 0, maxX: 6, minY: 0, maxY: 4 }

  test('picks the side a point sits outside of', () => {
    expect(nearestChainSide([3, -2], bounds)).toBe('south')
    expect(nearestChainSide([3, 7], bounds)).toBe('north')
    expect(nearestChainSide([9, 2], bounds)).toBe('east')
    expect(nearestChainSide([-3, 2], bounds)).toBe('west')
  })

  test('a point past one axis belongs to that axis, not the nearer edge', () => {
    // Nearer the north edge in raw distance, but it is out past the east
    // wall, which is where a reader would expect the chain.
    expect(nearestChainSide([8, 3.9], bounds)).toBe('east')
  })

  test('inside the plan it falls back to the nearest edge', () => {
    expect(nearestChainSide([3, 0.5], bounds)).toBe('south')
  })
})

describe('nothing to measure', () => {
  test('no walls, no chain', () => {
    expect(buildDimensionChain(chain(), [])).toBeNull()
  })

  test('a plan with no extent on the axis, no chain', () => {
    const degenerate = [WallNode.parse({ start: [1, 1], end: [1, 1] })]
    expect(buildDimensionChain(chain(), degenerate)).toBeNull()
  })

  test('every band hidden, no chain', () => {
    const layout = buildDimensionChain(
      chain({ showOpenings: false, showRooms: false, showOverall: false }),
      dividedRoom(),
    )
    expect(layout).toBeNull()
  })
})
