'use client'

import { emitter, SlabNode, useScene, ZoneNode as ZoneNodeSchema } from '@pascal-app/core'
import { useCallback, useEffect } from 'react'
import { markToolCancelConsumed } from '../../../../hooks/use-keyboard'
import { sfxEmitter } from '../../../../lib/sfx-bus'
import { cancelWallDraft } from '../../../../store/use-wall-draft'
import type { WallPlanPoint } from '../../../tools/wall/wall-drafting'
import { PALETTE_COLORS } from '../../../ui/primitives/color-dot'
import type { UseFloorplanPanelStateResult } from './use-panel-state'
import type { UseFloorplanToolStateResult } from './use-tool-state'

type UseFloorplanDraftsInput = Pick<
  UseFloorplanPanelStateResult,
  | 'wallEndpointDragRef'
  | 'wallCurveDragRef'
  | 'levelId'
  | 'setSelection'
  | 'setFenceDraftStart'
  | 'setFenceDraftEnd'
  | 'setRoofDraftStart'
  | 'setRoofDraftEnd'
  | 'setCeilingDraftPoints'
  | 'setSlabDraftPoints'
  | 'setZoneDraftPoints'
  | 'setSiteBoundaryDraft'
  | 'setSiteVertexDragState'
  | 'setCursorPoint'
  | 'setWallEndpointDraft'
  | 'setWallCurveDraft'
  | 'setHoveredEndpointId'
  | 'setHoveredWallCurveHandleId'
  | 'setHoveredSiteHandleId'
> &
  Pick<
    UseFloorplanToolStateResult,
    'isWallBuildActive' | 'isPolygonDraftBuildActive' | 'isFenceBuildActive' | 'isRoofBuildActive'
  >

export function useFloorplanDrafts({
  wallEndpointDragRef,
  wallCurveDragRef,
  levelId,
  setSelection,
  setFenceDraftStart,
  setFenceDraftEnd,
  setRoofDraftStart,
  setRoofDraftEnd,
  setCeilingDraftPoints,
  setSlabDraftPoints,
  setZoneDraftPoints,
  setSiteBoundaryDraft,
  setSiteVertexDragState,
  setCursorPoint,
  setWallEndpointDraft,
  setWallCurveDraft,
  setHoveredEndpointId,
  setHoveredWallCurveHandleId,
  setHoveredSiteHandleId,
  isWallBuildActive,
  isPolygonDraftBuildActive,
  isFenceBuildActive,
  isRoofBuildActive,
}: UseFloorplanDraftsInput) {
  const clearFencePlacementDraft = useCallback(() => {
    setFenceDraftStart(null)
    setFenceDraftEnd(null)
  }, [setFenceDraftEnd, setFenceDraftStart])
  const clearRoofPlacementDraft = useCallback(() => {
    setRoofDraftStart(null)
    setRoofDraftEnd(null)
  }, [setRoofDraftEnd, setRoofDraftStart])
  const clearCeilingPlacementDraft = useCallback(() => {
    setCeilingDraftPoints([])
  }, [setCeilingDraftPoints])
  const clearSlabPlacementDraft = useCallback(() => {
    setSlabDraftPoints([])
  }, [setSlabDraftPoints])
  const clearZonePlacementDraft = useCallback(() => {
    setZoneDraftPoints([])
  }, [setZoneDraftPoints])

  const clearWallEndpointDrag = useCallback(() => {
    wallEndpointDragRef.current = null
    setWallEndpointDraft(null)
    setHoveredEndpointId(null)
  }, [setHoveredEndpointId, setWallEndpointDraft, wallEndpointDragRef])
  const clearWallCurveDrag = useCallback(() => {
    wallCurveDragRef.current = null
    setWallCurveDraft(null)
    setHoveredWallCurveHandleId(null)
  }, [setHoveredWallCurveHandleId, setWallCurveDraft, wallCurveDragRef])
  const clearSiteBoundaryInteraction = useCallback(() => {
    setSiteVertexDragState(null)
    setSiteBoundaryDraft(null)
    setHoveredSiteHandleId(null)
  }, [setHoveredSiteHandleId, setSiteBoundaryDraft, setSiteVertexDragState])

  const clearDraft = useCallback(() => {
    clearFencePlacementDraft()
    clearRoofPlacementDraft()
    clearCeilingPlacementDraft()
    clearSlabPlacementDraft()
    clearZonePlacementDraft()
    clearWallEndpointDrag()
    clearWallCurveDrag()
    clearSiteBoundaryInteraction()
    setCursorPoint(null)
  }, [
    clearFencePlacementDraft,
    clearCeilingPlacementDraft,
    clearRoofPlacementDraft,
    clearWallCurveDrag,
    clearSiteBoundaryInteraction,
    clearSlabPlacementDraft,
    clearWallEndpointDrag,
    clearZonePlacementDraft,
    setCursorPoint,
  ])

  useEffect(() => {
    if (isWallBuildActive || isFenceBuildActive || isRoofBuildActive || isPolygonDraftBuildActive) {
      return
    }

    clearDraft()
  }, [
    clearDraft,
    isFenceBuildActive,
    isPolygonDraftBuildActive,
    isRoofBuildActive,
    isWallBuildActive,
  ])

  // The run belongs to the wall tool on this level.
  useEffect(
    () => () => {
      cancelWallDraft()
    },
    [isWallBuildActive, levelId],
  )

  useEffect(() => {
    const handleCancel = () => {
      if (cancelWallDraft()) markToolCancelConsumed()
      clearDraft()
    }

    emitter.on('tool:cancel', handleCancel)
    return () => {
      emitter.off('tool:cancel', handleCancel)
    }
  }, [clearDraft])

  const createSlabOnCurrentLevel = useCallback(
    (points: WallPlanPoint[]) => {
      if (!levelId) {
        return null
      }

      const { createNode, nodes } = useScene.getState()
      const slabCount = Object.values(nodes).filter((node) => node.type === 'slab').length
      const slab = SlabNode.parse({
        name: `Slab ${slabCount + 1}`,
        polygon: points.map(([x, z]) => [x, z] as [number, number]),
      })

      createNode(slab, levelId)
      sfxEmitter.emit('sfx:structure-build')
      setSelection({ selectedIds: [slab.id] })
      return slab.id
    },
    [levelId, setSelection],
  )
  const createZoneOnCurrentLevel = useCallback(
    (points: WallPlanPoint[]) => {
      if (!levelId) {
        return null
      }

      const { createNode, nodes } = useScene.getState()
      const zoneCount = Object.values(nodes).filter((node) => node.type === 'zone').length
      const zone = ZoneNodeSchema.parse({
        color: PALETTE_COLORS[zoneCount % PALETTE_COLORS.length],
        name: `Zone ${zoneCount + 1}`,
        polygon: points.map(([x, z]) => [x, z] as [number, number]),
      })

      createNode(zone, levelId)
      sfxEmitter.emit('sfx:structure-build')
      setSelection({ zoneId: zone.id })
      return zone.id
    },
    [levelId, setSelection],
  )

  return {
    clearFencePlacementDraft,
    clearRoofPlacementDraft,
    clearCeilingPlacementDraft,
    clearWallEndpointDrag,
    clearWallCurveDrag,
    clearSiteBoundaryInteraction,
    clearDraft,
    createSlabOnCurrentLevel,
    createZoneOnCurrentLevel,
  }
}

export type UseFloorplanDraftsResult = ReturnType<typeof useFloorplanDrafts>
