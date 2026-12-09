'use client'

import { type AnyNodeId, type ElevatorNode, useLiveNodeOverrides } from '@pascal-app/core'
import { type PointerEvent as ReactPointerEvent, useCallback } from 'react'
import type { WallPlanPoint } from '../../../tools/wall/wall-drafting'
import { getElevatorResizeAxis, getElevatorResizeSign } from '../elements'
import { rotatePlanVector, roundPlanMeters } from '../geometry'
import type {
  ElevatorResizeDragState,
  ElevatorResizeHandle,
  FloorplanElevatorEntry,
} from '../types'
import type { UseFloorplanClientPointResult } from './use-client-point'
import type { UseFloorplanPanelStateResult } from './use-panel-state'

type UseFloorplanElevatorResizeInput = Pick<
  UseFloorplanPanelStateResult,
  | 'setSelection'
  | 'mode'
  | 'updateNode'
  | 'setCursorPoint'
  | 'setHoveredElevatorId'
  | 'setElevatorResizeDragState'
  | 'elevatorResizeDragState'
> &
  Pick<UseFloorplanClientPointResult, 'getPlanPointFromClientPoint'>

export function useFloorplanElevatorResize({
  setSelection,
  mode,
  updateNode,
  setCursorPoint,
  setHoveredElevatorId,
  setElevatorResizeDragState,
  elevatorResizeDragState,
  getPlanPointFromClientPoint,
}: UseFloorplanElevatorResizeInput) {
  const previewElevatorResize = useCallback(
    (dragState: ElevatorResizeDragState, planPoint: WallPlanPoint) => {
      const localDeltaX = planPoint[0] - dragState.center.x
      const localDeltaY = planPoint[1] - dragState.center.y
      const [localX, localY] = rotatePlanVector(localDeltaX, localDeltaY, -dragState.rotation)
      const axis = getElevatorResizeAxis(dragState.handle)
      const sign = getElevatorResizeSign(dragState.handle)
      const localDistance = sign * (axis === 'width' ? localX : localY)
      const nextOuterSize = Math.max(0.1, localDistance) * 2

      if (axis === 'width') {
        const nextShaftWidth = roundPlanMeters(
          Math.max(0.8, nextOuterSize - dragState.shaftWallThickness * 2),
        )
        const nextCabWidth = nextShaftWidth
        useLiveNodeOverrides
          .getState()
          .set(dragState.elevatorId, { shaftWidth: nextShaftWidth, width: nextCabWidth })
        setCursorPoint(planPoint)
        return { shaftWidth: nextShaftWidth, width: nextCabWidth } satisfies Partial<ElevatorNode>
      }

      const nextShaftDepth = roundPlanMeters(
        Math.max(0.8, nextOuterSize - dragState.shaftWallThickness * 2),
      )
      const nextCabDepth = nextShaftDepth
      useLiveNodeOverrides
        .getState()
        .set(dragState.elevatorId, { depth: nextCabDepth, shaftDepth: nextShaftDepth })
      setCursorPoint(planPoint)
      return { depth: nextCabDepth, shaftDepth: nextShaftDepth } satisfies Partial<ElevatorNode>
    },
    [setCursorPoint],
  )

  const handleElevatorResizePointerDown = useCallback(
    (
      entry: FloorplanElevatorEntry,
      handle: ElevatorResizeHandle,
      event: ReactPointerEvent<SVGCircleElement>,
    ) => {
      if (event.button !== 0 || mode !== 'select') {
        return
      }

      event.preventDefault()
      event.stopPropagation()
      event.currentTarget.setPointerCapture(event.pointerId)
      setHoveredElevatorId(null)
      setSelection({ selectedIds: [entry.elevator.id] })

      setElevatorResizeDragState({
        center: entry.center,
        elevatorId: entry.elevator.id,
        handle,
        pointerId: event.pointerId,
        rotation: entry.rotation,
        shaftWallThickness: entry.shaftWallThickness,
      })
    },
    [mode, setSelection, setElevatorResizeDragState, setHoveredElevatorId],
  )

  const handleElevatorResizePointerMove = useCallback(
    (event: ReactPointerEvent<SVGCircleElement>) => {
      const dragState = elevatorResizeDragState
      if (!dragState || dragState.pointerId !== event.pointerId) {
        return
      }

      const planPoint = getPlanPointFromClientPoint(event.clientX, event.clientY)
      if (!planPoint) {
        return
      }

      event.preventDefault()
      event.stopPropagation()
      previewElevatorResize(dragState, planPoint)
    },
    [elevatorResizeDragState, getPlanPointFromClientPoint, previewElevatorResize],
  )

  const handleElevatorResizePointerUp = useCallback(
    (event: ReactPointerEvent<SVGCircleElement>) => {
      const dragState = elevatorResizeDragState
      if (!dragState || dragState.pointerId !== event.pointerId) {
        return
      }

      const planPoint = getPlanPointFromClientPoint(event.clientX, event.clientY)
      const updates = planPoint ? previewElevatorResize(dragState, planPoint) : {}

      event.preventDefault()
      event.stopPropagation()
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId)
      }

      useLiveNodeOverrides.getState().clear(dragState.elevatorId)
      if (Object.keys(updates).length > 0) {
        updateNode(dragState.elevatorId as AnyNodeId, updates)
      }
      setElevatorResizeDragState(null)
      setCursorPoint(null)
    },
    [
      elevatorResizeDragState,
      getPlanPointFromClientPoint,
      previewElevatorResize,
      updateNode,
      setCursorPoint,
      setElevatorResizeDragState,
    ],
  )
}
