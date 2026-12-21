import {
  detectSpacesForLevel,
  lengthUnitFor,
  parseAngle,
  parseLength,
  useScene,
  type WallNode,
} from '@pascal-app/core'
import { useViewer } from '@pascal-app/viewer'
import { create } from 'zustand'
import { FLOORPLAN_VIEW_ROTATION_DEG } from '../components/editor/floorplan/constants'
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
} from '../components/tools/wall/wall-drafting'
import { sfxEmitter } from '../lib/sfx-bus'

type WallDraftState = {
  /** Corners of the run being drawn, in plan coordinates. Empty when not drawing. */
  points: WallPlanPoint[]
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
}

const IDLE: WallDraftState = {
  points: [],
  pointer: null,
  freeAngle: false,
  lengthText: '',
  angleText: '',
  isLengthInvalid: false,
  isAngleInvalid: false,
  end: null,
  angle: null,
}

/**
 * The run of walls being drawn. The 2D plan and the 3D view both show and drive this one draft;
 * each keeping its own drew every wall twice in split view.
 */
export const useWallDraft = create<WallDraftState>(() => IDLE)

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

function getScreenRight(): WallPlanPoint {
  const { buildingId } = useViewer.getState().selection
  const building = buildingId ? useScene.getState().nodes[buildingId] : undefined
  const buildingRotation = building?.type === 'building' ? building.rotation[1] : 0
  const sceneRotation = (FLOORPLAN_VIEW_ROTATION_DEG * Math.PI) / 180 - buildingRotation
  return [Math.cos(sceneRotation), -Math.sin(sceneRotation)]
}

// Undo or delete can remove the wall that led to the last corner: carry on from the one before.
function dropLostCorners(points: WallPlanPoint[], walls: WallNode[]) {
  let count = points.length
  while (count > 1) {
    const corner = points[count - 1]!
    if (walls.some((wall) => samePoint(wall.start, corner) || samePoint(wall.end, corner))) break
    count -= 1
  }
  return count === points.length ? points : points.slice(0, count)
}

function update(changes: Partial<WallDraftState>) {
  const next = { ...useWallDraft.getState(), ...changes }
  const walls = getLevelWalls()
  const points = dropLostCorners(next.points, walls)
  const query = { points, walls, screenRight: getScreenRight() }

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

  useWallDraft.setState({
    ...next,
    points,
    isLengthInvalid,
    isAngleInvalid,
    end,
    angle: end && getWallDraftAngle(query, end),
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

/** Re-read the scene after something else changed it (undo, redo). */
export function refreshWallDraft() {
  if (useWallDraft.getState().points.length > 0) update({})
}

/** Puts the next corner where the draft shows it. A wall that closes a room ends the run. */
export function commitWallDraft(): boolean {
  const { points, end, isLengthInvalid, isAngleInvalid } = useWallDraft.getState()
  if (!end || isLengthInvalid || isAngleInvalid) return false

  const start = points[points.length - 1]
  if (!start) {
    useWallDraft.setState({ points: [end] })
    return true
  }

  const { levelId } = useViewer.getState().selection
  if (!levelId) return false
  const countRooms = () => detectSpacesForLevel(levelId, getLevelWalls()).roomPolygons.length
  const roomsBefore = countRooms()
  const wall = createWallOnCurrentLevel(start, end)
  if (!wall) return false

  if (samePoint(wall.end, points[0]!) || countRooms() > roomsBefore) {
    useWallDraft.setState(IDLE)
  } else {
    useWallDraft.setState({ ...IDLE, points: [...points, wall.end] })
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
