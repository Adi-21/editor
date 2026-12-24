import {
  detectSpacesForLevel,
  lengthUnitFor,
  parseAngle,
  parseLength,
  type RegionPack,
  resolveRegionPack,
  type SiteNode,
  useScene,
  type WallNode,
} from '@pascal-app/core'
import { useViewer } from '@pascal-app/viewer'
import { create } from 'zustand'
import { FLOORPLAN_VIEW_ROTATION_DEG } from '../components/editor/floorplan/constants'
import { getSegmentAngleReferenceAtPoint } from '../components/tools/shared/segment-angle'
import {
  getRunCentreline,
  getWallAlignmentOffset,
  type WallAlignment,
  type WallRunAnchor,
} from '../components/tools/wall/wall-alignment'
import {
  getWallDraftAngle,
  getWallDraftAngleReference,
  isWallDraftAngleAllowed,
  resolveWallDraftEnd,
} from '../components/tools/wall/wall-draft-geometry'
import {
  createWallOnCurrentLevel,
  WALL_JOIN_TOLERANCE,
  WALL_MIN_LENGTH,
  type WallPlanPoint,
  type WallRunUpdate,
} from '../components/tools/wall/wall-drafting'
import { sfxEmitter } from '../lib/sfx-bus'

export type WallThicknessPreset = 'external' | 'internal' | 'custom'

type WallDraftSettings = {
  /** External and internal take the project's region pack; custom uses `customThickness`. */
  thicknessPreset: WallThicknessPreset
  /** Metres. */
  customThickness: number
  alignment: WallAlignment
}

type WallDraftRun = {
  /** Corners of the run being drawn, in plan coordinates. Empty when not drawing. */
  points: WallPlanPoint[]
  /** The wall drawn along each side of the run: `wallIds[i]` runs from `points[i]` to `points[i + 1]`. */
  wallIds: WallNode['id'][]
  /** How far each of those walls sits from its drawn line, toward the room. */
  offsets: number[]
  pointer: WallPlanPoint | null
  freeAngle: boolean
  lengthText: string
  angleText: string
  isLengthInvalid: boolean
  isAngleInvalid: boolean
  /** Where the next corner goes; before the first corner, the snapped pointer. */
  end: WallPlanPoint | null
  /** Angle of the wall being drawn, from the wall before it (else from the horizontal). */
  angle: number | null
  /** The wall the next corner would add, on its centreline. */
  preview: { start: WallPlanPoint; end: WallPlanPoint; thickness: number } | null
}

type WallDraftState = WallDraftSettings & WallDraftRun

const IDLE: WallDraftRun = {
  points: [],
  wallIds: [],
  offsets: [],
  pointer: null,
  freeAngle: false,
  lengthText: '',
  angleText: '',
  isLengthInvalid: false,
  isAngleInvalid: false,
  end: null,
  angle: null,
  preview: null,
}

/**
 * The run of walls being drawn. The 2D plan and the 3D view both show and drive this one draft;
 * each keeping its own drew every wall twice in split view.
 */
export const useWallDraft = create<WallDraftState>(() => ({
  ...IDLE,
  thicknessPreset: 'external',
  customThickness: 0.15,
  alignment: 'centre',
}))

function samePoint(a: WallPlanPoint | null, b: WallPlanPoint | null) {
  if (!(a && b)) return a === b
  return Math.hypot(a[0] - b[0], a[1] - b[1]) <= WALL_JOIN_TOLERANCE
}

function getLevelWalls(): WallNode[] {
  const { levelId } = useViewer.getState().selection
  if (!levelId) return []
  return Object.values(useScene.getState().nodes).filter(
    (node): node is WallNode => node.type === 'wall' && node.parentId === levelId,
  )
}

function getProjectPack(): RegionPack {
  const { nodes, rootNodeIds } = useScene.getState()
  const site = rootNodeIds.map((id) => nodes[id]).find((node) => node?.type === 'site') as
    | SiteNode
    | undefined
  return resolveRegionPack(site?.region)
}

/** Thickness in metres of each preset; external and internal come from the project's region. */
export function getWallThicknessPresets(): Record<WallThicknessPreset, number> {
  const { walls } = getProjectPack()
  return {
    external: walls.external,
    internal: walls.internal,
    custom: useWallDraft.getState().customThickness,
  }
}

