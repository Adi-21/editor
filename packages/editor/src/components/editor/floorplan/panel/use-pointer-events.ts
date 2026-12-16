'use client'

import { type AnyNodeId, emitter, isCurvedWall, sceneRegistry, useScene } from '@pascal-app/core'
import {
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useMemo,
  useRef,
} from 'react'
import { sfxEmitter } from '../../../../lib/sfx-bus'
import { snapFenceDraftPoint } from '../../../tools/fence/fence-drafting'
import { snapWallDraftPoint, type WallPlanPoint } from '../../../tools/wall/wall-drafting'
import { getSnappedFloorplanPoint, pointsEqual, snapPolygonDraftPoint } from '../geometry'
import { findClosestWallPoint } from '../walls'
import type { UseFloorplanClientPointResult } from './use-client-point'
import type { UseFloorplanPanelInteractionsResult } from './use-panel-interactions'
import type { UseFloorplanPanelStateResult } from './use-panel-state'
import type { UseFloorplanSelectionAndDraftsResult } from './use-selection-and-drafts'
import type { UseFloorplanToolStateResult } from './use-tool-state'
import type { UseFloorplanViewportResult } from './use-viewport'

type UseFloorplanPointerEventsInput = Pick<
  UseFloorplanPanelStateResult,
  | 'panStateRef'
  | 'guideInteractionRef'
  | 'wallEndpointDragRef'
  | 'levelId'
  | 'movingNode'
  | 'buildingPosition'
  | 'buildingRotationY'
  | 'walls'
  | 'fences'
  | 'draftStart'
  | 'setDraftEnd'
  | 'fenceDraftStart'
  | 'setFenceDraftEnd'
  | 'roofDraftStart'
  | 'setRoofDraftEnd'
  | 'ceilingDraftPoints'
  | 'siteVertexDragState'
  | 'referenceScaleDraft'
  | 'setReferenceScaleDraft'
  | 'setCursorPoint'
  | 'elevatorResizeDragState'
  | 'shiftPressed'
  | 'setIsPanning'
  | 'surfaceSize'
  | 'viewport'
> &
  Pick<
    UseFloorplanToolStateResult,
    | 'isWallBuildActive'
    | 'isCeilingBuildActive'
    | 'isPolygonBuildActive'
    | 'isOpeningPlacementActive'
    | 'isFenceBuildActive'
    | 'isRoofBuildActive'
    | 'isFloorplanGridInteractionActive'
    | 'isRegistryOnlyToolBuildActive'
    | 'floorplanOpeningLocalY'
    | 'isMarqueeSelectionToolActive'
  > &
  Pick<UseFloorplanSelectionAndDraftsResult, 'activePolygonDraftPoints'> &
  Pick<UseFloorplanViewportResult, 'fittedViewport' | 'viewBox'> &
  Pick<UseFloorplanClientPointResult, 'getPlanPointFromClientPoint'> &
  Pick<UseFloorplanPanelInteractionsResult, 'updateViewport'>

