'use client'

import { type PointerEvent as ReactPointerEvent, useCallback, useEffect } from 'react'
import { sfxEmitter } from '../../../../lib/sfx-bus'
import { FLOORPLAN_MARQUEE_DRAG_THRESHOLD_PX } from '../constants'
import { getSnappedFloorplanPoint, pointsEqual } from '../geometry'
import { getFloorplanSelectionBounds, getSelectionModifierKeys } from '../selection'
import type { UseFloorplanBackgroundClicksResult } from './use-background-clicks'
import type { UseFloorplanClientPointResult } from './use-client-point'
import type { UseFloorplanPanelStateResult } from './use-panel-state'
import type { UseFloorplanSelectionHandlersResult } from './use-selection-handlers'
import type { UseFloorplanToolStateResult } from './use-tool-state'

type UseFloorplanMarqueeInput = Pick<
  UseFloorplanPanelStateResult,
  | 'svgRef'
  | 'floorplanMarqueeSnapPointRef'
  | 'mode'
  | 'setCursorPoint'
  | 'setFloorplanCursorPosition'
  | 'setFloorplanMarqueeState'
  | 'floorplanMarqueeState'
> &
  Pick<UseFloorplanToolStateResult, 'isMarqueeSelectionToolActive'> &
  Pick<UseFloorplanClientPointResult, 'getPlanPointFromClientPoint'> &
  Pick<
    UseFloorplanBackgroundClicksResult,
    'getFloorplanSelectionIdsInBounds' | 'getFloorplanHitIdAtPoint'
  > &
  Pick<
    UseFloorplanSelectionHandlersResult,
    | 'commitFloorplanSelection'
    | 'addFloorplanSelection'
    | 'toggleFloorplanSelection'
    | 'syncPreviewSelectedIds'
  >

