'use client'

import {
  formatLength,
  getWallPlanFootprint,
  lengthFormatFor,
  lengthUnitFor,
} from '@pascal-app/core'
import { useMemo } from 'react'
import { getFloorplanWall as getSharedFloorplanWall } from '../../../../lib/floorplan'
import { useWallDraft } from '../../../../store/use-wall-draft'
import { normalizeReadableScreenAngle } from '../../../editor-2d/renderers/floorplan-measurements-layer'
import { isWallLongEnough, type WallPlanPoint } from '../../../tools/wall/wall-drafting'
import { EMPTY_WALL_MITER_DATA } from '../constants'
import {
  formatPolygonPoints,
  getPlanPointDistance,
  toPoint2D,
  toSvgX,
  toSvgY,
  toWallPlanPoint,
} from '../geometry'
import { getFloorplanSelectionBounds, toSvgSelectionBounds } from '../selection'
import { buildDraftWall } from '../walls'
import type { UseFloorplanPanelStateResult } from './use-panel-state'
import type { UseFloorplanToolStateResult } from './use-tool-state'

type UseFloorplanSelectionAndDraftsInput = Pick<
  UseFloorplanPanelStateResult,
  | 'levelId'
  | 'selectedIds'
  | 'previewSelectedIds'
  | 'draftStart'
  | 'draftEnd'
  | 'fenceDraftStart'
  | 'fenceDraftEnd'
  | 'roofDraftStart'
  | 'roofDraftEnd'
  | 'ceilingDraftPoints'
  | 'slabDraftPoints'
  | 'zoneDraftPoints'
  | 'siteVertexDragState'
  | 'cursorPoint'
  | 'floorplanMarqueeState'
  | 'unit'
  | 'floorplanSceneRotationDeg'
> &
  Pick<
    UseFloorplanToolStateResult,
    | 'isSlabBuildActive'
    | 'isCeilingBuildActive'
    | 'isZoneBuildActive'
    | 'isPolygonDraftBuildActive'
    | 'isFenceBuildActive'
    | 'isRoofBuildActive'
    | 'visibleSitePolygon'
    | 'shouldShowSiteBoundaryHandles'
  >

