'use client'

import {
  type AnyNode,
  type AnyNodeId,
  type BuildingNode,
  type CeilingNode,
  type ColumnNode,
  calculateLevelMiters,
  type ElevatorNode,
  emitter,
  type FenceNode,
  type GridEvent,
  type GuideNode,
  getRenderableSlabPolygon,
  getWallChordFrame,
  getWallPlanFootprint,
  type ItemNode,
  isCurvedWall,
  type LevelNode,
  nodeRegistry,
  normalizeWallCurveOffset,
  type SiteNode,
  SlabNode,
  type SpawnNode,
  type StairNode,
  StairNode as StairNodeSchema,
  StairSegmentNode as StairSegmentNodeSchema,
  sampleWallCenterline,
  sceneRegistry,
  useInteractive,
  useLiveNodeOverrides,
  useLiveTransforms,
  useScene,
  type WallNode,
  ZoneNode as ZoneNodeSchema,
  type ZoneNode as ZoneNodeType,
} from '@pascal-app/core'
import { getSceneTheme, useViewer } from '@pascal-app/viewer'
import { Ruler } from 'lucide-react'
import {
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useShallow } from 'zustand/react/shallow'
import {
  buildFloorplanItemEntry,
  buildFloorplanStairEntry as buildSharedFloorplanStairEntry,
  collectLevelDescendants,
  getFloorplanWall as getSharedFloorplanWall,
  type FloorplanNodeTransform as SharedFloorplanNodeTransform,
} from '../../lib/floorplan'
import { guideEmitter } from '../../lib/guide-events'
import { sfxEmitter } from '../../lib/sfx-bus'
import { cn } from '../../lib/utils'
import useEditor from '../../store/use-editor'
import { FloorplanCursorIndicatorOverlay as Editor2dFloorplanCursorIndicatorOverlay } from '../editor-2d/floorplan-cursor-indicator-overlay'
import { FloorplanSiteKeyHandler } from '../editor-2d/floorplan-hotkey-handlers'
import { FloorplanRegistryActionMenu } from '../editor-2d/floorplan-registry-action-menu'
import { FloorplanRegistryMoveOverlay } from '../editor-2d/floorplan-registry-move-overlay'
import {
  type FloorplanRenderContextValue,
  FloorplanRenderProvider,
} from '../editor-2d/floorplan-render-context'
import { FloorplanDraftLayer } from '../editor-2d/renderers/floorplan-draft-layer'
import { FloorplanMarqueeLayer } from '../editor-2d/renderers/floorplan-marquee-layer'
import { FloorplanRegistryLayer } from '../editor-2d/renderers/floorplan-registry-layer'
import { FloorplanStairLayer } from '../editor-2d/renderers/floorplan-stair-layer'
import { buildSvgPolylinePath, formatPolygonPath } from '../editor-2d/svg-paths'
import { snapFenceDraftPoint } from '../tools/fence/fence-drafting'
import { snapToHalf } from '../tools/item/placement-math'
import {
  DEFAULT_STAIR_ATTACHMENT_SIDE,
  DEFAULT_STAIR_FILL_TO_FLOOR,
  DEFAULT_STAIR_HEIGHT,
  DEFAULT_STAIR_LENGTH,
  DEFAULT_STAIR_STEP_COUNT,
  DEFAULT_STAIR_THICKNESS,
  DEFAULT_STAIR_WIDTH,
} from '../tools/stair/stair-defaults'
import {
  createWallOnCurrentLevel,
  isWallLongEnough,
  snapWallDraftPoint,
  type WallPlanPoint,
} from '../tools/wall/wall-drafting'
import { PALETTE_COLORS } from '../ui/primitives/color-dot'
import {
  EDITOR_CURSOR,
  EMPTY_WALL_MITER_DATA,
  FALLBACK_VIEW_SIZE,
  FLOORPLAN_CURSOR_BADGE_OFFSET_X,
  FLOORPLAN_CURSOR_BADGE_OFFSET_Y,
  FLOORPLAN_CURSOR_INDICATOR_LINE_HEIGHT,
  FLOORPLAN_CURSOR_MARKER_CORE_RADIUS_PX,
  FLOORPLAN_CURSOR_MARKER_GLOW_RADIUS_PX,
  FLOORPLAN_DEFAULT_WINDOW_LOCAL_Y,
  FLOORPLAN_DRAFT_ANCHOR_RADIUS_PX,
  FLOORPLAN_GUIDE_HANDLE_HINT_OFFSET,
  FLOORPLAN_GUIDE_HANDLE_HINT_PADDING_X,
  FLOORPLAN_GUIDE_HANDLE_HINT_PADDING_Y,
  FLOORPLAN_GUIDE_MIN_SCALE,
  FLOORPLAN_MARQUEE_DRAG_THRESHOLD_PX,
  FLOORPLAN_MARQUEE_GLOW_WIDTH,
  FLOORPLAN_MARQUEE_OUTLINE_WIDTH,
  FLOORPLAN_OPENING_HIT_STROKE_WIDTH,
  FLOORPLAN_PADDING,
  FLOORPLAN_VIEW_ROTATION_DEG,
  FLOORPLAN_WALL_HIT_STROKE_WIDTH,
  FLOORPLAN_WALL_STROKE_WIDTH,
  MAX_VIEWPORT_WIDTH_RATIO,
  MIN_VIEWPORT_WIDTH_RATIO,
  noopFloorplanStairHandler,
  oppositeGuideCorner,
  PANEL_DEFAULT_HEIGHT,
  PANEL_DEFAULT_WIDTH,
  PANEL_MARGIN,
  resizeCursorByDirection,
} from './floorplan/constants'
import {
  getColumnPlanFootprint,
  getElevatorResizeAxis,
  getElevatorResizeSign,
  getFloorplanCurvedStairHitPolygon,
} from './floorplan/elements'
import {
  convertReferenceLengthToMeters,
  formatMeasurement,
  formatNumber,
  formatReferenceScaleLabel,
} from './floorplan/format'
import {
  clamp,
  floorplanViewportEquals,
  formatPolygonPoints,
  getPlanPointDistance,
  getSnappedFloorplanPoint,
  haveSameIds,
  isPointNearPlanPoint,
  pointsEqual,
  polygonsEqual,
  projectSvgPointToSurface,
  rotatePlanVector,
  rotateSvgPoint,
  roundPlanMeters,
  snapPolygonDraftPoint,
  subtractSvgPoints,
  toFloorplanPolygon,
  toPlanPointFromSvgPoint,
  toPoint2D,
  toSvgPlanPoint,
  toSvgPoint,
  toSvgX,
  toSvgY,
  toWallPlanPoint,
} from './floorplan/geometry'
import { buildGridPath, getRotatedViewBoxBounds, getVisibleGridSteps } from './floorplan/grid'
import {
  areGuideTransformDraftsEqual,
  buildGuideResizeDraft,
  buildGuideRotationDraft,
  buildGuideTranslateDraft,
  doesGuideMatchDraft,
  getGuideCenterSvgPoint,
  getGuideCornerLocalOffset,
  getGuideCornerSvgPoint,
  getGuideHeight,
  getGuideResizeCursor,
  getGuideRotateCursor,
  getGuideSvgRotation,
  getGuideWidth,
  transformGuideScaleReference,
} from './floorplan/guides'
import { useGuideImageDimensions, useResolvedAssetUrl } from './floorplan/hooks'
import { FloorplanGridLayer } from './floorplan/layers/grid-layer'
import {
  FloorplanGuideHandleHint,
  FloorplanGuideLayer,
  FloorplanGuideSelectionOverlay,
} from './floorplan/layers/guide-layer'
import { FloorplanPolygonHandleLayer } from './floorplan/layers/polygon-handle-layer'
import { FloorplanReferenceFloorLayer } from './floorplan/layers/reference-floor-layer'
import { FloorplanReferenceScaleLayer } from './floorplan/layers/reference-scale-layer'
import { FloorplanSiteLayer } from './floorplan/layers/site-layer'
import { getOpeningCenterLine, getOpeningFootprint } from './floorplan/openings'
import { getViewportBounds, movePanelRect, resizePanelRect } from './floorplan/panel-layout'
import {
  getFloorplanSelectionBounds,
  getSelectionModifierKeys,
  toSvgSelectionBounds,
} from './floorplan/selection'
import type {
  CeilingPolygonEntry,
  ElevatorResizeDragState,
  ElevatorResizeHandle,
  FloorplanColumnEntry,
  FloorplanElevatorEntry,
  FloorplanFenceEntry,
  FloorplanItemEntry,
  FloorplanMarqueeState,
  FloorplanRoofEntry,
  FloorplanSpawnEntry,
  FloorplanStairEntry,
  FloorplanViewport,
  GestureLikeEvent,
  GuideCorner,
  GuideHandleHintAnchor,
  GuideImageDimensions,
  GuideInteractionState,
  GuideTransformDraft,
  OpeningNode,
  OpeningPolygonEntry,
  PanelInteractionState,
  PanelRect,
  PanState,
  PendingFenceDragState,
  PendingReferenceScale,
  ReferenceFloorData,
  ReferenceScaleDraft,
  ReferenceScaleUnit,
  ResizeDirection,
  SiteBoundaryDraft,
  SiteVertexDragState,
  SlabPolygonEntry,
  SvgPoint,
  ViewportBounds,
  WallCurveDraft,
  WallCurveDragState,
  WallEndpointDraft,
  WallEndpointDragState,
  WallPolygonEntry,
  ZonePolygonEntry,
} from './floorplan/types'
import {
  buildDraftWall,
  buildWallEndpointDraft,
  buildWallWithUpdatedEndpoints,
  findClosestWallPoint,
  getFloorplanWall,
  getLinkedWallUpdates,
  getWallEndpointDraftUpdates,
} from './floorplan/walls'
import { resolveFloorplanBackgroundSelection } from './floorplan-background-selection'
import { useFloorplanBackgroundPlacement } from './use-floorplan-background-placement'
import { useFloorplanHitTesting } from './use-floorplan-hit-testing'
import { useFloorplanSceneData } from './use-floorplan-scene-data'