export function useFloorplanMarquee({
  svgRef,
  floorplanMarqueeSnapPointRef,
  mode,
  setCursorPoint,
  setFloorplanCursorPosition,
  setFloorplanMarqueeState,
  floorplanMarqueeState,
  isMarqueeSelectionToolActive,
  getPlanPointFromClientPoint,
  getFloorplanSelectionIdsInBounds,
  getFloorplanHitIdAtPoint,
  commitFloorplanSelection,
  addFloorplanSelection,
  toggleFloorplanSelection,
  syncPreviewSelectedIds,
}: UseFloorplanMarqueeInput) {
  const handleMarqueePointerDown = useCallback(
    (event: ReactPointerEvent<SVGRectElement>) => {
      if (event.button !== 0) {
        return
      }

      const planPoint = getPlanPointFromClientPoint(event.clientX, event.clientY)
      if (!planPoint) {
        return
      }
      const snappedPoint = getSnappedFloorplanPoint(planPoint)

      event.preventDefault()
      event.stopPropagation()
      const rect = svgRef.current?.getBoundingClientRect()
      if (rect) {
        setFloorplanCursorPosition({
          x: event.clientX - rect.left,
          y: event.clientY - rect.top,
        })
      }
      setCursorPoint(snappedPoint)
      floorplanMarqueeSnapPointRef.current = snappedPoint
      syncPreviewSelectedIds([])
      setFloorplanMarqueeState({
        pointerId: event.pointerId,
        startClientX: event.clientX,
        startClientY: event.clientY,
        startPlanPoint: snappedPoint,
        currentPlanPoint: snappedPoint,
      })

      event.currentTarget.setPointerCapture(event.pointerId)
    },
    [
      getPlanPointFromClientPoint,
      syncPreviewSelectedIds,
      floorplanMarqueeSnapPointRef,
      setFloorplanCursorPosition,
      svgRef,
      setCursorPoint,
      setFloorplanMarqueeState,
    ],
  )

  const handleMarqueePointerMove = useCallback(
    (event: ReactPointerEvent<SVGRectElement>) => {
      const rect = svgRef.current?.getBoundingClientRect()
      if (rect) {
        setFloorplanCursorPosition({
          x: event.clientX - rect.left,
          y: event.clientY - rect.top,
        })
      }

      if (floorplanMarqueeState?.pointerId !== event.pointerId) {
        return
      }

      const planPoint = getPlanPointFromClientPoint(event.clientX, event.clientY)
      if (!planPoint) {
        return
      }
      const snappedPoint = getSnappedFloorplanPoint(planPoint)

      event.preventDefault()
      event.stopPropagation()
      setCursorPoint(snappedPoint)

      const dragDistance = Math.hypot(
        event.clientX - floorplanMarqueeState.startClientX,
        event.clientY - floorplanMarqueeState.startClientY,
      )

      if (
        dragDistance >= FLOORPLAN_MARQUEE_DRAG_THRESHOLD_PX &&
        floorplanMarqueeSnapPointRef.current &&
        !pointsEqual(floorplanMarqueeSnapPointRef.current, snappedPoint)
      ) {
        sfxEmitter.emit('sfx:grid-snap')
      }
      floorplanMarqueeSnapPointRef.current = snappedPoint

      if (dragDistance >= FLOORPLAN_MARQUEE_DRAG_THRESHOLD_PX) {
        const bounds = getFloorplanSelectionBounds(
          floorplanMarqueeState.startPlanPoint,
          snappedPoint,
        )
        syncPreviewSelectedIds(getFloorplanSelectionIdsInBounds(bounds))
      } else {
        syncPreviewSelectedIds([])
      }

      setFloorplanMarqueeState((currentState) => {
        if (!currentState || currentState.pointerId !== event.pointerId) {
          return currentState
        }

        return {
          ...currentState,
          currentPlanPoint: snappedPoint,
        }
      })
    },
    [
      floorplanMarqueeState,
      getFloorplanSelectionIdsInBounds,
      getPlanPointFromClientPoint,
      syncPreviewSelectedIds,
      floorplanMarqueeSnapPointRef,
      setCursorPoint,
      svgRef,
      setFloorplanMarqueeState,
      setFloorplanCursorPosition,
    ],
  )

  const handleMarqueePointerUp = useCallback(
    (event: ReactPointerEvent<SVGRectElement>) => {
      const marqueeState = floorplanMarqueeState
      if (!marqueeState || marqueeState.pointerId !== event.pointerId) {
        return
      }

      const rawEndPlanPoint =
        getPlanPointFromClientPoint(event.clientX, event.clientY) ?? marqueeState.currentPlanPoint
      const endPlanPoint = getSnappedFloorplanPoint(rawEndPlanPoint)
      const modifierKeys = getSelectionModifierKeys(event)
      const dragDistance = Math.hypot(
        event.clientX - marqueeState.startClientX,
        event.clientY - marqueeState.startClientY,
      )

      event.preventDefault()
      event.stopPropagation()

      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId)
      }

      if (dragDistance >= FLOORPLAN_MARQUEE_DRAG_THRESHOLD_PX) {
        const bounds = getFloorplanSelectionBounds(marqueeState.startPlanPoint, endPlanPoint)
        const nextSelectedIds = getFloorplanSelectionIdsInBounds(bounds)
        addFloorplanSelection(nextSelectedIds, modifierKeys)
      } else {
        const hitId = getFloorplanHitIdAtPoint(rawEndPlanPoint)

        if (hitId) {
          toggleFloorplanSelection(hitId, modifierKeys)
        } else if (!(modifierKeys.meta || modifierKeys.ctrl)) {
          commitFloorplanSelection([])
        }
      }

      syncPreviewSelectedIds([])
      setFloorplanMarqueeState(null)
      floorplanMarqueeSnapPointRef.current = null
    },
    [
      addFloorplanSelection,
      commitFloorplanSelection,
      floorplanMarqueeState,
      getFloorplanHitIdAtPoint,
      getFloorplanSelectionIdsInBounds,
      getPlanPointFromClientPoint,
      syncPreviewSelectedIds,
      toggleFloorplanSelection,
      floorplanMarqueeSnapPointRef,
      setFloorplanMarqueeState,
    ],
  )

  const handleMarqueePointerCancel = useCallback(
    (event: ReactPointerEvent<SVGRectElement>) => {
      if (floorplanMarqueeState?.pointerId !== event.pointerId) {
        return
      }

      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId)
      }

      setFloorplanMarqueeState(null)
      setFloorplanCursorPosition(null)
      floorplanMarqueeSnapPointRef.current = null
      syncPreviewSelectedIds([])
      setCursorPoint(null)
    },
    [
      floorplanMarqueeState?.pointerId,
      syncPreviewSelectedIds,
      setCursorPoint,
      setFloorplanMarqueeState,
      floorplanMarqueeSnapPointRef,
      setFloorplanCursorPosition,
    ],
  )

  useEffect(() => {
    if (!isMarqueeSelectionToolActive) {
      setFloorplanMarqueeState(null)
      floorplanMarqueeSnapPointRef.current = null
      syncPreviewSelectedIds([])
      if (mode === 'select') {
        setCursorPoint(null)
      }
      return
    }

    setFloorplanCursorPosition(null)
  }, [
    isMarqueeSelectionToolActive,
    mode,
    syncPreviewSelectedIds,
    floorplanMarqueeSnapPointRef,
    setFloorplanCursorPosition,
    setCursorPoint,
    setFloorplanMarqueeState,
  ])

  return {
    handleMarqueePointerDown,
    handleMarqueePointerMove,
    handleMarqueePointerUp,
    handleMarqueePointerCancel,
  }
}

export type UseFloorplanMarqueeResult = ReturnType<typeof useFloorplanMarquee>
