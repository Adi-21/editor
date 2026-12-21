'use client'

import {
  nodeRegistry,
  StairNode as StairNodeSchema,
  StairSegmentNode as StairSegmentNodeSchema,
} from '@pascal-app/core'
import { useMemo } from 'react'
import { buildFloorplanStairEntry as buildSharedFloorplanStairEntry } from '../../../../lib/floorplan'
import { snapToHalf } from '../../../tools/item/placement-math'
import {
  DEFAULT_STAIR_ATTACHMENT_SIDE,
  DEFAULT_STAIR_FILL_TO_FLOOR,
  DEFAULT_STAIR_HEIGHT,
  DEFAULT_STAIR_LENGTH,
  DEFAULT_STAIR_STEP_COUNT,
  DEFAULT_STAIR_THICKNESS,
  DEFAULT_STAIR_WIDTH,
} from '../../../tools/stair/stair-defaults'
import { FLOORPLAN_DEFAULT_WINDOW_LOCAL_Y } from '../constants'
import { getFloorplanCurvedStairHitPolygon } from '../elements'
import { formatPolygonPoints } from '../geometry'
import { placesOnFloorplanGrid } from './grid-placement'
import type { UseFloorplanPanelStateResult } from './use-panel-state'
import type { UseFloorplanSceneEntriesResult } from './use-scene-entries'

type UseFloorplanToolStateInput = Pick<
  UseFloorplanPanelStateResult,
  | 'showGuides'
  | 'selectedItem'
  | 'movingNode'
  | 'curvingWall'
  | 'curvingFence'
  | 'phase'
  | 'mode'
  | 'movingFenceEndpoint'
  | 'structureLayer'
  | 'tool'
  | 'referenceScaleDraft'
  | 'pendingReferenceScale'
  | 'floorplanSelectionTool'
  | 'stairBuildPreviewPoint'
  | 'stairBuildPreviewRotation'
> &
  Pick<
    UseFloorplanSceneEntriesResult,
    'displaySitePolygon' | 'movingOpeningType' | 'displayZonePolygons' | 'floorplanStairEntries'
  >

