'use client'

import {
  type CeilingNode,
  type ElevatorNode,
  type FenceNode,
  type ItemNode,
  isImperialSystem,
  type SlabNode,
  type SpawnNode,
  type StairNode,
  useInteractive,
  useLiveNodeOverrides,
  useScene,
  type WallNode,
  type ZoneNode as ZoneNodeType,
} from '@pascal-app/core'
import { getSceneTheme, useViewer } from '@pascal-app/viewer'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import useEditor from '../../../../store/use-editor'
import { useWallDraft } from '../../../../store/use-wall-draft'
import type { WallPlanPoint } from '../../../tools/wall/wall-drafting'
import { useFloorplanSceneData } from '../../use-floorplan-scene-data'
import {
  FLOORPLAN_VIEW_ROTATION_DEG,
  PANEL_DEFAULT_HEIGHT,
  PANEL_DEFAULT_WIDTH,
  PANEL_MARGIN,
} from '../constants'
import type {
  ElevatorResizeDragState,
  FloorplanMarqueeState,
  FloorplanViewport,
  GuideCorner,
  GuideInteractionState,
  GuideTransformDraft,
  OpeningNode,
  PanelInteractionState,
  PanelRect,
  PanState,
  PendingFenceDragState,
  PendingReferenceScale,
  ReferenceScaleDraft,
  ReferenceScaleUnit,
  ResizeDirection,
  SiteBoundaryDraft,
  SiteVertexDragState,
  SvgPoint,
  ViewportBounds,
  WallCurveDraft,
  WallCurveDragState,
  WallEndpointDraft,
  WallEndpointDragState,
} from '../types'

