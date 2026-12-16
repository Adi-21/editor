'use client'

import {
  type AnyNode,
  type AnyNodeId,
  collectDimensionSnapCandidates,
  DIMENSION_SNAP_RADIUS,
  type DimensionAnchor,
  DimensionNode,
  type DimensionSnapCandidate,
  type EventSuffix,
  emitter,
  findDimensionSnap,
  type GridEvent,
  type NodeEvent,
  type PlanPoint,
  snapPointToGrid,
  useScene,
} from '@pascal-app/core'
import { triggerSFX, useEditor } from '@pascal-app/editor'
import { useViewer } from '@pascal-app/viewer'
import { Html } from '@react-three/drei'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

const GRID_STEP = 0.05
const DEFAULT_OFFSET = 0.6
const MIN_SPAN = 0.02

/**
 * Clicks land on whichever mesh the ray hits first, so the tool listens
 * for every kind's click as well as the grid's — the same fix the shelf
 * and move tools use. Without it, clicking on a wall (exactly what you
 * do when dimensioning) would never reach the tool.
 */
const CLICK_TRIGGER_KINDS = [
  'wall',
  'slab',
  'ceiling',
  'item',
  'shelf',
  'fence',
  'column',
  'door',
  'window',
  'stair',
  'stair-segment',
  'roof',
  'roof-segment',
  'zone',
] as const

type ClickEvent = GridEvent | NodeEvent<AnyNode>

type PlacedPoint = {
  point: PlanPoint
  anchor: DimensionAnchor | null
}

/**
 * Picks the side the dimension line sits on: away from the rest of the
 * plan, so a wall's dimension lands outside the building rather than
 * across the room. Mirrors `buildWallFloorplan`'s centroid trick.
 */
function offsetAwayFromPlan(start: PlanPoint, end: PlanPoint, nodes: AnyNode[]): number {
  const walls = nodes.filter(
    (node): node is AnyNode & { start: [number, number]; end: [number, number] } =>
      node.type === 'wall',
  )
  if (walls.length === 0) return DEFAULT_OFFSET

  let sumX = 0
  let sumY = 0
  for (const wall of walls) {
    sumX += (wall.start[0] + wall.end[0]) / 2
    sumY += (wall.start[1] + wall.end[1]) / 2
  }
  const centroidX = sumX / walls.length
  const centroidY = sumY / walls.length

  const dx = end[0] - start[0]
  const dy = end[1] - start[1]
  const length = Math.hypot(dx, dy)
  if (length < MIN_SPAN) return DEFAULT_OFFSET
  const normalX = -dy / length
  const normalY = dx / length
  const midX = (start[0] + end[0]) / 2
  const midY = (start[1] + end[1]) / 2

  const facingAway = (midX - centroidX) * normalX + (midY - centroidY) * normalY >= 0
  return facingAway ? DEFAULT_OFFSET : -DEFAULT_OFFSET
}

/**
 * Places dimensions. Two clicks for a span (aligned / linear), three for
 * an angle — corner first, then each leg. Endpoints snap to wall ends
 * and midpoints and to an opening's jambs and centre, which is what a
 * plan is actually dimensioned to; hold Alt to place a free point.
 *
 * It listens on the event bus rather than owning a mesh, so the same
 * tool works from the 2D plan (which bridges its pointer events onto
 * `grid:*`) and from the 3D view.
 */
