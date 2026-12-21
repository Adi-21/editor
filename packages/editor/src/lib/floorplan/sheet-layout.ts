/**
 * Paper, scale and title-block geometry for the floor plan PDF (P1-J01).
 *
 * Pure millimetre math with no DOM in it: this module decides what the
 * sheet looks like, `floorplan-export.ts` draws it. Anything describing
 * the building stays in metres (G2); anything describing the paper is in
 * millimetres, because that is the unit paper is sold and printed in, in
 * both our markets.
 */

export type PaperSize = 'A4' | 'A3'
export type SheetOrientation = 'portrait' | 'landscape'
export type SheetColourMode = 'colour' | 'mono'

/** `1:denominator`, or `'fit'` to pick the largest standard scale that fits. */
export type SheetScale = number | 'fit'

export interface SheetSizeMm {
  width: number
  height: number
}

export interface SheetBoxMm {
  x: number
  y: number
  width: number
  height: number
}

export const PAPER_PORTRAIT_MM: Record<PaperSize, SheetSizeMm> = {
  A4: { width: 210, height: 297 },
  A3: { width: 297, height: 420 },
}

export const SHEET_MARGIN_MM = 12
export const TITLE_BLOCK_HEIGHT_MM = 26
/** Breathing room between the drawing area and the title block. */
export const TITLE_BLOCK_GAP_MM = 6

/**
 * The scales a drawing may be issued at. Fit-to-page picks from this list
 * instead of computing whatever ratio happens to fill the page: a sheet
 * that says 1:87 cannot be measured against with a scale rule, so it is
 * not a drawing, it is a picture of one.
 */
export const SHEET_SCALE_DENOMINATORS = [
  20, 25, 50, 75, 100, 125, 150, 200, 250, 500, 1000,
] as const

/** What fit-to-page falls back to when even this overflows the page. */
export const COARSEST_SCALE_DENOMINATOR = 1000

export function paperSizeMm(paper: PaperSize, orientation: SheetOrientation): SheetSizeMm {
  const portrait = PAPER_PORTRAIT_MM[paper]
  return orientation === 'portrait'
    ? { ...portrait }
    : { width: portrait.height, height: portrait.width }
}

/** The box the drawing itself may occupy: inside the margins, above the title block. */
export function drawingAreaMm(paper: PaperSize, orientation: SheetOrientation): SheetBoxMm {
  const page = paperSizeMm(paper, orientation)
  return {
    x: SHEET_MARGIN_MM,
    y: SHEET_MARGIN_MM,
    width: page.width - SHEET_MARGIN_MM * 2,
    height: page.height - SHEET_MARGIN_MM * 2 - TITLE_BLOCK_HEIGHT_MM - TITLE_BLOCK_GAP_MM,
  }
}

/** The title block: full width inside the margins, along the foot of the sheet. */
export function titleBlockMm(paper: PaperSize, orientation: SheetOrientation): SheetBoxMm {
  const page = paperSizeMm(paper, orientation)
  return {
    x: SHEET_MARGIN_MM,
    y: page.height - SHEET_MARGIN_MM - TITLE_BLOCK_HEIGHT_MM,
    width: page.width - SHEET_MARGIN_MM * 2,
    height: TITLE_BLOCK_HEIGHT_MM,
  }
}

/** Metres of building per millimetre of paper at `1:denominator`. */
export function metresPerMm(denominator: number): number {
  return denominator / 1000
}

/** How much paper a piece of building covers at `1:denominator`. */
export function drawingSizeMm(content: SheetSizeMm, denominator: number): SheetSizeMm {
  const perMm = metresPerMm(denominator)
  return { width: content.width / perMm, height: content.height / perMm }
}

/**
 * The largest standard scale at which `content` fits inside `area`, or
 * `null` if even 1:1000 overflows (a site that large is not a floor plan).
 */
export function fitScaleDenominator(content: SheetSizeMm, area: SheetSizeMm): number | null {
  for (const denominator of SHEET_SCALE_DENOMINATORS) {
    const size = drawingSizeMm(content, denominator)
    if (size.width <= area.width && size.height <= area.height) return denominator
  }
  return null
}

export interface SheetLayoutInput {
  /** Bounds of everything being drawn, in metres. */
  content: SheetSizeMm
  paper: PaperSize
  orientation: SheetOrientation
  scale: SheetScale
}

export interface SheetLayout {
  page: SheetSizeMm
  drawingArea: SheetBoxMm
  titleBlock: SheetBoxMm
  /** Where the plan is placed, centred in the drawing area. */
  drawing: SheetBoxMm
  scaleDenominator: number
  /** False when the chosen scale overflows the page — the caller must say so. */
  fits: boolean
  /** The scale that would fit, for "use 1:100 instead". */
  suggestedDenominator: number | null
}

/** A level with nothing on it still has to produce a sheet. */
const MIN_CONTENT_M = 0.5

export function resolveSheetLayout(input: SheetLayoutInput): SheetLayout {
  const { paper, orientation, scale } = input
  const content = {
    width: Math.max(input.content.width, MIN_CONTENT_M),
    height: Math.max(input.content.height, MIN_CONTENT_M),
  }

  const page = paperSizeMm(paper, orientation)
  const drawingArea = drawingAreaMm(paper, orientation)
  const titleBlock = titleBlockMm(paper, orientation)
  const suggestedDenominator = fitScaleDenominator(content, drawingArea)

  const scaleDenominator =
    scale === 'fit' ? (suggestedDenominator ?? COARSEST_SCALE_DENOMINATOR) : scale

  const size = drawingSizeMm(content, scaleDenominator)
  const fits = size.width <= drawingArea.width && size.height <= drawingArea.height

  return {
    page,
    drawingArea,
    titleBlock,
    drawing: {
      x: drawingArea.x + (drawingArea.width - size.width) / 2,
      y: drawingArea.y + (drawingArea.height - size.height) / 2,
      width: size.width,
      height: size.height,
    },
    scaleDenominator,
    fits,
    suggestedDenominator,
  }
}

export function formatSheetScale(denominator: number): string {
  return `1:${denominator}`
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/**
 * `16 Dec 2026`. Deliberately not `toLocaleDateString`: a drawing is read
 * by whoever it is handed to, and a sheet issued from Pune should not
 * change its date format because the browser is set to US English.
 */
export function formatSheetDate(date: Date): string {
  return `${date.getDate()} ${MONTHS[date.getMonth()] ?? ''} ${date.getFullYear()}`
}

/**
 * Screen pixels to printed millimetres for a line.
 *
 * On screen a hairline is 1px whatever the zoom; on paper a hairline is a
 * weight. The plan's own line hierarchy (wall outline heavier than a
 * dimension tick) is preserved by scaling, and then clamped so nothing
 * prints too fine to see or thick enough to close a 2 mm gap.
 */
export function printLineWidthMm(screenPx: number): number {
  if (!Number.isFinite(screenPx) || screenPx <= 0) return 0.18
  return Math.min(0.7, Math.max(0.13, screenPx * 0.25))
}

/**
 * Screen pixels to printed millimetres for text. 2.5 mm is the usual
 * minimum for a drawing that will be read as an A4 print or on a phone.
 */
export function printTextHeightMm(screenPx: number): number {
  if (!Number.isFinite(screenPx) || screenPx <= 0) return 2.5
  return Math.min(5, Math.max(2.2, screenPx * 0.26))
}
