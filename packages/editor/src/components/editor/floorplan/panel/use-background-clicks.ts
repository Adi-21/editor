'use client'

import {
  type AnyNodeId,
  formatLength,
  isImperialSystem,
  lengthFormatFor,
  lengthUnitFor,
  useScene,
} from '@pascal-app/core'
import { useViewer } from '@pascal-app/viewer'
import { type MouseEvent as ReactMouseEvent, useCallback } from 'react'
import useEditor from '../../../../store/use-editor'
import { snapWallDraftPoint } from '../../../tools/wall/wall-drafting'
import { resolveFloorplanBackgroundSelection } from '../../floorplan-background-selection'
import { useFloorplanBackgroundPlacement } from '../../use-floorplan-background-placement'
import { useFloorplanHitTesting } from '../../use-floorplan-hit-testing'
import { getSnappedFloorplanPoint, snapPolygonDraftPoint, toPoint2D } from '../geometry'
import { getOpeningCenterLine } from '../openings'
import { getSelectionModifierKeys } from '../selection'
import { findClosestWallPoint } from '../walls'
import type { UseFloorplanClientPointResult } from './use-client-point'
import type { UseFloorplanDraftsResult } from './use-drafts'
import type { UseFloorplanPanelStateResult } from './use-panel-state'
import type { UseFloorplanPlacementHandlersResult } from './use-placement-handlers'
import type { UseFloorplanPointerEventsResult } from './use-pointer-events'
import type { UseFloorplanSceneEntriesResult } from './use-scene-entries'
import type { UseFloorplanSelectionAndDraftsResult } from './use-selection-and-drafts'
import type { UseFloorplanToolStateResult } from './use-tool-state'
import type { UseFloorplanViewportResult } from './use-viewport'

type UseFloorplanBackgroundClicksInput = Pick<
  UseFloorplanPanelStateResult,
  | 'levelId'
  | 'setSelection'
  | 'unit'
  | 'setSelectedReferenceId'
  | 'phase'
  | 'structureLayer'
  | 'fences'
  | 'walls'
  | 'levelNode'
  | 'draftStart'
  | 'fenceDraftStart'
  | 'setFenceDraftStart'
  | 'setFenceDraftEnd'
  | 'roofDraftStart'
  | 'setRoofDraftStart'
  | 'setRoofDraftEnd'
  | 'ceilingDraftPoints'
  | 'referenceScaleDraft'
  | 'setReferenceScaleDraft'
  | 'setPendingReferenceScale'
  | 'setReferenceScaleValue'
  | 'setReferenceScaleUnit'
  | 'setCursorPoint'
  | 'shiftPressed'
> &
  Pick<
    UseFloorplanSceneEntriesResult,
    | 'displayWallPolygons'
    | 'openingsPolygons'
    | 'displaySlabPolygons'
    | 'displayCeilingPolygons'
    | 'floorplanColumnEntries'
    | 'floorplanItemEntries'
    | 'floorplanElevatorEntries'
    | 'floorplanStairEntries'
    | 'floorplanRoofEntries'
  > &
  Pick<
    UseFloorplanToolStateResult,
    | 'isWallBuildActive'
    | 'isCeilingBuildActive'
    | 'isZoneBuildActive'
    | 'isPolygonBuildActive'
    | 'isPolygonDraftBuildActive'
    | 'isOpeningPlacementActive'
    | 'isFenceBuildActive'
    | 'isRoofBuildActive'
    | 'isFloorplanGridInteractionActive'
    | 'floorplanOpeningLocalY'
    | 'canSelectElementFloorplanGeometry'
    | 'canSelectFloorplanZones'
    | 'isFloorplanItemContextActive'
    | 'visibleZonePolygons'
  > &
  Pick<UseFloorplanSelectionAndDraftsResult, 'activePolygonDraftPoints'> &
  Pick<UseFloorplanViewportResult, 'floorplanWallHitTolerance' | 'floorplanOpeningHitTolerance'> &
  Pick<UseFloorplanClientPointResult, 'getPlanPointFromClientPoint'> &
  Pick<UseFloorplanDraftsResult, 'clearFencePlacementDraft' | 'clearRoofPlacementDraft'> &
  Pick<UseFloorplanPointerEventsResult, 'emitFloorplanGridEvent'> &
  Pick<
    UseFloorplanPlacementHandlersResult,
    | 'handleSlabPlacementPoint'
    | 'handleSlabPlacementConfirm'
    | 'handleCeilingPlacementPoint'
    | 'handleCeilingPlacementConfirm'
    | 'handleZonePlacementPoint'
    | 'handleZonePlacementConfirm'
    | 'handleWallPlacementPoint'
  >

