import { beforeEach, describe, expect, test } from 'bun:test'
import {
  BuildingNode,
  detectSpacesForLevel,
  LevelNode,
  SiteNode,
  useScene,
  type WallNode,
} from '@pascal-app/core'
import { useViewer } from '@pascal-app/viewer'
import {
  createWallOnCurrentLevel,
  type WallPlanPoint,
} from '../components/tools/wall/wall-drafting'
import { runUndo } from '../lib/history'
import useEditor from './use-editor'
import {
  cancelWallDraft,
  clickWallDraft,
  commitWallDraft,
  moveWallDraft,
  refreshWallDraft,
  setWallDraftSettings,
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
  useWallDraft.setState({ thicknessPreset: 'external', customThickness: 0.15, alignment: 'centre' })
  useScene.temporal.getState().clear()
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

function extents(list = walls()) {
  const xs = list.flatMap((wall) => [wall.start[0], wall.end[0]])
  const ys = list.flatMap((wall) => [wall.start[1], wall.end[1]])
  return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
}

const roomCount = () =>
  detectSpacesForLevel(useViewer.getState().selection.levelId!, walls()).roomPolygons.length

function setRegion(region: 'IN' | 'AE') {
  const { nodes, rootNodeIds } = useScene.getState()
  const site = SiteNode.parse({ type: 'site', region, children: [rootNodeIds[0]!] })
  useScene.setState({ nodes: { ...nodes, [site.id]: site }, rootNodeIds: [site.id] })
}

describe('wall thickness presets', () => {
  test("new walls take the region's external thickness", () => {
    click(0, 0)
    click(4, 0)
    expect(walls()[0]!.thickness).toBe(0.23)
  })

  test('internal and custom thicknesses, and the UAE pack', () => {
    setRegion('AE')
    setWallDraftSettings({ thicknessPreset: 'internal' })
    click(0, 0)
    click(4, 0)
    setWallDraftSettings({ thicknessPreset: 'custom', customThickness: 0.15 })
    click(4, 3)
    expect(walls().map((wall) => wall.thickness)).toEqual([0.1, 0.15])
  })

  test('the draft previews the thickness chosen', () => {
    click(0, 0)
    moveWallDraft([4, 0], false)
    expect(useWallDraft.getState().preview).toEqual({ start: [0, 0], end: [4, 0], thickness: 0.23 })
  })

  test('walls made elsewhere keep having no thickness of their own', () => {
    createWallOnCurrentLevel([0, 0], [4, 0])
    expect(walls()[0]!.thickness).toBeUndefined()
  })
})

describe('wall alignment', () => {
  test('inner face: the room keeps the size drawn, whichever way round it is drawn', () => {
    setWallDraftSettings({ alignment: 'inner' })
    for (const route of [
      [
        [4, 0],
        [4, 3],
        [0, 3],
      ],
      [
        [0, 3],
        [4, 3],
        [4, 0],
      ],
    ] as WallPlanPoint[][]) {
      for (const wall of walls()) useScene.getState().deleteNode(wall.id)
      click(0, 0)
      for (const [x, y] of route) click(x, y)
      click(0, 0)
      expect(isDrawing()).toBe(false)
      expect(walls()).toHaveLength(4)
      expect(extents()).toEqual([-0.115, 4.115, -0.115, 3.115])
      expect(roomCount()).toBe(1)
    }
  })

  test('outer face: a typed shell is the outside size, walls built inward', () => {
    setWallDraftSettings({ alignment: 'outer' })
    click(0, 0)
    for (const length of ['10', '8', '10', '8']) expect(typeWall(length)).toBe(true)
    expect(isDrawing()).toBe(false)
    const [minX, maxX, minY, maxY] = extents()
    const [short, long] = [maxX! - minX!, maxY! - minY!].sort((a, b) => a - b)
    expect(short).toBeCloseTo(8 - 0.23, 9)
    expect(long).toBeCloseTo(10 - 0.23, 9)
    expect(roomCount()).toBe(1)
  })

  test('a room of external and internal walls still closes', () => {
    setWallDraftSettings({ alignment: 'inner' })
    click(0, 0)
    click(4, 0)
    click(4, 3)
    setWallDraftSettings({ thicknessPreset: 'internal' })
    click(0, 3)
    click(0, 0)
    expect(isDrawing()).toBe(false)
    expect(walls().map((wall) => wall.thickness)).toEqual([0.23, 0.23, 0.115, 0.115])
    expect(roomCount()).toBe(1)
    // Each wall's inner face is on the line drawn.
    expect(extents()).toEqual([-0.0575, 4.115, -0.115, 3.0575])
  })

  test('the first wall moves to the room side once the run turns', () => {
    setWallDraftSettings({ alignment: 'inner' })
    click(0, 0)
    click(4, 0)
    const [before] = corners()
    click(4, -3)
    const [after] = corners()
    expect(before![0][1]).toBeCloseTo(-0.115, 9)
    expect(after![0][1]).toBeCloseTo(0.115, 9)
  })

  test('undo takes back one corner, and the run still closes', () => {
    setWallDraftSettings({ alignment: 'inner' })
    click(0, 0)
    click(4, 0)
    click(4, 3)
    click(0, 3)
    runUndo()
    expect(walls()).toHaveLength(2)
    expect(useWallDraft.getState().points).toHaveLength(3)
    click(0, 3)
    click(0, 0)
    expect(isDrawing()).toBe(false)
    expect(extents()).toEqual([-0.115, 4.115, -0.115, 3.115])
    expect(roomCount()).toBe(1)
  })

  test('a partition drawn from a wall stays joined to it', () => {
    click(0, 0)
    click(6, 0)
    cancelWallDraft()
    setWallDraftSettings({ alignment: 'inner', thicknessPreset: 'internal' })
    click(3, 0)
    click(3, 3)
    cancelWallDraft()
    const partition = walls().find((wall) => wall.end[1] > 1)!
    expect(partition.start[1]).toBe(0)
    expect(walls().some((wall) => wall !== partition && wall.end[0] === partition.start[0])).toBe(
      true,
    )
  })
})
