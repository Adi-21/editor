'use client'

import { emitter, type FenceNode, type GridEvent, useLiveTransforms } from '@pascal-app/core'
import { useEffect } from 'react'
import { getSnappedFloorplanPoint, pointsEqual } from '../geometry'
import type { UseFloorplanPanelStateResult } from './use-panel-state'
import type { UseFloorplanSceneEntriesResult } from './use-scene-entries'
import type { UseFloorplanToolStateResult } from './use-tool-state'

type UseFloorplanMovePreviewsInput = Pick<
  UseFloorplanPanelStateResult,
  | 'movingNode'
  | 'fences'
  | 'setStairBuildPreviewPoint'
  | 'setStairBuildPreviewRotation'
  | 'scheduleMovingFloorplanNodeRefresh'
> &
  Pick<UseFloorplanSceneEntriesResult, 'hasPendingItemMeshFootprints'> &
  Pick<UseFloorplanToolStateResult, 'isStairBuildActive' | 'isItemPlacementPreviewActive'>

export function useFloorplanMovePreviews({
  movingNode,
  fences,
  setStairBuildPreviewPoint,
  setStairBuildPreviewRotation,
  scheduleMovingFloorplanNodeRefresh,
  hasPendingItemMeshFootprints,
  isStairBuildActive,
  isItemPlacementPreviewActive,
}: UseFloorplanMovePreviewsInput) {
  useEffect(() => {
    if (!isStairBuildActive) {
      setStairBuildPreviewPoint(null)
      setStairBuildPreviewRotation(0)
      return
    }

    const handleGridMove = (event: GridEvent) => {
      setStairBuildPreviewPoint(
        getSnappedFloorplanPoint([event.localPosition[0], event.localPosition[2]]),
      )
    }

    emitter.on('grid:move', handleGridMove)

    return () => {
      emitter.off('grid:move', handleGridMove)
    }
  }, [isStairBuildActive, setStairBuildPreviewPoint, setStairBuildPreviewRotation])

  useEffect(() => {
    if (!isItemPlacementPreviewActive) {
      return
    }

    const refreshFloorplanItemPreview = () => {
      scheduleMovingFloorplanNodeRefresh()
    }

    emitter.on('grid:move', refreshFloorplanItemPreview)
    emitter.on('wall:enter', refreshFloorplanItemPreview as any)
    emitter.on('wall:move', refreshFloorplanItemPreview as any)
    emitter.on('wall:leave', refreshFloorplanItemPreview as any)
    emitter.on('ceiling:enter', refreshFloorplanItemPreview as any)
    emitter.on('ceiling:move', refreshFloorplanItemPreview as any)
    emitter.on('ceiling:leave', refreshFloorplanItemPreview as any)
    emitter.on('item:enter', refreshFloorplanItemPreview as any)
    emitter.on('item:move', refreshFloorplanItemPreview as any)
    emitter.on('item:leave', refreshFloorplanItemPreview as any)

    return () => {
      emitter.off('grid:move', refreshFloorplanItemPreview)
      emitter.off('wall:enter', refreshFloorplanItemPreview as any)
      emitter.off('wall:move', refreshFloorplanItemPreview as any)
      emitter.off('wall:leave', refreshFloorplanItemPreview as any)
      emitter.off('ceiling:enter', refreshFloorplanItemPreview as any)
      emitter.off('ceiling:move', refreshFloorplanItemPreview as any)
      emitter.off('ceiling:leave', refreshFloorplanItemPreview as any)
      emitter.off('item:enter', refreshFloorplanItemPreview as any)
      emitter.off('item:move', refreshFloorplanItemPreview as any)
      emitter.off('item:leave', refreshFloorplanItemPreview as any)
    }
  }, [isItemPlacementPreviewActive, scheduleMovingFloorplanNodeRefresh])

  useEffect(() => {
    if (!hasPendingItemMeshFootprints) {
      return
    }

    scheduleMovingFloorplanNodeRefresh()
  }, [scheduleMovingFloorplanNodeRefresh, hasPendingItemMeshFootprints])

  // Subscribe to the live-transforms store so rotation/position changes that
  // *don't* go through pointer events still refresh the floorplan — e.g. R/T
  // keyboard rotation during placement updates `useLiveTransforms` but emits
  // no grid:move, so without this the floorplan was stale until the user
  // moved the cursor.
  useEffect(() => {
    if (!isItemPlacementPreviewActive) return
    const unsubscribe = useLiveTransforms.subscribe((state, prev) => {
      if (state.transforms !== prev.transforms) {
        scheduleMovingFloorplanNodeRefresh()
      }
    })
    return unsubscribe
  }, [isItemPlacementPreviewActive, scheduleMovingFloorplanNodeRefresh])

  useEffect(() => {
    if (!(movingNode?.type === 'door' || movingNode?.type === 'window')) {
      return
    }

    const movingOpeningId = movingNode.id
    const refreshOpeningPreview = () => {
      scheduleMovingFloorplanNodeRefresh()
    }

    refreshOpeningPreview()

    const unsubscribe = useLiveTransforms.subscribe((state, previousState) => {
      const nextTransform = state.transforms.get(movingOpeningId)
      const previousTransform = previousState.transforms.get(movingOpeningId)

      if (nextTransform !== previousTransform) {
        refreshOpeningPreview()
      }
    })

    return unsubscribe
  }, [movingNode, scheduleMovingFloorplanNodeRefresh])

  useEffect(() => {
    if (movingNode?.type !== 'fence') {
      return
    }

    const movingFence = fences.find((fence) => fence.id === movingNode.id)
    const watchedFenceIds = new Set<FenceNode['id']>([movingNode.id])

    if (movingFence) {
      for (const fence of fences) {
        if (fence.id === movingFence.id) {
          continue
        }

        if (
          pointsEqual(fence.start, movingFence.start) ||
          pointsEqual(fence.start, movingFence.end) ||
          pointsEqual(fence.end, movingFence.start) ||
          pointsEqual(fence.end, movingFence.end)
        ) {
          watchedFenceIds.add(fence.id)
        }
      }
    }

    const refreshFencePreview = () => {
      scheduleMovingFloorplanNodeRefresh()
    }

    refreshFencePreview()

    const unsubscribe = useLiveTransforms.subscribe((state, previousState) => {
      for (const fenceId of watchedFenceIds) {
        if (state.transforms.get(fenceId) !== previousState.transforms.get(fenceId)) {
          refreshFencePreview()
          break
        }
      }
    })

    return unsubscribe
  }, [fences, movingNode, scheduleMovingFloorplanNodeRefresh])

  useEffect(() => {
    if (!(movingNode?.type === 'roof' || movingNode?.type === 'roof-segment')) {
      return
    }

    const movingRoofNodeId = movingNode.id
    const refreshRoofPreview = () => {
      scheduleMovingFloorplanNodeRefresh()
    }

    refreshRoofPreview()

    const unsubscribe = useLiveTransforms.subscribe((state, previousState) => {
      const nextTransform = state.transforms.get(movingRoofNodeId)
      const previousTransform = previousState.transforms.get(movingRoofNodeId)

      if (nextTransform !== previousTransform) {
        refreshRoofPreview()
      }
    })

    return unsubscribe
  }, [movingNode, scheduleMovingFloorplanNodeRefresh])

  useEffect(() => {
    if (movingNode?.type !== 'spawn') {
      return
    }

    const movingSpawnId = movingNode.id
    const refreshSpawnPreview = () => {
      scheduleMovingFloorplanNodeRefresh()
    }

    refreshSpawnPreview()

    const unsubscribe = useLiveTransforms.subscribe((state, previousState) => {
      const nextTransform = state.transforms.get(movingSpawnId)
      const previousTransform = previousState.transforms.get(movingSpawnId)

      if (nextTransform !== previousTransform) {
        refreshSpawnPreview()
      }
    })

    return unsubscribe
  }, [movingNode, scheduleMovingFloorplanNodeRefresh])
}
