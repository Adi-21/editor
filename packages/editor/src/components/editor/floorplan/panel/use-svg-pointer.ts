'use client'

import { type PointerEvent as ReactPointerEvent, useCallback } from 'react'
import type { UseFloorplanPanelStateResult } from './use-panel-state'
import type { UseFloorplanPointerEventsResult } from './use-pointer-events'
import type { UseFloorplanSceneEntriesResult } from './use-scene-entries'

type UseFloorplanSvgPointerInput = Pick<
  UseFloorplanPanelStateResult,
  | 'panStateRef'
  | 'guideInteractionRef'
  | 'wallEndpointDragRef'
  | 'mode'
  | 'structureLayer'
  | 'tool'
  | 'siteVertexDragState'
  | 'setCursorPoint'
  | 'setFloorplanCursorPosition'
  | 'elevatorResizeDragState'
  | 'setHoveredSiteHandleId'
  | 'setHoveredGuideCorner'
  | 'floorplanSelectionTool'
> &
  Pick<UseFloorplanSceneEntriesResult, 'movingOpeningType'> &
  Pick<
    UseFloorplanPointerEventsResult,
    'hoveredWallIdRef' | 'emitFloorplanWallLeave' | 'handlePointerMove'
  >

export function useFloorplanSvgPointer({
  panStateRef,
  guideInteractionRef,
  wallEndpointDragRef,
  mode,
  structureLayer,
  tool,
  siteVertexDragState,
  setCursorPoint,
  setFloorplanCursorPosition,
  elevatorResizeDragState,
  setHoveredSiteHandleId,
  setHoveredGuideCorner,
  floorplanSelectionTool,
  movingOpeningType,
  hoveredWallIdRef,
  emitFloorplanWallLeave,
  handlePointerMove,
}: UseFloorplanSvgPointerInput) {
  const handlePointerLeave = useCallback(() => {
    if (!(panStateRef.current || wallEndpointDragRef.current || siteVertexDragState)) {
      setCursorPoint(null)
    }
    setHoveredSiteHandleId(null)
    if (hoveredWallIdRef.current) {
      emitFloorplanWallLeave(hoveredWallIdRef.current)
      hoveredWallIdRef.current = null
    }
  }, [
    emitFloorplanWallLeave,
    siteVertexDragState,
    setCursorPoint,
    setHoveredSiteHandleId,
    hoveredWallIdRef,
    panStateRef,
    wallEndpointDragRef,
  ])

  // Lightweight flag that mirrors the conditions under which
  // FloorplanCursorIndicatorOverlay renders — used to gate cursor-position
  // tracking. Derived locally here (rather than duplicating the overlay's full
  // useMemos) so this handler doesn't need to know about catalogCategory.
  const hasFloorplanCursorIndicator =
    Boolean(movingOpeningType) ||
    (mode === 'build' && tool !== null) ||
    (mode === 'select' && floorplanSelectionTool === 'marquee' && structureLayer !== 'zones') ||
    mode === 'delete'

  const handleSvgPointerMove = useCallback(
    (event: ReactPointerEvent<SVGSVGElement>) => {
      if (
        hasFloorplanCursorIndicator &&
        !panStateRef.current &&
        !guideInteractionRef.current &&
        !elevatorResizeDragState &&
        !wallEndpointDragRef.current &&
        !siteVertexDragState
      ) {
        const rect = event.currentTarget.getBoundingClientRect()
        const nextPosition = {
          x: event.clientX - rect.left,
          y: event.clientY - rect.top,
        }
        setFloorplanCursorPosition((currentPosition) =>
          currentPosition &&
          currentPosition.x === nextPosition.x &&
          currentPosition.y === nextPosition.y
            ? currentPosition
            : nextPosition,
        )
      } else {
        setFloorplanCursorPosition((currentPosition) =>
          currentPosition === null ? currentPosition : null,
        )
      }

      handlePointerMove(event)
    },
    [
      handlePointerMove,
      hasFloorplanCursorIndicator,
      elevatorResizeDragState,
      siteVertexDragState,
      guideInteractionRef,
      setFloorplanCursorPosition,
      panStateRef,
      wallEndpointDragRef,
    ],
  )

  const handleSvgPointerLeave = useCallback(() => {
    setFloorplanCursorPosition(null)
    setHoveredGuideCorner(null)
    handlePointerLeave()
  }, [handlePointerLeave, setFloorplanCursorPosition, setHoveredGuideCorner])

  return { handleSvgPointerMove, handleSvgPointerLeave }
}

export type UseFloorplanSvgPointerResult = ReturnType<typeof useFloorplanSvgPointer>
