'use client'

import {
  type AnyNodeId,
  type BuildingNode,
  formatLength,
  type LevelNode,
  lengthFormatFor,
  lengthUnitFor,
  parseLength,
  type SiteNode,
  useScene,
} from '@pascal-app/core'
import { Ruler } from 'lucide-react'
import { useCallback } from 'react'
import { cn } from '../../lib/utils'
import { FloorplanCursorIndicatorOverlay as Editor2dFloorplanCursorIndicatorOverlay } from '../editor-2d/floorplan-cursor-indicator-overlay'
import { FloorplanSiteKeyHandler } from '../editor-2d/floorplan-hotkey-handlers'
import { FloorplanRegistryActionMenu } from '../editor-2d/floorplan-registry-action-menu'
import { FloorplanRegistryMoveOverlay } from '../editor-2d/floorplan-registry-move-overlay'
import { FloorplanRenderProvider } from '../editor-2d/floorplan-render-context'
import { FloorplanDraftLayer } from '../editor-2d/renderers/floorplan-draft-layer'
import { FloorplanMarqueeLayer } from '../editor-2d/renderers/floorplan-marquee-layer'
import { FloorplanRegistryLayer } from '../editor-2d/renderers/floorplan-registry-layer'
import { FloorplanStairLayer } from '../editor-2d/renderers/floorplan-stair-layer'
import {
  EDITOR_CURSOR,
  FLOORPLAN_CURSOR_BADGE_OFFSET_X,
  FLOORPLAN_CURSOR_BADGE_OFFSET_Y,
  FLOORPLAN_CURSOR_INDICATOR_LINE_HEIGHT,
  FLOORPLAN_CURSOR_MARKER_CORE_RADIUS_PX,
  FLOORPLAN_CURSOR_MARKER_GLOW_RADIUS_PX,
  FLOORPLAN_DRAFT_ANCHOR_RADIUS_PX,
  FLOORPLAN_MARQUEE_GLOW_WIDTH,
  FLOORPLAN_MARQUEE_OUTLINE_WIDTH,
  FLOORPLAN_OPENING_HIT_STROKE_WIDTH,
  FLOORPLAN_WALL_STROKE_WIDTH,
  noopFloorplanStairHandler,
} from './floorplan/constants'
import { formatNumber } from './floorplan/format'
import { toSvgX, toSvgY } from './floorplan/geometry'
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
import { useFloorplanBackgroundClicks } from './floorplan/panel/use-background-clicks'
import { useFloorplanClientPoint } from './floorplan/panel/use-client-point'
import { useFloorplanDrafts } from './floorplan/panel/use-drafts'
import { useFloorplanElevatorResize } from './floorplan/panel/use-elevator-resize'
import { useFloorplanGuideAndSiteHandles } from './floorplan/panel/use-guide-and-site-handles'
import { useFloorplanKeyboardShortcuts } from './floorplan/panel/use-keyboard-shortcuts'
import { useFloorplanMarquee } from './floorplan/panel/use-marquee'
import { useFloorplanMovePreviews } from './floorplan/panel/use-move-previews'
import { useFloorplanPaletteAndGrid } from './floorplan/panel/use-palette-and-grid'
import { useFloorplanPanelInteractions } from './floorplan/panel/use-panel-interactions'
import { useFloorplanPanelState } from './floorplan/panel/use-panel-state'
import { useFloorplanPlacementHandlers } from './floorplan/panel/use-placement-handlers'
import { useFloorplanPointerEvents } from './floorplan/panel/use-pointer-events'
import { useFloorplanReferenceScale } from './floorplan/panel/use-reference-scale'
import { useFloorplanSceneEntries } from './floorplan/panel/use-scene-entries'
import { useFloorplanSelectionAndDrafts } from './floorplan/panel/use-selection-and-drafts'
import { useFloorplanSelectionHandlers } from './floorplan/panel/use-selection-handlers'
import { useFloorplanSvgPointer } from './floorplan/panel/use-svg-pointer'
import { useFloorplanToolState } from './floorplan/panel/use-tool-state'
import { useFloorplanViewport } from './floorplan/panel/use-viewport'
import { useFloorplanWheelZoom } from './floorplan/panel/use-wheel-zoom'
import { useFloorplanWindowDrags } from './floorplan/panel/use-window-drags'
import type { ReferenceScaleUnit } from './floorplan/types'

