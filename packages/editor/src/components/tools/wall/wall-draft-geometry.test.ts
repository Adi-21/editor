import { beforeEach, describe, expect, test } from 'bun:test'
import { WallNode } from '@pascal-app/core'
import useEditor from '../../../store/use-editor'
import {
  getWallDraftAngle,
  getWallDraftAngleReference,
  isWallDraftAngleAllowed,
  resolveWallDraftEnd,
  type WallDraftQuery,
} from './wall-draft-geometry'
import { snapPointTo45Degrees, type WallPlanPoint } from './wall-drafting'

const DEG = Math.PI / 180

const wall = (start: WallPlanPoint, end: WallPlanPoint) => WallNode.parse({ start, end })

function query(overrides: Partial<WallDraftQuery>): WallDraftQuery {
  return {
    points: [[0, 0]],
    pointer: null,
    freeAngle: false,
    length: null,
    angle: null,
    walls: [],
    screenRight: [1, 0],
    ...overrides,
  }
}

function expectPoint(actual: WallPlanPoint | null, expected: WallPlanPoint) {
  expect(actual).not.toBeNull()
  expect(actual![0]).toBeCloseTo(expected[0], 9)
  expect(actual![1]).toBeCloseTo(expected[1], 9)
}

beforeEach(() => {
  useEditor.setState({ gridSnapStep: 0.5 })
})

describe('angle snap', () => {
  test('stays square when the start is off the grid', () => {
    expectPoint(snapPointTo45Degrees([3.2004, 0], [3.4, 2.6]), [3.2004, 2.5])
  })

  test('is unchanged for a start on the grid', () => {
    expect(snapPointTo45Degrees([1, 1], [3.1, 1.2])).toEqual([3, 1])
    expect(snapPointTo45Degrees([0, 0], [2.1, 1.9])).toEqual([2, 2])
  })
})

describe('resolveWallDraftEnd', () => {
  test('a typed length is exact, in the direction of the pointer', () => {
    expectPoint(resolveWallDraftEnd(query({ pointer: [5, 0.4], length: 3.2004 })), [3.2004, 0])
    expectPoint(resolveWallDraftEnd(query({ pointer: [-0.2, -4], length: 3.2004 })), [0, -3.2004])
  })

  test('a typed length is not pulled to a wall that is close by', () => {
    const near = wall([3.4, -2], [3.4, 2])
    expectPoint(
      resolveWallDraftEnd(query({ pointer: [3, 0], length: 3.2, walls: [near] })),
      [3.2, 0],
    )
  })

  test('a typed length with no pointer goes right, then turns a right angle each time', () => {
    expectPoint(resolveWallDraftEnd(query({ length: 3 })), [3, 0])
    const points: WallPlanPoint[] = [
      [0, 0],
      [3, 0],
    ]
    expectPoint(resolveWallDraftEnd(query({ points, length: 2 })), [3, 2])
    expectPoint(resolveWallDraftEnd(query({ points: [...points, [3, 2]], length: 3 })), [0, 2])
    expectPoint(resolveWallDraftEnd(query({ points: [...points, [3, -2]], length: 3 })), [0, -2])
  })

  test('a typed angle is measured from the last wall, on the side of the pointer', () => {
    const points: WallPlanPoint[] = [
      [0, 0],
      [4, 0],
    ]
    const down = resolveWallDraftEnd(
      query({ points, pointer: [4.5, 3], length: 3, angle: 90 * DEG }),
    )
    const up = resolveWallDraftEnd(
      query({ points, pointer: [4.5, -3], length: 3, angle: 90 * DEG }),
    )
    expectPoint(down, [4, 3])
    expectPoint(up, [4, -3])
    const sharp = resolveWallDraftEnd(
      query({ points, pointer: [2, 3], length: 2, angle: 60 * DEG }),
    )
    expectPoint(sharp, [3, Math.sqrt(3)])
  })

  test('a typed angle alone takes its length from the pointer, in grid steps', () => {
    expectPoint(resolveWallDraftEnd(query({ pointer: [2.1, -2], angle: 90 * DEG })), [0, -2])
  })

  test('a first wall in the open is measured from the horizontal', () => {
    const end = resolveWallDraftEnd(query({ pointer: [1, -1], length: 2, angle: 30 * DEG }))
    expectPoint(end, [Math.sqrt(3), -1])
    const turned = resolveWallDraftEnd(
      query({ screenRight: [0, -1], pointer: [0, -3], length: 2, angle: 0 }),
    )
    expectPoint(turned, [0, -2])
  })

  test('a rectangle can be typed without the pointer, and closes on its first corner', () => {
    const points: WallPlanPoint[] = [[0, 0]]
    const walls: WallNode[] = []
    const sides: Array<[number, number]> = [
      [4.1, 0],
      [3.0635, 90],
      [4.1, 90],
      [3.0635, 90],
    ]
    for (const [length, degrees] of sides) {
      const end = resolveWallDraftEnd(query({ points, walls, length, angle: degrees * DEG }))!
      walls.push(wall(points[points.length - 1]!, end))
      points.push(end)
    }
    expectPoint(points[2]!, [4.1, 3.0635])
    expect(points[4]).toBe(points[0]!)
  })

  test('lines up with the first corner when the run has left the grid', () => {
    const points: WallPlanPoint[] = [
      [0, 0],
      [3.2, 0],
      [3.2, 2.5],
    ]
    expectPoint(resolveWallDraftEnd(query({ points, pointer: [0.12, 2.6] })), [0, 2.5])
    expectPoint(resolveWallDraftEnd(query({ points, pointer: [1.1, 2.6] })), [1.2, 2.5])
  })
})

describe('typed angle limits', () => {
  test('rejects folding back along the wall it starts from', () => {
    const run = getWallDraftAngleReference({
      points: [
        [0, 0],
        [4, 0],
      ],
      walls: [],
      screenRight: [1, 0],
    })
    expect(isWallDraftAngleAllowed(0, run)).toBe(false)
    expect(isWallDraftAngleAllowed(Math.PI, run)).toBe(true)
    expect(isWallDraftAngleAllowed(270 * DEG, run)).toBe(false)
  })

  test('from the middle of a wall, both ways along it are rejected', () => {
    const across = getWallDraftAngleReference({
      points: [[2, 0]],
      walls: [wall([0, 0], [4, 0])],
      screenRight: [1, 0],
    })
    expect(isWallDraftAngleAllowed(Math.PI, across)).toBe(false)
    expect(isWallDraftAngleAllowed(90 * DEG, across)).toBe(true)
  })

  test('in the open, 0° is allowed', () => {
    const open = getWallDraftAngleReference({ points: [[0, 0]], walls: [], screenRight: [1, 0] })
    expect(isWallDraftAngleAllowed(0, open)).toBe(true)
  })
})

test('the shown angle is the one you would type', () => {
  const points: WallPlanPoint[] = [
    [0, 0],
    [4, 0],
  ]
  expect(getWallDraftAngle({ points, walls: [], screenRight: [1, 0] }, [4, 3])).toBeCloseTo(
    90 * DEG,
    9,
  )
  expect(getWallDraftAngle({ points, walls: [], screenRight: [1, 0] }, [6, 0])).toBeCloseTo(
    Math.PI,
    9,
  )
})