const DimensionTool = () => {
  const activeLevelId = useViewer((state) => state.selection.levelId)
  const variant = useEditor((state) => state.dimensionVariant)
  // The points live in a ref as well as in state: the click handler
  // reads them to decide whether this click completes the dimension,
  // and committing from inside a state updater would create a node
  // during React's render pass.
  const placedRef = useRef<PlacedPoint[]>([])
  const [placed, setPlaced] = useState<PlacedPoint[]>([])
  const [cursor, setCursor] = useState<PlacedPoint | null>(null)
  const [snapLabel, setSnapLabel] = useState<string | null>(null)

  const reset = useCallback(() => {
    placedRef.current = []
    setPlaced([])
    setCursor(null)
    setSnapLabel(null)
  }, [])

  // Starting a new kind of dimension mid-draw would otherwise leave
  // half-placed points behind.
  useEffect(() => reset(), [reset])

  const candidates = useMemo<DimensionSnapCandidate[]>(() => {
    if (!activeLevelId) return []
    const nodes = Object.values(useScene.getState().nodes) as AnyNode[]
    return collectDimensionSnapCandidates(nodes)
    // Recomputed per tool activation; a dimension session is short and
    // the plan doesn't change under it.
  }, [activeLevelId])

  useEffect(() => {
    if (!activeLevelId) return

    const resolvePoint = (event: ClickEvent, altKey: boolean): PlacedPoint => {
      const local = (event as GridEvent).localPosition ?? event.position
      const raw: PlanPoint = [local[0], local[2]]
      const snap = altKey ? null : findDimensionSnap(raw, candidates, DIMENSION_SNAP_RADIUS)
      if (snap) return { point: snap.point, anchor: snap.anchor }
      const [x, y] = snapPointToGrid([raw[0], raw[1]], GRID_STEP)
      return { point: [x, y], anchor: null }
    }

    const onMove = (event: GridEvent) => {
      const altKey = Boolean((event.nativeEvent as unknown as MouseEvent | undefined)?.altKey)
      const local = (event as GridEvent).localPosition ?? event.position
      const snap = altKey
        ? null
        : findDimensionSnap([local[0], local[2]], candidates, DIMENSION_SNAP_RADIUS)
      setSnapLabel(snap?.label ?? null)
      setCursor(resolvePoint(event, altKey))
    }

    const commit = (points: PlacedPoint[]) => {
      const scene = useScene.getState()
      const sceneNodes = Object.values(scene.nodes) as AnyNode[]

      const node =
        variant === 'angular'
          ? DimensionNode.parse({
              variant: 'angular',
              vertex: points[0]?.point as [number, number],
              vertexAnchor: points[0]?.anchor ?? null,
              start: points[1]?.point as [number, number],
              startAnchor: points[1]?.anchor ?? null,
              end: points[2]?.point as [number, number],
              endAnchor: points[2]?.anchor ?? null,
              offset: 0.7,
              name: 'Angle',
            })
          : DimensionNode.parse({
              variant,
              start: points[0]?.point as [number, number],
              startAnchor: points[0]?.anchor ?? null,
              end: points[1]?.point as [number, number],
              endAnchor: points[1]?.anchor ?? null,
              offset: offsetAwayFromPlan(
                points[0]?.point ?? [0, 0],
                points[1]?.point ?? [0, 0],
                sceneNodes,
              ),
              name: 'Dimension',
            })

      scene.createNode(node, activeLevelId as AnyNodeId)
      useViewer.getState().setSelection({ selectedIds: [node.id] })
      triggerSFX('sfx:structure-build')
      reset()
    }

    const onClick = (event: ClickEvent) => {
      const altKey = Boolean(
        ((event as GridEvent).nativeEvent as unknown as MouseEvent | undefined)?.altKey,
      )
      const next = resolvePoint(event, altKey)
      const points = [...placedRef.current, next]
      const needed = variant === 'angular' ? 3 : 2
      const last = points[points.length - 1]
      const previous = points[points.length - 2]
      const span = previous
        ? Math.hypot(
            (last?.point[0] ?? 0) - previous.point[0],
            (last?.point[1] ?? 0) - previous.point[1],
          )
        : Number.POSITIVE_INFINITY

      // Two clicks in the same spot would make a zero-length dimension;
      // ignore the second rather than committing one.
      if (span >= MIN_SPAN) {
        if (points.length >= needed) {
          commit(points)
        } else {
          placedRef.current = points
          setPlaced(points)
        }
      }

      const native = (event as { nativeEvent?: unknown }).nativeEvent as
        | { stopPropagation?: () => void }
        | undefined
      native?.stopPropagation?.()
      ;(event as { stopPropagation?: () => void }).stopPropagation?.()
    }

    const onKeyDown = (keyEvent: KeyboardEvent) => {
      if (keyEvent.key === 'Escape') reset()
    }

    emitter.on('grid:move', onMove)
    emitter.on('grid:click', onClick)
    type ClickKey = `${(typeof CLICK_TRIGGER_KINDS)[number]}:${EventSuffix}`
    for (const kind of CLICK_TRIGGER_KINDS) {
      emitter.on(`${kind}:click` as ClickKey, onClick as never)
    }
    window.addEventListener('keydown', onKeyDown)

    return () => {
      emitter.off('grid:move', onMove)
      emitter.off('grid:click', onClick)
      for (const kind of CLICK_TRIGGER_KINDS) {
        emitter.off(`${kind}:click` as ClickKey, onClick as never)
      }
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [activeLevelId, candidates, variant, reset])

  if (!activeLevelId) return null

  const anchorPoint = cursor?.point
  const previousPoint = placed[placed.length - 1]?.point

  return (
    <group>
      {/* Points already placed. */}
      {placed.map((point) => (
        <mesh
          key={`${point.point[0]}:${point.point[1]}`}
          position={[point.point[0], 0.02, point.point[1]]}
        >
          <sphereGeometry args={[0.05, 12, 12]} />
          <meshBasicMaterial color="#f97316" depthTest={false} />
        </mesh>
      ))}

      {/* Cursor, tinted when it has caught a feature. */}
      {anchorPoint && (
        <mesh position={[anchorPoint[0], 0.02, anchorPoint[1]]}>
          <sphereGeometry args={[snapLabel ? 0.07 : 0.045, 12, 12]} />
          <meshBasicMaterial color={snapLabel ? '#22d3ee' : '#94a3b8'} depthTest={false} />
        </mesh>
      )}

      {/* What the span currently reads, next to the cursor. */}
      {anchorPoint && previousPoint && (
        <Html
          center
          position={[
            (anchorPoint[0] + previousPoint[0]) / 2,
            0.3,
            (anchorPoint[1] + previousPoint[1]) / 2,
          ]}
          style={{ pointerEvents: 'none' }}
        >
          <div className="whitespace-nowrap rounded-md bg-black/80 px-2 py-1 font-medium text-[11px] text-white">
            {snapLabel ?? 'Click to place'}
          </div>
        </Html>
      )}
    </group>
  )
}

export default DimensionTool
