'use client'

import type { GuideNode, SiteNode } from '@pascal-app/core'
import { type PointerEvent as ReactPointerEvent, useCallback } from 'react'
import type { WallPlanPoint } from '../../../tools/wall/wall-drafting'
import { oppositeGuideCorner } from '../constants'
import { subtractSvgPoints, toWallPlanPoint } from '../geometry'
import {
  getGuideCenterSvgPoint,
  getGuideCornerLocalOffset,
  getGuideCornerSvgPoint,
  getGuideHeight,
  getGuideResizeCursor,
  getGuideRotateCursor,
  getGuideSvgRotation,
  getGuideWidth,
} from '../guides'
import type { GuideCorner, GuideImageDimensions, GuideTransformDraft } from '../types'
import type { UseFloorplanClientPointResult } from './use-client-point'
import type { UseFloorplanDraftsResult } from './use-drafts'
import type { UseFloorplanPanelStateResult } from './use-panel-state'
import type { UseFloorplanSceneEntriesResult } from './use-scene-entries'
import type { UseFloorplanSelectionHandlersResult } from './use-selection-handlers'
import type { UseFloorplanToolStateResult } from './use-tool-state'

type UseFloorplanGuideAndSiteHandlesInput = Pick<
  UseFloorplanPanelStateResult,
  | 'guideInteractionRef'
  | 'guideTransformDraftRef'
  | 'siteBoundaryDraftRef'
  | 'isDark'
  | 'updateNode'
  | 'site'
  | 'setSiteBoundaryDraft'
  | 'setSiteVertexDragState'
  | 'setGuideTransformDraft'
  | 'setCursorPoint'
  | 'setHoveredSiteHandleId'
  | 'setHoveredGuideCorner'
  | 'guideUi'
> &
  Pick<UseFloorplanSceneEntriesResult, 'displaySitePolygon' | 'selectedGuideId'> &
  Pick<UseFloorplanToolStateResult, 'canInteractWithGuides'> &
  Pick<UseFloorplanClientPointResult, 'getSvgPointFromClientPoint'> &
  Pick<UseFloorplanDraftsResult, 'clearSiteBoundaryInteraction'> &
  Pick<UseFloorplanSelectionHandlersResult, 'handleGuideSelect'>

