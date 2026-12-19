'use client'

import {
  type AnyNodeId,
  formatLength,
  type GuideNode,
  isImperialSystem,
  parseLength,
} from '@pascal-app/core'
import { useCallback, useEffect } from 'react'
import { guideEmitter } from '../../../../lib/guide-events'
import type { WallPlanPoint } from '../../../tools/wall/wall-drafting'
import { FLOORPLAN_GUIDE_MIN_SCALE } from '../constants'
import type { UseFloorplanPanelStateResult } from './use-panel-state'
import type { UseFloorplanSceneEntriesResult } from './use-scene-entries'

type UseFloorplanReferenceScaleInput = Pick<
  UseFloorplanPanelStateResult,
  | 'setSelection'
  | 'unit'
  | 'setShowGuides'
  | 'setSelectedReferenceId'
  | 'setMode'
  | 'updateNode'
  | 'setReferenceScaleDraft'
  | 'setPendingReferenceScale'
  | 'pendingReferenceScale'
  | 'referenceScaleValue'
  | 'setReferenceScaleUnit'
  | 'referenceScaleUnit'
  | 'setFloorplanSelectionTool'
  | 'setGuideLocked'
  | 'setGuideScaleReferenceVisible'
  | 'clearGuideUi'
> &
  Pick<UseFloorplanSceneEntriesResult, 'guideById'>

export function useFloorplanReferenceScale({
  setSelection,
  unit,
  setShowGuides,
  setSelectedReferenceId,
  setMode,
  updateNode,
  setReferenceScaleDraft,
  setPendingReferenceScale,
  pendingReferenceScale,
  referenceScaleValue,
  setReferenceScaleUnit,
  referenceScaleUnit,
  setFloorplanSelectionTool,
  setGuideLocked,
  setGuideScaleReferenceVisible,
  clearGuideUi,
  guideById,
}: UseFloorplanReferenceScaleInput) {
  useEffect(() => {
    setReferenceScaleUnit(isImperialSystem(unit) ? 'ft' : 'm')
  }, [unit, setReferenceScaleUnit])

  const startReferenceScaleForGuide = useCallback(
    (guideId: GuideNode['id']) => {
      const guide = guideById.get(guideId)
      if (!guide) {
        return
      }

      setReferenceScaleDraft({
        guideId: guide.id,
        start: null,
        cursor: null,
      })
      setPendingReferenceScale(null)
      setMode('select')
      setFloorplanSelectionTool('click')
      setShowGuides(true)
      setSelection({ selectedIds: [], zoneId: null })
      setSelectedReferenceId(guide.id)
    },
    [
      guideById,
      setFloorplanSelectionTool,
      setMode,
      setSelectedReferenceId,
      setSelection,
      setShowGuides,
      setPendingReferenceScale,
      setReferenceScaleDraft,
    ],
  )

  useEffect(() => {
    const handleSetReferenceScale = (payload: { guideId?: GuideNode['id'] }) => {
      if (payload.guideId) {
        startReferenceScaleForGuide(payload.guideId)
      }
    }

    guideEmitter.on('guide:set-reference-scale', handleSetReferenceScale)
    return () => {
      guideEmitter.off('guide:set-reference-scale', handleSetReferenceScale)
    }
  }, [startReferenceScaleForGuide])

  useEffect(() => {
    const handleCancel = () => {
      setReferenceScaleDraft(null)
      setPendingReferenceScale(null)
    }

    guideEmitter.on('guide:cancel-reference-scale', handleCancel)
    return () => {
      guideEmitter.off('guide:cancel-reference-scale', handleCancel)
    }
  }, [setPendingReferenceScale, setReferenceScaleDraft])

  useEffect(() => {
    const handleDeleted = (payload: { guideId?: GuideNode['id'] }) => {
      if (!payload.guideId) {
        return
      }

      setReferenceScaleDraft((current) => (current?.guideId === payload.guideId ? null : current))
      setPendingReferenceScale((current) => (current?.guideId === payload.guideId ? null : current))
      clearGuideUi(payload.guideId)
    }

    guideEmitter.on('guide:deleted', handleDeleted)
    return () => {
      guideEmitter.off('guide:deleted', handleDeleted)
    }
  }, [clearGuideUi, setPendingReferenceScale, setReferenceScaleDraft])

  const handleReferenceScaleConfirm = useCallback(() => {
    if (!pendingReferenceScale) {
      return
    }

    const guide = guideById.get(pendingReferenceScale.guideId)
    if (!guide) {
      setPendingReferenceScale(null)
      return
    }

    const realLengthMeters = parseLength(referenceScaleValue, referenceScaleUnit)
    if (realLengthMeters === null || !(realLengthMeters > 0)) {
      return
    }

    const requestedScaleFactor = realLengthMeters / pendingReferenceScale.measuredLengthUnits
    const currentGuideScale = guide.scale > 0 ? guide.scale : 1
    const nextGuideScale = Math.max(
      currentGuideScale * requestedScaleFactor,
      FLOORPLAN_GUIDE_MIN_SCALE,
    )
    const appliedScaleFactor = nextGuideScale / currentGuideScale
    const scaledEnd: WallPlanPoint = [
      pendingReferenceScale.start[0] +
        (pendingReferenceScale.end[0] - pendingReferenceScale.start[0]) * appliedScaleFactor,
      pendingReferenceScale.start[1] +
        (pendingReferenceScale.end[1] - pendingReferenceScale.start[1]) * appliedScaleFactor,
    ]
    const scaledMeasuredLengthUnits = Math.hypot(
      scaledEnd[0] - pendingReferenceScale.start[0],
      scaledEnd[1] - pendingReferenceScale.start[1],
    )
    const nextGuidePosition: GuideNode['position'] = [
      pendingReferenceScale.start[0] +
        (guide.position[0] - pendingReferenceScale.start[0]) * appliedScaleFactor,
      guide.position[1],
      pendingReferenceScale.start[1] +
        (guide.position[2] - pendingReferenceScale.start[1]) * appliedScaleFactor,
    ]
    const metersPerUnit =
      scaledMeasuredLengthUnits > 0 ? realLengthMeters / scaledMeasuredLengthUnits : 1

    updateNode(
      pendingReferenceScale.guideId as AnyNodeId,
      {
        position: nextGuidePosition,
        scale: nextGuideScale,
        scaleReference: {
          start: pendingReferenceScale.start,
          end: scaledEnd,
          realLengthMeters,
          measuredLengthUnits: scaledMeasuredLengthUnits,
          metersPerUnit,
          label: formatLength(
            realLengthMeters,
            referenceScaleUnit === 'ft' ? 'ft-in' : referenceScaleUnit,
          ),
        },
      } as Partial<GuideNode>,
    )
    setGuideLocked(pendingReferenceScale.guideId, true)
    setGuideScaleReferenceVisible(pendingReferenceScale.guideId, true)
    setSelectedReferenceId(pendingReferenceScale.guideId)
    setPendingReferenceScale(null)
  }, [
    guideById,
    pendingReferenceScale,
    referenceScaleUnit,
    referenceScaleValue,
    setGuideLocked,
    setGuideScaleReferenceVisible,
    setSelectedReferenceId,
    updateNode,
    setPendingReferenceScale,
  ])

  return { handleReferenceScaleConfirm }
}

export type UseFloorplanReferenceScaleResult = ReturnType<typeof useFloorplanReferenceScale>
