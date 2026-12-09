'use client'

import { type PointerEvent as ReactPointerEvent, useCallback, useEffect } from 'react'
import { resizeCursorByDirection } from '../constants'
import { getViewportBounds, movePanelRect, resizePanelRect } from '../panel-layout'
import type { FloorplanViewport, PanelInteractionState, ResizeDirection } from '../types'
import type { UseFloorplanClientPointResult } from './use-client-point'
import type { UseFloorplanPaletteAndGridResult } from './use-palette-and-grid'
import type { UseFloorplanPanelStateResult } from './use-panel-state'
import type { UseFloorplanSceneEntriesResult } from './use-scene-entries'
import type { UseFloorplanToolStateResult } from './use-tool-state'
import type { UseFloorplanViewportResult } from './use-viewport'

type UseFloorplanPanelInteractionsInput = Pick<
  UseFloorplanPanelStateResult,
  | 'guideInteractionRef'
  | 'guideTransformDraftRef'
  | 'siteBoundaryDraftRef'
  | 'panelInteractionRef'
  | 'hasUserAdjustedViewportRef'
  | 'siteBoundaryDraft'
  | 'guideTransformDraft'
  | 'setGuideTransformDraft'
  | 'setIsDraggingPanel'
  | 'setActiveResizeDirection'
  | 'setPanelRect'
  | 'panelRect'
  | 'setViewport'
  | 'viewport'
> &
  Pick<UseFloorplanSceneEntriesResult, 'guideById'> &
  Pick<UseFloorplanToolStateResult, 'canInteractWithGuides'> &
  Pick<UseFloorplanViewportResult, 'svgAspectRatio' | 'fittedViewport' | 'viewBox'> &
  Pick<UseFloorplanPaletteAndGridResult, 'minViewportWidth' | 'maxViewportWidth'> &
  Pick<UseFloorplanClientPointResult, 'getSvgPointFromClientPoint'>