export function useFloorplanGuideAndSiteHandles({
  guideInteractionRef,
  guideTransformDraftRef,
  siteBoundaryDraftRef,
  isDark,
  updateNode,
  site,
  setSiteBoundaryDraft,
  setSiteVertexDragState,
  setGuideTransformDraft,
  setCursorPoint,
  setHoveredSiteHandleId,
  setHoveredGuideCorner,
  guideUi,
  displaySitePolygon,
  selectedGuideId,
  canInteractWithGuides,
  getSvgPointFromClientPoint,
  clearSiteBoundaryInteraction,
  handleGuideSelect,
}: UseFloorplanGuideAndSiteHandlesInput) {
  const handleGuideCornerPointerDown = useCallback(
    (
      guide: GuideNode,
      dimensions: GuideImageDimensions,
      corner: GuideCorner,
      event: ReactPointerEvent<SVGCircleElement>,
    ) => {
      if (event.button !== 0 || !canInteractWithGuides || guideUi[guide.id]?.locked === true) {
        return
      }

      const aspectRatio = dimensions.width / dimensions.height
      if (!(aspectRatio > 0)) {
        return
      }

      event.preventDefault()
      event.stopPropagation()

      setHoveredGuideCorner(null)
      handleGuideSelect(guide.id)

      const centerSvg = getGuideCenterSvgPoint(guide)
      const rotationSvg = getGuideSvgRotation(guide.rotation[1])
      const width = getGuideWidth(guide.scale)
      const height = getGuideHeight(width, aspectRatio)
      const [cornerOffsetX, cornerOffsetY] = getGuideCornerLocalOffset(width, height, corner)
      const shouldRotate = event.ctrlKey || event.metaKey

      guideInteractionRef.current = {
        pointerId: event.pointerId,
        guideId: guide.id,
        corner,
        mode: shouldRotate ? 'rotate' : 'resize',
        aspectRatio,
        centerSvg,
        oppositeCornerSvg: shouldRotate
          ? null
          : getGuideCornerSvgPoint(
              centerSvg,
              width,
              height,
              rotationSvg,
              oppositeGuideCorner[corner],
            ),
        pointerOffsetSvg: [0, 0],
        rotationSvg,
        cornerBaseAngle: Math.atan2(cornerOffsetY, cornerOffsetX),
        scale: guide.scale,
      }

      document.body.style.userSelect = 'none'
      document.body.style.cursor = shouldRotate
        ? getGuideRotateCursor(isDark)
        : getGuideResizeCursor(corner, rotationSvg)

      const nextDraft: GuideTransformDraft = {
        guideId: guide.id,
        position: [guide.position[0], guide.position[2]],
        scale: guide.scale,
        rotation: guide.rotation[1],
      }

      guideTransformDraftRef.current = nextDraft
      setGuideTransformDraft(nextDraft)
    },
    [
      canInteractWithGuides,
      guideUi,
      handleGuideSelect,
      isDark,
      setGuideTransformDraft,
      guideTransformDraftRef,
      setHoveredGuideCorner,
      guideInteractionRef,
    ],
  )
  const handleGuideTranslateStart = useCallback(
    (guide: GuideNode, event: ReactPointerEvent<SVGRectElement>) => {
      if (
        event.button !== 0 ||
        !canInteractWithGuides ||
        selectedGuideId !== guide.id ||
        guideUi[guide.id]?.locked === true
      ) {
        return
      }

      event.preventDefault()
      event.stopPropagation()

      const svgPoint = getSvgPointFromClientPoint(event.clientX, event.clientY)
      if (!svgPoint) {
        return
      }

      const centerSvg = getGuideCenterSvgPoint(guide)

      guideInteractionRef.current = {
        pointerId: event.pointerId,
        guideId: guide.id,
        corner: 'nw',
        mode: 'translate',
        aspectRatio: 1,
        centerSvg,
        oppositeCornerSvg: null,
        pointerOffsetSvg: subtractSvgPoints(svgPoint, centerSvg),
        rotationSvg: getGuideSvgRotation(guide.rotation[1]),
        cornerBaseAngle: 0,
        scale: guide.scale,
      }

      document.body.style.userSelect = 'none'
      document.body.style.cursor = 'grabbing'

      const nextDraft: GuideTransformDraft = {
        guideId: guide.id,
        position: [guide.position[0], guide.position[2]],
        scale: guide.scale,
        rotation: guide.rotation[1],
      }

      guideTransformDraftRef.current = nextDraft
      setGuideTransformDraft(nextDraft)
    },
    [
      canInteractWithGuides,
      getSvgPointFromClientPoint,
      guideUi,
      selectedGuideId,
      guideTransformDraftRef,
      guideInteractionRef,
      setGuideTransformDraft,
    ],
  )

  const handleSiteVertexPointerDown = useCallback(
    (siteId: SiteNode['id'], vertexIndex: number, event: ReactPointerEvent<SVGCircleElement>) => {
      if (event.button !== 0) {
        return
      }

      event.preventDefault()
      event.stopPropagation()
      setHoveredSiteHandleId(null)

      if (!(displaySitePolygon && displaySitePolygon.site.id === siteId)) {
        return
      }

      const vertexPoint = displaySitePolygon.polygon[vertexIndex]
      if (!vertexPoint) {
        return
      }

      setSiteBoundaryDraft({
        siteId,
        polygon: displaySitePolygon.polygon.map(toWallPlanPoint),
      })
      setSiteVertexDragState({
        pointerId: event.pointerId,
        siteId,
        vertexIndex,
      })
      setCursorPoint(toWallPlanPoint(vertexPoint))
    },
    [
      displaySitePolygon,
      setSiteVertexDragState,
      setCursorPoint,
      setSiteBoundaryDraft,
      setHoveredSiteHandleId,
    ],
  )
  const handleSiteVertexDoubleClick = useCallback(
    (siteId: SiteNode['id'], vertexIndex: number, event: ReactPointerEvent<SVGCircleElement>) => {
      if (event.button !== 0) {
        return
      }

      event.preventDefault()
      event.stopPropagation()

      if (!(site && site.id === siteId && (site.polygon?.points?.length ?? 0) > 3)) {
        return
      }

      siteBoundaryDraftRef.current = null
      clearSiteBoundaryInteraction()

      updateNode(siteId, {
        polygon: {
          type: 'polygon',
          points: site.polygon.points.filter((_, index) => index !== vertexIndex),
        },
      })
    },
    [clearSiteBoundaryInteraction, site, updateNode, siteBoundaryDraftRef],
  )
  const handleSiteMidpointPointerDown = useCallback(
    (siteId: SiteNode['id'], edgeIndex: number, event: ReactPointerEvent<SVGCircleElement>) => {
      if (event.button !== 0) {
        return
      }

      event.preventDefault()
      event.stopPropagation()
      setHoveredSiteHandleId(null)

      if (!(displaySitePolygon && displaySitePolygon.site.id === siteId)) {
        return
      }

      const basePolygon = displaySitePolygon.polygon.map(toWallPlanPoint)
      const startPoint = basePolygon[edgeIndex]
      const endPoint = basePolygon[(edgeIndex + 1) % basePolygon.length]
      if (!(startPoint && endPoint)) {
        return
      }

      const insertedPoint: WallPlanPoint = [
        (startPoint[0] + endPoint[0]) / 2,
        (startPoint[1] + endPoint[1]) / 2,
      ]
      const insertIndex = edgeIndex + 1
      const nextPolygon = [
        ...basePolygon.slice(0, insertIndex),
        insertedPoint,
        ...basePolygon.slice(insertIndex),
      ]

      setSiteBoundaryDraft({
        siteId,
        polygon: nextPolygon,
      })
      setSiteVertexDragState({
        pointerId: event.pointerId,
        siteId,
        vertexIndex: insertIndex,
      })
      setCursorPoint(insertedPoint)
    },
    [
      displaySitePolygon,
      setCursorPoint,
      setSiteBoundaryDraft,
      setHoveredSiteHandleId,
      setSiteVertexDragState,
    ],
  )

  return {
    handleGuideCornerPointerDown,
    handleGuideTranslateStart,
    handleSiteVertexPointerDown,
    handleSiteVertexDoubleClick,
    handleSiteMidpointPointerDown,
  }
}

export type UseFloorplanGuideAndSiteHandlesResult = ReturnType<
  typeof useFloorplanGuideAndSiteHandles
>
