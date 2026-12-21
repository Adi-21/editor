import { beforeEach, describe, expect, test } from 'bun:test'
import { BuildingNode, LevelNode, useScene, type WallNode } from '@pascal-app/core'
import { useViewer } from '@pascal-app/viewer'
import {
  createWallOnCurrentLevel,
  type WallPlanPoint,
} from '../components/tools/wall/wall-drafting'
import useEditor from './use-editor'
import {
  cancelWallDraft,
  clickWallDraft,
  commitWallDraft,
  moveWallDraft,
  refreshWallDraft,
  typeWallDraft,
  useWallDraft,
} from './use-wall-draft'

const CLICK = { shiftKey: false, detail: 1 }
const DOUBLE_CLICK = { shiftKey: false, detail: 2 }

const click = (x: number, y: number) => clickWallDraft([x, y], CLICK)
const walls = () =>
  Object.values(useScene.getState().nodes).filter((n): n is WallNode => n.type === 'wall')
const corners = () => walls().map((wall): [WallPlanPoint, WallPlanPoint] => [wall.start, wall.end])
const isDrawing = () => useWallDraft.getState().points.length > 0

function typeWall(lengthText: string, angleText = '') {
  typeWallDraft({ lengthText, angleText })
  return commitWallDraft()
}

beforeEach(() => {
  const level = LevelNode.parse({ level: 0 })
  const building = BuildingNode.parse({ children: [level.id] })
  useScene.setState({
    nodes: { [building.id]: building, [level.id]: { ...level, parentId: building.id } },
    rootNodeIds: [building.id],
  })
  useViewer.setState({ unit: 'metric' })
  useViewer.getState().setSelection({ buildingId: building.id, levelId: level.id })
  useEditor.setState({ gridSnapStep: 0.5 })
  cancelWallDraft()
})

describe('drawing a run of walls', () => {
  test('each corner starts the next wall', () => {
    click(0, 0)
    click(4, 0)
    click(4, 3)
    expect(corners()).toEqual([
      [
        [0, 0],
        [4, 0],
      ],
      [
        [4, 0],
        [4, 3],
      ],
    ])
    expect(isDrawing()).toBe(true)
  })

  test('coming back to the first corner closes the room and ends the run', () => {
    click(0, 0)
    click(4, 0)
    click(4, 3)
    click(0, 3)
    expect(isDrawing()).toBe(true)
    click(0.1, 0.1)
    expect(walls()).toHaveLength(4)
    expect(isDrawing()).toBe(false)
  })

  test('a corner a rounding error away from another does not split the wall there', () => {
    click(0, 0)
    click(4, 0)
    cancelWallDraft()
    createWallOnCurrentLevel([4, 3], [4 - 4e-16, 1e-16])
    expect(walls()).toHaveLength(2)
  })

  test('a partition that splits a room ends the run', () => {
    for (const [x, y] of [
      [0, 0],
      [4, 0],
      [4, 3],
      [0, 3],
      [0, 0],
    ] as const) {
      click(x, y)
    }
    click(2, 0)
    click(2, 3)
    expect(isDrawing()).toBe(false)
    expect(walls()).toHaveLength(7)
  })

  test('a double-click ends the run without adding a wall', () => {
    click(0, 0)
    click(4, 0)
    clickWallDraft([4, 0], DOUBLE_CLICK)
    expect(walls()).toHaveLength(1)
    expect(isDrawing()).toBe(false)
  })

  test('after undoing the last wall, the run carries on from the corner before it', () => {
    click(0, 0)
    click(4, 0)
    click(4, 3)
    useScene.getState().deleteNode(walls()[1]!.id)
    refreshWallDraft()
    expect(useWallDraft.getState().points).toEqual([
      [0, 0],
      [4, 0],
    ])
  })
})

describe('typing while drawing', () => {
  test('a typed length and angle place an exact wall', () => {
    click(0, 0)
    moveWallDraft([5, 0.2], false)
    expect(typeWall('3.2004')).toBe(true)
    moveWallDraft([3.4, 2], false)
    expect(typeWall('2.5', '90')).toBe(true)
    const [first, second] = corners()
    expect(first).toEqual([
      [0, 0],
      [3.2004, 0],
    ])
    expect(second![1][0]).toBeCloseTo(3.2004, 9)
    expect(second![1][1]).toBeCloseTo(2.5, 9)
  })

  test(`feet and inches work in a ft-in project`, () => {
    useViewer.setState({ unit: 'imperial' })
    click(0, 0)
    moveWallDraft([5, 0], false)
    expect(typeWall(`12'6"`)).toBe(true)
    expect(corners()[0]![1][0]).toBeCloseTo(3.81, 9)
  })

  test('a room can be typed, sizes off the grid included', () => {
    click(0, 0)
    for (const length of ['4.1', '3.0635', '4.1', '3.0635']) {
      expect(typeWall(length)).toBe(true)
    }
    expect(walls()).toHaveLength(4)
    expect(isDrawing()).toBe(false)
  })

  test('a typed wall that stops just short of another stays at the typed length', () => {
    click(4, -2)
    click(4, 2)
    cancelWallDraft()
    click(0, 0)
    moveWallDraft([3, 0], false)
    expect(typeWall('3.8')).toBe(true)
    expect(walls()).toHaveLength(2)
    expect(corners()[1]![1]).toEqual([3.8, 0])
    moveWallDraft([3.9, 2], false)
    expect(typeWall('1')).toBe(true)
    expect(corners()[2]![0]).toEqual([3.8, 0])
  })

  test('half-typed or impossible values are flagged and place nothing', () => {
    click(0, 0)
    moveWallDraft([5, 0], false)
    expect(typeWall('abc')).toBe(false)
    expect(useWallDraft.getState().isLengthInvalid).toBe(true)
    expect(typeWall('0')).toBe(false)
    expect(typeWall('3', '400')).toBe(false)
    expect(useWallDraft.getState().isAngleInvalid).toBe(true)
    click(3, 0)
    expect(walls()).toHaveLength(0)
  })
})