export function FloorplanPanel() {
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

  const [draftStart, setDraftStart] = useState<WallPlanPoint | null>(null)
  const [draftEnd, setDraftEnd] = useState<WallPlanPoint | null>(null)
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
    unit === 'imperial' ? 'feet' : 'meters',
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
  const isRegistryToolBuildActive = mode === 'build' && tool != null && nodeRegistry.has(tool)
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
  const visibleSitePolygon = phase === 'site' ? displaySitePolygon : null
  const shouldShowSiteBoundaryHandles = isSiteEditActive && visibleSitePolygon !== null
  const visibleZonePolygons = displayZonePolygons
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

  const draftPolygon = useMemo(() => {
    if (!(levelId && draftStart && draftEnd && isWallLongEnough(draftStart, draftEnd))) {
      return null
    }

    const draftWall = getSharedFloorplanWall(buildDraftWall(levelId, draftStart, draftEnd))
    // Keep the live draft preview cheap; full level-wide mitering here runs on every mouse move.
    return getWallPlanFootprint(draftWall, EMPTY_WALL_MITER_DATA)
  }, [draftEnd, draftStart, levelId])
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
  }, [])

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
  }, [])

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
  }, [])

  useEffect(() => {
    if (!(selectedGuide && showGuides && canInteractWithGuides)) {
      setHoveredGuideCorner(null)
    }
  }, [canInteractWithGuides, selectedGuide, showGuides])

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

  const minViewportWidth = fittedViewport.width * MIN_VIEWPORT_WIDTH_RATIO
  const maxViewportWidth = fittedViewport.width * MAX_VIEWPORT_WIDTH_RATIO

  const palette = useMemo(
    () =>
      isDark
        ? {
            surface: '#0a0e1b',
            minorGrid: '#334155',
            majorGrid: '#64748b',
            minorGridOpacity: 0.62,
            majorGridOpacity: 0.86,
            slabFill: 'rgba(51, 65, 85, 0.48)',
            slabStroke: 'rgba(203, 213, 225, 0.82)',
            selectedSlabFill: 'rgba(59, 130, 246, 0.14)',
            selectedSlabStroke: '#93c5fd',
            ceilingFill: 'rgba(15, 23, 42, 0.18)',
            ceilingStroke: 'rgba(226, 232, 240, 0.74)',
            selectedCeilingFill: 'rgba(59, 130, 246, 0.16)',
            selectedCeilingStroke: '#93c5fd',
            wallFill: '#d8dee9',
            wallStroke: '#f8fafc',
            wallInnerStroke: 'rgba(148, 163, 184, 0.82)',
            wallShadow: 'rgba(0, 0, 0, 0.42)',
            wallHoverStroke: '#7dd3fc',
            deleteFill: '#f87171',
            deleteStroke: '#ef4444',
            deleteWallFill: '#ef4444',
            deleteWallHoverStroke: '#fca5a5',
            selectedFill: '#eff6ff',
            selectedStroke: '#60a5fa',
            draftFill: '#818cf8',
            draftStroke: '#c7d2fe',
            measurementStroke: '#e2e8f0',
            cursor: '#818cf8',
            editCursor: '#8381ed',
            anchor: '#818cf8',
            openingFill: '#0a0e1b',
            openingStroke: '#f8fafc',
            roofFill: 'rgba(56, 189, 248, 0.16)',
            roofActiveFill: 'rgba(56, 189, 248, 0.24)',
            roofSelectedFill: 'rgba(147, 197, 253, 0.28)',
            roofStroke: 'rgba(125, 211, 252, 0.82)',
            roofActiveStroke: '#38bdf8',
            roofSelectedStroke: '#93c5fd',
            roofRidgeStroke: 'rgba(186, 230, 253, 0.84)',
            roofSelectedRidgeStroke: '#eff6ff',
            stairFill: 'rgba(226, 232, 240, 0.12)',
            stairSelectedFill: 'rgba(96, 165, 250, 0.18)',
            stairStroke: '#e2e8f0',
            stairAccent: '#f8fafc',
            stairTread: 'rgba(226, 232, 240, 0.68)',
            stairSelectedTread: 'rgba(147, 197, 253, 0.86)',
            endpointHandleFill: '#fff7ed',
            endpointHandleStroke: '#c2410c',
            endpointHandleHoverStroke: '#fb923c',
            endpointHandleActiveFill: '#fff7ed',
            endpointHandleActiveStroke: '#f97316',
            curveHandleFill: '#ccfbf1',
            curveHandleStroke: '#0f766e',
            curveHandleHoverStroke: '#14b8a6',
          }
        : {
            surface: '#ffffff',
            minorGrid: '#94a3b8',
            majorGrid: '#475569',
            minorGridOpacity: 0.7,
            majorGridOpacity: 0.9,
            slabFill: '#f6f6f6',
            slabStroke: '#9e9e9e',
            selectedSlabFill: 'rgba(59, 130, 246, 0.14)',
            selectedSlabStroke: '#3b82f6',
            ceilingFill: '#f6f6f6',
            ceilingStroke: '#9e9e9e',
            selectedCeilingFill: 'rgba(59, 130, 246, 0.16)',
            selectedCeilingStroke: '#2563eb',
            wallFill: '#1f2937',
            wallStroke: 'rgba(31, 41, 55, 0.9)',
            wallInnerStroke: 'rgba(71, 85, 105, 0.58)',
            wallShadow: 'rgba(15, 23, 42, 0.1)',
            wallHoverStroke: '#60a5fa',
            deleteFill: '#fca5a5',
            deleteStroke: '#dc2626',
            deleteWallFill: '#ef4444',
            deleteWallHoverStroke: '#f87171',
            selectedFill: '#ffffff',
            selectedStroke: '#3b82f6',
            draftFill: '#6366f1',
            draftStroke: '#4338ca',
            measurementStroke: '#334155',
            cursor: '#6366f1',
            editCursor: '#8381ed',
            anchor: '#4338ca',
            openingFill: '#ffffff',
            openingStroke: '#171717',
            roofFill: 'rgba(14, 165, 233, 0.08)',
            roofActiveFill: 'rgba(14, 165, 233, 0.14)',
            roofSelectedFill: 'rgba(14, 165, 233, 0.2)',
            roofStroke: 'rgba(14, 165, 233, 0.65)',
            roofActiveStroke: '#0ea5e9',
            roofSelectedStroke: '#0369a1',
            roofRidgeStroke: 'rgba(3, 105, 161, 0.75)',
            roofSelectedRidgeStroke: '#0f172a',
            stairFill: 'rgba(255, 255, 255, 0.02)',
            stairSelectedFill: 'rgba(59, 130, 246, 0.08)',
            stairStroke: 'rgba(23, 23, 23, 0.88)',
            stairAccent: 'rgba(23, 23, 23, 0.96)',
            stairTread: 'rgba(38, 38, 38, 0.62)',
            stairSelectedTread: 'rgba(37, 99, 235, 0.78)',
            endpointHandleFill: '#fff7ed',
            endpointHandleStroke: '#c2410c',
            endpointHandleHoverStroke: '#fb923c',
            endpointHandleActiveFill: '#fff7ed',
            endpointHandleActiveStroke: '#f97316',
            curveHandleFill: '#ccfbf1',
            curveHandleStroke: '#0f766e',
            curveHandleHoverStroke: '#14b8a6',
          },
    [isDark],
  )
  const wallSelectionHatchId = useMemo(() => `floorplan-wall-selection-hatch-${isDark}`, [isDark])
  // Subset of the legacy palette surfaced to registry-driven kinds via
  // <FloorplanRenderProvider>. Mirrors `FloorplanPalette` in `@pascal-app/
  // core` — keep slot names + meanings in sync.
  const floorplanRegistryPalette = useMemo<FloorplanRenderContextValue['palette']>(
    () => ({
      selectedStroke: palette.selectedStroke,
      selectedFill: palette.selectedFill,
      selectedHatch: palette.selectedStroke,
      wallHoverStroke: palette.wallHoverStroke,
      endpointHandleFill: palette.endpointHandleFill,
      endpointHandleStroke: palette.endpointHandleStroke,
      endpointHandleHoverStroke: palette.endpointHandleHoverStroke,
      endpointHandleActiveFill: palette.endpointHandleActiveFill,
      endpointHandleActiveStroke: palette.endpointHandleActiveStroke,
      curveHandleFill: palette.curveHandleFill,
      curveHandleStroke: palette.curveHandleStroke,
      curveHandleHoverStroke: palette.curveHandleHoverStroke,
      measurementStroke: palette.measurementStroke,
      measurementLabelBackground: isDark ? '#0f172a' : '#ffffff',
      measurementLabelText: isDark ? '#e2e8f0' : '#171717',
    }),
    [palette, isDark],
  )
  const slabSelectionHatchId = useMemo(() => `floorplan-slab-selection-hatch-${isDark}`, [isDark])
  const gridSteps = useMemo(
    () => getVisibleGridSteps(viewBox.width, surfaceSize.width),
    [surfaceSize.width, viewBox.width],
  )
  const gridBounds = useMemo(
    () => getRotatedViewBoxBounds(viewBox, floorplanSceneRotationDeg),
    [floorplanSceneRotationDeg, viewBox],
  )

  const minorGridPath = useMemo(
    () =>
      buildGridPath(
        gridBounds.minX,
        gridBounds.maxX,
        gridBounds.minY,
        gridBounds.maxY,
        gridSteps.minorStep,
        {
          excludeStep: gridSteps.majorStep,
        },
      ),
    [gridBounds, gridSteps.majorStep, gridSteps.minorStep],
  )
  const majorGridPath = useMemo(
    () =>
      buildGridPath(
        gridBounds.minX,
        gridBounds.maxX,
        gridBounds.minY,
        gridBounds.maxY,
        gridSteps.majorStep,
      ),
    [gridBounds, gridSteps.majorStep],
  )
  const floorplanUnitsPerPixel = viewBox.width / Math.max(surfaceSize.width, 1)

  useEffect(() => {
    setReferenceScaleUnit(unit === 'imperial' ? 'feet' : 'meters')
  }, [unit])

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
  }, [])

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
  }, [clearGuideUi])

  const handleReferenceScaleConfirm = useCallback(() => {
    if (!pendingReferenceScale) {
      return
    }

    const guide = guideById.get(pendingReferenceScale.guideId)
    if (!guide) {
      setPendingReferenceScale(null)
      return
    }

    const displayLength = Number(referenceScaleValue)
    if (!(displayLength > 0)) {
      return
    }

    const realLengthMeters = convertReferenceLengthToMeters(displayLength, referenceScaleUnit)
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
          label: formatReferenceScaleLabel(displayLength, referenceScaleUnit),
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
  ])

  const getSvgPointFromClientPoint = useCallback(
    (clientX: number, clientY: number): SvgPoint | null => {
      const svg = svgRef.current
      const target = floorplanSceneRef.current ?? svg
      const ctm = target?.getScreenCTM()
      if (!(svg && ctm)) {
        return null
      }

      const screenPoint = svg.createSVGPoint()
      screenPoint.x = clientX
      screenPoint.y = clientY
      const transformedPoint = screenPoint.matrixTransform(ctm.inverse())

      return { x: transformedPoint.x, y: transformedPoint.y }
    },
    [],
  )

  const getPlanPointFromClientPoint = useCallback(
    (clientX: number, clientY: number): WallPlanPoint | null => {
      const svgPoint = getSvgPointFromClientPoint(clientX, clientY)
      if (!svgPoint) {
        return null
      }

      if (!floorplanSceneRef.current && buildingRotationY !== 0) {
        const [unrotX, unrotY] = rotatePlanVector(svgPoint.x, svgPoint.y, -buildingRotationY)
        return toPlanPointFromSvgPoint({ x: unrotX, y: unrotY })
      }

      return toPlanPointFromSvgPoint(svgPoint)
    },
    [getSvgPointFromClientPoint, buildingRotationY],
  )

  const previewElevatorResize = useCallback(
    (dragState: ElevatorResizeDragState, planPoint: WallPlanPoint) => {
      const localDeltaX = planPoint[0] - dragState.center.x
      const localDeltaY = planPoint[1] - dragState.center.y
      const [localX, localY] = rotatePlanVector(localDeltaX, localDeltaY, -dragState.rotation)
      const axis = getElevatorResizeAxis(dragState.handle)
      const sign = getElevatorResizeSign(dragState.handle)
      const localDistance = sign * (axis === 'width' ? localX : localY)
      const nextOuterSize = Math.max(0.1, localDistance) * 2

      if (axis === 'width') {
        const nextShaftWidth = roundPlanMeters(
          Math.max(0.8, nextOuterSize - dragState.shaftWallThickness * 2),
        )
        const nextCabWidth = nextShaftWidth
        useLiveNodeOverrides
          .getState()
          .set(dragState.elevatorId, { shaftWidth: nextShaftWidth, width: nextCabWidth })
        setCursorPoint(planPoint)
        return { shaftWidth: nextShaftWidth, width: nextCabWidth } satisfies Partial<ElevatorNode>
      }

      const nextShaftDepth = roundPlanMeters(
        Math.max(0.8, nextOuterSize - dragState.shaftWallThickness * 2),
      )
      const nextCabDepth = nextShaftDepth
      useLiveNodeOverrides
        .getState()
        .set(dragState.elevatorId, { depth: nextCabDepth, shaftDepth: nextShaftDepth })
      setCursorPoint(planPoint)
      return { depth: nextCabDepth, shaftDepth: nextShaftDepth } satisfies Partial<ElevatorNode>
    },
    [],
  )

  const handleElevatorResizePointerDown = useCallback(
    (
      entry: FloorplanElevatorEntry,
      handle: ElevatorResizeHandle,
      event: ReactPointerEvent<SVGCircleElement>,
    ) => {
      if (event.button !== 0 || mode !== 'select') {
        return
      }

      event.preventDefault()
      event.stopPropagation()
      event.currentTarget.setPointerCapture(event.pointerId)
      setHoveredElevatorId(null)
      setSelection({ selectedIds: [entry.elevator.id] })

      setElevatorResizeDragState({
        center: entry.center,
        elevatorId: entry.elevator.id,
        handle,
        pointerId: event.pointerId,
        rotation: entry.rotation,
        shaftWallThickness: entry.shaftWallThickness,
      })
    },
    [mode, setSelection],
  )

  const handleElevatorResizePointerMove = useCallback(
    (event: ReactPointerEvent<SVGCircleElement>) => {
      const dragState = elevatorResizeDragState
      if (!dragState || dragState.pointerId !== event.pointerId) {
        return
      }

      const planPoint = getPlanPointFromClientPoint(event.clientX, event.clientY)
      if (!planPoint) {
        return
      }

      event.preventDefault()
      event.stopPropagation()
      previewElevatorResize(dragState, planPoint)
    },
    [elevatorResizeDragState, getPlanPointFromClientPoint, previewElevatorResize],
  )

  const handleElevatorResizePointerUp = useCallback(
    (event: ReactPointerEvent<SVGCircleElement>) => {
      const dragState = elevatorResizeDragState
      if (!dragState || dragState.pointerId !== event.pointerId) {
        return
      }

      const planPoint = getPlanPointFromClientPoint(event.clientX, event.clientY)
      const updates = planPoint ? previewElevatorResize(dragState, planPoint) : {}

      event.preventDefault()
      event.stopPropagation()
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId)
      }

      useLiveNodeOverrides.getState().clear(dragState.elevatorId)
      if (Object.keys(updates).length > 0) {
        updateNode(dragState.elevatorId as AnyNodeId, updates)
      }
      setElevatorResizeDragState(null)
      setCursorPoint(null)
    },
    [elevatorResizeDragState, getPlanPointFromClientPoint, previewElevatorResize, updateNode],
  )

  useEffect(() => {
    siteBoundaryDraftRef.current = siteBoundaryDraft
  }, [siteBoundaryDraft])

  useEffect(() => {
    guideTransformDraftRef.current = guideTransformDraft
  }, [guideTransformDraft])

  const updateViewport = useCallback((nextViewport: FloorplanViewport) => {
    hasUserAdjustedViewportRef.current = true
    setViewport(nextViewport)
  }, [])

  const clearGuideInteraction = useCallback(() => {
    guideInteractionRef.current = null
    guideTransformDraftRef.current = null
    setGuideTransformDraft(null)
    document.body.style.userSelect = ''
    document.body.style.cursor = ''
  }, [])

  const finishPanelInteraction = useCallback(() => {
    panelInteractionRef.current = null
    setIsDraggingPanel(false)
    setActiveResizeDirection(null)
    document.body.style.userSelect = ''
    document.body.style.cursor = ''
  }, [])

  const beginPanelInteraction = useCallback((interaction: PanelInteractionState) => {
    panelInteractionRef.current = interaction
    if (interaction.type === 'drag') {
      setIsDraggingPanel(true)
      setActiveResizeDirection(null)
      document.body.style.cursor = 'grabbing'
    } else if (interaction.direction) {
      setIsDraggingPanel(false)
      setActiveResizeDirection(interaction.direction)
      document.body.style.cursor = resizeCursorByDirection[interaction.direction]
    }

    document.body.style.userSelect = 'none'
  }, [])

  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      const interaction = panelInteractionRef.current
      if (!interaction || event.pointerId !== interaction.pointerId) {
        return
      }

      event.preventDefault()

      const dx = event.clientX - interaction.startClientX
      const dy = event.clientY - interaction.startClientY
      const bounds = getViewportBounds()

      const nextRect =
        interaction.type === 'drag'
          ? movePanelRect(interaction.initialRect, dx, dy, bounds)
          : resizePanelRect(interaction.initialRect, interaction.direction ?? 'se', dx, dy, bounds)

      setPanelRect(nextRect)
    }

    const handlePointerUp = (event: PointerEvent) => {
      const interaction = panelInteractionRef.current
      if (!interaction || event.pointerId !== interaction.pointerId) {
        return
      }

      finishPanelInteraction()
    }

    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', handlePointerUp)
    window.addEventListener('pointercancel', handlePointerUp)

    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', handlePointerUp)
      window.removeEventListener('pointercancel', handlePointerUp)
    }
  }, [finishPanelInteraction])

  useEffect(() => {
    return () => {
      finishPanelInteraction()
    }
  }, [finishPanelInteraction])

  useEffect(() => {
    const interaction = guideInteractionRef.current
    if (interaction && !guideById.has(interaction.guideId)) {
      clearGuideInteraction()
    }
  }, [clearGuideInteraction, guideById])

  useEffect(() => {
    if (!canInteractWithGuides) {
      clearGuideInteraction()
    }
  }, [canInteractWithGuides, clearGuideInteraction])

  useEffect(() => {
    return () => {
      clearGuideInteraction()
    }
  }, [clearGuideInteraction])

  const handlePanelDragStart = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) {
        return
      }

      const target = event.target as HTMLElement | null
      if (target?.closest('[data-floorplan-panel-control="true"]')) {
        return
      }

      event.preventDefault()

      beginPanelInteraction({
        pointerId: event.pointerId,
        startClientX: event.clientX,
        startClientY: event.clientY,
        initialRect: panelRect,
        type: 'drag',
      })
    },
    [beginPanelInteraction, panelRect],
  )

  const handleResizeStart = useCallback(
    (direction: ResizeDirection, event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) {
        return
      }

      event.preventDefault()
      event.stopPropagation()

      beginPanelInteraction({
        pointerId: event.pointerId,
        startClientX: event.clientX,
        startClientY: event.clientY,
        initialRect: panelRect,
        type: 'resize',
        direction,
      })
    },
    [beginPanelInteraction, panelRect],
  )

  const zoomViewportAtClientPoint = useCallback(
    (clientX: number, clientY: number, widthFactor: number) => {
      if (!Number.isFinite(widthFactor) || widthFactor <= 0) {
        return
      }

      const svgPoint = getSvgPointFromClientPoint(clientX, clientY)
      if (!svgPoint) {
        return
      }

      const currentViewport = viewport ?? fittedViewport
      const currentViewBox = viewBox
      const nextWidth = Math.min(
        maxViewportWidth,
        Math.max(minViewportWidth, currentViewport.width * widthFactor),
      )
      const nextHeight = nextWidth / svgAspectRatio
      const normalizedX = (svgPoint.x - currentViewBox.minX) / currentViewBox.width
      const normalizedY = (svgPoint.y - currentViewBox.minY) / currentViewBox.height
      const nextMinX = svgPoint.x - normalizedX * nextWidth
      const nextMinY = svgPoint.y - normalizedY * nextHeight

      updateViewport({
        centerX: nextMinX + nextWidth / 2,
        centerY: nextMinY + nextHeight / 2,
        width: nextWidth,
      })
    },
    [
      fittedViewport,
      getSvgPointFromClientPoint,
      maxViewportWidth,
      minViewportWidth,
      svgAspectRatio,
      updateViewport,
      viewBox,
      viewport,
    ],
  )

  const clearWallPlacementDraft = useCallback(() => {
    setDraftStart(null)
    setDraftEnd(null)
  }, [])
  const clearFencePlacementDraft = useCallback(() => {
    setFenceDraftStart(null)
    setFenceDraftEnd(null)
  }, [])
  const clearRoofPlacementDraft = useCallback(() => {
    setRoofDraftStart(null)
    setRoofDraftEnd(null)
  }, [])
  const clearCeilingPlacementDraft = useCallback(() => {
    setCeilingDraftPoints([])
  }, [])
  const clearSlabPlacementDraft = useCallback(() => {
    setSlabDraftPoints([])
  }, [])
  const clearZonePlacementDraft = useCallback(() => {
    setZoneDraftPoints([])
  }, [])

  const clearWallEndpointDrag = useCallback(() => {
    wallEndpointDragRef.current = null
    setWallEndpointDraft(null)
    setHoveredEndpointId(null)
  }, [])
  const clearWallCurveDrag = useCallback(() => {
    wallCurveDragRef.current = null
    setWallCurveDraft(null)
    setHoveredWallCurveHandleId(null)
  }, [])
  const clearSiteBoundaryInteraction = useCallback(() => {
    setSiteVertexDragState(null)
    setSiteBoundaryDraft(null)
    setHoveredSiteHandleId(null)
  }, [])

  const clearDraft = useCallback(() => {
    clearWallPlacementDraft()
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
    clearWallPlacementDraft,
    clearZonePlacementDraft,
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

  useEffect(() => {
    const handleCancel = () => {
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
  }, [isStairBuildActive])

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
  }, [scheduleMovingFloorplanNodeRefresh])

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

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const isEditableTarget =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        Boolean(target?.isContentEditable)

      if (isEditableTarget) {
        return
      }

      if (event.key === 'Shift') {
        setShiftPressed(true)
      }

      if (isStairBuildActive && (event.key === 'r' || event.key === 'R')) {
        setStairBuildPreviewRotation((current) => current + Math.PI / 4)
      } else if (isStairBuildActive && (event.key === 't' || event.key === 'T')) {
        setStairBuildPreviewRotation((current) => current - Math.PI / 4)
      }

      if (
        (movingNode?.type === 'stair' ||
          movingNode?.type === 'item' ||
          movingNode?.type === 'spawn') &&
        (event.key === 'r' || event.key === 'R' || event.key === 't' || event.key === 'T')
      ) {
        setMovingFloorplanNodeRevision((current) => current + 1)
      }

      setRotationModifierPressed(
        event.key === 'Meta' || event.key === 'Control' || event.metaKey || event.ctrlKey,
      )
    }
    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.key === 'Shift') {
        setShiftPressed(false)
      }

      setRotationModifierPressed(event.metaKey || event.ctrlKey)
    }
    const handleBlur = () => {
      setShiftPressed(false)
      setRotationModifierPressed(false)
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    window.addEventListener('blur', handleBlur)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
      window.removeEventListener('blur', handleBlur)
    }
  }, [isStairBuildActive, movingNode])

  useEffect(() => {
    const handleWindowPointerMove = (event: PointerEvent) => {
      const guideInteraction = guideInteractionRef.current
      if (guideInteraction && event.pointerId === guideInteraction.pointerId) {
        event.preventDefault()

        const svgPoint = getSvgPointFromClientPoint(event.clientX, event.clientY)
        if (!svgPoint) {
          return
        }

        const nextDraft =
          guideInteraction.mode === 'rotate'
            ? buildGuideRotationDraft(guideInteraction, svgPoint, shiftPressed)
            : guideInteraction.mode === 'translate'
              ? buildGuideTranslateDraft(guideInteraction, svgPoint)
              : buildGuideResizeDraft(guideInteraction, svgPoint)

        if (areGuideTransformDraftsEqual(guideTransformDraftRef.current, nextDraft)) {
          return
        }

        guideTransformDraftRef.current = nextDraft
        setGuideTransformDraft(nextDraft)
        return
      }

      const pendingFenceDrag = pendingFenceDragRef.current
      if (pendingFenceDrag && event.pointerId === pendingFenceDrag.pointerId) {
        const dragDistance = Math.hypot(
          event.clientX - pendingFenceDrag.startClientX,
          event.clientY - pendingFenceDrag.startClientY,
        )

        if (dragDistance < FLOORPLAN_MARQUEE_DRAG_THRESHOLD_PX) {
          return
        }

        pendingFenceDragRef.current = null

        const fenceNode = useScene.getState().nodes[pendingFenceDrag.fenceId as AnyNodeId]
        if (!(fenceNode && fenceNode.type === 'fence')) {
          return
        }

        const suppressClick = (clickEvent: MouseEvent) => {
          clickEvent.stopImmediatePropagation()
          clickEvent.preventDefault()
          window.removeEventListener('click', suppressClick, true)
        }
        window.addEventListener('click', suppressClick, true)
        requestAnimationFrame(() => {
          window.removeEventListener('click', suppressClick, true)
        })

        sfxEmitter.emit('sfx:item-pick')
        setMovingNode(fenceNode)
        setSelection({ selectedIds: [] })
        return
      }

      const dragState = wallEndpointDragRef.current
      if (dragState && event.pointerId === dragState.pointerId) {
        event.preventDefault()

        const planPoint = getPlanPointFromClientPoint(event.clientX, event.clientY)
        if (!planPoint) {
          return
        }

        const snappedPoint = snapWallDraftPoint({
          point: planPoint,
          walls,
          start: dragState.fixedPoint,
          angleSnap: !shiftPressed,
          ignoreWallIds: [dragState.wallId],
        })

        if (pointsEqual(dragState.currentPoint, snappedPoint)) {
          return
        }

        dragState.currentPoint = snappedPoint
        setCursorPoint(snappedPoint)
        setWallEndpointDraft((previousDraft) => {
          const primaryDraft = buildWallEndpointDraft(
            dragState.wallId,
            dragState.endpoint,
            dragState.fixedPoint,
            snappedPoint,
          )
          const linkedWallUpdates = getLinkedWallUpdates(
            dragState.linkedWalls,
            dragState.originalStart,
            dragState.originalEnd,
            primaryDraft.start,
            primaryDraft.end,
          )
          const nextDraft = buildWallEndpointDraft(
            dragState.wallId,
            dragState.endpoint,
            dragState.fixedPoint,
            snappedPoint,
            linkedWallUpdates,
          )

          if (
            !(
              previousDraft &&
              pointsEqual(previousDraft.start, nextDraft.start) &&
              pointsEqual(previousDraft.end, nextDraft.end)
            )
          ) {
            sfxEmitter.emit('sfx:grid-snap')
          }

          return nextDraft
        })
        return
      }

      const curveDragState = wallCurveDragRef.current
      if (!curveDragState || event.pointerId !== curveDragState.pointerId) {
        return
      }

      event.preventDefault()

      const planPoint = getPlanPointFromClientPoint(event.clientX, event.clientY)
      const wall = wallById.get(curveDragState.wallId)
      if (!(planPoint && wall)) {
        return
      }

      const chord = getWallChordFrame(wall)
      const snappedPoint: WallPlanPoint = shiftPressed
        ? planPoint
        : [snapToHalf(planPoint[0]), snapToHalf(planPoint[1])]
      const rawCurveOffset = -(
        (snappedPoint[0] - chord.midpoint.x) * chord.normal.x +
        (snappedPoint[1] - chord.midpoint.y) * chord.normal.y
      )
      const nextCurveOffset = normalizeWallCurveOffset(
        wall,
        shiftPressed ? rawCurveOffset : snapToHalf(rawCurveOffset),
      )

      if (curveDragState.currentCurveOffset === nextCurveOffset) {
        return
      }

      curveDragState.currentCurveOffset = nextCurveOffset
      setWallCurveDraft({ wallId: wall.id, curveOffset: nextCurveOffset })
      setCursorPoint(snappedPoint)
      sfxEmitter.emit('sfx:grid-snap')
    }

    const commitGuideInteraction = (event: PointerEvent) => {
      const interaction = guideInteractionRef.current
      if (!interaction || event.pointerId !== interaction.pointerId) {
        return
      }

      event.preventDefault()

      const guide = guideById.get(interaction.guideId)
      if (!guide) {
        clearGuideInteraction()
        return
      }

      const svgPoint = getSvgPointFromClientPoint(event.clientX, event.clientY)
      const nextDraft = svgPoint
        ? interaction.mode === 'rotate'
          ? buildGuideRotationDraft(interaction, svgPoint, shiftPressed)
          : interaction.mode === 'translate'
            ? buildGuideTranslateDraft(interaction, svgPoint)
            : buildGuideResizeDraft(interaction, svgPoint)
        : guideTransformDraftRef.current

      if (nextDraft && !doesGuideMatchDraft(guide, nextDraft)) {
        updateNode(guide.id, {
          position: [nextDraft.position[0], guide.position[1], nextDraft.position[1]] as [
            number,
            number,
            number,
          ],
          rotation: [guide.rotation[0], nextDraft.rotation, guide.rotation[2]] as [
            number,
            number,
            number,
          ],
          scale: nextDraft.scale,
          scaleReference: transformGuideScaleReference(guide, nextDraft),
        })
      }

      clearGuideInteraction()
    }

    const cancelGuideInteraction = (event: PointerEvent) => {
      const interaction = guideInteractionRef.current
      if (!interaction || event.pointerId !== interaction.pointerId) {
        return
      }

      clearGuideInteraction()
    }

    const commitWallEndpointDrag = (event: PointerEvent) => {
      const dragState = wallEndpointDragRef.current
      if (!dragState || event.pointerId !== dragState.pointerId) {
        return
      }

      const wall = wallById.get(dragState.wallId)
      if (wall) {
        const primaryDraft = buildWallEndpointDraft(
          dragState.wallId,
          dragState.endpoint,
          dragState.fixedPoint,
          dragState.currentPoint,
        )
        const nextDraft = buildWallEndpointDraft(
          dragState.wallId,
          dragState.endpoint,
          dragState.fixedPoint,
          dragState.currentPoint,
          getLinkedWallUpdates(
            dragState.linkedWalls,
            dragState.originalStart,
            dragState.originalEnd,
            primaryDraft.start,
            primaryDraft.end,
          ),
        )
        const commitUpdates = getWallEndpointDraftUpdates(nextDraft).filter((update) => {
          const currentWall = wallById.get(update.id)
          return (
            currentWall &&
            !(
              pointsEqual(update.start, currentWall.start) &&
              pointsEqual(update.end, currentWall.end)
            )
          )
        })

        if (commitUpdates.length > 0 && isWallLongEnough(nextDraft.start, nextDraft.end)) {
          useScene.getState().updateNodes(
            commitUpdates.map((update) => ({
              id: update.id as AnyNodeId,
              data: {
                start: update.start,
                end: update.end,
              },
            })),
          )
          sfxEmitter.emit('sfx:structure-build')
        }
      }

      clearWallEndpointDrag()
      setCursorPoint(null)
    }

    const commitWallCurveDrag = (event: PointerEvent) => {
      const dragState = wallCurveDragRef.current
      if (!dragState || event.pointerId !== dragState.pointerId) {
        return
      }

      const wall = wallById.get(dragState.wallId)
      if (wall) {
        const nextCurveOffset = normalizeWallCurveOffset(wall, dragState.currentCurveOffset)
        const currentCurveOffset = normalizeWallCurveOffset(wall, wall.curveOffset ?? 0)
        if (nextCurveOffset !== currentCurveOffset) {
          updateNode(wall.id, { curveOffset: nextCurveOffset })
          sfxEmitter.emit('sfx:structure-build')
        }
      }

      clearWallCurveDrag()
      setCursorPoint(null)
    }

    const cancelWallEndpointDrag = (event: PointerEvent) => {
      const dragState = wallEndpointDragRef.current
      if (!dragState || event.pointerId !== dragState.pointerId) {
        return
      }

      clearWallEndpointDrag()
      setCursorPoint(null)
    }

    const cancelWallCurveDrag = (event: PointerEvent) => {
      const dragState = wallCurveDragRef.current
      if (!dragState || event.pointerId !== dragState.pointerId) {
        return
      }

      clearWallCurveDrag()
      setCursorPoint(null)
    }

    const clearPendingFenceDrag = (event: PointerEvent) => {
      const pendingFenceDrag = pendingFenceDragRef.current
      if (!pendingFenceDrag || event.pointerId !== pendingFenceDrag.pointerId) {
        return
      }

      pendingFenceDragRef.current = null
    }

    window.addEventListener('pointermove', handleWindowPointerMove)
    window.addEventListener('pointerup', clearPendingFenceDrag)
    window.addEventListener('pointercancel', clearPendingFenceDrag)
    window.addEventListener('pointerup', commitGuideInteraction)
    window.addEventListener('pointercancel', cancelGuideInteraction)
    window.addEventListener('pointerup', commitWallEndpointDrag)
    window.addEventListener('pointercancel', cancelWallEndpointDrag)
    window.addEventListener('pointerup', commitWallCurveDrag)
    window.addEventListener('pointercancel', cancelWallCurveDrag)

    return () => {
      window.removeEventListener('pointermove', handleWindowPointerMove)
      window.removeEventListener('pointerup', clearPendingFenceDrag)
      window.removeEventListener('pointercancel', clearPendingFenceDrag)
      window.removeEventListener('pointerup', commitGuideInteraction)
      window.removeEventListener('pointercancel', cancelGuideInteraction)
      window.removeEventListener('pointerup', commitWallEndpointDrag)
      window.removeEventListener('pointercancel', cancelWallEndpointDrag)
      window.removeEventListener('pointerup', commitWallCurveDrag)
      window.removeEventListener('pointercancel', cancelWallCurveDrag)
    }
  }, [
    clearWallCurveDrag,
    clearGuideInteraction,
    clearWallEndpointDrag,
    getSvgPointFromClientPoint,
    guideById,
    getPlanPointFromClientPoint,
    setMovingNode,
    setSelection,
    shiftPressed,
    updateNode,
    wallById,
    walls,
  ])

  useEffect(() => {
    pendingFenceDragRef.current = null
    clearWallEndpointDrag()
    clearWallCurveDrag()
  }, [clearWallCurveDrag, clearWallEndpointDrag])

  useEffect(() => {
    if (shouldShowSiteBoundaryHandles) {
      return
    }

    clearSiteBoundaryInteraction()
  }, [clearSiteBoundaryInteraction, shouldShowSiteBoundaryHandles])

  useEffect(() => {
    const dragState = siteVertexDragState
    if (!dragState) {
      return
    }

    const handleWindowPointerMove = (event: PointerEvent) => {
      if (event.pointerId !== dragState.pointerId) {
        return
      }

      event.preventDefault()

      const planPoint = getPlanPointFromClientPoint(event.clientX, event.clientY)
      if (!planPoint) {
        return
      }

      const snappedPoint: WallPlanPoint = [snapToHalf(planPoint[0]), snapToHalf(planPoint[1])]
      setCursorPoint(snappedPoint)

      setSiteBoundaryDraft((currentDraft) => {
        if (!currentDraft || currentDraft.siteId !== dragState.siteId) {
          return currentDraft
        }

        const currentPoint = currentDraft.polygon[dragState.vertexIndex]
        if (currentPoint && pointsEqual(currentPoint, snappedPoint)) {
          return currentDraft
        }

        sfxEmitter.emit('sfx:grid-snap')

        const nextPolygon = [...currentDraft.polygon]
        nextPolygon[dragState.vertexIndex] = snappedPoint

        return {
          ...currentDraft,
          polygon: nextPolygon,
        }
      })
    }

    const commitSiteVertexDrag = (event: PointerEvent) => {
      if (event.pointerId !== dragState.pointerId) {
        return
      }

      const draft = siteBoundaryDraftRef.current
      if (
        draft &&
        site &&
        draft.siteId === site.id &&
        !polygonsEqual(draft.polygon, site.polygon?.points ?? [])
      ) {
        const suppressClick = (clickEvent: MouseEvent) => {
          clickEvent.stopImmediatePropagation()
          clickEvent.preventDefault()
          window.removeEventListener('click', suppressClick, true)
        }
        window.addEventListener('click', suppressClick, true)
        requestAnimationFrame(() => {
          window.removeEventListener('click', suppressClick, true)
        })

        updateNode(draft.siteId, {
          polygon: {
            type: 'polygon',
            points: draft.polygon,
          },
        })
        sfxEmitter.emit('sfx:structure-build')
      }

      clearSiteBoundaryInteraction()
      setCursorPoint(null)
    }

    const cancelSiteVertexDrag = (event: PointerEvent) => {
      if (event.pointerId !== dragState.pointerId) {
        return
      }

      clearSiteBoundaryInteraction()
      setCursorPoint(null)
    }

    window.addEventListener('pointermove', handleWindowPointerMove)
    window.addEventListener('pointerup', commitSiteVertexDrag)
    window.addEventListener('pointercancel', cancelSiteVertexDrag)

    return () => {
      window.removeEventListener('pointermove', handleWindowPointerMove)
      window.removeEventListener('pointerup', commitSiteVertexDrag)
      window.removeEventListener('pointercancel', cancelSiteVertexDrag)
    }
  }, [
    clearSiteBoundaryInteraction,
    getPlanPointFromClientPoint,
    site,
    siteVertexDragState,
    updateNode,
  ])

  useEffect(() => {
    return () => {
      setFloorplanHovered(false)
    }
  }, [setFloorplanHovered])

  const handlePointerDown = useCallback((event: ReactPointerEvent<SVGSVGElement>) => {
    if (event.button !== 2) {
      return
    }

    event.preventDefault()
    event.stopPropagation()

    panStateRef.current = {
      pointerId: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
    }
    setIsPanning(true)

    event.currentTarget.setPointerCapture(event.pointerId)
  }, [])

  const endPanning = useCallback((event?: ReactPointerEvent<SVGSVGElement>) => {
    if (event && panStateRef.current && event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }

    panStateRef.current = null
    setIsPanning(false)
  }, [])

  const hoveredWallIdRef = useRef<string | null>(null)
  const floorplanGridLocalY = useMemo(() => {
    if (movingNode?.type === 'item' || movingNode?.type === 'spawn') {
      return movingNode.position[1]
    }

    if (levelId) {
      return sceneRegistry.nodes.get(levelId as AnyNodeId)?.position.y ?? 0
    }

    return 0
  }, [levelId, movingNode])
  const floorplanGridWorldY = buildingPosition[1] + floorplanGridLocalY
  const emitFloorplanWallLeave = useCallback((wallId: string | null) => {
    if (!wallId) {
      return
    }

    const wallNode = useScene.getState().nodes[wallId as AnyNodeId]
    if (!wallNode || wallNode.type !== 'wall') {
      return
    }

    emitter.emit('wall:leave', {
      node: wallNode,
      position: [0, 0, 0],
      localPosition: [0, 0, 0],
      stopPropagation: () => {},
    } as any)
  }, [])
  const emitFloorplanGridEvent = useCallback(
    (
      eventType: 'move' | 'click' | 'double-click',
      planPoint: WallPlanPoint,
      nativeEvent: ReactMouseEvent<SVGSVGElement> | ReactPointerEvent<SVGSVGElement>,
    ) => {
      const snappedPoint = getSnappedFloorplanPoint(planPoint)
      const cos = Math.cos(buildingRotationY)
      const sin = Math.sin(buildingRotationY)
      const worldX = buildingPosition[0] + snappedPoint[0] * cos + snappedPoint[1] * sin
      const worldZ = buildingPosition[2] - snappedPoint[0] * sin + snappedPoint[1] * cos

      emitter.emit(`grid:${eventType}` as any, {
        nativeEvent: nativeEvent.nativeEvent as any,
        position: [worldX, floorplanGridWorldY, worldZ],
        localPosition: [snappedPoint[0], floorplanGridLocalY, snappedPoint[1]],
      })

      return snappedPoint
    },
    [buildingPosition, buildingRotationY, floorplanGridLocalY, floorplanGridWorldY],
  )

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<SVGSVGElement>) => {
      if (panStateRef.current?.pointerId === event.pointerId) {
        const deltaX = event.clientX - panStateRef.current.clientX
        const deltaY = event.clientY - panStateRef.current.clientY
        const worldPerPixelX = viewBox.width / surfaceSize.width
        const worldPerPixelY = viewBox.height / surfaceSize.height

        updateViewport({
          centerX: (viewport ?? fittedViewport).centerX - deltaX * worldPerPixelX,
          centerY: (viewport ?? fittedViewport).centerY - deltaY * worldPerPixelY,
          width: (viewport ?? fittedViewport).width,
        })

        panStateRef.current = {
          pointerId: event.pointerId,
          clientX: event.clientX,
          clientY: event.clientY,
        }
        setCursorPoint(null)
        return
      }

      if (guideInteractionRef.current?.pointerId === event.pointerId) {
        return
      }

      if (elevatorResizeDragState?.pointerId === event.pointerId) {
        return
      }

      if (wallEndpointDragRef.current?.pointerId === event.pointerId) {
        return
      }

      if (siteVertexDragState?.pointerId === event.pointerId) {
        return
      }

      const planPoint = getPlanPointFromClientPoint(event.clientX, event.clientY)
      if (!planPoint) {
        return
      }

      if (referenceScaleDraft) {
        emitFloorplanGridEvent('move', planPoint, event)

        setCursorPoint((previousPoint) =>
          previousPoint && pointsEqual(previousPoint, planPoint) ? previousPoint : planPoint,
        )
        setReferenceScaleDraft((currentDraft) =>
          currentDraft
            ? {
                ...currentDraft,
                cursor: planPoint,
              }
            : currentDraft,
        )
        return
      }

      if (isCeilingBuildActive) {
        emitFloorplanGridEvent('move', planPoint, event)

        const snappedPoint = snapPolygonDraftPoint({
          point: planPoint,
          start: ceilingDraftPoints[ceilingDraftPoints.length - 1],
          angleSnap: ceilingDraftPoints.length > 0 && !shiftPressed,
        })

        setCursorPoint((previousPoint) =>
          previousPoint && pointsEqual(previousPoint, snappedPoint) ? previousPoint : snappedPoint,
        )
        return
      }

      if (isRoofBuildActive) {
        const snappedPoint = getSnappedFloorplanPoint(planPoint)
        emitFloorplanGridEvent('move', snappedPoint, event)
        setCursorPoint((previousPoint) =>
          previousPoint && pointsEqual(previousPoint, snappedPoint) ? previousPoint : snappedPoint,
        )

        if (roofDraftStart) {
          setRoofDraftEnd((previousPoint) =>
            previousPoint && pointsEqual(previousPoint, snappedPoint)
              ? previousPoint
              : snappedPoint,
          )
        }
        return
      }

      if (isFenceBuildActive) {
        emitFloorplanGridEvent('move', planPoint, event)

        const snappedPoint = snapFenceDraftPoint({
          point: planPoint,
          walls,
          fences,
          start: fenceDraftStart ?? undefined,
          angleSnap: Boolean(fenceDraftStart) && !shiftPressed,
        })

        setCursorPoint((previousPoint) =>
          previousPoint && pointsEqual(previousPoint, snappedPoint) ? previousPoint : snappedPoint,
        )

        if (fenceDraftStart) {
          setFenceDraftEnd((previousEnd) =>
            previousEnd && pointsEqual(previousEnd, snappedPoint) ? previousEnd : snappedPoint,
          )
        }
        return
      }

      // Slab / zone polygon build — local draft state + grid emit, same
      // reordering rationale as `handleBackgroundPlacementClick`: must
      // run BEFORE the `isFloorplanGridInteractionActive` catch-all so
      // the local polygon-draft state actually updates as the cursor
      // moves (the catch-all would otherwise swallow the move event).
      if (isPolygonBuildActive) {
        const snappedPoint = snapPolygonDraftPoint({
          point: planPoint,
          start: activePolygonDraftPoints[activePolygonDraftPoints.length - 1],
          angleSnap: activePolygonDraftPoints.length > 0 && !shiftPressed,
        })

        // Emit `grid:move` so the registry-driven slab tool also tracks
        // the cursor (its 3D preview needs it).
        emitFloorplanGridEvent('move', snappedPoint, event)

        setCursorPoint((previousPoint) => {
          const hasChanged = !(previousPoint && pointsEqual(previousPoint, snappedPoint))
          if (hasChanged && activePolygonDraftPoints.length > 0) {
            sfxEmitter.emit('sfx:grid-snap')
          }
          return snappedPoint
        })
        return
      }

      // Wall build also needs to run before the catch-all — see the
      // wall branch in `handleBackgroundPlacementClick` for the same
      // restructuring. The wall branch lives further below in this
      // handler (`if (!isWallBuildActive) ... setDraftEnd(...)`); the
      // grid emit is inlined there.
      if (!isWallBuildActive && isFloorplanGridInteractionActive) {
        const snappedPoint = emitFloorplanGridEvent('move', planPoint, event)
        setCursorPoint((previousPoint) =>
          previousPoint && pointsEqual(previousPoint, snappedPoint) ? previousPoint : snappedPoint,
        )
        return
      }

      if (isOpeningPlacementActive) {
        const closest = findClosestWallPoint(planPoint, walls, {
          canUseWall: (wall) => !isCurvedWall(wall),
        })
        if (closest) {
          const dx = closest.wall.end[0] - closest.wall.start[0]
          const dz = closest.wall.end[1] - closest.wall.start[1]
          const length = Math.sqrt(dx * dx + dz * dz)
          const distance = closest.t * length

          const wallEvent = {
            node: closest.wall,
            point: { x: closest.point[0], y: 0, z: closest.point[1] },
            localPosition: [distance, floorplanOpeningLocalY, 0] as [number, number, number],
            normal: closest.normal,
            stopPropagation: () => {},
          }

          if (hoveredWallIdRef.current !== closest.wall.id) {
            if (hoveredWallIdRef.current) {
              emitFloorplanWallLeave(hoveredWallIdRef.current)
            }
            hoveredWallIdRef.current = closest.wall.id
            emitter.emit('wall:enter', wallEvent as any)
          } else {
            emitter.emit('wall:move', wallEvent as any)
          }
        } else if (hoveredWallIdRef.current) {
          emitFloorplanWallLeave(hoveredWallIdRef.current)
          hoveredWallIdRef.current = null
        }
        return
      }

      if (isMarqueeSelectionToolActive) {
        setCursorPoint((previousPoint) => {
          const snappedPoint = getSnappedFloorplanPoint(planPoint)
          return previousPoint && pointsEqual(previousPoint, snappedPoint)
            ? previousPoint
            : snappedPoint
        })
        return
      }

      if (!isWallBuildActive) {
        setCursorPoint(null)
        return
      }

      const snappedPoint = snapWallDraftPoint({
        point: planPoint,
        walls,
        start: draftStart ?? undefined,
        angleSnap: Boolean(draftStart) && !shiftPressed,
      })

      // Emit `grid:move` so the registry-driven wall tool's 3D preview
      // tracks the cursor. The local draftEnd update below is what
      // drives the 2D draft polygon — both views update in parallel.
      emitFloorplanGridEvent('move', snappedPoint, event)
      setCursorPoint(snappedPoint)

      if (!draftStart) {
        return
      }

      setDraftEnd((previousEnd) => {
        if (
          !previousEnd ||
          previousEnd[0] !== snappedPoint[0] ||
          previousEnd[1] !== snappedPoint[1]
        ) {
          sfxEmitter.emit('sfx:grid-snap')
        }

        return snappedPoint
      })
    },
    [
      draftStart,
      ceilingDraftPoints,
      emitFloorplanWallLeave,
      emitFloorplanGridEvent,
      fences,
      fenceDraftStart,
      floorplanOpeningLocalY,
      fittedViewport,
      getPlanPointFromClientPoint,
      activePolygonDraftPoints,
      isCeilingBuildActive,
      isFenceBuildActive,
      isFloorplanGridInteractionActive,
      isMarqueeSelectionToolActive,
      isOpeningPlacementActive,
      isPolygonBuildActive,
      isRoofBuildActive,
      isWallBuildActive,
      referenceScaleDraft,
      roofDraftStart,
      elevatorResizeDragState,
      siteVertexDragState,
      shiftPressed,
      surfaceSize.height,
      surfaceSize.width,
      updateViewport,
      viewBox.height,
      viewBox.width,
      viewport,
      walls,
    ],
  )

  const handleSlabPlacementPoint = useCallback(
    (point: WallPlanPoint) => {
      const lastPoint = slabDraftPoints[slabDraftPoints.length - 1]
      if (lastPoint && pointsEqual(lastPoint, point)) {
        return
      }

      const firstPoint = slabDraftPoints[0]
      if (firstPoint && slabDraftPoints.length >= 3 && isPointNearPlanPoint(point, firstPoint)) {
        createSlabOnCurrentLevel(slabDraftPoints)
        clearDraft()
        return
      }

      setSlabDraftPoints((currentPoints) => [...currentPoints, point])
      setCursorPoint(point)
    },
    [clearDraft, createSlabOnCurrentLevel, slabDraftPoints],
  )
  const handleSlabPlacementConfirm = useCallback(
    (point?: WallPlanPoint) => {
      const firstPoint = slabDraftPoints[0]
      const lastPoint = slabDraftPoints[slabDraftPoints.length - 1]

      let nextPoints = slabDraftPoints
      if (point) {
        const isClosingExistingPolygon = Boolean(
          firstPoint && slabDraftPoints.length >= 3 && isPointNearPlanPoint(point, firstPoint),
        )
        const isDuplicatePoint = Boolean(lastPoint && pointsEqual(lastPoint, point))

        if (!(isClosingExistingPolygon || isDuplicatePoint)) {
          nextPoints = [...slabDraftPoints, point]
        }
      }

      if (nextPoints.length < 3) {
        return
      }

      createSlabOnCurrentLevel(nextPoints)
      clearDraft()
    },
    [clearDraft, createSlabOnCurrentLevel, slabDraftPoints],
  )
  const handleCeilingPlacementPoint = useCallback(
    (point: WallPlanPoint) => {
      const lastPoint = ceilingDraftPoints[ceilingDraftPoints.length - 1]
      if (lastPoint && pointsEqual(lastPoint, point)) {
        return
      }

      const firstPoint = ceilingDraftPoints[0]
      if (firstPoint && ceilingDraftPoints.length >= 3 && isPointNearPlanPoint(point, firstPoint)) {
        clearCeilingPlacementDraft()
        return
      }

      setCeilingDraftPoints((currentPoints) => [...currentPoints, point])
      setCursorPoint(point)
    },
    [ceilingDraftPoints, clearCeilingPlacementDraft],
  )
  const handleCeilingPlacementConfirm = useCallback(
    (point?: WallPlanPoint) => {
      const firstPoint = ceilingDraftPoints[0]
      const lastPoint = ceilingDraftPoints[ceilingDraftPoints.length - 1]

      let nextPoints = ceilingDraftPoints
      if (point) {
        const isClosingExistingPolygon = Boolean(
          firstPoint && ceilingDraftPoints.length >= 3 && isPointNearPlanPoint(point, firstPoint),
        )
        const isDuplicatePoint = Boolean(lastPoint && pointsEqual(lastPoint, point))

        if (!(isClosingExistingPolygon || isDuplicatePoint)) {
          nextPoints = [...ceilingDraftPoints, point]
        }
      }

      if (nextPoints.length < 3) {
        return
      }

      clearCeilingPlacementDraft()
    },
    [ceilingDraftPoints, clearCeilingPlacementDraft],
  )
  const handleZonePlacementPoint = useCallback(
    (point: WallPlanPoint) => {
      const lastPoint = zoneDraftPoints[zoneDraftPoints.length - 1]
      if (lastPoint && pointsEqual(lastPoint, point)) {
        return
      }

      const firstPoint = zoneDraftPoints[0]
      if (firstPoint && zoneDraftPoints.length >= 3 && isPointNearPlanPoint(point, firstPoint)) {
        createZoneOnCurrentLevel(zoneDraftPoints)
        clearDraft()
        return
      }

      setZoneDraftPoints((currentPoints) => [...currentPoints, point])
      setCursorPoint(point)
    },
    [clearDraft, createZoneOnCurrentLevel, zoneDraftPoints],
  )
  const handleZonePlacementConfirm = useCallback(
    (point?: WallPlanPoint) => {
      const firstPoint = zoneDraftPoints[0]
      const lastPoint = zoneDraftPoints[zoneDraftPoints.length - 1]

      let nextPoints = zoneDraftPoints
      if (point) {
        const isClosingExistingPolygon = Boolean(
          firstPoint && zoneDraftPoints.length >= 3 && isPointNearPlanPoint(point, firstPoint),
        )
        const isDuplicatePoint = Boolean(lastPoint && pointsEqual(lastPoint, point))

        if (!(isClosingExistingPolygon || isDuplicatePoint)) {
          nextPoints = [...zoneDraftPoints, point]
        }
      }

      if (nextPoints.length < 3) {
        return
      }

      createZoneOnCurrentLevel(nextPoints)
      clearDraft()
    },
    [clearDraft, createZoneOnCurrentLevel, zoneDraftPoints],
  )

  const handleWallPlacementPoint = useCallback(
    (point: WallPlanPoint) => {
      if (!draftStart) {
        setDraftStart(point)
        setDraftEnd(point)
        setCursorPoint(point)
        return
      }

      if (!isWallLongEnough(draftStart, point)) {
        return
      }

      createWallOnCurrentLevel(draftStart, point)
      clearDraft()
    },
    [clearDraft, draftStart],
  )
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
        setReferenceScaleValue(formatNumber(measuredLengthUnits, 2))
        setReferenceScaleUnit(unit === 'imperial' ? 'feet' : 'meters')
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

  const commitFloorplanSelection = useCallback(
    (nextSelectedIds: string[]) => {
      if (!(levelId && levelNode) || levelNode.type !== 'level') {
        setSelectedReferenceId(null)
        setSelection({ selectedIds: nextSelectedIds })
        return
      }

      const { selection } = useViewer.getState()
      const nodes = useScene.getState().nodes
      const updates: Parameters<typeof setSelection>[0] = {
        selectedIds: nextSelectedIds,
      }

      if (levelId !== selection.levelId) {
        updates.levelId = levelId
      }

      const parentNode = levelNode.parentId ? nodes[levelNode.parentId as AnyNodeId] : null
      if (parentNode?.type === 'building' && parentNode.id !== selection.buildingId) {
        updates.buildingId = parentNode.id
      }

      setSelectedReferenceId(null)
      setSelection(updates)
    },
    [levelId, levelNode, setSelectedReferenceId, setSelection],
  )

  const addFloorplanSelection = useCallback(
    (nextSelectedIds: string[], modifierKeys?: { meta: boolean; ctrl: boolean }) => {
      const shouldAppend = Boolean(modifierKeys?.meta || modifierKeys?.ctrl)

      if (shouldAppend) {
        if (nextSelectedIds.length === 0) {
          return
        }

        const currentSelectedIds = useViewer.getState().selection.selectedIds
        commitFloorplanSelection(Array.from(new Set([...currentSelectedIds, ...nextSelectedIds])))
        return
      }

      commitFloorplanSelection(nextSelectedIds)
    },
    [commitFloorplanSelection],
  )

  const toggleFloorplanSelection = useCallback(
    (nodeId: string, modifierKeys?: { meta: boolean; ctrl: boolean }) => {
      const shouldToggle = Boolean(modifierKeys?.meta || modifierKeys?.ctrl)

      if (shouldToggle) {
        const currentSelectedIds = useViewer.getState().selection.selectedIds
        commitFloorplanSelection(
          currentSelectedIds.includes(nodeId)
            ? currentSelectedIds.filter((selectedId) => selectedId !== nodeId)
            : [...currentSelectedIds, nodeId],
        )
        return
      }

      commitFloorplanSelection([nodeId])
    },
    [commitFloorplanSelection],
  )

  const syncPreviewSelectedIds = useCallback(
    (nextSelectedIds: string[]) => {
      const currentPreviewSelectedIds = useViewer.getState().previewSelectedIds
      if (haveSameIds(currentPreviewSelectedIds, nextSelectedIds)) {
        return
      }

      setPreviewSelectedIds(nextSelectedIds)
    },
    [setPreviewSelectedIds],
  )

  const handleGuideSelect = useCallback(
    (guideId: GuideNode['id']) => {
      setSelectedReferenceId(guideId)
      setSelection({ selectedIds: [], zoneId: null })
    },
    [setSelectedReferenceId, setSelection],
  )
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
    [canInteractWithGuides, guideUi, handleGuideSelect, isDark],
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
    [canInteractWithGuides, getSvgPointFromClientPoint, guideUi, selectedGuideId],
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
    [displaySitePolygon],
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
    [clearSiteBoundaryInteraction, site, updateNode],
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
    [displaySitePolygon],
  )

  const handlePointerLeave = useCallback(() => {
    if (!(panStateRef.current || wallEndpointDragRef.current || siteVertexDragState)) {
      setCursorPoint(null)
    }
    setHoveredSiteHandleId(null)
    if (hoveredWallIdRef.current) {
      emitFloorplanWallLeave(hoveredWallIdRef.current)
      hoveredWallIdRef.current = null
    }
  }, [emitFloorplanWallLeave, siteVertexDragState])

  // Lightweight flag that mirrors the conditions under which
  // FloorplanCursorIndicatorOverlay renders — used to gate cursor-position
  // tracking. Derived locally here (rather than duplicating the overlay's full
  // useMemos) so this handler doesn't need to know about catalogCategory.
  const hasFloorplanCursorIndicator =
    Boolean(movingOpeningType) ||
    (mode === 'build' && tool !== null) ||
    (mode === 'select' && floorplanSelectionTool === 'marquee' && structureLayer !== 'zones') ||
    mode === 'delete'

  const handleSvgPointerMove = useCallback(
    (event: ReactPointerEvent<SVGSVGElement>) => {
      if (
        hasFloorplanCursorIndicator &&
        !panStateRef.current &&
        !guideInteractionRef.current &&
        !elevatorResizeDragState &&
        !wallEndpointDragRef.current &&
        !siteVertexDragState
      ) {
        const rect = event.currentTarget.getBoundingClientRect()
        const nextPosition = {
          x: event.clientX - rect.left,
          y: event.clientY - rect.top,
        }
        setFloorplanCursorPosition((currentPosition) =>
          currentPosition &&
          currentPosition.x === nextPosition.x &&
          currentPosition.y === nextPosition.y
            ? currentPosition
            : nextPosition,
        )
      } else {
        setFloorplanCursorPosition((currentPosition) =>
          currentPosition === null ? currentPosition : null,
        )
      }

      handlePointerMove(event)
    },
    [handlePointerMove, hasFloorplanCursorIndicator, elevatorResizeDragState, siteVertexDragState],
  )

  const handleSvgPointerLeave = useCallback(() => {
    setFloorplanCursorPosition(null)
    setHoveredGuideCorner(null)
    handlePointerLeave()
  }, [handlePointerLeave])

  const handleMarqueePointerDown = useCallback(
    (event: ReactPointerEvent<SVGRectElement>) => {
      if (event.button !== 0) {
        return
      }

      const planPoint = getPlanPointFromClientPoint(event.clientX, event.clientY)
      if (!planPoint) {
        return
      }
      const snappedPoint = getSnappedFloorplanPoint(planPoint)

      event.preventDefault()
      event.stopPropagation()
      const rect = svgRef.current?.getBoundingClientRect()
      if (rect) {
        setFloorplanCursorPosition({
          x: event.clientX - rect.left,
          y: event.clientY - rect.top,
        })
      }
      setCursorPoint(snappedPoint)
      floorplanMarqueeSnapPointRef.current = snappedPoint
      syncPreviewSelectedIds([])
      setFloorplanMarqueeState({
        pointerId: event.pointerId,
        startClientX: event.clientX,
        startClientY: event.clientY,
        startPlanPoint: snappedPoint,
        currentPlanPoint: snappedPoint,
      })

      event.currentTarget.setPointerCapture(event.pointerId)
    },
    [getPlanPointFromClientPoint, syncPreviewSelectedIds],
  )

  const handleMarqueePointerMove = useCallback(
    (event: ReactPointerEvent<SVGRectElement>) => {
      const rect = svgRef.current?.getBoundingClientRect()
      if (rect) {
        setFloorplanCursorPosition({
          x: event.clientX - rect.left,
          y: event.clientY - rect.top,
        })
      }

      if (floorplanMarqueeState?.pointerId !== event.pointerId) {
        return
      }

      const planPoint = getPlanPointFromClientPoint(event.clientX, event.clientY)
      if (!planPoint) {
        return
      }
      const snappedPoint = getSnappedFloorplanPoint(planPoint)

      event.preventDefault()
      event.stopPropagation()
      setCursorPoint(snappedPoint)

      const dragDistance = Math.hypot(
        event.clientX - floorplanMarqueeState.startClientX,
        event.clientY - floorplanMarqueeState.startClientY,
      )

      if (
        dragDistance >= FLOORPLAN_MARQUEE_DRAG_THRESHOLD_PX &&
        floorplanMarqueeSnapPointRef.current &&
        !pointsEqual(floorplanMarqueeSnapPointRef.current, snappedPoint)
      ) {
        sfxEmitter.emit('sfx:grid-snap')
      }
      floorplanMarqueeSnapPointRef.current = snappedPoint

      if (dragDistance >= FLOORPLAN_MARQUEE_DRAG_THRESHOLD_PX) {
        const bounds = getFloorplanSelectionBounds(
          floorplanMarqueeState.startPlanPoint,
          snappedPoint,
        )
        syncPreviewSelectedIds(getFloorplanSelectionIdsInBounds(bounds))
      } else {
        syncPreviewSelectedIds([])
      }

      setFloorplanMarqueeState((currentState) => {
        if (!currentState || currentState.pointerId !== event.pointerId) {
          return currentState
        }

        return {
          ...currentState,
          currentPlanPoint: snappedPoint,
        }
      })
    },
    [
      floorplanMarqueeState,
      getFloorplanSelectionIdsInBounds,
      getPlanPointFromClientPoint,
      syncPreviewSelectedIds,
    ],
  )

  const handleMarqueePointerUp = useCallback(
    (event: ReactPointerEvent<SVGRectElement>) => {
      const marqueeState = floorplanMarqueeState
      if (!marqueeState || marqueeState.pointerId !== event.pointerId) {
        return
      }

      const rawEndPlanPoint =
        getPlanPointFromClientPoint(event.clientX, event.clientY) ?? marqueeState.currentPlanPoint
      const endPlanPoint = getSnappedFloorplanPoint(rawEndPlanPoint)
      const modifierKeys = getSelectionModifierKeys(event)
      const dragDistance = Math.hypot(
        event.clientX - marqueeState.startClientX,
        event.clientY - marqueeState.startClientY,
      )

      event.preventDefault()
      event.stopPropagation()

      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId)
      }

      if (dragDistance >= FLOORPLAN_MARQUEE_DRAG_THRESHOLD_PX) {
        const bounds = getFloorplanSelectionBounds(marqueeState.startPlanPoint, endPlanPoint)
        const nextSelectedIds = getFloorplanSelectionIdsInBounds(bounds)
        addFloorplanSelection(nextSelectedIds, modifierKeys)
      } else {
        const hitId = getFloorplanHitIdAtPoint(rawEndPlanPoint)

        if (hitId) {
          toggleFloorplanSelection(hitId, modifierKeys)
        } else if (!(modifierKeys.meta || modifierKeys.ctrl)) {
          commitFloorplanSelection([])
        }
      }

      syncPreviewSelectedIds([])
      setFloorplanMarqueeState(null)
      floorplanMarqueeSnapPointRef.current = null
    },
    [
      addFloorplanSelection,
      commitFloorplanSelection,
      floorplanMarqueeState,
      getFloorplanHitIdAtPoint,
      getFloorplanSelectionIdsInBounds,
      getPlanPointFromClientPoint,
      syncPreviewSelectedIds,
      toggleFloorplanSelection,
    ],
  )

  const handleMarqueePointerCancel = useCallback(
    (event: ReactPointerEvent<SVGRectElement>) => {
      if (floorplanMarqueeState?.pointerId !== event.pointerId) {
        return
      }

      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId)
      }

      setFloorplanMarqueeState(null)
      setFloorplanCursorPosition(null)
      floorplanMarqueeSnapPointRef.current = null
      syncPreviewSelectedIds([])
      setCursorPoint(null)
    },
    [floorplanMarqueeState?.pointerId, syncPreviewSelectedIds],
  )

  useEffect(() => {
    if (!isMarqueeSelectionToolActive) {
      setFloorplanMarqueeState(null)
      floorplanMarqueeSnapPointRef.current = null
      syncPreviewSelectedIds([])
      if (mode === 'select') {
        setCursorPoint(null)
      }
      return
    }

    setFloorplanCursorPosition(null)
  }, [isMarqueeSelectionToolActive, mode, syncPreviewSelectedIds])

  useEffect(() => {
    if (mode !== 'delete') {
      useViewer.getState().setHoveredId(null)
    }
  }, [mode])

  useEffect(() => {
    const svg = svgRef.current
    if (!svg) {
      return
    }

    const getFallbackClientPoint = () => {
      const rect = svg.getBoundingClientRect()
      return {
        clientX: rect.left + rect.width / 2,
        clientY: rect.top + rect.height / 2,
      }
    }

    const handleNativeWheel = (event: WheelEvent) => {
      event.preventDefault()
      event.stopPropagation()

      const widthFactor = Math.exp(event.deltaY * (event.ctrlKey ? 0.003 : 0.0015))
      zoomViewportAtClientPoint(event.clientX, event.clientY, widthFactor)
    }

    const handleGestureStart = (event: Event) => {
      const gestureEvent = event as GestureLikeEvent
      gestureScaleRef.current = gestureEvent.scale ?? 1
      event.preventDefault()
      event.stopPropagation()
    }

    const handleGestureChange = (event: Event) => {
      const gestureEvent = event as GestureLikeEvent
      const nextScale = gestureEvent.scale ?? 1
      const previousScale = gestureScaleRef.current || 1
      const widthFactor = previousScale / nextScale
      const fallbackClientPoint = getFallbackClientPoint()

      zoomViewportAtClientPoint(
        gestureEvent.clientX ?? fallbackClientPoint.clientX,
        gestureEvent.clientY ?? fallbackClientPoint.clientY,
        widthFactor,
      )

      gestureScaleRef.current = nextScale
      event.preventDefault()
      event.stopPropagation()
    }

    const handleGestureEnd = (event: Event) => {
      gestureScaleRef.current = 1
      event.preventDefault()
      event.stopPropagation()
    }

    svg.addEventListener('wheel', handleNativeWheel, { passive: false })
    svg.addEventListener('gesturestart', handleGestureStart, {
      passive: false,
    })
    svg.addEventListener('gesturechange', handleGestureChange, {
      passive: false,
    })
    svg.addEventListener('gestureend', handleGestureEnd, { passive: false })

    return () => {
      svg.removeEventListener('wheel', handleNativeWheel)
      svg.removeEventListener('gesturestart', handleGestureStart)
      svg.removeEventListener('gesturechange', handleGestureChange)
      svg.removeEventListener('gestureend', handleGestureEnd)
    }
  }, [zoomViewportAtClientPoint])

  const restoreGroundLevelStructureSelection = useCallback(() => {
    const sceneNodes = useScene.getState().nodes
    const nextBuildingId =
      currentBuildingId ??
      site?.children
        .map((child) => (typeof child === 'string' ? sceneNodes[child as AnyNodeId] : child))
        .find((node): node is BuildingNode => node?.type === 'building')?.id ??
      null

    const nextGroundLevelId =
      nextBuildingId && nextBuildingId === currentBuildingId
        ? (floorplanLevels.find((level) => level.level === 0)?.id ??
          floorplanLevels[0]?.id ??
          (levelNode?.type === 'level' ? levelNode.id : null))
        : (() => {
            if (!nextBuildingId) {
              return null
            }

            const buildingNode = sceneNodes[nextBuildingId]
            if (!buildingNode || buildingNode.type !== 'building') {
              return null
            }

            const buildingLevels = buildingNode.children
              .map((child) => (typeof child === 'string' ? sceneNodes[child as AnyNodeId] : child))
              .filter((node): node is LevelNode => node?.type === 'level')
              .sort((a, b) => a.level - b.level)

            return (
              buildingLevels.find((level) => level.level === 0)?.id ?? buildingLevels[0]?.id ?? null
            )
          })()

    setPhase('structure')
    setStructureLayer('elements')
    setMode('select')

    const nextSelection: Parameters<typeof setSelection>[0] = {
      selectedIds: [],
      zoneId: null,
    }

    if (nextBuildingId) {
      nextSelection.buildingId = nextBuildingId
    }

    if (nextGroundLevelId) {
      nextSelection.levelId = nextGroundLevelId
    }

    setSelection(nextSelection)
  }, [
    currentBuildingId,
    floorplanLevels,
    levelNode,
    setMode,
    setPhase,
    setSelection,
    setStructureLayer,
    site,
  ])
  const activeDraftAnchorPoint =
    referenceScaleDraft?.start ??
    draftStart ??
    fenceDraftStart ??
    roofDraftStart ??
    activePolygonDraftPoints[0] ??
    null
  const floorplanCursorColor =
    mode === 'delete'
      ? palette.deleteStroke
      : wallEndpointDraft
        ? palette.editCursor
        : activeDraftAnchorPoint
          ? palette.draftStroke
          : palette.cursor
  const pendingReferenceDisplayLength = Number(referenceScaleValue)
  const pendingReferenceRealLengthMeters =
    pendingReferenceScale && pendingReferenceDisplayLength > 0
      ? convertReferenceLengthToMeters(pendingReferenceDisplayLength, referenceScaleUnit)
      : null
  const pendingReferenceMetersPerUnit =
    pendingReferenceScale && pendingReferenceRealLengthMeters
      ? pendingReferenceRealLengthMeters / pendingReferenceScale.measuredLengthUnits
      : null
  const pendingReferenceImageScaleFactor =
    pendingReferenceScale && pendingReferenceRealLengthMeters
      ? pendingReferenceRealLengthMeters / pendingReferenceScale.measuredLengthUnits
      : null
  const referenceScaleInputError =
    referenceScaleValue.trim() === ''
      ? 'Enter the real length of the line.'
      : pendingReferenceDisplayLength > 0
        ? null
        : 'Length must be greater than 0.'
  return (
    <div
      className="pointer-events-auto flex h-full w-full flex-col overflow-hidden bg-background/95"
      onPointerEnter={() => setFloorplanHovered(true)}
      onPointerLeave={() => {
        setFloorplanHovered(false)
        setFloorplanCursorPosition(null)
      }}
      ref={containerRef}
    >
      <FloorplanSiteKeyHandler onRestoreGroundLevel={restoreGroundLevelStructureSelection} />
      <div className="relative min-h-0 flex-1" ref={viewportHostRef}>
        <Editor2dFloorplanCursorIndicatorOverlay
          cursorAnchorPosition={floorplanCursorAnchorPosition}
          cursorColor={floorplanCursorColor}
          cursorPosition={floorplanCursorPosition}
          floorplanSelectionTool={floorplanSelectionTool}
          indicatorBadgeOffsetX={FLOORPLAN_CURSOR_BADGE_OFFSET_X}
          indicatorBadgeOffsetY={FLOORPLAN_CURSOR_BADGE_OFFSET_Y}
          indicatorLineHeight={FLOORPLAN_CURSOR_INDICATOR_LINE_HEIGHT}
          isPanning={isPanning}
          movingOpeningType={movingOpeningType}
        />
        {showGuides && canInteractWithGuides && selectedGuide && (
          <FloorplanGuideHandleHint
            anchor={guideHandleHintAnchor}
            isDarkMode={isDark}
            isMacPlatform={isMacPlatform}
            rotationModifierPressed={rotationModifierPressed}
          />
        )}
        {/* Floating Move / Duplicate / Delete buttons for registered
            kinds. All kinds are registry-driven now, so this is the
            only action menu the floor plan mounts. */}
        <FloorplanRegistryActionMenu />

        {referenceScaleDraft && (
          <div className="pointer-events-none absolute top-3 left-1/2 z-30 -translate-x-1/2 rounded-md border bg-background/95 px-3 py-2 text-center text-sm shadow-sm">
            {referenceScaleDraft.start
              ? 'Click the end of the known distance'
              : 'Click the start of a known distance'}
          </div>
        )}

        {pendingReferenceScale && (
          <form
            className="absolute top-1/2 left-1/2 z-40 w-[22rem] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-background/95 p-3.5 text-foreground shadow-2xl backdrop-blur-md"
            onSubmit={(event) => {
              event.preventDefault()
              handleReferenceScaleConfirm()
            }}
          >
            <div className="mb-3 flex items-start gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-border bg-white/5">
                <Ruler className="h-4 w-4 text-foreground/80" />
              </div>
              <div className="min-w-0">
                <div className="font-medium text-sm">Set overlay scale</div>
                <div className="mt-0.5 text-muted-foreground text-xs leading-4">
                  Enter the real-world length of the line you just drew. The image will resize to
                  match it.
                </div>
              </div>
            </div>

            <div className="mb-3 rounded-xl border border-border/70 bg-white/5 px-3 py-2">
              <div className="text-[11px] text-muted-foreground uppercase tracking-wide">
                Drawn line
              </div>
              <div className="mt-1 font-medium text-sm">
                {formatMeasurement(pendingReferenceScale.measuredLengthUnits, unit)}
              </div>
            </div>

            <label className="block">
              <span className="mb-1.5 block font-medium text-muted-foreground text-xs">
                Real length
              </span>
              <div className="grid grid-cols-[1fr_8.25rem] gap-2">
                <input
                  aria-invalid={Boolean(referenceScaleInputError)}
                  className={cn(
                    'h-9 rounded-lg border bg-background px-3 text-sm outline-none transition focus:border-foreground/40',
                    referenceScaleInputError ? 'border-destructive/60' : 'border-border',
                  )}
                  inputMode="decimal"
                  onBlur={() => {
                    const value = Number(referenceScaleValue)
                    if (!(value > 0)) {
                      setReferenceScaleValue('0.0001')
                    }
                  }}
                  onChange={(event) => setReferenceScaleValue(event.target.value)}
                  step="any"
                  type="number"
                  value={referenceScaleValue}
                />
                <select
                  className="h-9 rounded-lg border border-border bg-background px-2 text-sm outline-none transition focus:border-foreground/40"
                  onChange={(event) =>
                    setReferenceScaleUnit(event.target.value as ReferenceScaleUnit)
                  }
                  value={referenceScaleUnit}
                >
                  <option value="meters">Meters</option>
                  <option value="centimeters">Centimeters</option>
                  <option value="feet">Feet</option>
                  <option value="inches">Inches</option>
                </select>
              </div>
              <span
                className={cn(
                  'mt-1.5 block text-xs',
                  referenceScaleInputError ? 'text-destructive' : 'text-muted-foreground',
                )}
              >
                {referenceScaleInputError ??
                  'Any decimal works. Use the known real length, not the drawn value.'}
              </span>
            </label>

            <div className="mt-3 rounded-lg bg-muted/45 px-3 py-2 text-muted-foreground text-xs">
              {pendingReferenceImageScaleFactor
                ? `Image will scale ${formatNumber(pendingReferenceImageScaleFactor, 3)}x from the first point.`
                : 'Enter a length greater than 0.'}
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button
                className="h-8 rounded-lg border border-border px-3 font-medium text-muted-foreground text-xs transition hover:bg-white/8 hover:text-foreground"
                onClick={() => setPendingReferenceScale(null)}
                type="button"
              >
                Cancel
              </button>
              <button
                className="h-8 rounded-lg bg-foreground px-3 font-medium text-background text-xs transition hover:bg-foreground/90 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={!pendingReferenceMetersPerUnit}
                type="submit"
              >
                Save Scale
              </button>
            </div>
          </form>
        )}

        {!levelNode || levelNode.type !== 'level' ? (
          <div className="flex h-full items-center justify-center px-6 text-center text-muted-foreground text-sm">
            Switch to a building level to view and edit the floorplan.
          </div>
        ) : (
          <svg
            className="h-full w-full touch-none"
            onClick={isMarqueeSelectionToolActive ? undefined : handleBackgroundClick}
            onContextMenu={(event) => event.preventDefault()}
            onDoubleClick={isMarqueeSelectionToolActive ? undefined : handleBackgroundDoubleClick}
            onPointerCancel={endPanning}
            onPointerDown={handlePointerDown}
            onPointerLeave={handleSvgPointerLeave}
            onPointerMove={handleSvgPointerMove}
            onPointerUp={endPanning}
            ref={svgRef}
            style={{ cursor: referenceScaleDraft ? 'crosshair' : EDITOR_CURSOR }}
            viewBox={`${viewBox.minX} ${viewBox.minY} ${viewBox.width} ${viewBox.height}`}
          >
            <defs>
              <pattern
                height={wallSelectionHatchSpacing}
                id={wallSelectionHatchId}
                patternUnits="userSpaceOnUse"
                width={wallSelectionHatchSpacing}
              >
                <line
                  stroke={palette.selectedStroke}
                  strokeOpacity={1}
                  strokeWidth={wallSelectionHatchStrokeWidth}
                  x1="0"
                  x2={wallSelectionHatchSpacing}
                  y1="0"
                  y2={wallSelectionHatchSpacing}
                />
              </pattern>
              <pattern
                height={wallSelectionHatchSpacing}
                id={slabSelectionHatchId}
                patternUnits="userSpaceOnUse"
                width={wallSelectionHatchSpacing}
              >
                <line
                  stroke={palette.selectedStroke}
                  strokeOpacity={0.78}
                  strokeWidth={slabSelectionHatchStrokeWidth}
                  x1="0"
                  x2={wallSelectionHatchSpacing}
                  y1="0"
                  y2={wallSelectionHatchSpacing}
                />
              </pattern>
            </defs>
            <rect
              fill={palette.surface}
              height={viewBox.height}
              width={viewBox.width}
              x={viewBox.minX}
              y={viewBox.minY}
            />

            <g
              data-floorplan-scene=""
              ref={floorplanSceneRef}
              transform={
                floorplanSceneRotationDeg !== 0 ? `rotate(${floorplanSceneRotationDeg})` : undefined
              }
            >
              <FloorplanGridLayer
                majorGridPath={majorGridPath}
                minorGridPath={minorGridPath}
                palette={palette}
                showGrid={showGrid}
              />

              <FloorplanReferenceFloorLayer
                data={referenceFloorData}
                opacity={referenceFloorOpacity}
              />

              <FloorplanGuideLayer
                activeGuideInteractionGuideId={activeGuideInteractionGuideId}
                activeGuideInteractionMode={activeGuideInteractionMode}
                guides={displayGuides}
                guideUi={guideUi}
                isInteractive={canInteractWithGuides}
                onGuideSelect={handleGuideSelect}
                onGuideTranslateStart={handleGuideTranslateStart}
                selectedGuideId={selectedGuideId}
              />

              <FloorplanSiteLayer isEditing={isSiteEditActive} sitePolygon={visibleSitePolygon} />

              {/* Stair is fully registry-driven for committed nodes
                  (`def.floorplan` on the stair kind). This layer only
                  carries the in-flight stair preview, which lives outside
                  the scene graph and so isn't visible to
                  `FloorplanRegistryLayer`. When the preview entry is
                  absent the array is empty and the layer renders nothing.
                  Hover / select / double-click props are noops — the
                  preview isn't interactive, and committed stairs route
                  through `FloorplanRegistryLayer`. */}
              <FloorplanStairLayer
                canFocusStairs={false}
                canSelectStairs={false}
                cursor={EDITOR_CURSOR}
                highlightedIdSet={highlightedFloorplanIdSet}
                hitStrokeWidth={FLOORPLAN_OPENING_HIT_STROKE_WIDTH}
                hoveredStairId={null}
                isDeleteMode={isDeleteMode}
                onStairDoubleClick={noopFloorplanStairHandler}
                onStairHoverChange={noopFloorplanStairHandler}
                onStairHoverEnter={noopFloorplanStairHandler}
                onStairPointerDown={noopFloorplanStairHandler}
                onStairSelect={noopFloorplanStairHandler}
                palette={palette}
                selectedIdSet={selectedIdSet}
                stairEntries={renderedFloorplanStairEntries}
              />

              <FloorplanReferenceScaleLayer
                draft={referenceScaleDraft}
                guides={displayGuides}
                guideUi={guideUi}
                palette={palette}
                unit={unit}
                unitsPerPixel={floorplanUnitsPerPixel}
              />

              <FloorplanPolygonHandleLayer
                hoveredHandleId={hoveredSiteHandleId}
                midpointHandles={siteMidpointHandles}
                onHandleHoverChange={setHoveredSiteHandleId}
                onMidpointPointerDown={(nodeId, edgeIndex, event) =>
                  handleSiteMidpointPointerDown(nodeId as SiteNode['id'], edgeIndex, event)
                }
                onVertexDoubleClick={(nodeId, vertexIndex, event) =>
                  handleSiteVertexDoubleClick(nodeId as SiteNode['id'], vertexIndex, event)
                }
                onVertexPointerDown={(nodeId, vertexIndex, event) =>
                  handleSiteVertexPointerDown(nodeId as SiteNode['id'], vertexIndex, event)
                }
                palette={palette}
                unitsPerPixel={floorplanUnitsPerPixel}
                vertexHandles={siteVertexHandles}
              />

              {isMarqueeSelectionToolActive && (
                <rect
                  fill="transparent"
                  height={viewBox.height}
                  onClick={(event) => {
                    event.preventDefault()
                    event.stopPropagation()
                  }}
                  onDoubleClick={(event) => {
                    event.preventDefault()
                    event.stopPropagation()
                  }}
                  onPointerCancel={handleMarqueePointerCancel}
                  onPointerDown={handleMarqueePointerDown}
                  onPointerMove={handleMarqueePointerMove}
                  onPointerUp={handleMarqueePointerUp}
                  style={{ cursor: EDITOR_CURSOR }}
                  width={viewBox.width}
                  x={viewBox.minX}
                  y={viewBox.minY}
                />
              )}

              {/* Registry-driven floor-plan layer. Iterates kinds whose
                  NodeDefinition supplies a `floorplan` builder and renders
                  their SVG via <FloorplanGeometryRenderer>. Sits above the
                  legacy inline content so newly-registered kinds (shelf
                  today) overlay on top until their inline equivalent is
                  removed in their Phase 5 migration PR.

                  Wrapped in <FloorplanRenderProvider> so registry-driven
                  kinds receive the same themed palette / units-per-pixel
                  the legacy layers compute. The hatch pattern id is the
                  legacy wall hatch — kinds that opt into selection hatch
                  fills reuse this <defs> pattern via fill="url(...)". */}
              <FloorplanRenderProvider
                hatchPatternId={wallSelectionHatchId}
                palette={floorplanRegistryPalette}
                unitsPerPixel={floorplanUnitsPerPixel}
              >
                <FloorplanRegistryLayer />
              </FloorplanRenderProvider>
              {/* Cursor-driven placement ghost for movingNode when the
                  active kind is registry-driven. Renders via a portal
                  into the floor-plan scene <g> (the data-floorplan-scene
                  attribute below); see floorplan-registry-move-overlay.tsx. */}
              <FloorplanRegistryMoveOverlay />

              <FloorplanMarqueeLayer
                bounds={visibleSvgMarqueeBounds}
                cursorColor={palette.cursor}
                glowWidth={FLOORPLAN_MARQUEE_GLOW_WIDTH}
                outlineWidth={FLOORPLAN_MARQUEE_OUTLINE_WIDTH}
              />

              <FloorplanDraftLayer
                anchorFill={palette.anchor}
                draftAnchorPoints={[
                  ...(referenceScaleDraft?.start
                    ? [
                        {
                          x: toSvgX(referenceScaleDraft.start[0]),
                          y: toSvgY(referenceScaleDraft.start[1]),
                          isPrimary: true,
                        },
                      ]
                    : []),
                  ...activePolygonDraftPoints.map((point, index) => ({
                    x: toSvgX(point[0]),
                    y: toSvgY(point[1]),
                    isPrimary: index === 0,
                  })),
                ]}
                draftFill={palette.draftFill}
                draftPolygonPoints={draftPolygonPoints}
                draftStroke={palette.draftStroke}
                linearDraftSegment={fenceDraftSegment}
                polygonDraftClosingSegment={polygonDraftClosingSegment}
                polygonDraftPolygonPoints={polygonDraftPolygonPoints}
                polygonDraftPolylinePoints={polygonDraftPolylinePoints}
                polygonDraftStroke={
                  isSlabBuildActive || isCeilingBuildActive ? palette.wallStroke : undefined
                }
                polygonDraftStrokeWidth={
                  isSlabBuildActive || isCeilingBuildActive
                    ? FLOORPLAN_WALL_STROKE_WIDTH
                    : undefined
                }
                unitsPerPixel={floorplanUnitsPerPixel}
              />

              {/* Wall / fence endpoint, wall curve, slab / ceiling /
                  zone vertex+midpoint+edge handles are all driven by the
                  registry's `def.floorplanAffordances` and rendered as
                  part of `FloorplanRegistryLayer`. The legacy handle
                  layers that lived here received empty handle arrays
                  post-migration and rendered nothing. */}

              {selectedGuide && showGuides && (
                <FloorplanGuideSelectionOverlay
                  guide={selectedGuide}
                  isDarkMode={isDark}
                  onCornerHoverChange={setHoveredGuideCorner}
                  onCornerPointerDown={handleGuideCornerPointerDown}
                  rotationModifierPressed={rotationModifierPressed}
                  showHandles={canInteractWithGuides && guideUi[selectedGuide.id]?.locked !== true}
                />
              )}

              {cursorPoint && (
                <g>
                  <circle
                    cx={toSvgX(cursorPoint[0])}
                    cy={toSvgY(cursorPoint[1])}
                    fill={floorplanCursorColor}
                    fillOpacity={0.25}
                    r={FLOORPLAN_CURSOR_MARKER_GLOW_RADIUS_PX * floorplanUnitsPerPixel}
                  />
                  <circle
                    cx={toSvgX(cursorPoint[0])}
                    cy={toSvgY(cursorPoint[1])}
                    fill={floorplanCursorColor}
                    fillOpacity={0.9}
                    r={FLOORPLAN_CURSOR_MARKER_CORE_RADIUS_PX * floorplanUnitsPerPixel}
                  />
                </g>
              )}

              {activeDraftAnchorPoint && (
                <circle
                  cx={toSvgX(activeDraftAnchorPoint[0])}
                  cy={toSvgY(activeDraftAnchorPoint[1])}
                  fill={palette.anchor}
                  fillOpacity={0.95}
                  r={FLOORPLAN_DRAFT_ANCHOR_RADIUS_PX * floorplanUnitsPerPixel}
                  vectorEffect="non-scaling-stroke"
                />
              )}
            </g>
          </svg>
        )}
      </div>
    </div>
  )
}
