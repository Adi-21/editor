import { describe, expect, test } from 'bun:test'
import { getRunCentreline, getRunRoomSide, getWallAlignmentOffset } from './wall-alignment'
import type { WallPlanPoint } from './wall-drafting'

// Counter-clockwise in plan coordinates: the room is on the left of each wall.
const LEFT_TURNING: WallPlanPoint[] = [
  [0, 0],
  [4, 0],
  [4, 3],
  [0, 3],
  [0, 0],
]
const RIGHT_TURNING: WallPlanPoint[] = [...LEFT_TURNING].reverse()

describe('getWallAlignmentOffset', () => {
  test('centre, inner face and outer face', () => {
    expect(getWallAlignmentOffset('centre', 0.23)).toBe(0)
    expect(getWallAlignmentOffset('inner', 0.23)).toBe(-0.115)
    expect(getWallAlignmentOffset('outer', 0.23)).toBe(0.115)
  })
})

describe('getRunRoomSide', () => {
  test('follows the way the run turns', () => {
    expect(getRunRoomSide(LEFT_TURNING.slice(0, 3))).toBe(1)
    expect(getRunRoomSide(RIGHT_TURNING.slice(0, 3))).toBe(-1)
  })

  test('a run that has not turned yet takes the side a typed run turns to', () => {
    expect(
      getRunRoomSide([
        [0, 0],
        [4, 0],
      ]),
    ).toBe(1)
  })
})

describe('getRunCentreline', () => {
  test('centred walls stay on the line drawn', () => {
    const points = LEFT_TURNING.slice(0, 3)
    expect(getRunCentreline({ points, offsets: [0, 0], closed: false })).toBe(points)
  })

  test('inner face: a closed room keeps its drawn size inside, walls outside', () => {
    const offsets = [-0.1, -0.1, -0.1, -0.1]
    for (const points of [LEFT_TURNING, RIGHT_TURNING]) {
      const corners = getRunCentreline({ points, offsets, closed: true })
      const xs = corners.map(([x]) => x)
      const ys = corners.map(([, y]) => y)
      expect([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]).toEqual([
        -0.1, 4.1, -0.1, 3.1,
      ])
      expect(corners[0]).toEqual(corners[4]!)
    }
  })

  test('outer face: the drawn size is the outside, walls inside', () => {
    const corners = getRunCentreline({
      points: LEFT_TURNING,
      offsets: [0.115, 0.115, 0.115, 0.115],
      closed: true,
    })
    expect(corners).toEqual([
      [0.115, 0.115],
      [3.885, 0.115],
      [3.885, 2.885],
      [0.115, 2.885],
      [0.115, 0.115],
    ])
  })

  test('walls of different thickness still meet at the corner', () => {
    const corners = getRunCentreline({
      points: LEFT_TURNING.slice(0, 3),
      offsets: [0.115, 0.0575],
      closed: false,
    })
    expect(corners).toEqual([
      [0, 0.115],
      [3.9425, 0.115],
      [3.9425, 3],
    ])
  })

  test('a run end on another wall slides along that wall instead of leaving it', () => {
    // Drawn from a point on a wall that runs at 45°.
    const anchor = { start: [-2, -2] as WallPlanPoint, end: [2, 2] as WallPlanPoint }
    const [start] = getRunCentreline({
      points: [
        [0, 0],
        [4, 0],
      ],
      offsets: [0.1],
      closed: false,
      anchors: { start: anchor },
    })
    expect(start).toEqual([0.1, 0.1])
  })
})
