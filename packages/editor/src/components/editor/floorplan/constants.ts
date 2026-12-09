import { calculateLevelMiters } from '@pascal-app/core'
import type { GuideCorner, ResizeDirection } from './types'

export const FALLBACK_VIEW_SIZE = 12
export const FLOORPLAN_PADDING = 2
export const MIN_VIEWPORT_WIDTH_RATIO = 0.08
export const MAX_VIEWPORT_WIDTH_RATIO = 40
export const PANEL_DEFAULT_WIDTH = 560
export const PANEL_DEFAULT_HEIGHT = 360
export const PANEL_MARGIN = 16
export const EMPTY_WALL_MITER_DATA = calculateLevelMiters([])
export const EDITOR_CURSOR = "url('/cursor.svg') 4 2, default"
export const FLOORPLAN_CURSOR_INDICATOR_LINE_HEIGHT = 18
export const FLOORPLAN_CURSOR_BADGE_OFFSET_X = 14
export const FLOORPLAN_CURSOR_BADGE_OFFSET_Y = 14
export const FLOORPLAN_CURSOR_MARKER_CORE_RADIUS_PX = 3
export const FLOORPLAN_CURSOR_MARKER_GLOW_RADIUS_PX = 10
export const FLOORPLAN_DRAFT_ANCHOR_RADIUS_PX = 7
export const FLOORPLAN_MARQUEE_OUTLINE_WIDTH = 0.055
export const FLOORPLAN_MARQUEE_GLOW_WIDTH = 0.14
export const FLOORPLAN_WALL_HIT_STROKE_WIDTH = 18
export const FLOORPLAN_WALL_STROKE_WIDTH = '1'
export const FLOORPLAN_OPENING_HIT_STROKE_WIDTH = 16
export const noopFloorplanStairHandler = () => {}
export const FLOORPLAN_MARQUEE_DRAG_THRESHOLD_PX = 4
export const FLOORPLAN_DEFAULT_WINDOW_LOCAL_Y = 1.5
export const FLOORPLAN_GUIDE_MIN_SCALE = 0.01
export const FLOORPLAN_GUIDE_HANDLE_HINT_OFFSET = 72
export const FLOORPLAN_GUIDE_HANDLE_HINT_PADDING_X = 92
export const FLOORPLAN_GUIDE_HANDLE_HINT_PADDING_Y = 48
export const FLOORPLAN_VIEW_ROTATION_DEG = 90

export const GUIDE_CORNERS = ['nw', 'ne', 'se', 'sw'] as const

export const resizeCursorByDirection: Record<ResizeDirection, string> = {
  n: 'ns-resize',
  s: 'ns-resize',
  e: 'ew-resize',
  w: 'ew-resize',
  ne: 'nesw-resize',
  nw: 'nwse-resize',
  se: 'nwse-resize',
  sw: 'nesw-resize',
}

export const oppositeGuideCorner: Record<GuideCorner, GuideCorner> = {
  nw: 'se',
  ne: 'sw',
  se: 'nw',
  sw: 'ne',
}
