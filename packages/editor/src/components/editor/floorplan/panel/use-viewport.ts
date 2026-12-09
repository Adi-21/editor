'use client'

import { useEffect, useMemo } from 'react'
import {
  FALLBACK_VIEW_SIZE,
  FLOORPLAN_GUIDE_HANDLE_HINT_OFFSET,
  FLOORPLAN_GUIDE_HANDLE_HINT_PADDING_X,
  FLOORPLAN_GUIDE_HANDLE_HINT_PADDING_Y,
  FLOORPLAN_OPENING_HIT_STROKE_WIDTH,
  FLOORPLAN_PADDING,
  FLOORPLAN_WALL_HIT_STROKE_WIDTH,
} from '../constants'
import {
  clamp,
  floorplanViewportEquals,
  projectSvgPointToSurface,
  rotateSvgPoint,
  toSvgPlanPoint,
  toSvgPoint,
} from '../geometry'
import {
  getGuideCenterSvgPoint,
  getGuideCornerSvgPoint,
  getGuideHeight,
  getGuideWidth,
} from '../guides'
import type { GuideHandleHintAnchor } from '../types'
import type { UseFloorplanPanelStateResult } from './use-panel-state'
import type { UseFloorplanSceneEntriesResult } from './use-scene-entries'
import type { UseFloorplanToolStateResult } from './use-tool-state'

type UseFloorplanViewportInput = Pick<
  UseFloorplanPanelStateResult,
  | 'viewportHostRef'
  | 'containerRef'
  | 'hasUserAdjustedViewportRef'
  | 'previousLevelIdRef'
  | 'levelId'
  | 'showGuides'
  | 'movingNode'
  | 'curvingWall'
  | 'curvingFence'
  | 'movingFenceEndpoint'
  | 'floorplanSceneRotationDeg'
  | 'siteVertexDragState'
  | 'cursorPoint'
  | 'floorplanCursorPosition'
  | 'setHoveredGuideCorner'
  | 'hoveredGuideCorner'
  | 'setPanelRect'
  | 'setIsPanelReady'
  | 'surfaceSize'
  | 'setSurfaceSize'
  | 'setViewport'
  | 'viewport'
> &
  Pick<
    UseFloorplanSceneEntriesResult,
    | 'selectedGuide'
    | 'selectedGuideDimensions'
    | 'floorplanFenceEntries'
    | 'wallPolygons'
    | 'displaySlabPolygons'
    | 'displayCeilingPolygons'
    | 'floorplanItemEntries'
    | 'floorplanElevatorEntries'
    | 'floorplanStairEntries'
    | 'floorplanRoofEntries'
  > &
  Pick<
    UseFloorplanToolStateResult,
    | 'isPolygonDraftBuildActive'
    | 'canInteractWithGuides'
    | 'visibleSitePolygon'
    | 'visibleZonePolygons'
  >