export function FloorplanPanel() {
  const panelState = useFloorplanPanelState()
  const sceneEntries = useFloorplanSceneEntries(panelState)
  const toolState = useFloorplanToolState({ ...panelState, ...sceneEntries })
  const selectionAndDrafts = useFloorplanSelectionAndDrafts({ ...panelState, ...toolState })
  const viewportLayout = useFloorplanViewport({ ...panelState, ...sceneEntries, ...toolState })
  const paletteAndGrid = useFloorplanPaletteAndGrid({ ...panelState, ...viewportLayout })
  const referenceScaleTool = useFloorplanReferenceScale({ ...panelState, ...sceneEntries })
  const clientPoint = useFloorplanClientPoint(panelState)
  useFloorplanElevatorResize({ ...panelState, ...clientPoint })
  const panelInteractions = useFloorplanPanelInteractions({
    ...panelState,
    ...sceneEntries,
    ...toolState,
    ...viewportLayout,
    ...paletteAndGrid,
    ...clientPoint,
  })
  const drafts = useFloorplanDrafts({ ...panelState, ...toolState })
  useFloorplanMovePreviews({ ...panelState, ...sceneEntries, ...toolState })
  useFloorplanKeyboardShortcuts({ ...panelState, ...toolState })
  useFloorplanWindowDrags({
    ...panelState,
    ...sceneEntries,
    ...toolState,
    ...clientPoint,
    ...panelInteractions,
    ...drafts,
  })
  const pointerEvents = useFloorplanPointerEvents({
    ...panelState,
    ...toolState,
    ...selectionAndDrafts,
    ...viewportLayout,
    ...clientPoint,
    ...panelInteractions,
  })
  const placementHandlers = useFloorplanPlacementHandlers({ ...panelState, ...drafts })
  const backgroundClicks = useFloorplanBackgroundClicks({
    ...panelState,
    ...sceneEntries,
    ...toolState,
    ...selectionAndDrafts,
    ...viewportLayout,
    ...clientPoint,
    ...drafts,
    ...pointerEvents,
    ...placementHandlers,
  })
  const selectionHandlers = useFloorplanSelectionHandlers(panelState)
  const guideAndSiteHandles = useFloorplanGuideAndSiteHandles({
    ...panelState,
    ...sceneEntries,
    ...toolState,
    ...clientPoint,
    ...drafts,
    ...selectionHandlers,
  })
  const svgPointer = useFloorplanSvgPointer({ ...panelState, ...sceneEntries, ...pointerEvents })
  const marquee = useFloorplanMarquee({
    ...panelState,
    ...toolState,
    ...clientPoint,
    ...backgroundClicks,
    ...selectionHandlers,
  })
  useFloorplanWheelZoom({ ...panelState, ...panelInteractions })

  const {
    viewportHostRef,
    svgRef,
    floorplanSceneRef,
    containerRef,
    setSelection,
    isDark,
    unit,
    showGrid,
    showGuides,
    setFloorplanHovered,
    setMode,
    mode,
    setPhase,
    setStructureLayer,
    currentBuildingId,
    site,
    floorplanLevels,
    levelNode,
    floorplanSceneRotationDeg,
    draftStart,
    draftEnd,
    fenceDraftStart,
    roofDraftStart,
    referenceScaleDraft,
    pendingReferenceScale,
    setPendingReferenceScale,
    referenceScaleValue,
    setReferenceScaleValue,
    referenceScaleUnit,
    setReferenceScaleUnit,
    cursorPoint,
    setFloorplanCursorPosition,
    floorplanCursorPosition,
    wallEndpointDraft,
    hoveredSiteHandleId,
    setHoveredSiteHandleId,
    setHoveredGuideCorner,
    floorplanSelectionTool,
    referenceFloorOpacity,
    guideUi,
    rotationModifierPressed,
    isPanning,
    isMacPlatform,
  } = panelState
  const {
    movingOpeningType,
    displayGuides,
    selectedGuideId,
    selectedGuide,
    activeGuideInteractionGuideId,
    activeGuideInteractionMode,
    referenceFloorData,
  } = sceneEntries
  const {
    isSiteEditActive,
    isSlabBuildActive,
    isCeilingBuildActive,
    renderedFloorplanStairEntries,
    isMarqueeSelectionToolActive,
    isDeleteMode,
    canInteractWithGuides,
    visibleSitePolygon,
  } = toolState
  const {
    selectedIdSet,
    highlightedFloorplanIdSet,
    visibleSvgMarqueeBounds,
    siteVertexHandles,
    siteMidpointHandles,
    draftPolygonPoints,
    wallDraftLabel,
    fenceDraftSegment,
    activePolygonDraftPoints,
    polygonDraftPolylinePoints,
    polygonDraftPolygonPoints,
    polygonDraftClosingSegment,
  } = selectionAndDrafts
  const {
    viewBox,
    wallSelectionHatchSpacing,
    wallSelectionHatchStrokeWidth,
    slabSelectionHatchStrokeWidth,
    floorplanCursorAnchorPosition,
    guideHandleHintAnchor,
  } = viewportLayout
  const {
    palette,
    wallSelectionHatchId,
    floorplanRegistryPalette,
    slabSelectionHatchId,
    minorGridPath,
    majorGridPath,
    floorplanUnitsPerPixel,
  } = paletteAndGrid
  const { handleReferenceScaleConfirm } = referenceScaleTool
  const { handlePointerDown, endPanning, handleRegistryToolClickCapture } = pointerEvents
  const { handleBackgroundClick, handleBackgroundDoubleClick } = backgroundClicks
  const { handleGuideSelect } = selectionHandlers
  const {
    handleGuideCornerPointerDown,
    handleGuideTranslateStart,
    handleSiteVertexPointerDown,
    handleSiteVertexDoubleClick,
    handleSiteMidpointPointerDown,
  } = guideAndSiteHandles
  const { handleSvgPointerMove, handleSvgPointerLeave } = svgPointer
  const {
    handleMarqueePointerDown,
    handleMarqueePointerMove,
    handleMarqueePointerUp,
    handleMarqueePointerCancel,
  } = marquee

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
  // A typed length or angle puts the corner away from the pointer.
  const cursorMarkerPoint = draftStart && draftEnd ? draftEnd : cursorPoint
  const floorplanCursorColor =
    mode === 'delete'
      ? palette.deleteStroke
      : wallEndpointDraft
        ? palette.editCursor
        : activeDraftAnchorPoint
          ? palette.draftStroke
          : palette.cursor
  const typedReferenceLength = parseLength(referenceScaleValue, referenceScaleUnit)
  const pendingReferenceRealLengthMeters =
    pendingReferenceScale && typedReferenceLength !== null && typedReferenceLength > 0
      ? typedReferenceLength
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
      : typedReferenceLength === null
        ? `Enter a number, or a length like 12'6" or 3.8m.`
        : typedReferenceLength > 0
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
                {formatLength(
                  pendingReferenceScale.measuredLengthUnits,
                  lengthUnitFor(unit),
                  lengthFormatFor(unit),
                )}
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
                  onChange={(event) => setReferenceScaleValue(event.target.value)}
                  spellCheck={false}
                  type="text"
                  value={referenceScaleValue}
                />
                <select
                  className="h-9 rounded-lg border border-border bg-background px-2 text-sm outline-none transition focus:border-foreground/40"
                  onChange={(event) =>
                    setReferenceScaleUnit(event.target.value as ReferenceScaleUnit)
                  }
                  value={referenceScaleUnit}
                >
                  <option value="m">Meters</option>
                  <option value="cm">Centimeters</option>
                  <option value="ft">Feet</option>
                  <option value="in">Inches</option>
                </select>
              </div>
              <span
                className={cn(
                  'mt-1.5 block text-xs',
                  referenceScaleInputError ? 'text-destructive' : 'text-muted-foreground',
                )}
              >
                {referenceScaleInputError ??
                  'A bare number uses the unit on the right. Use the known real length, not the drawn value.'}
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
            // The handle the PDF export (P1-J01) copies the plan out of.
            data-floorplan-surface=""
            onClick={isMarqueeSelectionToolActive ? undefined : handleBackgroundClick}
            onClickCapture={handleRegistryToolClickCapture}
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
                labelFill={palette.measurementStroke}
                labelHalo={palette.surface}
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
                wallDraftLabel={wallDraftLabel}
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

              {cursorMarkerPoint && (
                <g>
                  <circle
                    cx={toSvgX(cursorMarkerPoint[0])}
                    cy={toSvgY(cursorMarkerPoint[1])}
                    fill={floorplanCursorColor}
                    fillOpacity={0.25}
                    r={FLOORPLAN_CURSOR_MARKER_GLOW_RADIUS_PX * floorplanUnitsPerPixel}
                  />
                  <circle
                    cx={toSvgX(cursorMarkerPoint[0])}
                    cy={toSvgY(cursorMarkerPoint[1])}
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
