'use client'

import { useMemo } from 'react'
import type { FloorplanRenderContextValue } from '../../../editor-2d/floorplan-render-context'
import { MAX_VIEWPORT_WIDTH_RATIO, MIN_VIEWPORT_WIDTH_RATIO } from '../constants'
import { buildGridPath, getRotatedViewBoxBounds, getVisibleGridSteps } from '../grid'
import type { UseFloorplanPanelStateResult } from './use-panel-state'
import type { UseFloorplanViewportResult } from './use-viewport'

type UseFloorplanPaletteAndGridInput = Pick<
  UseFloorplanPanelStateResult,
  'isDark' | 'floorplanSceneRotationDeg' | 'surfaceSize'
> &
  Pick<UseFloorplanViewportResult, 'fittedViewport' | 'viewBox'>

export function useFloorplanPaletteAndGrid({
  isDark,
  floorplanSceneRotationDeg,
  surfaceSize,
  fittedViewport,
  viewBox,
}: UseFloorplanPaletteAndGridInput) {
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

  return {
    minViewportWidth,
    maxViewportWidth,
    palette,
    wallSelectionHatchId,
    floorplanRegistryPalette,
    slabSelectionHatchId,
    minorGridPath,
    majorGridPath,
    floorplanUnitsPerPixel,
  }
}

export type UseFloorplanPaletteAndGridResult = ReturnType<typeof useFloorplanPaletteAndGrid>