export function useFloorplanPointerEvents({
  panStateRef,
  guideInteractionRef,
  wallEndpointDragRef,
  levelId,
  movingNode,
  buildingPosition,
  buildingRotationY,
  walls,
  fences,
  draftStart,
  setDraftEnd,
  fenceDraftStart,
  setFenceDraftEnd,
  roofDraftStart,
  setRoofDraftEnd,
  ceilingDraftPoints,
  siteVertexDragState,
  referenceScaleDraft,
  setReferenceScaleDraft,
  setCursorPoint,
  elevatorResizeDragState,
  shiftPressed,
  setIsPanning,
  surfaceSize,
  viewport,
  isWallBuildActive,
  isCeilingBuildActive,
  isPolygonBuildActive,
  isOpeningPlacementActive,
  isFenceBuildActive,
  isRoofBuildActive,
  isFloorplanGridInteractionActive,
  isRegistryOnlyToolBuildActive,
  floorplanOpeningLocalY,
  isMarqueeSelectionToolActive,
  activePolygonDraftPoints,
  fittedViewport,
  viewBox,
  getPlanPointFromClientPoint,
  updateViewport,
}: UseFloorplanPointerEventsInput) {
  const handlePointerDown = useCallback(
    (event: ReactPointerEvent<SVGSVGElement>) => {
      if (event.button !== 2) {
        return
      }

      event.preventDefault()
      event.stopPropagation()

      panStateRef.current = {
        pointerId: event.pointerId,
        clientX: event.clientX,
        clientY: event.clientY,
      }
      setIsPanning(true)

      event.currentTarget.setPointerCapture(event.pointerId)
    },
    [panStateRef, setIsPanning],
  )

  const endPanning = useCallback(
    (event?: ReactPointerEvent<SVGSVGElement>) => {
      if (event && panStateRef.current && event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId)
      }

      panStateRef.current = null
      setIsPanning(false)
    },
    [panStateRef, setIsPanning],
  )

  const hoveredWallIdRef = useRef<string | null>(null)
  const floorplanGridLocalY = useMemo(() => {
    if (movingNode?.type === 'item' || movingNode?.type === 'spawn') {
      return movingNode.position[1]
    }

    if (levelId) {
      return sceneRegistry.nodes.get(levelId as AnyNodeId)?.position.y ?? 0
    }

    return 0
  }, [levelId, movingNode])
  const floorplanGridWorldY = buildingPosition[1] + floorplanGridLocalY
  const emitFloorplanWallLeave = useCallback((wallId: string | null) => {
    if (!wallId) {
      return
    }

    const wallNode = useScene.getState().nodes[wallId as AnyNodeId]
    if (!wallNode || wallNode.type !== 'wall') {
      return
    }

    emitter.emit('wall:leave', {
      node: wallNode,
      position: [0, 0, 0],
      localPosition: [0, 0, 0],
      stopPropagation: () => {},
    } as any)
  }, [])
  const emitFloorplanGridEvent = useCallback(
    (
      eventType: 'move' | 'click' | 'double-click',
      planPoint: WallPlanPoint,
      nativeEvent: ReactMouseEvent<SVGSVGElement> | ReactPointerEvent<SVGSVGElement>,
    ) => {
      const snappedPoint = getSnappedFloorplanPoint(planPoint)
      const cos = Math.cos(buildingRotationY)
      const sin = Math.sin(buildingRotationY)
      const worldX = buildingPosition[0] + snappedPoint[0] * cos + snappedPoint[1] * sin
      const worldZ = buildingPosition[2] - snappedPoint[0] * sin + snappedPoint[1] * cos

      emitter.emit(`grid:${eventType}` as any, {
        nativeEvent: nativeEvent.nativeEvent as any,
        position: [worldX, floorplanGridWorldY, worldZ],
        localPosition: [snappedPoint[0], floorplanGridLocalY, snappedPoint[1]],
      })

      return snappedPoint
    },
    [buildingPosition, buildingRotationY, floorplanGridLocalY, floorplanGridWorldY],
  )

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<SVGSVGElement>) => {
      if (panStateRef.current?.pointerId === event.pointerId) {
        const deltaX = event.clientX - panStateRef.current.clientX
        const deltaY = event.clientY - panStateRef.current.clientY
        const worldPerPixelX = viewBox.width / surfaceSize.width
        const worldPerPixelY = viewBox.height / surfaceSize.height

        updateViewport({
          centerX: (viewport ?? fittedViewport).centerX - deltaX * worldPerPixelX,
          centerY: (viewport ?? fittedViewport).centerY - deltaY * worldPerPixelY,
          width: (viewport ?? fittedViewport).width,
        })

        panStateRef.current = {
          pointerId: event.pointerId,
          clientX: event.clientX,
          clientY: event.clientY,
        }
        setCursorPoint(null)
        return
      }

      if (guideInteractionRef.current?.pointerId === event.pointerId) {
        return
      }

      if (elevatorResizeDragState?.pointerId === event.pointerId) {
        return
      }

      if (wallEndpointDragRef.current?.pointerId === event.pointerId) {
        return
      }

      if (siteVertexDragState?.pointerId === event.pointerId) {
        return
      }

      const planPoint = getPlanPointFromClientPoint(event.clientX, event.clientY)
      if (!planPoint) {
        return
      }

      if (referenceScaleDraft) {
        emitFloorplanGridEvent('move', planPoint, event)

        setCursorPoint((previousPoint) =>
          previousPoint && pointsEqual(previousPoint, planPoint) ? previousPoint : planPoint,
        )
        setReferenceScaleDraft((currentDraft) =>
          currentDraft
            ? {
                ...currentDraft,
                cursor: planPoint,
              }
            : currentDraft,
        )
        return
      }

      if (isCeilingBuildActive) {
        emitFloorplanGridEvent('move', planPoint, event)

        const snappedPoint = snapPolygonDraftPoint({
          point: planPoint,
          start: ceilingDraftPoints[ceilingDraftPoints.length - 1],
          angleSnap: ceilingDraftPoints.length > 0 && !shiftPressed,
        })

        setCursorPoint((previousPoint) =>
          previousPoint && pointsEqual(previousPoint, snappedPoint) ? previousPoint : snappedPoint,
        )
        return
      }

      if (isRoofBuildActive) {
        const snappedPoint = getSnappedFloorplanPoint(planPoint)
        emitFloorplanGridEvent('move', snappedPoint, event)
        setCursorPoint((previousPoint) =>
          previousPoint && pointsEqual(previousPoint, snappedPoint) ? previousPoint : snappedPoint,
        )

        if (roofDraftStart) {
          setRoofDraftEnd((previousPoint) =>
            previousPoint && pointsEqual(previousPoint, snappedPoint)
              ? previousPoint
              : snappedPoint,
          )
        }
        return
      }

      if (isFenceBuildActive) {
        emitFloorplanGridEvent('move', planPoint, event)

        const snappedPoint = snapFenceDraftPoint({
          point: planPoint,
          walls,
          fences,
          start: fenceDraftStart ?? undefined,
          angleSnap: Boolean(fenceDraftStart) && !shiftPressed,
        })

        setCursorPoint((previousPoint) =>
          previousPoint && pointsEqual(previousPoint, snappedPoint) ? previousPoint : snappedPoint,
        )

        if (fenceDraftStart) {
          setFenceDraftEnd((previousEnd) =>
            previousEnd && pointsEqual(previousEnd, snappedPoint) ? previousEnd : snappedPoint,
          )
        }
        return
      }

      // Slab / zone polygon build — local draft state + grid emit, same
      // reordering rationale as `handleBackgroundPlacementClick`: must
      // run BEFORE the `isFloorplanGridInteractionActive` catch-all so
      // the local polygon-draft state actually updates as the cursor
      // moves (the catch-all would otherwise swallow the move event).
      if (isPolygonBuildActive) {
        const snappedPoint = snapPolygonDraftPoint({
          point: planPoint,
          start: activePolygonDraftPoints[activePolygonDraftPoints.length - 1],
          angleSnap: activePolygonDraftPoints.length > 0 && !shiftPressed,
        })

        // Emit `grid:move` so the registry-driven slab tool also tracks
        // the cursor (its 3D preview needs it).
        emitFloorplanGridEvent('move', snappedPoint, event)

        setCursorPoint((previousPoint) => {
          const hasChanged = !(previousPoint && pointsEqual(previousPoint, snappedPoint))
          if (hasChanged && activePolygonDraftPoints.length > 0) {
            sfxEmitter.emit('sfx:grid-snap')
          }
          return snappedPoint
        })
        return
      }

      // Wall build also needs to run before the catch-all — see the
      // wall branch in `handleBackgroundPlacementClick` for the same
      // restructuring. The wall branch lives further below in this
      // handler (`if (!isWallBuildActive) ... setDraftEnd(...)`); the
      // grid emit is inlined there.
      if (!isWallBuildActive && isFloorplanGridInteractionActive) {
        const snappedPoint = emitFloorplanGridEvent('move', planPoint, event)
        setCursorPoint((previousPoint) =>
          previousPoint && pointsEqual(previousPoint, snappedPoint) ? previousPoint : snappedPoint,
        )
        return
      }

      if (isOpeningPlacementActive) {
        const closest = findClosestWallPoint(planPoint, walls, {
          canUseWall: (wall) => !isCurvedWall(wall),
        })
        if (closest) {
          const dx = closest.wall.end[0] - closest.wall.start[0]
          const dz = closest.wall.end[1] - closest.wall.start[1]
          const length = Math.sqrt(dx * dx + dz * dz)
          const distance = closest.t * length

          const wallEvent = {
            node: closest.wall,
            point: { x: closest.point[0], y: 0, z: closest.point[1] },
            localPosition: [distance, floorplanOpeningLocalY, 0] as [number, number, number],
            normal: closest.normal,
            stopPropagation: () => {},
          }

          if (hoveredWallIdRef.current !== closest.wall.id) {
            if (hoveredWallIdRef.current) {
              emitFloorplanWallLeave(hoveredWallIdRef.current)
            }
            hoveredWallIdRef.current = closest.wall.id
            emitter.emit('wall:enter', wallEvent as any)
          } else {
            emitter.emit('wall:move', wallEvent as any)
          }
        } else if (hoveredWallIdRef.current) {
          emitFloorplanWallLeave(hoveredWallIdRef.current)
          hoveredWallIdRef.current = null
        }
        return
      }

      if (isMarqueeSelectionToolActive) {
        setCursorPoint((previousPoint) => {
          const snappedPoint = getSnappedFloorplanPoint(planPoint)
          return previousPoint && pointsEqual(previousPoint, snappedPoint)
            ? previousPoint
            : snappedPoint
        })
        return
      }

      if (!isWallBuildActive) {
        setCursorPoint(null)
        return
      }

      const snappedPoint = snapWallDraftPoint({
        point: planPoint,
        walls,
        start: draftStart ?? undefined,
        angleSnap: Boolean(draftStart) && !shiftPressed,
      })

      // Emit `grid:move` so the registry-driven wall tool's 3D preview
      // tracks the cursor. The local draftEnd update below is what
      // drives the 2D draft polygon — both views update in parallel.
      emitFloorplanGridEvent('move', snappedPoint, event)
      setCursorPoint(snappedPoint)

      if (!draftStart) {
        return
      }

      setDraftEnd((previousEnd) => {
        if (
          !previousEnd ||
          previousEnd[0] !== snappedPoint[0] ||
          previousEnd[1] !== snappedPoint[1]
        ) {
          sfxEmitter.emit('sfx:grid-snap')
        }

        return snappedPoint
      })
    },
    [
      draftStart,
      ceilingDraftPoints,
      emitFloorplanWallLeave,
      emitFloorplanGridEvent,
      fences,
      fenceDraftStart,
      floorplanOpeningLocalY,
      fittedViewport,
      getPlanPointFromClientPoint,
      activePolygonDraftPoints,
      isCeilingBuildActive,
      isFenceBuildActive,
      isFloorplanGridInteractionActive,
      isMarqueeSelectionToolActive,
      isOpeningPlacementActive,
      isPolygonBuildActive,
      isRoofBuildActive,
      isWallBuildActive,
      referenceScaleDraft,
      roofDraftStart,
      elevatorResizeDragState,
      siteVertexDragState,
      shiftPressed,
      surfaceSize.height,
      surfaceSize.width,
      updateViewport,
      viewBox.height,
      viewBox.width,
      viewport,
      walls,
      setDraftEnd,
      panStateRef,
      guideInteractionRef,
      wallEndpointDragRef,
      setRoofDraftEnd,
      setReferenceScaleDraft,
      setCursorPoint,
      setFenceDraftEnd,
    ],
  )

  /**
   * While a registry-driven placement tool is active, every click in
   * the plan is a placement click — including one that lands on a wall
   * or a slab, which is exactly where you click to dimension or to
   * shelve something. Without this the node's own handler would select
   * it and stop the event before the background handler could forward
   * it to the tool. Runs in the capture phase, ahead of those handlers.
   */
  const handleRegistryToolClickCapture = useCallback(
    (event: ReactMouseEvent<SVGSVGElement>) => {
      if (!isRegistryOnlyToolBuildActive) {
        return
      }

      // A click that lands on a drag handle belongs to that handle —
      // ending a drag must not also drop a point.
      if (
        event.target instanceof Element &&
        event.target.closest('[data-floorplan-handle]') !== null
      ) {
        return
      }

      const planPoint = getPlanPointFromClientPoint(event.clientX, event.clientY)
      if (!planPoint) {
        return
      }

      event.stopPropagation()
      emitFloorplanGridEvent('click', planPoint, event)
    },
    [emitFloorplanGridEvent, getPlanPointFromClientPoint, isRegistryOnlyToolBuildActive],
  )

  return {
    handleRegistryToolClickCapture,
    handlePointerDown,
    endPanning,
    hoveredWallIdRef,
    emitFloorplanWallLeave,
    emitFloorplanGridEvent,
    handlePointerMove,
  }
}

export type UseFloorplanPointerEventsResult = ReturnType<typeof useFloorplanPointerEvents>