/** Thickness the next wall gets. */
export function getWallDraftThickness(): number {
  return getWallThicknessPresets()[useWallDraft.getState().thicknessPreset]
}

function getScreenRight(): WallPlanPoint {
  const { buildingId } = useViewer.getState().selection
  const building = buildingId ? useScene.getState().nodes[buildingId] : undefined
  const buildingRotation = building?.type === 'building' ? building.rotation[1] : 0
  const sceneRotation = (FLOORPLAN_VIEW_ROTATION_DEG * Math.PI) / 180 - buildingRotation
  return [Math.cos(sceneRotation), -Math.sin(sceneRotation)]
}

// Undo or delete can remove the wall that led to the last corner: carry on from the one before.
function dropLostCorners(
  run: Pick<WallDraftRun, 'points' | 'wallIds' | 'offsets'>,
  walls: WallNode[],
) {
  let count = run.points.length
  while (count > 1) {
    const id = run.wallIds[count - 2]
    const corner = run.points[count - 1]!
    const isKept =
      walls.some((wall) => wall.id === id) ||
      // A later wall can split this one; the corner is still there.
      (run.offsets[count - 2] === 0 &&
        walls.some((wall) => samePoint(wall.start, corner) || samePoint(wall.end, corner)))
    if (isKept) break
    count -= 1
  }
  if (count === run.points.length) return run
  return {
    points: run.points.slice(0, count),
    wallIds: run.wallIds.slice(0, count - 1),
    offsets: run.offsets.slice(0, count - 1),
  }
}

function asDrawnWall(id: string, start: WallPlanPoint, end: WallPlanPoint): WallNode {
  return {
    object: 'node',
    id: id as WallNode['id'],
    type: 'wall',
    name: 'Drawn wall',
    parentId: null,
    visible: true,
    metadata: {},
    children: [],
    start,
    end,
    frontSide: 'unknown',
    backSide: 'unknown',
  }
}

// Snapping, angles and closing all work on what was drawn. An aligned wall sits beside its drawn
// line, so the run's own walls stand in as those lines.
function getDrawnWalls(
  run: Pick<WallDraftRun, 'points' | 'wallIds' | 'offsets'>,
  walls: WallNode[],
) {
  if (run.offsets.every((offset) => offset === 0)) return walls
  const runIds = new Set<string>(run.wallIds)
  return [
    ...walls.filter((wall) => !runIds.has(wall.id)),
    ...run.wallIds.map((id, index) => asDrawnWall(id, run.points[index]!, run.points[index + 1]!)),
  ]
}

/** The level's walls as the draft sees them: the run's aligned walls along the lines drawn. */
export function getWallDraftWalls(): WallNode[] {
  return getDrawnWalls(useWallDraft.getState(), getLevelWalls())
}

function getAnchor(point: WallPlanPoint, walls: WallNode[], runIds: Set<string>) {
  const wall = walls.find(
    (candidate) => !runIds.has(candidate.id) && getSegmentAngleReferenceAtPoint(point, candidate),
  )
  return wall ? ({ start: wall.start, end: wall.end } satisfies WallRunAnchor) : null
}

/** Centreline corners of the run if it went on to `end` with a wall `offset` from its line. */
function getCorners(
  run: Pick<WallDraftRun, 'points' | 'wallIds' | 'offsets'>,
  end: WallPlanPoint,
  offset: number,
  walls: WallNode[],
) {
  const points = [...run.points, end]
  const closed = run.points.length > 2 && samePoint(end, run.points[0]!)
  const runIds = new Set<string>(run.wallIds)
  return {
    closed,
    corners: getRunCentreline({
      points,
      offsets: [...run.offsets, offset],
      closed,
      anchors: {
        start: getAnchor(points[0]!, walls, runIds),
        end: closed ? null : getAnchor(end, walls, runIds),
      },
    }),
  }
}