export function useFloorplanPanelInteractions({
  guideInteractionRef,
  guideTransformDraftRef,
  siteBoundaryDraftRef,
  panelInteractionRef,
  hasUserAdjustedViewportRef,
  siteBoundaryDraft,
  guideTransformDraft,
  setGuideTransformDraft,
  setIsDraggingPanel,
  setActiveResizeDirection,
  setPanelRect,
  panelRect,
  setViewport,
  viewport,
  guideById,
  canInteractWithGuides,
  svgAspectRatio,
  fittedViewport,
  viewBox,
  minViewportWidth,
  maxViewportWidth,
  getSvgPointFromClientPoint,
}: UseFloorplanPanelInteractionsInput) {
  useEffect(() => {
    siteBoundaryDraftRef.current = siteBoundaryDraft
  }, [siteBoundaryDraft, siteBoundaryDraftRef])

  useEffect(() => {
    guideTransformDraftRef.current = guideTransformDraft
  }, [guideTransformDraft, guideTransformDraftRef])

  const updateViewport = useCallback(
    (nextViewport: FloorplanViewport) => {
      hasUserAdjustedViewportRef.current = true
      setViewport(nextViewport)
    },
    [setViewport, hasUserAdjustedViewportRef],
  )

  const clearGuideInteraction = useCallback(() => {
    guideInteractionRef.current = null
    guideTransformDraftRef.current = null
    setGuideTransformDraft(null)
    document.body.style.userSelect = ''
    document.body.style.cursor = ''
  }, [guideInteractionRef, guideTransformDraftRef, setGuideTransformDraft])

  const finishPanelInteraction = useCallback(() => {
    panelInteractionRef.current = null
    setIsDraggingPanel(false)
    setActiveResizeDirection(null)
    document.body.style.userSelect = ''
    document.body.style.cursor = ''
  }, [panelInteractionRef, setActiveResizeDirection, setIsDraggingPanel])

  const beginPanelInteraction = useCallback(
    (interaction: PanelInteractionState) => {
      panelInteractionRef.current = interaction
      if (interaction.type === 'drag') {
        setIsDraggingPanel(true)
        setActiveResizeDirection(null)
        document.body.style.cursor = 'grabbing'
      } else if (interaction.direction) {
        setIsDraggingPanel(false)
        setActiveResizeDirection(interaction.direction)
        document.body.style.cursor = resizeCursorByDirection[interaction.direction]
      }

      document.body.style.userSelect = 'none'
    },
    [panelInteractionRef, setActiveResizeDirection, setIsDraggingPanel],
  )

  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      const interaction = panelInteractionRef.current
      if (!interaction || event.pointerId !== interaction.pointerId) {
        return
      }

      event.preventDefault()

      const dx = event.clientX - interaction.startClientX
      const dy = event.clientY - interaction.startClientY
      const bounds = getViewportBounds()

      const nextRect =
        interaction.type === 'drag'
          ? movePanelRect(interaction.initialRect, dx, dy, bounds)
          : resizePanelRect(interaction.initialRect, interaction.direction ?? 'se', dx, dy, bounds)

      setPanelRect(nextRect)
    }

    const handlePointerUp = (event: PointerEvent) => {
      const interaction = panelInteractionRef.current
      if (!interaction || event.pointerId !== interaction.pointerId) {
        return
      }

      finishPanelInteraction()
    }

    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', handlePointerUp)
    window.addEventListener('pointercancel', handlePointerUp)

    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', handlePointerUp)
      window.removeEventListener('pointercancel', handlePointerUp)
    }
  }, [finishPanelInteraction, panelInteractionRef, setPanelRect])

  useEffect(() => {
    return () => {
      finishPanelInteraction()
    }
  }, [finishPanelInteraction])

  useEffect(() => {
    const interaction = guideInteractionRef.current
    if (interaction && !guideById.has(interaction.guideId)) {
      clearGuideInteraction()
    }
  }, [clearGuideInteraction, guideById, guideInteractionRef])

  useEffect(() => {
    if (!canInteractWithGuides) {
      clearGuideInteraction()
    }
  }, [canInteractWithGuides, clearGuideInteraction])

  useEffect(() => {
    return () => {
      clearGuideInteraction()
    }
  }, [clearGuideInteraction])

  const handlePanelDragStart = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) {
        return
      }

      const target = event.target as HTMLElement | null
      if (target?.closest('[data-floorplan-panel-control="true"]')) {
        return
      }

      event.preventDefault()

      beginPanelInteraction({
        pointerId: event.pointerId,
        startClientX: event.clientX,
        startClientY: event.clientY,
        initialRect: panelRect,
        type: 'drag',
      })
    },
    [beginPanelInteraction, panelRect],
  )

  const handleResizeStart = useCallback(
    (direction: ResizeDirection, event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) {
        return
      }

      event.preventDefault()
      event.stopPropagation()

      beginPanelInteraction({
        pointerId: event.pointerId,
        startClientX: event.clientX,
        startClientY: event.clientY,
        initialRect: panelRect,
        type: 'resize',
        direction,
      })
    },
    [beginPanelInteraction, panelRect],
  )

  const zoomViewportAtClientPoint = useCallback(
    (clientX: number, clientY: number, widthFactor: number) => {
      if (!Number.isFinite(widthFactor) || widthFactor <= 0) {
        return
      }

      const svgPoint = getSvgPointFromClientPoint(clientX, clientY)
      if (!svgPoint) {
        return
      }

      const currentViewport = viewport ?? fittedViewport
      const currentViewBox = viewBox
      const nextWidth = Math.min(
        maxViewportWidth,
        Math.max(minViewportWidth, currentViewport.width * widthFactor),
      )
      const nextHeight = nextWidth / svgAspectRatio
      const normalizedX = (svgPoint.x - currentViewBox.minX) / currentViewBox.width
      const normalizedY = (svgPoint.y - currentViewBox.minY) / currentViewBox.height
      const nextMinX = svgPoint.x - normalizedX * nextWidth
      const nextMinY = svgPoint.y - normalizedY * nextHeight

      updateViewport({
        centerX: nextMinX + nextWidth / 2,
        centerY: nextMinY + nextHeight / 2,
        width: nextWidth,
      })
    },
    [
      fittedViewport,
      getSvgPointFromClientPoint,
      maxViewportWidth,
      minViewportWidth,
      svgAspectRatio,
      updateViewport,
      viewBox,
      viewport,
    ],
  )

  return { updateViewport, clearGuideInteraction, zoomViewportAtClientPoint }
}

export type UseFloorplanPanelInteractionsResult = ReturnType<typeof useFloorplanPanelInteractions>