export function useFloorplanPanelState() {
  const viewportHostRef = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const floorplanSceneRef = useRef<SVGGElement>(null)
  const panStateRef = useRef<PanState | null>(null)
  const guideInteractionRef = useRef<GuideInteractionState | null>(null)
  const guideTransformDraftRef = useRef<GuideTransformDraft | null>(null)
  const pendingFenceDragRef = useRef<PendingFenceDragState | null>(null)
  const wallEndpointDragRef = useRef<WallEndpointDragState | null>(null)
  const wallCurveDragRef = useRef<WallCurveDragState | null>(null)
  const siteBoundaryDraftRef = useRef<SiteBoundaryDraft | null>(null)
  const gestureScaleRef = useRef(1)
  const panelInteractionRef = useRef<PanelInteractionState | null>(null)
  const panelBoundsRef = useRef<ViewportBounds | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const hasUserAdjustedViewportRef = useRef(false)
  const previousLevelIdRef = useRef<string | null>(null)
  const floorplanMarqueeSnapPointRef = useRef<WallPlanPoint | null>(null)
  const levelId = useViewer((state) => state.selection.levelId)
  const buildingId = useViewer((state) => state.selection.buildingId)
  const selectedZoneId = useViewer((state) => state.selection.zoneId)
  const selectedIds = useViewer((state) => state.selection.selectedIds)
  const previewSelectedIds = useViewer((state) => state.previewSelectedIds)
  const setSelection = useViewer((state) => state.setSelection)
  const setPreviewSelectedIds = useViewer((state) => state.setPreviewSelectedIds)
  const isDark = useViewer((state) => getSceneTheme(state.sceneTheme).appearance === 'dark')
  const unit = useViewer((state) => state.unit)
  const showGrid = useViewer((state) => state.showGrid)
  const showGuides = useViewer((state) => state.showGuides)
  const setShowGuides = useViewer((state) => state.setShowGuides)
  const selectedItem = useEditor((state) => state.selectedItem)

  const setFloorplanHovered = useEditor((state) => state.setFloorplanHovered)
  const selectedReferenceId = useEditor((state) => state.selectedReferenceId)
  const setSelectedReferenceId = useEditor((state) => state.setSelectedReferenceId)
  const setMode = useEditor((state) => state.setMode)
  const movingNode = useEditor((state) => state.movingNode)
  const curvingWall = useEditor((state) => state.curvingWall)
  const curvingFence = useEditor((state) => state.curvingFence)
  const phase = useEditor((state) => state.phase)
  const mode = useEditor((state) => state.mode)
  const setPhase = useEditor((state) => state.setPhase)
  const setMovingFenceEndpoint = useEditor((state) => state.setMovingFenceEndpoint)
  const setMovingNode = useEditor((state) => state.setMovingNode)
  const setCurvingWall = useEditor((state) => state.setCurvingWall)
  const movingFenceEndpoint = useEditor((state) => state.movingFenceEndpoint)
  const structureLayer = useEditor((state) => state.structureLayer)
  const setStructureLayer = useEditor((state) => state.setStructureLayer)
  const setTool = useEditor((state) => state.setTool)
  const tool = useEditor((state) => state.tool)
  const editingHole = useEditor((state) => state.editingHole)
  const setEditingHole = useEditor((state) => state.setEditingHole)
  const deleteNode = useScene((state) => state.deleteNode)
  const updateNode = useScene((state) => state.updateNode)
  const {
    buildingPosition,
    buildingRotationY,
    ceilings,
    currentBuildingId,
    fences,
    floorplanLevels,
    levelDescendantNodes,
    levelGuides,
    levelNode,
    openings,
    roofs,
    site,
    slabs,
    spawns,
    walls,
    zones,
  } = useFloorplanSceneData({ buildingId, levelId })
  const elevators = useScene(
    useShallow((state) => {
      const building = currentBuildingId ? state.nodes[currentBuildingId] : null
      if (!building || building.type !== 'building') {
        return [] as ElevatorNode[]
      }

      return building.children.flatMap((childId) => {
        const node = state.nodes[childId]
        return node?.type === 'elevator' && node.visible !== false ? [node] : []
      })
    }),
  )
  const buildingRotationDeg = (buildingRotationY * 180) / Math.PI
  const floorplanSceneRotationDeg = FLOORPLAN_VIEW_ROTATION_DEG - buildingRotationDeg

  const draftStart = useWallDraft((state) => state.points[state.points.length - 1] ?? null)
  const draftEnd = useWallDraft((state) => state.end)
  const [fenceDraftStart, setFenceDraftStart] = useState<WallPlanPoint | null>(null)
  const [fenceDraftEnd, setFenceDraftEnd] = useState<WallPlanPoint | null>(null)
  const [roofDraftStart, setRoofDraftStart] = useState<WallPlanPoint | null>(null)
  const [roofDraftEnd, setRoofDraftEnd] = useState<WallPlanPoint | null>(null)
  const [ceilingDraftPoints, setCeilingDraftPoints] = useState<WallPlanPoint[]>([])
  const [slabDraftPoints, setSlabDraftPoints] = useState<WallPlanPoint[]>([])
  const [zoneDraftPoints, setZoneDraftPoints] = useState<WallPlanPoint[]>([])
  const [siteBoundaryDraft, setSiteBoundaryDraft] = useState<SiteBoundaryDraft | null>(null)
  const [siteVertexDragState, setSiteVertexDragState] = useState<SiteVertexDragState | null>(null)
  const [guideTransformDraft, setGuideTransformDraft] = useState<GuideTransformDraft | null>(null)
  const [referenceScaleDraft, setReferenceScaleDraft] = useState<ReferenceScaleDraft | null>(null)
  const [pendingReferenceScale, setPendingReferenceScale] = useState<PendingReferenceScale | null>(
    null,
  )
  const [referenceScaleValue, setReferenceScaleValue] = useState('1')
  const [referenceScaleUnit, setReferenceScaleUnit] = useState<ReferenceScaleUnit>(
    isImperialSystem(unit) ? 'ft' : 'm',
  )
  const [cursorPoint, setCursorPoint] = useState<WallPlanPoint | null>(null)
  const [floorplanCursorPosition, setFloorplanCursorPosition] = useState<SvgPoint | null>(null)
  const [wallEndpointDraft, setWallEndpointDraft] = useState<WallEndpointDraft | null>(null)
  const [wallCurveDraft, setWallCurveDraft] = useState<WallCurveDraft | null>(null)
  const [hoveredOpeningId, setHoveredOpeningId] = useState<OpeningNode['id'] | null>(null)
  const [hoveredWallId, setHoveredWallId] = useState<WallNode['id'] | null>(null)
  const [hoveredFenceId, setHoveredFenceId] = useState<FenceNode['id'] | null>(null)
  const [hoveredSlabId, setHoveredSlabId] = useState<SlabNode['id'] | null>(null)
  const [hoveredCeilingId, setHoveredCeilingId] = useState<CeilingNode['id'] | null>(null)
  const [hoveredItemId, setHoveredItemId] = useState<ItemNode['id'] | null>(null)
  const [hoveredSpawnId, setHoveredSpawnId] = useState<SpawnNode['id'] | null>(null)
  const [hoveredStairId, setHoveredStairId] = useState<StairNode['id'] | null>(null)
  const [hoveredElevatorId, setHoveredElevatorId] = useState<ElevatorNode['id'] | null>(null)
  const [elevatorResizeDragState, setElevatorResizeDragState] =
    useState<ElevatorResizeDragState | null>(null)
  const [hoveredZoneId, setHoveredZoneId] = useState<ZoneNodeType['id'] | null>(null)
  const [hoveredEndpointId, setHoveredEndpointId] = useState<string | null>(null)
  const [hoveredWallCurveHandleId, setHoveredWallCurveHandleId] = useState<string | null>(null)
  const [hoveredSiteHandleId, setHoveredSiteHandleId] = useState<string | null>(null)
  const [hoveredSlabHandleId, setHoveredSlabHandleId] = useState<string | null>(null)
  const [hoveredCeilingHandleId, setHoveredCeilingHandleId] = useState<string | null>(null)
  const [hoveredZoneHandleId, setHoveredZoneHandleId] = useState<string | null>(null)
  const [hoveredGuideCorner, setHoveredGuideCorner] = useState<GuideCorner | null>(null)
  const floorplanSelectionTool = useEditor((s) => s.floorplanSelectionTool)
  const setFloorplanSelectionTool = useEditor((s) => s.setFloorplanSelectionTool)
  const showReferenceFloor = useEditor((s) => s.showReferenceFloor)
  const referenceFloorOffset = useEditor((s) => s.referenceFloorOffset)
  const referenceFloorOpacity = useEditor((s) => s.referenceFloorOpacity)
  const guideUi = useEditor((s) => s.guideUi)
  const setGuideLocked = useEditor((s) => s.setGuideLocked)
  const setGuideScaleReferenceVisible = useEditor((s) => s.setGuideScaleReferenceVisible)
  const clearGuideUi = useEditor((s) => s.clearGuideUi)
  const [floorplanMarqueeState, setFloorplanMarqueeState] = useState<FloorplanMarqueeState | null>(
    null,
  )
  const [shiftPressed, setShiftPressed] = useState(false)
  const [rotationModifierPressed, setRotationModifierPressed] = useState(false)
  const [movingFloorplanNodeRevision, setMovingFloorplanNodeRevision] = useState(0)
  const movingFloorplanNodeRefreshFrameRef = useRef<number | null>(null)
  const elevatorIds = useMemo(() => elevators.map((elevator) => elevator.id), [elevators])
  const elevatorRuntimeKey = useInteractive(
    useCallback(
      (state) =>
        elevatorIds
          .map((elevatorId) => {
            const runtime = state.elevators[elevatorId]
            if (!runtime) {
              return `${elevatorId}:`
            }

            return [
              elevatorId,
              runtime.currentLevelId ?? '',
              runtime.targetLevelId ?? '',
              runtime.phase,
              runtime.queue.join(','),
            ].join(':')
          })
          .join('|'),
      [elevatorIds],
    ),
  )
  const elevatorLiveOverrideKey = useLiveNodeOverrides(
    useCallback(
      (state) =>
        elevatorIds
          .map((elevatorId) => {
            const overrides = state.overrides.get(elevatorId)
            if (!overrides) {
              return `${elevatorId}:`
            }

            return [
              elevatorId,
              overrides.width ?? '',
              overrides.depth ?? '',
              overrides.shaftWidth ?? '',
              overrides.shaftDepth ?? '',
              overrides.shaftWallThickness ?? '',
            ].join(':')
          })
          .join('|'),
      [elevatorIds],
    ),
  )
  const [stairBuildPreviewPoint, setStairBuildPreviewPoint] = useState<WallPlanPoint | null>(null)
  const [stairBuildPreviewRotation, setStairBuildPreviewRotation] = useState(0)
  const [isPanning, setIsPanning] = useState(false)
  const [isDraggingPanel, setIsDraggingPanel] = useState(false)
  const [isMacPlatform, setIsMacPlatform] = useState(true)
  const [activeResizeDirection, setActiveResizeDirection] = useState<ResizeDirection | null>(null)
  const [panelRect, setPanelRect] = useState<PanelRect>({
    x: PANEL_MARGIN,
    y: PANEL_MARGIN,
    width: PANEL_DEFAULT_WIDTH,
    height: PANEL_DEFAULT_HEIGHT,
  })

  const [isPanelReady, setIsPanelReady] = useState(false)
  const [surfaceSize, setSurfaceSize] = useState({ width: 1, height: 1 })
  const [viewport, setViewport] = useState<FloorplanViewport | null>(null)

  useEffect(() => {
    if (structureLayer === 'zones' && floorplanSelectionTool === 'marquee') {
      setFloorplanSelectionTool('click')
    }
  }, [floorplanSelectionTool, setFloorplanSelectionTool, structureLayer])

  useEffect(() => {
    setIsMacPlatform(navigator.platform.toUpperCase().includes('MAC'))
  }, [])

  const scheduleMovingFloorplanNodeRefresh = useCallback(() => {
    if (movingFloorplanNodeRefreshFrameRef.current !== null) {
      return
    }

    movingFloorplanNodeRefreshFrameRef.current = window.requestAnimationFrame(() => {
      movingFloorplanNodeRefreshFrameRef.current = null
      setMovingFloorplanNodeRevision((current) => current + 1)
    })
  }, [])

  useEffect(
    () => () => {
      if (movingFloorplanNodeRefreshFrameRef.current !== null) {
        window.cancelAnimationFrame(movingFloorplanNodeRefreshFrameRef.current)
        movingFloorplanNodeRefreshFrameRef.current = null
      }
    },
    [],
  )

  return {
    viewportHostRef,
    svgRef,
    floorplanSceneRef,
    panStateRef,
    guideInteractionRef,
    guideTransformDraftRef,
    pendingFenceDragRef,
    wallEndpointDragRef,
    wallCurveDragRef,
    siteBoundaryDraftRef,
    gestureScaleRef,
    panelInteractionRef,
    containerRef,
    hasUserAdjustedViewportRef,
    previousLevelIdRef,
    floorplanMarqueeSnapPointRef,
    levelId,
    selectedIds,
    previewSelectedIds,
    setSelection,
    setPreviewSelectedIds,
    isDark,
    unit,
    showGrid,
    showGuides,
    setShowGuides,
    selectedItem,
    setFloorplanHovered,
    selectedReferenceId,
    setSelectedReferenceId,
    setMode,
    movingNode,
    curvingWall,
    curvingFence,
    phase,
    mode,
    setPhase,
    setMovingNode,
    movingFenceEndpoint,
    structureLayer,
    setStructureLayer,
    tool,
    updateNode,
    buildingPosition,
    buildingRotationY,
    ceilings,
    currentBuildingId,
    fences,
    floorplanLevels,
    levelDescendantNodes,
    levelGuides,
    levelNode,
    site,
    slabs,
    walls,
    zones,
    floorplanSceneRotationDeg,
    draftStart,
    draftEnd,
    fenceDraftStart,
    setFenceDraftStart,
    fenceDraftEnd,
    setFenceDraftEnd,
    roofDraftStart,
    setRoofDraftStart,
    roofDraftEnd,
    setRoofDraftEnd,
    ceilingDraftPoints,
    setCeilingDraftPoints,
    slabDraftPoints,
    setSlabDraftPoints,
    zoneDraftPoints,
    setZoneDraftPoints,
    siteBoundaryDraft,
    setSiteBoundaryDraft,
    siteVertexDragState,
    setSiteVertexDragState,
    guideTransformDraft,
    setGuideTransformDraft,
    referenceScaleDraft,
    setReferenceScaleDraft,
    pendingReferenceScale,
    setPendingReferenceScale,
    referenceScaleValue,
    setReferenceScaleValue,
    referenceScaleUnit,
    setReferenceScaleUnit,
    cursorPoint,
    setCursorPoint,
    floorplanCursorPosition,
    setFloorplanCursorPosition,
    wallEndpointDraft,
    setWallEndpointDraft,
    wallCurveDraft,
    setWallCurveDraft,
    setHoveredElevatorId,
    elevatorResizeDragState,
    setElevatorResizeDragState,
    setHoveredEndpointId,
    setHoveredWallCurveHandleId,
    hoveredSiteHandleId,
    setHoveredSiteHandleId,
    hoveredGuideCorner,
    setHoveredGuideCorner,
    floorplanSelectionTool,
    setFloorplanSelectionTool,
    showReferenceFloor,
    referenceFloorOffset,
    referenceFloorOpacity,
    guideUi,
    setGuideLocked,
    setGuideScaleReferenceVisible,
    clearGuideUi,
    floorplanMarqueeState,
    setFloorplanMarqueeState,
    shiftPressed,
    setShiftPressed,
    rotationModifierPressed,
    setRotationModifierPressed,
    setMovingFloorplanNodeRevision,
    stairBuildPreviewPoint,
    setStairBuildPreviewPoint,
    stairBuildPreviewRotation,
    setStairBuildPreviewRotation,
    isPanning,
    setIsPanning,
    setIsDraggingPanel,
    isMacPlatform,
    setActiveResizeDirection,
    panelRect,
    setPanelRect,
    setIsPanelReady,
    surfaceSize,
    setSurfaceSize,
    viewport,
    setViewport,
    scheduleMovingFloorplanNodeRefresh,
  }
}

export type UseFloorplanPanelStateResult = ReturnType<typeof useFloorplanPanelState>
