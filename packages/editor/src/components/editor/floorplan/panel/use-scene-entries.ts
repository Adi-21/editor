'use client'

import {
  type AnyNode,
  type CeilingNode,
  type ColumnNode,
  calculateLevelMiters,
  type FenceNode,
  type GuideNode,
  getRenderableSlabPolygon,
  getWallPlanFootprint,
  type ItemNode,
  isCurvedWall,
  type SlabNode,
  type StairNode,
  sampleWallCenterline,
  useScene,
  type WallNode,
} from '@pascal-app/core'
import { useMemo } from 'react'
import { useShallow } from 'zustand/react/shallow'
import {
  buildFloorplanItemEntry,
  collectLevelDescendants,
  type FloorplanNodeTransform as SharedFloorplanNodeTransform,
} from '../../../../lib/floorplan'
import { buildSvgPolylinePath, formatPolygonPath } from '../../../editor-2d/svg-paths'
import { getColumnPlanFootprint } from '../elements'
import { formatPolygonPoints, toFloorplanPolygon, toPoint2D } from '../geometry'
import { useGuideImageDimensions, useResolvedAssetUrl } from '../hooks'
import { getOpeningFootprint } from '../openings'
import type {
  CeilingPolygonEntry,
  FloorplanColumnEntry,
  FloorplanElevatorEntry,
  FloorplanFenceEntry,
  FloorplanItemEntry,
  FloorplanRoofEntry,
  FloorplanSpawnEntry,
  FloorplanStairEntry,
  OpeningPolygonEntry,
  ReferenceFloorData,
  SlabPolygonEntry,
  WallPolygonEntry,
  ZonePolygonEntry,
} from '../types'
import {
  buildWallWithUpdatedEndpoints,
  getFloorplanWall,
  getWallEndpointDraftUpdates,
} from '../walls'
import type { UseFloorplanPanelStateResult } from './use-panel-state'

type UseFloorplanSceneEntriesInput = Pick<
  UseFloorplanPanelStateResult,
  | 'guideInteractionRef'
  | 'showGuides'
  | 'selectedReferenceId'
  | 'movingNode'
  | 'site'
  | 'levelGuides'
  | 'walls'
  | 'levelDescendantNodes'
  | 'levelNode'
  | 'floorplanLevels'
  | 'slabs'
  | 'zones'
  | 'ceilings'
  | 'siteBoundaryDraft'
  | 'guideTransformDraft'
  | 'wallEndpointDraft'
  | 'wallCurveDraft'
  | 'showReferenceFloor'
  | 'referenceFloorOffset'
>