function update(changes: Partial<WallDraftState>) {
  const next = { ...useWallDraft.getState(), ...changes }
  const walls = getLevelWalls()
  const run = dropLostCorners(next, walls)
  const { points } = run
  const query = { points, walls: getDrawnWalls(run, walls), screenRight: getScreenRight() }

  const length = next.lengthText.trim()
    ? parseLength(next.lengthText, lengthUnitFor(useViewer.getState().unit))
    : null
  const angle = next.angleText.trim() ? parseAngle(next.angleText) : null
  const isLengthInvalid = next.lengthText.trim() !== '' && !(length && length >= WALL_MIN_LENGTH)
  const isAngleInvalid =
    next.angleText.trim() !== '' &&
    (angle === null || !isWallDraftAngleAllowed(angle, getWallDraftAngleReference(query)))

  // Half-typed text (`10'6 1/`) keeps showing the last good wall.
  const end =
    isLengthInvalid || isAngleInvalid
      ? next.end
      : resolveWallDraftEnd({
          ...query,
          pointer: next.pointer,
          freeAngle: next.freeAngle,
          length,
          angle,
        })

  const start = points[points.length - 1]
  let preview: WallDraftRun['preview'] = null
  if (start && end && !samePoint(start, end)) {
    const thickness = getWallThicknessPresets()[next.thicknessPreset]
    const { corners } = getCorners(
      run,
      end,
      getWallAlignmentOffset(next.alignment, thickness),
      walls,
    )
    preview = { start: corners[points.length - 1]!, end: corners[points.length]!, thickness }
  }

  useWallDraft.setState({
    ...next,
    ...run,
    isLengthInvalid,
    isAngleInvalid,
    end,
    angle: end && getWallDraftAngle(query, end),
    preview,
  })
}

export function moveWallDraft(pointer: WallPlanPoint, freeAngle: boolean) {
  const previousEnd = useWallDraft.getState().end
  update({ pointer, freeAngle })
  const { points, end } = useWallDraft.getState()
  if (points.length > 0 && !samePoint(previousEnd, end)) sfxEmitter.emit('sfx:grid-snap')
}

export function typeWallDraft(text: { lengthText?: string; angleText?: string }) {
  update(text)
}

/** The thickness and alignment of the walls drawn from now on; walls already drawn keep theirs. */
export function setWallDraftSettings(settings: Partial<WallDraftSettings>) {
  update(settings)
}

/** Re-read the scene after something else changed it (undo, redo). */
export function refreshWallDraft() {
  if (useWallDraft.getState().points.length > 0) update({})
}

/** Puts the next corner where the draft shows it. A wall that closes a room ends the run. */
export function commitWallDraft(): boolean {
  const state = useWallDraft.getState()
  const { points, end, isLengthInvalid, isAngleInvalid } = state
  if (!end || isLengthInvalid || isAngleInvalid) return false

  const start = points[points.length - 1]
  if (!start) {
    useWallDraft.setState({ ...IDLE, points: [end] })
    return true
  }

  const { levelId } = useViewer.getState().selection
  if (!levelId) return false
  const walls = getLevelWalls()
  const thickness = getWallDraftThickness()
  const offset = getWallAlignmentOffset(state.alignment, thickness)
  const { closed, corners } = getCorners(state, end, offset, walls)

  const runUpdates = state.wallIds.flatMap((id, index): WallRunUpdate[] => {
    const wall = walls.find((candidate) => candidate.id === id)
    const [newStart, newEnd] = [corners[index]!, corners[index + 1]!]
    if (!wall || (samePoint(wall.start, newStart) && samePoint(wall.end, newEnd))) return []
    return [{ id, start: newStart, end: newEnd }]
  })

  const countRooms = () => detectSpacesForLevel(levelId, getLevelWalls()).roomPolygons.length
  const roomsBefore = countRooms()
  const wall = createWallOnCurrentLevel(corners[points.length - 1]!, corners[points.length]!, {
    thickness,
    runUpdates,
  })
  if (!wall) return false

  if (closed || samePoint(wall.end, points[0]!) || countRooms() > roomsBefore) {
    useWallDraft.setState(IDLE)
  } else {
    useWallDraft.setState({
      ...IDLE,
      points: [...points, offset === 0 ? wall.end : end],
      wallIds: [...state.wallIds, wall.id],
      offsets: [...state.offsets, offset],
    })
  }
  return true
}

/** A click or tap on the plan or the 3D grid; the second click of a double-click ends the run. */
export function clickWallDraft(
  pointer: WallPlanPoint,
  event: { shiftKey: boolean; detail: number },
) {
  if (event.detail >= 2) {
    cancelWallDraft()
    return
  }
  moveWallDraft(pointer, event.shiftKey)
  commitWallDraft()
}

/** Ends the run, keeping the walls already drawn. Returns whether there was one. */
export function cancelWallDraft(): boolean {
  const wasDrawing = useWallDraft.getState().points.length > 0
  useWallDraft.setState(IDLE)
  return wasDrawing
}