export function useFloorplanBackgroundClicks({
  levelId,
  setSelection,
  unit,
  setSelectedReferenceId,
  phase,
  structureLayer,
  fences,
  walls,
  levelNode,
  draftStart,
  fenceDraftStart,
  setFenceDraftStart,
  setFenceDraftEnd,
  roofDraftStart,
  setRoofDraftStart,
  setRoofDraftEnd,
  ceilingDraftPoints,
  referenceScaleDraft,
  setReferenceScaleDraft,
  setPendingReferenceScale,
  setReferenceScaleValue,
  setReferenceScaleUnit,
  setCursorPoint,
  shiftPressed,
  displayWallPolygons,
  openingsPolygons,
  displaySlabPolygons,
  displayCeilingPolygons,
  floorplanColumnEntries,
  floorplanItemEntries,
  floorplanElevatorEntries,
  floorplanStairEntries,
  floorplanRoofEntries,
  isWallBuildActive,
  isCeilingBuildActive,
  isZoneBuildActive,
  isPolygonBuildActive,
  isPolygonDraftBuildActive,
  isOpeningPlacementActive,
  isFenceBuildActive,
  isRoofBuildActive,
  isFloorplanGridInteractionActive,
  floorplanOpeningLocalY,
  canSelectElementFloorplanGeometry,
  canSelectFloorplanZones,
  isFloorplanItemContextActive,
  visibleZonePolygons,
  activePolygonDraftPoints,
  floorplanWallHitTolerance,
  floorplanOpeningHitTolerance,
  getPlanPointFromClientPoint,
  clearFencePlacementDraft,
  clearRoofPlacementDraft,
  emitFloorplanGridEvent,
  handleSlabPlacementPoint,
  handleSlabPlacementConfirm,
  handleCeilingPlacementPoint,
  handleCeilingPlacementConfirm,
  handleZonePlacementPoint,
  handleZonePlacementConfirm,
  handleWallPlacementPoint,
}: UseFloorplanBackgroundClicksInput) {
  const { getFloorplanHitIdAtPoint, getFloorplanSelectionIdsInBounds } = useFloorplanHitTesting({
    ceilingPolygons: displayCeilingPolygons,
    columnPolygons: floorplanColumnEntries,
    displaySlabPolygons,
    displayWallPolygons,
    floorplanElevatorEntries,
    floorplanItemEntries,
    floorplanOpeningHitTolerance,
    floorplanRoofEntries,
    floorplanStairEntries,
    floorplanWallHitTolerance,
    getOpeningCenterLine,
    isFloorplanItemContextActive,
    openingsPolygons,
    phase,
    toPoint2D,
  })
  const { handleBackgroundPlacementClick } = useFloorplanBackgroundPlacement({
    activePolygonDraftPoints,
    ceilingDraftPoints,
    clearFencePlacementDraft,
    clearRoofPlacementDraft,
    emitFloorplanGridEvent,
    fenceDraftStart,
    fences,
    findClosestWallPoint,
    floorplanOpeningLocalY,
    getSnappedFloorplanPoint,
    handleCeilingPlacementPoint,
    handleSlabPlacementPoint,
    handleWallPlacementPoint,
    handleZonePlacementPoint,
    isCeilingBuildActive,
    isFenceBuildActive,
    isFloorplanGridInteractionActive,
    isOpeningPlacementActive,
    isPolygonBuildActive,
    isRoofBuildActive,
    isWallBuildActive,
    isZoneBuildActive,
    roofDraftStart,
    setCursorPoint,
    setFenceDraftEnd,
    setFenceDraftStart,
    setRoofDraftEnd,
    setRoofDraftStart,
    shiftPressed,
    snapPolygonDraftPoint,
    snapWallDraftPoint,
    toPoint2D,
    walls,
  })

  const handleBackgroundClick = useCallback(
    (event: ReactMouseEvent<SVGSVGElement>) => {
      if (isPolygonBuildActive && event.detail >= 2) {
        return
      }

      const planPoint = getPlanPointFromClientPoint(event.clientX, event.clientY)
      if (!planPoint) {
        return
      }

      if (referenceScaleDraft) {
        event.preventDefault()
        event.stopPropagation()

        emitFloorplanGridEvent('click', planPoint, event)

        if (!referenceScaleDraft.start) {
          setReferenceScaleDraft({
            ...referenceScaleDraft,
            start: planPoint,
            cursor: planPoint,
          })
          setCursorPoint(planPoint)
          return
        }

        const measuredLengthUnits = Math.hypot(
          planPoint[0] - referenceScaleDraft.start[0],
          planPoint[1] - referenceScaleDraft.start[1],
        )

        if (measuredLengthUnits < 1e-6) {
          return
        }

        setPendingReferenceScale({
          guideId: referenceScaleDraft.guideId,
          start: referenceScaleDraft.start,
          end: planPoint,
          measuredLengthUnits,
        })
        setReferenceScaleValue(
          formatLength(measuredLengthUnits, lengthUnitFor(unit), lengthFormatFor(unit)),
        )
        setReferenceScaleUnit(isImperialSystem(unit) ? 'ft' : 'm')
        setReferenceScaleDraft(null)
        setCursorPoint(null)
        return
      }

      if (handleBackgroundPlacementClick(planPoint, event, draftStart)) {
        return
      }

      const modifierKeys = getSelectionModifierKeys(event)

      const backgroundSelection = resolveFloorplanBackgroundSelection({
        canSelectElementFloorplanGeometry,
        canSelectFloorplanZones,
        currentSelectedIds: useViewer.getState().selection.selectedIds,
        getFloorplanHitIdAtPoint,
        isWallBuildActive,
        modifierKeys,
        planPoint,
        structureLayer,
        toPoint2D,
        visibleZonePolygons,
      })

      if (backgroundSelection.handled) {
        setSelectedReferenceId(null)

        if (backgroundSelection.kind === 'select-zone') {
          setSelection({ zoneId: backgroundSelection.zoneId })
          return
        }

        if (backgroundSelection.kind === 'select-elements') {
          if (!(levelId && levelNode) || levelNode.type !== 'level') {
            setSelection({ selectedIds: backgroundSelection.selectedIds })
          } else {
            const { selection } = useViewer.getState()
            const nodes = useScene.getState().nodes
            const updates: Parameters<typeof setSelection>[0] = {
              selectedIds: backgroundSelection.selectedIds,
            }

            if (levelId !== selection.levelId) {
              updates.levelId = levelId
            }

            const parentNode = levelNode.parentId ? nodes[levelNode.parentId as AnyNodeId] : null
            if (parentNode?.type === 'building' && parentNode.id !== selection.buildingId) {
              updates.buildingId = parentNode.id
            }

            setSelection(updates)
          }
          return
        }

        if (backgroundSelection.kind === 'clear-zones') {
          setSelection({ zoneId: null })
          // Return to structure select (same as 3D grid click)
          useEditor.getState().setStructureLayer('elements')
          useEditor.getState().setMode('select')
          return
        }

        if (!backgroundSelection.preserveSelection) {
          setSelection({ selectedIds: [] })
        }
        return
      }
    },
    [
      draftStart,
      getPlanPointFromClientPoint,
      handleBackgroundPlacementClick,
      canSelectElementFloorplanGeometry,
      canSelectFloorplanZones,
      isPolygonBuildActive,
      isWallBuildActive,
      levelId,
      levelNode,
      referenceScaleDraft,
      setSelectedReferenceId,
      setSelection,
      structureLayer,
      getFloorplanHitIdAtPoint,
      unit,
      visibleZonePolygons,
      emitFloorplanGridEvent,
      setCursorPoint,
      setReferenceScaleDraft,
      setReferenceScaleValue,
      setPendingReferenceScale,
      setReferenceScaleUnit,
    ],
  )
  const handleBackgroundDoubleClick = useCallback(
    (event: ReactMouseEvent<SVGSVGElement>) => {
      if (!(isPolygonDraftBuildActive && !isRoofBuildActive)) {
        return
      }

      const planPoint = getPlanPointFromClientPoint(event.clientX, event.clientY)
      if (!planPoint) {
        return
      }

      const snappedPoint = snapPolygonDraftPoint({
        point: planPoint,
        start: activePolygonDraftPoints[activePolygonDraftPoints.length - 1],
        angleSnap: activePolygonDraftPoints.length > 0 && !shiftPressed,
      })

      if (isCeilingBuildActive) {
        emitFloorplanGridEvent('double-click', planPoint, event)
        handleCeilingPlacementConfirm(snappedPoint)
        return
      }

      if (isZoneBuildActive) {
        handleZonePlacementConfirm(snappedPoint)
      } else {
        handleSlabPlacementConfirm(snappedPoint)
      }
    },
    [
      activePolygonDraftPoints,
      emitFloorplanGridEvent,
      handleCeilingPlacementConfirm,
      getPlanPointFromClientPoint,
      handleSlabPlacementConfirm,
      handleZonePlacementConfirm,
      isCeilingBuildActive,
      isPolygonDraftBuildActive,
      isRoofBuildActive,
      isZoneBuildActive,
      shiftPressed,
    ],
  )

  return {
    getFloorplanHitIdAtPoint,
    getFloorplanSelectionIdsInBounds,
    handleBackgroundClick,
    handleBackgroundDoubleClick,
  }
}

export type UseFloorplanBackgroundClicksResult = ReturnType<typeof useFloorplanBackgroundClicks>