export function useFloorplanViewport({
  viewportHostRef,
  containerRef,
  hasUserAdjustedViewportRef,
  previousLevelIdRef,
  levelId,
  showGuides,
  movingNode,
  curvingWall,
  curvingFence,
  movingFenceEndpoint,
  floorplanSceneRotationDeg,
  siteVertexDragState,
  cursorPoint,
  floorplanCursorPosition,
  setHoveredGuideCorner,
  hoveredGuideCorner,
  setPanelRect,
  setIsPanelReady,
  surfaceSize,
  setSurfaceSize,
  setViewport,
  viewport,
  selectedGuide,
  selectedGuideDimensions,
  floorplanFenceEntries,
  wallPolygons,
  displaySlabPolygons,
  displayCeilingPolygons,
  floorplanItemEntries,
  floorplanElevatorEntries,
  floorplanStairEntries,
  floorplanRoofEntries,
  isPolygonDraftBuildActive,
  canInteractWithGuides,
  visibleSitePolygon,
  visibleZonePolygons,
}: UseFloorplanViewportInput) {
  const svgAspectRatio = surfaceSize.width / surfaceSize.height || 1

  const fittedViewport = useMemo(() => {
    const allPoints = [
      ...(visibleSitePolygon ? visibleSitePolygon.polygon : []),
      ...displayCeilingPolygons.flatMap((entry) => entry.polygon),
      ...displaySlabPolygons.flatMap((entry) => entry.polygon),
      ...floorplanElevatorEntries.flatMap((entry) => entry.polygon),
      ...floorplanFenceEntries.flatMap((entry) => entry.centerline),
      ...floorplanItemEntries.flatMap((entry) => entry.polygon),
      ...floorplanRoofEntries.flatMap((entry) =>
        entry.segments.flatMap((segmentEntry) => segmentEntry.polygon),
      ),
      ...floorplanStairEntries.flatMap((entry) => entry.hitPolygons.flat()),
      ...visibleZonePolygons.flatMap((entry) => entry.polygon),
      ...wallPolygons.flatMap((entry) => entry.polygon),
    ]

    if (allPoints.length === 0) {
      return {
        centerX: 0,
        centerY: 0,
        width: Math.max(FALLBACK_VIEW_SIZE, FALLBACK_VIEW_SIZE * svgAspectRatio),
      }
    }

    let minX = Number.POSITIVE_INFINITY
    let maxX = Number.NEGATIVE_INFINITY
    let minY = Number.POSITIVE_INFINITY
    let maxY = Number.NEGATIVE_INFINITY

    for (const point of allPoints) {
      const svgPoint = toSvgPoint(point)
      minX = Math.min(minX, svgPoint.x)
      maxX = Math.max(maxX, svgPoint.x)
      minY = Math.min(minY, svgPoint.y)
      maxY = Math.max(maxY, svgPoint.y)
    }

    const rawWidth = maxX - minX
    const rawHeight = maxY - minY
    const paddedWidth = rawWidth + FLOORPLAN_PADDING * 2
    const paddedHeight = rawHeight + FLOORPLAN_PADDING * 2
    const width = Math.max(FALLBACK_VIEW_SIZE, paddedWidth, paddedHeight * svgAspectRatio)
    const centerX = (minX + maxX) / 2
    const centerY = (minY + maxY) / 2

    return {
      centerX,
      centerY,
      width,
    }
  }, [
    displayCeilingPolygons,
    displaySlabPolygons,
    floorplanElevatorEntries,
    floorplanFenceEntries,
    floorplanItemEntries,
    floorplanRoofEntries,
    floorplanStairEntries,
    svgAspectRatio,
    visibleSitePolygon,
    visibleZonePolygons,
    wallPolygons,
  ])

  useEffect(() => {
    const host = viewportHostRef.current
    if (!host) {
      return
    }

    const updateSize = () => {
      const rect = host.getBoundingClientRect()
      setSurfaceSize({
        width: Math.max(rect.width, 1),
        height: Math.max(rect.height, 1),
      })
    }

    updateSize()

    const resizeObserver = new ResizeObserver(updateSize)
    resizeObserver.observe(host)
    return () => {
      resizeObserver.disconnect()
    }
  }, [setSurfaceSize, viewportHostRef])

  // Track actual container position and size for SVG coordinate transforms
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const update = () => {
      const rect = el.getBoundingClientRect()
      setPanelRect({
        x: rect.left,
        y: rect.top,
        width: rect.width,
        height: rect.height,
      })
      setIsPanelReady(true)
    }
    const observer = new ResizeObserver(update)
    observer.observe(el)
    window.addEventListener('resize', update)
    update()
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', update)
    }
  }, [containerRef, setIsPanelReady, setPanelRect])

  useEffect(() => {
    const levelChanged = previousLevelIdRef.current !== (levelId ?? null)

    if (levelChanged) {
      previousLevelIdRef.current = levelId ?? null
      hasUserAdjustedViewportRef.current = false
      setViewport((current) =>
        floorplanViewportEquals(current, fittedViewport) ? current : fittedViewport,
      )
      return
    }

    // While the cursor drives live geometry (items, drafts, moves), `fittedViewport` changes every
    // pointermove. Syncing `viewport` here would call setState in a tight loop (max update depth).
    const transientFloorplanFit =
      cursorPoint != null ||
      movingNode != null ||
      movingFenceEndpoint != null ||
      curvingWall != null ||
      curvingFence != null ||
      siteVertexDragState != null ||
      isPolygonDraftBuildActive

    if (!(hasUserAdjustedViewportRef.current || transientFloorplanFit)) {
      setViewport((current) =>
        floorplanViewportEquals(current, fittedViewport) ? current : fittedViewport,
      )
    }
  }, [
    curvingFence,
    curvingWall,
    cursorPoint,
    fittedViewport,
    isPolygonDraftBuildActive,
    levelId,
    movingFenceEndpoint,
    movingNode,
    siteVertexDragState,
    hasUserAdjustedViewportRef,
    previousLevelIdRef,
    setViewport,
  ])

  const viewBox = useMemo(() => {
    const currentViewport = viewport ?? fittedViewport
    const width = currentViewport.width
    const height = width / svgAspectRatio

    return {
      minX: currentViewport.centerX - width / 2,
      minY: currentViewport.centerY - height / 2,
      width,
      height,
    }
  }, [fittedViewport, svgAspectRatio, viewport])
  const floorplanWorldUnitsPerPixel = useMemo(() => {
    const widthUnitsPerPixel = viewBox.width / Math.max(surfaceSize.width, 1)
    const heightUnitsPerPixel = viewBox.height / Math.max(surfaceSize.height, 1)

    return (widthUnitsPerPixel + heightUnitsPerPixel) / 2
  }, [surfaceSize.height, surfaceSize.width, viewBox.height, viewBox.width])
  const floorplanWallHitTolerance = useMemo(
    () => floorplanWorldUnitsPerPixel * (FLOORPLAN_WALL_HIT_STROKE_WIDTH / 2),
    [floorplanWorldUnitsPerPixel],
  )
  const floorplanOpeningHitTolerance = useMemo(
    () => floorplanWorldUnitsPerPixel * (FLOORPLAN_OPENING_HIT_STROKE_WIDTH / 2),
    [floorplanWorldUnitsPerPixel],
  )
  const wallSelectionHatchSpacing = useMemo(
    () => Math.max(floorplanWorldUnitsPerPixel * 12, 0.0001),
    [floorplanWorldUnitsPerPixel],
  )
  const wallSelectionHatchStrokeWidth = useMemo(
    () => Math.max(floorplanWorldUnitsPerPixel * 0.25, 0.0001),
    [floorplanWorldUnitsPerPixel],
  )
  const slabSelectionHatchStrokeWidth = useMemo(
    () => Math.max(floorplanWorldUnitsPerPixel * 0.55, 0.0001),
    [floorplanWorldUnitsPerPixel],
  )
  const floorplanCursorAnchorPosition = useMemo(() => {
    if (
      cursorPoint &&
      surfaceSize.width > 0 &&
      surfaceSize.height > 0 &&
      viewBox.width > 0 &&
      viewBox.height > 0
    ) {
      return projectSvgPointToSurface(
        rotateSvgPoint(toSvgPlanPoint(cursorPoint), floorplanSceneRotationDeg),
        viewBox,
        surfaceSize,
      )
    }

    return floorplanCursorPosition
  }, [
    cursorPoint,
    floorplanCursorPosition,
    floorplanSceneRotationDeg,
    surfaceSize,
    surfaceSize.height,
    surfaceSize.width,
    viewBox,
  ])

  useEffect(() => {
    setHoveredGuideCorner(null)
  }, [setHoveredGuideCorner])

  useEffect(() => {
    if (!(selectedGuide && showGuides && canInteractWithGuides)) {
      setHoveredGuideCorner(null)
    }
  }, [canInteractWithGuides, selectedGuide, showGuides, setHoveredGuideCorner])

  const guideHandleHintAnchor = useMemo<GuideHandleHintAnchor | null>(() => {
    if (
      !(
        hoveredGuideCorner &&
        selectedGuide &&
        selectedGuideDimensions &&
        surfaceSize.width > 0 &&
        surfaceSize.height > 0 &&
        viewBox.width > 0 &&
        viewBox.height > 0
      )
    ) {
      return null
    }

    const aspectRatio = selectedGuideDimensions.width / selectedGuideDimensions.height
    if (!(aspectRatio > 0)) {
      return null
    }

    const planWidth = getGuideWidth(selectedGuide.scale)
    const planHeight = getGuideHeight(planWidth, aspectRatio)
    const centerSvg = getGuideCenterSvgPoint(selectedGuide)
    const handleSvg = getGuideCornerSvgPoint(
      centerSvg,
      planWidth,
      planHeight,
      -selectedGuide.rotation[1],
      hoveredGuideCorner,
    )

    const centerPosition = projectSvgPointToSurface(
      rotateSvgPoint(centerSvg, floorplanSceneRotationDeg),
      viewBox,
      surfaceSize,
    )
    const handlePosition = projectSvgPointToSurface(
      rotateSvgPoint(handleSvg, floorplanSceneRotationDeg),
      viewBox,
      surfaceSize,
    )

    if (!(centerPosition && handlePosition)) {
      return null
    }

    const centerX = centerPosition.x
    const centerY = centerPosition.y
    const handleX = handlePosition.x
    const handleY = handlePosition.y

    let directionX = handleX - centerX
    let directionY = handleY - centerY
    const directionLength = Math.hypot(directionX, directionY)

    if (directionLength > 0.001) {
      directionX /= directionLength
      directionY /= directionLength
    } else {
      directionX = 1
      directionY = 0
    }

    const minX = Math.min(FLOORPLAN_GUIDE_HANDLE_HINT_PADDING_X, surfaceSize.width / 2)
    const maxX = Math.max(surfaceSize.width - FLOORPLAN_GUIDE_HANDLE_HINT_PADDING_X, minX)
    const minY = Math.min(FLOORPLAN_GUIDE_HANDLE_HINT_PADDING_Y, surfaceSize.height / 2)
    const maxY = Math.max(surfaceSize.height - FLOORPLAN_GUIDE_HANDLE_HINT_PADDING_Y, minY)

    return {
      x: clamp(handleX + directionX * FLOORPLAN_GUIDE_HANDLE_HINT_OFFSET, minX, maxX),
      y: clamp(handleY + directionY * FLOORPLAN_GUIDE_HANDLE_HINT_OFFSET, minY, maxY),
      directionX,
      directionY,
    }
  }, [
    hoveredGuideCorner,
    floorplanSceneRotationDeg,
    selectedGuide,
    selectedGuideDimensions,
    surfaceSize,
    surfaceSize.height,
    surfaceSize.width,
    viewBox,
  ])

  return {
    svgAspectRatio,
    fittedViewport,
    viewBox,
    floorplanWallHitTolerance,
    floorplanOpeningHitTolerance,
    wallSelectionHatchSpacing,
    wallSelectionHatchStrokeWidth,
    slabSelectionHatchStrokeWidth,
    floorplanCursorAnchorPosition,
    guideHandleHintAnchor,
  }
}

export type UseFloorplanViewportResult = ReturnType<typeof useFloorplanViewport>
