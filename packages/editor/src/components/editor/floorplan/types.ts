import type {
  CeilingNode,
  ColumnNode,
  DoorNode,
  ElevatorNode,
  FenceNode,
  GuideNode,
  ItemNode,
  LengthUnit,
  LevelNode,
  Point2D,
  RoofNode,
  RoofSegmentNode,
  SiteNode,
  SlabNode,
  SpawnNode,
  StairNode,
  StairSegmentNode,
  WallNode,
  WindowNode,
  ZoneNode as ZoneNodeType,
} from '@pascal-app/core'
import type { WallPlanPoint } from '../../tools/wall/wall-drafting'
import type { GUIDE_CORNERS } from './constants'

export type FloorplanViewport = {
  centerX: number
  centerY: number
  width: number
}

export type SvgPoint = {
  x: number
  y: number
}

export type PanState = {
  pointerId: number
  clientX: number
  clientY: number
}

export type GestureLikeEvent = Event & {
  clientX?: number
  clientY?: number
  scale?: number
}

export type PanelRect = {
  x: number
  y: number
  width: number
  height: number
}

export type ResizeDirection = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw'

export type PanelInteractionState = {
  pointerId: number
  startClientX: number
  startClientY: number
  initialRect: PanelRect
  type: 'drag' | 'resize'
  direction?: ResizeDirection
}

export type ViewportBounds = {
  width: number
  height: number
}

export type OpeningNode = WindowNode | DoorNode

export type WallEndpoint = 'start' | 'end'

export type FloorplanMarqueeState = {
  pointerId: number
  startClientX: number
  startClientY: number
  startPlanPoint: WallPlanPoint
  currentPlanPoint: WallPlanPoint
}

export type LinkedWallSnapshot = {
  id: WallNode['id']
  start: WallPlanPoint
  end: WallPlanPoint
}

export type WallEndpointDragState = {
  pointerId: number
  wallId: WallNode['id']
  endpoint: WallEndpoint
  fixedPoint: WallPlanPoint
  currentPoint: WallPlanPoint
  originalStart: WallPlanPoint
  originalEnd: WallPlanPoint
  linkedWalls: LinkedWallSnapshot[]
}

export type WallCurveDragState = {
  pointerId: number
  wallId: WallNode['id']
  currentCurveOffset: number
}

export type PendingFenceDragState = {
  pointerId: number
  fenceId: FenceNode['id']
  startClientX: number
  startClientY: number
}

export type ElevatorResizeHandle =
  | 'width-negative'
  | 'width-positive'
  | 'depth-negative'
  | 'depth-positive'

export type ElevatorResizeDragState = {
  center: Point2D
  elevatorId: ElevatorNode['id']
  handle: ElevatorResizeHandle
  pointerId: number
  rotation: number
  shaftWallThickness: number
}

export type GuideCorner = (typeof GUIDE_CORNERS)[number]

export type GuideInteractionMode = 'resize' | 'rotate' | 'translate'

export type GuideTransformDraft = {
  guideId: GuideNode['id']
  position: WallPlanPoint
  scale: number
  rotation: number
}

export type ReferenceScaleUnit = Extract<LengthUnit, 'm' | 'cm' | 'ft' | 'in'>

export type ReferenceScaleDraft = {
  guideId: GuideNode['id']
  start: WallPlanPoint | null
  cursor: WallPlanPoint | null
}

export type PendingReferenceScale = {
  guideId: GuideNode['id']
  start: WallPlanPoint
  end: WallPlanPoint
  measuredLengthUnits: number
}

export type GuideHandleHintAnchor = {
  x: number
  y: number
  directionX: number
  directionY: number
}

export type GuideInteractionState = {
  pointerId: number
  guideId: GuideNode['id']
  corner: GuideCorner
  mode: GuideInteractionMode
  aspectRatio: number
  centerSvg: SvgPoint
  oppositeCornerSvg: SvgPoint | null
  pointerOffsetSvg: WallPlanPoint
  rotationSvg: number
  cornerBaseAngle: number
  scale: number
}

export type WallEndpointDraft = {
  wallId: WallNode['id']
  endpoint: WallEndpoint
  start: WallPlanPoint
  end: WallPlanPoint
  linkedWalls: LinkedWallSnapshot[]
}

export type WallCurveDraft = {
  wallId: WallNode['id']
  curveOffset: number
}

export type SiteBoundaryDraft = {
  siteId: SiteNode['id']
  polygon: WallPlanPoint[]
}

export type SiteVertexDragState = {
  pointerId: number
  siteId: SiteNode['id']
  vertexIndex: number
}

export type WallPolygonEntry = {
  wall: WallNode
  polygon: Point2D[]
  points: string
}

export type FloorplanFenceEntry = {
  fence: FenceNode
  centerline: Point2D[]
  markerFrames: Array<{
    angleDeg: number
    point: Point2D
  }>
  path: string
}

export type OpeningPolygonEntry = {
  opening: OpeningNode
  polygon: Point2D[]
  points: string
}

export type SlabPolygonEntry = {
  slab: SlabNode
  polygon: Point2D[]
  holes: Point2D[][]
  visualPolygon: Point2D[]
  visualHoles: Point2D[][]
  path: string
}

