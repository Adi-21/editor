export {
  buildDimensionChain,
  chainAxis,
  type DimensionChainBand,
  type DimensionChainBandLayout,
  type DimensionChainLayout,
  type DimensionChainSegment,
  nearestChainSide,
  type PlanBounds,
  planBoundsFromWalls,
} from './dimension-chains'
export {
  type AngularDimensionGeometry,
  angularDimensionGeometry,
  collectDimensionSnapCandidates,
  DIMENSION_SNAP_RADIUS,
  type DimensionLineGeometry,
  type DimensionSnapCandidate,
  defaultLinearAxis,
  dimensionLineGeometry,
  findDimensionSnap,
  measureDimension,
  type NodeResolver,
  type PlanPoint,
  type ResolvedDimensionPoints,
  resolveDimensionAnchorPoint,
  resolveDimensionPoints,
} from './dimensions'
export {
  createDragSession,
  type DragSession,
  type DragSessionInput,
  type DragSessionOptions,
} from './drag-session'
export {
  type AttachError,
  type AttachResult,
  canAttach,
  clampYToHostTop,
  getSurface,
  getTopSurfaceHeight,
  MAX_HOST_DEPTH,
  pickHost,
  type Vec3,
} from './hosting'
export {
  type AxisLock,
  applyAxisLock,
  isMovable,
  movePlanToward,
  moveToward,
  resolveMovable,
} from './movement'
export {
  DEFAULT_ANGLE_STEP,
  DEFAULT_GRID_STEP,
  type SnapServices,
  snapAngleToList,
  snapPointToAngle,
  snapPointToGrid,
  snapScalar,
  snapServices,
  snapVec3ToGrid,
} from './snap'