export function useFloorplanSelectionAndDrafts({
  levelId,
  selectedIds,
  previewSelectedIds,
  draftStart,
  draftEnd,
  fenceDraftStart,
  fenceDraftEnd,
  roofDraftStart,
  roofDraftEnd,
  ceilingDraftPoints,
  slabDraftPoints,
  zoneDraftPoints,
  siteVertexDragState,
  cursorPoint,
  floorplanMarqueeState,
  unit,
  floorplanSceneRotationDeg,
  isSlabBuildActive,
  isCeilingBuildActive,
  isZoneBuildActive,
  isPolygonDraftBuildActive,
  isFenceBuildActive,
  isRoofBuildActive,
  visibleSitePolygon,
  shouldShowSiteBoundaryHandles,
}: UseFloorplanSelectionAndDraftsInput) {
  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds])
  const highlightedFloorplanIdSet = useMemo(
    () => new Set([...selectedIds, ...previewSelectedIds]),
    [previewSelectedIds, selectedIds],
  )
  const activeMarqueeBounds = useMemo(() => {
    if (!floorplanMarqueeState) {
      return null
    }

    return getFloorplanSelectionBounds(
      floorplanMarqueeState.startPlanPoint,
      floorplanMarqueeState.currentPlanPoint,
    )
  }, [floorplanMarqueeState])
  const visibleMarqueeBounds = useMemo(() => {
    if (!(floorplanMarqueeState && activeMarqueeBounds)) {
      return null
    }

    const dragDistance = Math.hypot(
      floorplanMarqueeState.currentPlanPoint[0] - floorplanMarqueeState.startPlanPoint[0],
      floorplanMarqueeState.currentPlanPoint[1] - floorplanMarqueeState.startPlanPoint[1],
    )

    return dragDistance > 0 ? activeMarqueeBounds : null
  }, [activeMarqueeBounds, floorplanMarqueeState])
  const visibleSvgMarqueeBounds = useMemo(() => {
    if (!visibleMarqueeBounds) {
      return null
    }

    return toSvgSelectionBounds(visibleMarqueeBounds)
  }, [visibleMarqueeBounds])
  const siteVertexHandles = useMemo(() => {
    if (!(shouldShowSiteBoundaryHandles && visibleSitePolygon)) {
      return []
    }

    return visibleSitePolygon.polygon.map((point, vertexIndex) => ({
      nodeId: visibleSitePolygon.site.id,
      vertexIndex,
      point: toWallPlanPoint(point),
      isActive:
        siteVertexDragState?.siteId === visibleSitePolygon.site.id &&
        siteVertexDragState.vertexIndex === vertexIndex,
    }))
  }, [shouldShowSiteBoundaryHandles, siteVertexDragState, visibleSitePolygon])
  const siteMidpointHandles = useMemo(() => {
    if (!(shouldShowSiteBoundaryHandles && visibleSitePolygon && !siteVertexDragState)) {
      return []
    }

    return visibleSitePolygon.polygon.map((point, edgeIndex, polygon) => {
      const nextPoint = polygon[(edgeIndex + 1) % polygon.length]
      return {
        nodeId: visibleSitePolygon.site.id,
        edgeIndex,
        point: [
          (point.x + (nextPoint?.x ?? point.x)) / 2,
          (point.y + (nextPoint?.y ?? point.y)) / 2,
        ] as WallPlanPoint,
      }
    })
  }, [shouldShowSiteBoundaryHandles, siteVertexDragState, visibleSitePolygon])

  const draftPreview = useWallDraft((state) => state.preview)
  const draftPolygon = useMemo(() => {
    if (!(levelId && draftPreview && isWallLongEnough(draftPreview.start, draftPreview.end))) {
      return null
    }

    const draftWall = getSharedFloorplanWall(
      buildDraftWall(levelId, draftPreview.start, draftPreview.end, draftPreview.thickness),
    )
    // Keep the live draft preview cheap; full level-wide mitering here runs on every mouse move.
    return getWallPlanFootprint(draftWall, EMPTY_WALL_MITER_DATA)
  }, [draftPreview, levelId])
  const wallDraftLabel = useMemo(() => {
    if (!(draftStart && draftEnd && isWallLongEnough(draftStart, draftEnd))) return null
    const dx = draftEnd[0] - draftStart[0]
    const dy = draftEnd[1] - draftStart[1]
    const screenAngleDeg = (Math.atan2(dy, dx) * 180) / Math.PI + floorplanSceneRotationDeg
    return {
      x: toSvgX((draftStart[0] + draftEnd[0]) / 2),
      y: toSvgY((draftStart[1] + draftEnd[1]) / 2),
      angleDeg: normalizeReadableScreenAngle(screenAngleDeg) - floorplanSceneRotationDeg,
      text: formatLength(Math.hypot(dx, dy), lengthUnitFor(unit), lengthFormatFor(unit)),
    }
  }, [draftEnd, draftStart, floorplanSceneRotationDeg, unit])
  const draftPolygonPoints = useMemo(() => {
    if (isRoofBuildActive && roofDraftStart && roofDraftEnd) {
      const minX = Math.min(roofDraftStart[0], roofDraftEnd[0])
      const maxX = Math.max(roofDraftStart[0], roofDraftEnd[0])
      const minY = Math.min(roofDraftStart[1], roofDraftEnd[1])
      const maxY = Math.max(roofDraftStart[1], roofDraftEnd[1])

      if (Math.abs(maxX - minX) >= 1e-6 || Math.abs(maxY - minY) >= 1e-6) {
        return formatPolygonPoints([
          { x: minX, y: minY },
          { x: maxX, y: minY },
          { x: maxX, y: maxY },
          { x: minX, y: maxY },
        ])
      }
    }

    return draftPolygon ? formatPolygonPoints(draftPolygon) : null
  }, [draftPolygon, isRoofBuildActive, roofDraftEnd, roofDraftStart])
  const fenceDraftSegment = useMemo(() => {
    if (!(isFenceBuildActive && fenceDraftStart && fenceDraftEnd)) {
      return null
    }

    if (getPlanPointDistance(toPoint2D(fenceDraftStart), toPoint2D(fenceDraftEnd)) < 1e-6) {
      return null
    }

    return {
      x1: toSvgX(fenceDraftStart[0]),
      y1: toSvgY(fenceDraftStart[1]),
      x2: toSvgX(fenceDraftEnd[0]),
      y2: toSvgY(fenceDraftEnd[1]),
    }
  }, [fenceDraftEnd, fenceDraftStart, isFenceBuildActive])
  const activePolygonDraftPoints = useMemo(() => {
    if (isCeilingBuildActive) {
      return ceilingDraftPoints
    }

    if (isZoneBuildActive) {
      return zoneDraftPoints
    }

    if (isSlabBuildActive) {
      return slabDraftPoints
    }

    return [] as WallPlanPoint[]
  }, [
    ceilingDraftPoints,
    isCeilingBuildActive,
    isSlabBuildActive,
    isZoneBuildActive,
    slabDraftPoints,
    zoneDraftPoints,
  ])
  const polygonDraftPolylinePoints = useMemo(() => {
    if (!(isPolygonDraftBuildActive && cursorPoint && activePolygonDraftPoints.length > 0)) {
      return null
    }

    return formatPolygonPoints([...activePolygonDraftPoints.map(toPoint2D), toPoint2D(cursorPoint)])
  }, [activePolygonDraftPoints, cursorPoint, isPolygonDraftBuildActive])
  const polygonDraftPolygonPoints = useMemo(() => {
    if (!(isPolygonDraftBuildActive && cursorPoint && activePolygonDraftPoints.length >= 2)) {
      return null
    }

    return formatPolygonPoints([...activePolygonDraftPoints.map(toPoint2D), toPoint2D(cursorPoint)])
  }, [activePolygonDraftPoints, cursorPoint, isPolygonDraftBuildActive])
  const polygonDraftClosingSegment = useMemo(() => {
    if (!(isPolygonDraftBuildActive && cursorPoint && activePolygonDraftPoints.length >= 2)) {
      return null
    }

    const firstPoint = activePolygonDraftPoints[0]
    if (!firstPoint) {
      return null
    }

    return {
      x1: toSvgX(cursorPoint[0]),
      y1: toSvgY(cursorPoint[1]),
      x2: toSvgX(firstPoint[0]),
      y2: toSvgY(firstPoint[1]),
    }
  }, [activePolygonDraftPoints, cursorPoint, isPolygonDraftBuildActive])

  return {
    selectedIdSet,
    highlightedFloorplanIdSet,
    visibleSvgMarqueeBounds,
    siteVertexHandles,
    siteMidpointHandles,
    draftPolygonPoints,
    wallDraftLabel,
    fenceDraftSegment,
    activePolygonDraftPoints,
    polygonDraftPolylinePoints,
    polygonDraftPolygonPoints,
    polygonDraftClosingSegment,
  }
}

export type UseFloorplanSelectionAndDraftsResult = ReturnType<typeof useFloorplanSelectionAndDrafts>