export function useFloorplanToolState({
  showGuides,
  selectedItem,
  movingNode,
  curvingWall,
  curvingFence,
  phase,
  mode,
  movingFenceEndpoint,
  structureLayer,
  tool,
  referenceScaleDraft,
  pendingReferenceScale,
  floorplanSelectionTool,
  stairBuildPreviewPoint,
  stairBuildPreviewRotation,
  displaySitePolygon,
  movingOpeningType,
  displayZonePolygons,
  floorplanStairEntries,
}: UseFloorplanToolStateInput) {
  const isSiteEditActive = phase === 'site'
  const isWallBuildActive = phase === 'structure' && mode === 'build' && tool === 'wall'
  const isSlabBuildActive = phase === 'structure' && mode === 'build' && tool === 'slab'
  const isCeilingBuildActive = phase === 'structure' && mode === 'build' && tool === 'ceiling'
  const isZoneBuildActive = phase === 'structure' && mode === 'build' && tool === 'zone'
  const isDoorBuildActive = phase === 'structure' && mode === 'build' && tool === 'door'
  const isWindowBuildActive = phase === 'structure' && mode === 'build' && tool === 'window'
  const isPolygonBuildActive = isSlabBuildActive || isZoneBuildActive
  const isPolygonDraftBuildActive = isPolygonBuildActive || isCeilingBuildActive
  const isOpeningBuildActive = isDoorBuildActive || isWindowBuildActive
  const isOpeningMoveActive = movingOpeningType !== null
  const isOpeningPlacementActive = isOpeningBuildActive || isOpeningMoveActive
  const isFenceBuildActive = phase === 'structure' && mode === 'build' && tool === 'fence'
  const isRoofBuildActive = phase === 'structure' && mode === 'build' && tool === 'roof'
  const isStairBuildActive = phase === 'structure' && mode === 'build' && tool === 'stair'
  const isStairMoveActive = movingNode?.type === 'stair'
  const isRoofMoveActive = movingNode?.type === 'roof' || movingNode?.type === 'roof-segment'
  const isSlabMoveActive = movingNode?.type === 'slab'
  const isCeilingMoveActive = movingNode?.type === 'ceiling'
  const isFenceMoveActive = movingNode?.type === 'fence'
  const isWallMoveActive = movingNode?.type === 'wall'
  const isSpawnMoveActive = movingNode?.type === 'spawn'
  const isElevatorMoveActive = movingNode?.type === 'elevator'
  const isWallCurveActive = curvingWall?.type === 'wall'
  const isFenceCurveActive = curvingFence?.type === 'fence'
  const isFenceEndpointMoveActive = movingFenceEndpoint !== null
  const isItemPlacementPreviewActive =
    (mode === 'build' && tool === 'item') || movingNode?.type === 'item'
  const isFloorItemBuildActive = mode === 'build' && tool === 'item' && !selectedItem?.attachTo
  const isFloorItemMoveActive = movingNode?.type === 'item' && !movingNode.asset.attachTo
  // Any registry-driven kind whose tool is currently active. Lets the floor
  // plan emit `grid:click` / `grid:move` events to that kind's placement tool
  // (shelf today; future Phase 5 kinds the moment they register a `tool`).
  // Independent of whether the kind has a `def.floorplan` builder — placement
  // works as long as the kind's tool subscribes to the emitter.
  const isRegistryToolBuildActive = placesOnFloorplanGrid(mode, tool, (kind) =>
    nodeRegistry.has(kind),
  )
  // The kinds the plan draws itself — wall, slab, openings and the rest
  // above — are registry kinds too, so `isRegistryToolBuildActive` is true
  // while they are armed. Bridging their clicks onto `grid:*` would steal
  // them from the 2D flows that handle them, so the bridge uses this
  // narrower flag: a registry tool with no plan-side flow of its own.
  const isPlanOwnedToolActive =
    isWallBuildActive ||
    isSlabBuildActive ||
    isCeilingBuildActive ||
    isZoneBuildActive ||
    isOpeningBuildActive ||
    isFenceBuildActive ||
    isRoofBuildActive ||
    isStairBuildActive ||
    (mode === 'build' && tool === 'item')
  const isRegistryOnlyToolBuildActive = isRegistryToolBuildActive && !isPlanOwnedToolActive
  const isFloorplanGridInteractionActive =
    isFenceBuildActive ||
    isRoofBuildActive ||
    isCeilingBuildActive ||
    isStairBuildActive ||
    isStairMoveActive ||
    isRoofMoveActive ||
    isSlabMoveActive ||
    isCeilingMoveActive ||
    isFenceMoveActive ||
    isWallMoveActive ||
    isSpawnMoveActive ||
    isElevatorMoveActive ||
    isWallCurveActive ||
    isFenceCurveActive ||
    isFenceEndpointMoveActive ||
    isFloorItemBuildActive ||
    isFloorItemMoveActive ||
    isRegistryToolBuildActive
  const floorplanPreviewStairSegment = useMemo(
    () =>
      StairSegmentNodeSchema.parse({
        id: 'sseg_floorplan_preview',
        segmentType: 'stair',
        width: DEFAULT_STAIR_WIDTH,
        length: DEFAULT_STAIR_LENGTH,
        height: DEFAULT_STAIR_HEIGHT,
        stepCount: DEFAULT_STAIR_STEP_COUNT,
        attachmentSide: DEFAULT_STAIR_ATTACHMENT_SIDE,
        fillToFloor: DEFAULT_STAIR_FILL_TO_FLOOR,
        thickness: DEFAULT_STAIR_THICKNESS,
        position: [0, 0, 0],
        metadata: { isTransient: true, isFloorplanPreview: true },
      }),
    [],
  )
  const floorplanPreviewStairEntry = useMemo(() => {
    if (!(isStairBuildActive && stairBuildPreviewPoint)) {
      return null
    }

    const previewStair = StairNodeSchema.parse({
      id: 'stair_floorplan_preview',
      name: 'Staircase preview',
      position: [stairBuildPreviewPoint[0], 0, stairBuildPreviewPoint[1]],
      rotation: stairBuildPreviewRotation,
      children: [floorplanPreviewStairSegment.id],
      metadata: { isTransient: true, isFloorplanPreview: true },
    })

    const entry = buildSharedFloorplanStairEntry(previewStair, [floorplanPreviewStairSegment])
    if (!entry) {
      return null
    }
    const hitPolygons =
      (previewStair.stairType ?? 'straight') === 'straight'
        ? entry.segments.map((segmentEntry) => segmentEntry.polygon)
        : [getFloorplanCurvedStairHitPolygon(previewStair)]

    return {
      ...entry,
      hitPolygons,
      segments: entry.segments.map((segmentEntry) => ({
        ...segmentEntry,
        innerPoints: formatPolygonPoints(segmentEntry.innerPolygon),
        points: formatPolygonPoints(segmentEntry.polygon),
        treadBars: segmentEntry.treadBars.map((polygon) => ({
          points: formatPolygonPoints(polygon),
          polygon,
        })),
      })),
    }
  }, [
    floorplanPreviewStairSegment,
    isStairBuildActive,
    stairBuildPreviewPoint,
    stairBuildPreviewRotation,
  ])
  const renderedFloorplanStairEntries = useMemo(
    () =>
      floorplanPreviewStairEntry
        ? [...floorplanStairEntries, floorplanPreviewStairEntry]
        : floorplanStairEntries,
    [floorplanPreviewStairEntry, floorplanStairEntries],
  )
  const floorplanOpeningLocalY = useMemo(() => {
    if (movingNode?.type === 'door' || movingNode?.type === 'window') {
      return snapToHalf(movingNode.position[1])
    }

    if (isWindowBuildActive) {
      // Floorplan is top-down, so new windows need an explicit wall-local height.
      return snapToHalf(FLOORPLAN_DEFAULT_WINDOW_LOCAL_Y)
    }

    return 0
  }, [isWindowBuildActive, movingNode])
  const isMarqueeSelectionToolActive =
    mode === 'select' &&
    floorplanSelectionTool === 'marquee' &&
    !movingNode &&
    !movingFenceEndpoint &&
    structureLayer !== 'zones'
  const isDeleteMode = mode === 'delete' && !movingNode
  const canSelectElementFloorplanGeometry =
    mode === 'select' &&
    floorplanSelectionTool === 'click' &&
    !movingNode &&
    !movingFenceEndpoint &&
    structureLayer !== 'zones'
  const canInteractElementFloorplanGeometry = isDeleteMode || canSelectElementFloorplanGeometry
  const canInteractFloorplanSlabs = isDeleteMode || canSelectElementFloorplanGeometry
  const canInteractWithGuides =
    showGuides &&
    canSelectElementFloorplanGeometry &&
    !referenceScaleDraft &&
    !pendingReferenceScale
  const canSelectFloorplanZones =
    mode === 'select' &&
    floorplanSelectionTool === 'click' &&
    !movingNode &&
    !movingFenceEndpoint &&
    structureLayer === 'zones'
  const canInteractFloorplanZones = isDeleteMode || canSelectFloorplanZones
  const isFloorplanStructureContextActive = phase === 'structure' && structureLayer !== 'zones'
  const isFloorplanFurnishContextActive = phase === 'furnish'
  const isFloorplanItemContextActive =
    isFloorplanFurnishContextActive || isFloorplanStructureContextActive
  // Items / stairs / spawns / elevators are selectable in 2D regardless of
  // phase — same behaviour as walls/slabs (which never had a phase gate).
  // Previously these required `phase === 'structure'` or `'furnish'`,
  // which meant a user starting in the default `site` phase couldn't click
  // any item to select/edit it. Owner feedback 2026-05-20.
  const canSelectFloorplanItems =
    (mode === 'select' &&
      floorplanSelectionTool === 'click' &&
      !movingNode &&
      !movingFenceEndpoint) ||
    isDeleteMode
  const canSelectFloorplanStairs = canSelectFloorplanItems
  const canSelectFloorplanElevators = canSelectFloorplanItems
  const canSelectFloorplanSpawns = canSelectFloorplanItems
  const canFocusFloorplanItems =
    mode === 'select' && floorplanSelectionTool === 'click' && !movingNode && !movingFenceEndpoint
  const canFocusFloorplanStairs = canFocusFloorplanItems
  const canFocusFloorplanSpawns = canFocusFloorplanItems
  // The property line belongs on the plan at every phase, not only while
  // it is being edited: a plot starter (P1-H01) hands over the land first
  // and the house is drawn against it. `FloorplanSiteLayer` already draws
  // a quieter, non-interactive version when `isEditing` is false, and the
  // boundary handles stay behind `shouldShowSiteBoundaryHandles`.
  const visibleSitePolygon = displaySitePolygon
  const shouldShowSiteBoundaryHandles = isSiteEditActive && visibleSitePolygon !== null
  const visibleZonePolygons = displayZonePolygons

  return {
    isSiteEditActive,
    isWallBuildActive,
    isSlabBuildActive,
    isCeilingBuildActive,
    isZoneBuildActive,
    isPolygonBuildActive,
    isPolygonDraftBuildActive,
    isOpeningPlacementActive,
    isFenceBuildActive,
    isRoofBuildActive,
    isStairBuildActive,
    isItemPlacementPreviewActive,
    isFloorplanGridInteractionActive,
    isRegistryToolBuildActive,
    isRegistryOnlyToolBuildActive,
    renderedFloorplanStairEntries,
    floorplanOpeningLocalY,
    isMarqueeSelectionToolActive,
    isDeleteMode,
    canSelectElementFloorplanGeometry,
    canInteractWithGuides,
    canSelectFloorplanZones,
    isFloorplanItemContextActive,
    visibleSitePolygon,
    shouldShowSiteBoundaryHandles,
    visibleZonePolygons,
  }
}

export type UseFloorplanToolStateResult = ReturnType<typeof useFloorplanToolState>