export type CeilingPolygonEntry = {
  ceiling: CeilingNode
  polygon: Point2D[]
  holes: Point2D[][]
  path: string
}

export type ZonePolygonEntry = {
  zone: ZoneNodeType
  polygon: Point2D[]
  points: string
}

export type FloorplanLineSegment = {
  start: Point2D
  end: Point2D
}

export type FloorplanPolygonEntry = {
  points: string
  polygon: Point2D[]
}

export type FloorplanItemEntry = {
  dimensionPolygon: Point2D[]
  item: ItemNode
  points: string
  polygon: Point2D[]
  usesRealMesh: boolean
  // Scene-space center (x, y = plan coords) and rotation in radians, plus the
  // footprint dimensions. Used to place the optional floor-plan image overlay
  // in the correct position, orientation, and size.
  center: Point2D
  rotation: number
  width: number
  depth: number
}

export type FloorplanSpawnEntry = {
  spawn: SpawnNode
  position: Point2D
  rotation: number
}

export type FloorplanColumnEntry = {
  column: ColumnNode
  points: string
  polygon: Point2D[]
}

export type FloorplanElevatorServedLevel = {
  id: LevelNode['id']
  isCurrent: boolean
  isDisabled: boolean
  isQueued: boolean
  isServiceOnly: boolean
  isTarget: boolean
  label: string
}

export type FloorplanElevatorEntry = {
  cabCenterLocalY: number
  cabDepth: number
  cabWidth: number
  center: Point2D
  doorStyle: ElevatorNode['doorStyle']
  doorWidth: number
  elevator: ElevatorNode
  frontEdge: FloorplanLineSegment
  frontNormal: Point2D
  isCarOnLevel: boolean
  isQueuedLevel: boolean
  isTargetLevel: boolean
  outerHalfDepth: number
  outerHalfWidth: number
  points: string
  polygon: Point2D[]
  rotation: number
  servedLevels: FloorplanElevatorServedLevel[]
  shaftDepth: number
  shaftWallThickness: number
  shaftWidth: number
}

export type ReferenceFloorData = {
  ceilingPolygons: CeilingPolygonEntry[]
  columnEntries: ReferenceFloorColumnEntry[]
  fenceEntries: FloorplanFenceEntry[]
  itemEntries: FloorplanItemEntry[]
  openingPolygons: OpeningPolygonEntry[]
  slabPolygons: SlabPolygonEntry[]
  wallPolygons: WallPolygonEntry[]
}

export type ReferenceFloorColumnEntry = {
  column: ColumnNode
  points: string
  polygon: Point2D[]
}

export type FloorplanStairSegmentEntry = {
  centerLine: FloorplanLineSegment | null
  innerPoints: string
  innerPolygon: Point2D[]
  segment: StairSegmentNode
  points: string
  polygon: Point2D[]
  treadBars: FloorplanPolygonEntry[]
  treadThickness: number
}

export type FloorplanStairArrowEntry = {
  head: Point2D[]
  polyline: Point2D[]
}

export type FloorplanStairEntry = {
  arrow: FloorplanStairArrowEntry | null
  hitPolygons: Point2D[][]
  stair: StairNode
  segments: FloorplanStairSegmentEntry[]
}

export type FloorplanRoofSegmentEntry = {
  segment: RoofSegmentNode
  polygon: Point2D[]
  points: string
  ridgeLine: FloorplanLineSegment | null
}

export type FloorplanRoofEntry = {
  roof: RoofNode
  center: Point2D
  segments: FloorplanRoofSegmentEntry[]
}

export type FloorplanPalette = {
  surface: string
  minorGrid: string
  majorGrid: string
  minorGridOpacity: number
  majorGridOpacity: number
  slabFill: string
  slabStroke: string
  selectedSlabFill: string
  selectedSlabStroke: string
  ceilingFill: string
  ceilingStroke: string
  selectedCeilingFill: string
  selectedCeilingStroke: string
  wallFill: string
  wallStroke: string
  wallInnerStroke: string
  wallShadow: string
  wallHoverStroke: string
  deleteFill: string
  deleteStroke: string
  deleteWallFill: string
  deleteWallHoverStroke: string
  selectedFill: string
  selectedStroke: string
  draftFill: string
  draftStroke: string
  cursor: string
  editCursor: string
  anchor: string
  openingFill: string
  openingStroke: string
  measurementStroke: string
  roofFill: string
  roofActiveFill: string
  roofSelectedFill: string
  roofStroke: string
  roofActiveStroke: string
  roofSelectedStroke: string
  roofRidgeStroke: string
  roofSelectedRidgeStroke: string
  stairFill: string
  stairSelectedFill: string
  stairStroke: string
  stairAccent: string
  stairTread: string
  stairSelectedTread: string
  endpointHandleFill: string
  endpointHandleStroke: string
  endpointHandleHoverStroke: string
  endpointHandleActiveFill: string
  endpointHandleActiveStroke: string
  curveHandleFill: string
  curveHandleStroke: string
  curveHandleHoverStroke: string
}

export type GuideImageDimensions = {
  width: number
  height: number
}