export function useFloorplanSceneEntries({
  guideInteractionRef,
  showGuides,
  selectedReferenceId,
  movingNode,
  site,
  levelGuides,
  walls,
  levelDescendantNodes,
  levelNode,
  floorplanLevels,
  slabs,
  zones,
  ceilings,
  siteBoundaryDraft,
  guideTransformDraft,
  wallEndpointDraft,
  wallCurveDraft,
  showReferenceFloor,
  referenceFloorOffset,
}: UseFloorplanSceneEntriesInput) {
  const sitePolygonEntry = useMemo(() => {
    const polygonPoints = site?.polygon?.points
    if (!(site && polygonPoints)) {
      return null
    }

    const polygon = toFloorplanPolygon(polygonPoints)
    if (polygon.length < 3) {
      return null
    }

    return {
      site,
      polygon,
      points: formatPolygonPoints(polygon),
    }
  }, [site])
  const displaySitePolygon = useMemo(() => {
    if (!sitePolygonEntry) {
      return null
    }

    if (!(siteBoundaryDraft && siteBoundaryDraft.siteId === sitePolygonEntry.site.id)) {
      return sitePolygonEntry
    }

    const polygon = siteBoundaryDraft.polygon.map(toPoint2D)

    return {
      ...sitePolygonEntry,
      polygon,
      points: formatPolygonPoints(polygon),
    }
  }, [siteBoundaryDraft, sitePolygonEntry])
  const movingOpeningType =
    movingNode?.type === 'door' || movingNode?.type === 'window' ? movingNode.type : null

  const visibleGuides = useMemo<GuideNode[]>(() => {
    if (!showGuides) {
      return []
    }

    return levelGuides.filter((guide) => guide.visible !== false)
  }, [levelGuides, showGuides])
  const guideById = useMemo(
    () => new Map(levelGuides.map((guide) => [guide.id, guide] as const)),
    [levelGuides],
  )
  const displayGuides = useMemo<GuideNode[]>(() => {
    if (!guideTransformDraft) {
      return visibleGuides
    }

    return visibleGuides.map((guide) =>
      guide.id === guideTransformDraft.guideId
        ? {
            ...guide,
            position: [
              guideTransformDraft.position[0],
              guide.position[1],
              guideTransformDraft.position[1],
            ] as [number, number, number],
            rotation: [guide.rotation[0], guideTransformDraft.rotation, guide.rotation[2]] as [
              number,
              number,
              number,
            ],
            scale: guideTransformDraft.scale,
          }
        : guide,
    )
  }, [guideTransformDraft, visibleGuides])
  const isGuideTraceVisible = displayGuides.some((guide) => guide.opacity > 0 && guide.scale > 0)
  const selectedGuideId =
    selectedReferenceId && guideById.has(selectedReferenceId as GuideNode['id'])
      ? (selectedReferenceId as GuideNode['id'])
      : null
  const selectedGuide = useMemo(
    () =>
      displayGuides.find((guide) => guide.id === selectedGuideId) ??
      (selectedGuideId ? (guideById.get(selectedGuideId) ?? null) : null),
    [displayGuides, guideById, selectedGuideId],
  )
  const calibratedMeasurementGuide = useMemo(() => {
    if (
      selectedGuide?.scaleReference &&
      selectedGuide.scaleReference.metersPerUnit > 0 &&
      selectedGuide.visible !== false
    ) {
      return selectedGuide
    }

    return (
      visibleGuides.find(
        (guide) => guide.scaleReference && guide.scaleReference.metersPerUnit > 0,
      ) ?? null
    )
  }, [selectedGuide, visibleGuides])
  const calibratedMetersPerUnit = calibratedMeasurementGuide?.scaleReference?.metersPerUnit ?? null
  const selectedGuideResolvedUrl = useResolvedAssetUrl(selectedGuide?.url ?? '')
  const selectedGuideDimensions = useGuideImageDimensions(selectedGuideResolvedUrl)
  const activeGuideInteractionGuideId = guideTransformDraft
    ? (guideInteractionRef.current?.guideId ?? null)
    : null
  const activeGuideInteractionMode = guideTransformDraft
    ? (guideInteractionRef.current?.mode ?? null)
    : null
  const floorplanWalls = useMemo(() => walls.map(getFloorplanWall), [walls])
  const wallMiterData = useMemo(() => calculateLevelMiters(floorplanWalls), [floorplanWalls])
  const wallById = useMemo(() => new Map(walls.map((wall) => [wall.id, wall] as const)), [walls])
  const floorplanWallById = useMemo(
    () => new Map(floorplanWalls.map((wall) => [wall.id, wall] as const)),
    [floorplanWalls],
  )
  const displayWallById = useMemo(() => {
    if (!(wallEndpointDraft || wallCurveDraft)) {
      return wallById
    }

    const nextWallById = new Map(wallById)

    if (wallEndpointDraft) {
      for (const draftUpdate of getWallEndpointDraftUpdates(wallEndpointDraft)) {
        const wall = nextWallById.get(draftUpdate.id)
        if (!wall) {
          continue
        }

        nextWallById.set(
          wall.id,
          buildWallWithUpdatedEndpoints(wall, draftUpdate.start, draftUpdate.end),
        )
      }
    }

    if (wallCurveDraft) {
      const wall = nextWallById.get(wallCurveDraft.wallId)
      if (wall) {
        nextWallById.set(wall.id, { ...wall, curveOffset: wallCurveDraft.curveOffset })
      }
    }

    return nextWallById
  }, [wallById, wallCurveDraft, wallEndpointDraft])
  const displayFloorplanWallById = useMemo(() => {
    if (!(wallEndpointDraft || wallCurveDraft)) {
      return floorplanWallById
    }

    const nextFloorplanWallById = new Map(floorplanWallById)
    let hasPreviewWalls = false

    if (wallEndpointDraft) {
      for (const draftUpdate of getWallEndpointDraftUpdates(wallEndpointDraft)) {
        const previewWall = displayWallById.get(draftUpdate.id)
        if (!previewWall) {
          continue
        }

        nextFloorplanWallById.set(previewWall.id, getFloorplanWall(previewWall))
        hasPreviewWalls = true
      }
    }

    if (wallCurveDraft) {
      const previewWall = displayWallById.get(wallCurveDraft.wallId)
      if (previewWall) {
        nextFloorplanWallById.set(previewWall.id, getFloorplanWall(previewWall))
        hasPreviewWalls = true
      }
    }

    return hasPreviewWalls ? nextFloorplanWallById : floorplanWallById
  }, [displayWallById, floorplanWallById, wallCurveDraft, wallEndpointDraft])
  // Fence is fully registry-driven (`def.floorplan` + `buildFenceFloorplan`).
  // The legacy entry list is permanently empty; kept as a typed stable
  // reference so downstream prop sites stay typed without each having to
  // declare its own `[]`.
  const floorplanFenceEntries = useMemo<FloorplanFenceEntry[]>(() => [], [])
  // Wall is fully registry-driven. Empty stable arrays for the legacy
  // entry lists; consumers' map / iteration paths become no-ops.
  const wallPolygons = useMemo<WallPolygonEntry[]>(() => [], [])
  const displayWallPolygons = useMemo<WallPolygonEntry[]>(() => [], [])

  // Doors + windows fully registry-driven via `def.floorplan`.
  const openingsPolygons = useMemo<OpeningPolygonEntry[]>(() => [], [])
  // Slab + ceiling fully registry-driven via `def.floorplan`. Same
  // empty-stable-array pattern.
  const slabPolygons = useMemo<SlabPolygonEntry[]>(() => [], [])
  const displaySlabPolygons = useMemo<SlabPolygonEntry[]>(() => [], [])
  const ceilingPolygons = useMemo<CeilingPolygonEntry[]>(() => [], [])
  const displayCeilingPolygons = useMemo<CeilingPolygonEntry[]>(() => [], [])
  // Zone fully registry-driven via `def.floorplan`.
  const zonePolygons = useMemo<ZonePolygonEntry[]>(() => [], [])
  const displayZonePolygons = useMemo<ZonePolygonEntry[]>(() => [], [])
  // Column fully registry-driven via `def.floorplan`.
  const floorplanColumnEntries = useMemo<FloorplanColumnEntry[]>(() => [], [])
  const levelDescendantNodeById = useMemo(
    () => new Map(levelDescendantNodes.map((node) => [node.id, node] as const)),
    [levelDescendantNodes],
  )
  const floorplanItems = useMemo(
    () =>
      levelDescendantNodes.filter(
        (node): node is ItemNode =>
          node.type === 'item' &&
          node.visible !== false &&
          node.asset.category !== 'door' &&
          node.asset.category !== 'window',
      ),
    [levelDescendantNodes],
  )
  const floorplanStairs = useMemo(
    () =>
      levelDescendantNodes.filter(
        (node): node is StairNode => node.type === 'stair' && node.visible !== false,
      ),
    [levelDescendantNodes],
  )
  // Spawn + item fully registry-driven.
  const floorplanSpawnEntries = useMemo<FloorplanSpawnEntry[]>(() => [], [])
  const floorplanItemEntries = useMemo<FloorplanItemEntry[]>(() => [], [])
  // Elevator fully registry-driven via `def.floorplan`.
  const floorplanElevatorEntries = useMemo<FloorplanElevatorEntry[]>(() => [], [])
  const referenceFloorLevel = useMemo(() => {
    if (!(showReferenceFloor && levelNode)) {
      return null
    }

    const lowerLevels = floorplanLevels
      .filter((floorLevel) => floorLevel.id !== levelNode.id && floorLevel.level < levelNode.level)
      .sort((a, b) => b.level - a.level)

    return lowerLevels[referenceFloorOffset - 1] ?? lowerLevels[0] ?? null
  }, [floorplanLevels, levelNode, referenceFloorOffset, showReferenceFloor])
  const referenceFloorDescendants = useScene(
    useShallow((state) => {
      if (!referenceFloorLevel) {
        return [] as AnyNode[]
      }

      return collectLevelDescendants(
        referenceFloorLevel,
        state.nodes as Record<string, AnyNode>,
      ).filter((node) => node.visible !== false)
    }),
  )
  const referenceFloorData = useMemo<ReferenceFloorData | null>(() => {
    if (!referenceFloorLevel) {
      return null
    }

    const children = referenceFloorDescendants.filter(
      (node) => node.parentId === referenceFloorLevel.id,
    )
    const referenceWalls = children.filter((node): node is WallNode => node.type === 'wall')
    const referenceFences = children.filter((node): node is FenceNode => node.type === 'fence')
    const referenceColumns = children.filter((node): node is ColumnNode => node.type === 'column')
    const referenceSlabs = children.filter((node): node is SlabNode => node.type === 'slab')
    const referenceCeilings = children.filter(
      (node): node is CeilingNode => node.type === 'ceiling',
    )
    const referenceDescendants = referenceFloorDescendants
    const referenceDescendantById = new Map(referenceDescendants.map((node) => [node.id, node]))

    const referenceFloorplanWalls = referenceWalls.map(getFloorplanWall)
    const referenceWallMiterData = calculateLevelMiters(referenceFloorplanWalls)
    const referenceFloorplanWallById = new Map(
      referenceFloorplanWalls.map((wall) => [wall.id, wall] as const),
    )

    const wallPolygons = referenceWalls.map((wall) => {
      const floorplanWall = referenceFloorplanWallById.get(wall.id) ?? getFloorplanWall(wall)
      const polygon = getWallPlanFootprint(floorplanWall, referenceWallMiterData)

      return {
        points: formatPolygonPoints(polygon),
        polygon,
        wall,
      }
    })

    const openingPolygons = referenceDescendants.flatMap((node) => {
      if (!(node.type === 'door' || node.type === 'window')) {
        return []
      }

      const wall = referenceFloorplanWallById.get(node.parentId as WallNode['id'])
      if (!wall) {
        return []
      }

      const polygon = getOpeningFootprint(wall, node)
      return [
        {
          opening: node,
          points: formatPolygonPoints(polygon),
          polygon,
        },
      ]
    })

    const slabPolygons = referenceSlabs.flatMap((slab) => {
      const polygon = toFloorplanPolygon(slab.polygon)
      if (polygon.length < 3) {
        return []
      }

      const holes = (slab.holes ?? [])
        .map((hole) => toFloorplanPolygon(hole))
        .filter((hole) => hole.length >= 3)
      const visualPolygon = toFloorplanPolygon(getRenderableSlabPolygon(slab))
      const visualHoles = holes

      return [
        {
          slab,
          polygon,
          holes,
          visualPolygon,
          visualHoles,
          path: formatPolygonPath(visualPolygon, visualHoles),
        },
      ]
    })

    const ceilingPolygons = referenceCeilings.flatMap((ceiling) => {
      const polygon = toFloorplanPolygon(ceiling.polygon)
      if (polygon.length < 3) {
        return []
      }

      const holes = (ceiling.holes ?? [])
        .map((hole) => toFloorplanPolygon(hole))
        .filter((hole) => hole.length >= 3)

      return [
        {
          ceiling,
          polygon,
          holes,
          path: formatPolygonPath(polygon, holes),
        },
      ]
    })

    const fenceEntries = referenceFences.flatMap((fence) => {
      const centerline = isCurvedWall(fence)
        ? sampleWallCenterline(fence, 24)
        : [
            { x: fence.start[0], y: fence.start[1] },
            { x: fence.end[0], y: fence.end[1] },
          ]
      const path = buildSvgPolylinePath(centerline)
      if (!path) {
        return []
      }

      return [{ fence, centerline, markerFrames: [], path }]
    })

    const columnEntries = referenceColumns.flatMap((column) => {
      const polygon = getColumnPlanFootprint(column)
      if (polygon.length < 3) {
        return []
      }

      return [
        {
          column,
          points: formatPolygonPoints(polygon),
          polygon,
        },
      ]
    })

    const transformCache = new Map<string, SharedFloorplanNodeTransform | null>()
    const itemEntries = referenceDescendants.flatMap((node) => {
      if (
        !(
          node.type === 'item' &&
          node.asset.category !== 'door' &&
          node.asset.category !== 'window'
        )
      ) {
        return []
      }

      const entry = buildFloorplanItemEntry(node, referenceDescendantById, transformCache)
      if (!entry) {
        return []
      }

      return [
        {
          dimensionPolygon: entry.dimensionPolygon,
          item: entry.item,
          points: formatPolygonPoints(entry.polygon),
          polygon: entry.polygon,
          usesRealMesh: entry.usesRealMesh,
          center: entry.center,
          rotation: entry.rotation,
          width: entry.width,
          depth: entry.depth,
        },
      ]
    })

    return {
      ceilingPolygons,
      columnEntries,
      fenceEntries,
      itemEntries,
      openingPolygons,
      slabPolygons,
      wallPolygons,
    }
  }, [referenceFloorDescendants, referenceFloorLevel])
  // Pending-mesh check was a flag the legacy active-level item entries
  // raised when their polygon was the dimension fallback (waiting for
  // the GLB to load to produce a tighter convex hull). Items are now
  // registry-rendered, so the active-level entry list is always empty
  // and this flag is permanently false.
  const hasPendingItemMeshFootprints = false
  // Stair fully registry-driven via `def.floorplan` (the parent walks
  // its `stair-segment` children inside `buildStairFloorplan` to handle
  // the cumulative-transform chain). `FloorplanRegistryLayer` renders
  // the result; this legacy list stays empty.
  const floorplanStairEntries = useMemo<FloorplanStairEntry[]>(() => [], [])
  // Roof / roof-segment fully registry-driven via def.floorplan.
  const floorplanRoofEntries = useMemo<FloorplanRoofEntry[]>(() => [], [])
  // Slab / ceiling / zone are registry-driven; the polygon-handle, hole
  // editor, and boundary-edit affordances live on `def.floorplanAffordances`.
  // These legacy lookups stay as null stubs so the hole-editing fallbacks
  // that still reference them compile cleanly.
  const selectedSlabEntry = null as SlabPolygonEntry | null
  const selectedCeilingEntry = null as CeilingPolygonEntry | null
  const selectedZoneEntry = null as ZonePolygonEntry | null
  const slabById = useMemo(() => new Map(slabs.map((slab) => [slab.id, slab] as const)), [slabs])
  const zoneById = useMemo(() => new Map(zones.map((zone) => [zone.id, zone] as const)), [zones])
  const ceilingById = useMemo(
    () => new Map(ceilings.map((ceiling) => [ceiling.id, ceiling] as const)),
    [ceilings],
  )

  return {
    displaySitePolygon,
    movingOpeningType,
    guideById,
    displayGuides,
    selectedGuideId,
    selectedGuide,
    selectedGuideDimensions,
    activeGuideInteractionGuideId,
    activeGuideInteractionMode,
    wallById,
    floorplanFenceEntries,
    wallPolygons,
    displayWallPolygons,
    openingsPolygons,
    displaySlabPolygons,
    displayCeilingPolygons,
    displayZonePolygons,
    floorplanColumnEntries,
    floorplanItemEntries,
    floorplanElevatorEntries,
    referenceFloorData,
    hasPendingItemMeshFootprints,
    floorplanStairEntries,
    floorplanRoofEntries,
  }
}

export type UseFloorplanSceneEntriesResult = ReturnType<typeof useFloorplanSceneEntries>
