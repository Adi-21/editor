/**
 * Floor plan PDF export (P1-J01).
 *
 * The plan is already drawn, to scale, in the panel's SVG: its user units
 * are metres, which is the whole trick — a metre of building maps to a
 * millimetre of paper by one multiplication, so a sheet issued at 1:50
 * measures correctly under a scale rule. So the export copies the drawn
 * layers out of the live SVG rather than re-deriving the geometry, which
 * keeps the sheet and the screen from drifting apart.
 *
 * What is copied is deliberately narrow: the property line and the
 * registry layer, which is every committed node. The grid, guides,
 * reference underlay, drafts, marquee and handles are editing furniture
 * and stay on screen.
 *
 * Two things do not survive the trip unaltered, because they are sized in
 * screen pixels at the current zoom rather than in metres: line weights
 * (`vector-effect="non-scaling-stroke"`) and text. Both are re-sized for
 * paper here — see `printLineWidthMm` / `printTextHeightMm`.
 */

import { printInk, shouldInvertForPrint } from './print-ink'
import {
  formatSheetDate,
  formatSheetScale,
  metresPerMm,
  type PaperSize,
  printLineWidthMm,
  printTextHeightMm,
  resolveSheetLayout,
  type SheetColourMode,
  type SheetLayout,
  type SheetOrientation,
  type SheetScale,
  type SheetSizeMm,
} from './sheet-layout'

const SVG_NS = 'http://www.w3.org/2000/svg'

const SURFACE_SELECTOR = '[data-floorplan-surface]'
const SCENE_SELECTOR = '[data-floorplan-scene]'
const SITE_SELECTOR = '[data-floorplan-site]'
const REGISTRY_SELECTOR = '.floorplan-registry-layer'

/** A little air around the drawing so nothing touches the frame. */
const CONTENT_BLEED_M = 0.25

export interface FloorplanSheetFields {
  project: string
  client: string
  designer: string
  sheet: string
  level: string
  date: Date
}

export interface FloorplanPdfRequest {
  paper: PaperSize
  orientation: SheetOrientation
  scale: SheetScale
  colourMode: SheetColourMode
  fields: FloorplanSheetFields
}

export interface FloorplanPdfResult {
  blob: Blob
  fileName: string
  layout: SheetLayout
}

export class FloorplanExportError extends Error {}

/**
 * The size of everything that would be drawn, in metres — or why there is
 * nothing to draw. The two failures are different problems with different
 * answers (open the plan, or draw something), so the dialog is told which.
 */
export type FloorplanContentMeasure =
  | { status: 'ok'; size: SheetSizeMm }
  | { status: 'plan-not-open' }
  | { status: 'empty' }

export function measureFloorplanContent(): FloorplanContentMeasure {
  const sheet = buildSheetSvg()
  if (!sheet) return { status: 'plan-not-open' }
  try {
    const bounds = measureContent(sheet)
    if (!bounds) return { status: 'empty' }
    return { status: 'ok', size: { width: bounds.width, height: bounds.height } }
  } finally {
    sheet.svg.remove()
  }
}

export async function exportFloorplanPdf(
  request: FloorplanPdfRequest,
): Promise<FloorplanPdfResult> {
  const sheet = buildSheetSvg()
  if (!sheet) {
    throw new FloorplanExportError('Open the 2D plan first — that is what the sheet is drawn from.')
  }

  try {
    const bounds = measureContent(sheet)
    if (!bounds) {
      throw new FloorplanExportError('There is nothing on this level to export yet.')
    }

    const layout = resolveSheetLayout({
      content: { width: bounds.width, height: bounds.height },
      paper: request.paper,
      orientation: request.orientation,
      scale: request.scale,
    })

    prepareForPrint(sheet, {
      unitsPerPixel: sheet.unitsPerPixel,
      metresPerMm: metresPerMm(layout.scaleDenominator),
      mono: request.colourMode === 'mono',
      rotationDeg: sheet.rotationDeg,
    })

    sheet.svg.setAttribute('viewBox', `${bounds.x} ${bounds.y} ${bounds.width} ${bounds.height}`)
    sheet.svg.setAttribute('width', `${layout.drawing.width}mm`)
    sheet.svg.setAttribute('height', `${layout.drawing.height}mm`)

    const [{ jsPDF }, { svg2pdf }] = await Promise.all([import('jspdf'), import('svg2pdf.js')])

    const doc = new jsPDF({
      unit: 'mm',
      format: [layout.page.width, layout.page.height],
      orientation: request.orientation,
      compress: true,
    })

    await svg2pdf(sheet.svg, doc, {
      x: layout.drawing.x,
      y: layout.drawing.y,
      width: layout.drawing.width,
      height: layout.drawing.height,
    })

    drawSheetFurniture(doc, layout, request)

    return {
      blob: doc.output('blob'),
      fileName: sheetFileName(request),
      layout,
    }
  } finally {
    sheet.svg.remove()
  }
}

interface SheetSvg {
  svg: SVGSVGElement
  content: SVGGElement
  /** The surface the plan is drawn on, which decides whether ink is flipped. */
  invert: boolean
  /**
   * Metres per screen pixel in the plan as it is drawn right now, read
   * off the live viewBox. Line weights and text are sized in screen
   * pixels at the current zoom, so this is what converts them to paper.
   */
  unitsPerPixel: number
  /** The floor plan view rotation, which upright labels have to undo. */
  rotationDeg: number
}

/**
 * Copy the drawn layers into a detached SVG, mounted off-screen because
 * `getBBox` only answers for something that has been laid out.
 */
function buildSheetSvg(): SheetSvg | null {
  if (typeof document === 'undefined') return null

  const surface = document.querySelector<SVGSVGElement>(SURFACE_SELECTOR)
  const scene = surface?.querySelector<SVGGElement>(SCENE_SELECTOR)
  if (!surface || !scene) return null

  const svg = document.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('xmlns', SVG_NS)
  svg.style.position = 'fixed'
  svg.style.left = '-10000px'
  svg.style.top = '0'
  svg.style.width = '1000px'
  svg.style.height = '1000px'
  svg.style.pointerEvents = 'none'
  svg.setAttribute('aria-hidden', 'true')

  // Two groups, not one: the plan is drawn rotated (the floor plan view
  // rotation, 90 degrees today), and `getBBox` reports a group's contents
  // *before* that group's own transform. Measuring the outer group, with
  // the rotation on the inner one, gives the extent the sheet actually
  // has to hold — otherwise the page is sized for a plan lying the other
  // way round and the viewBox clips whatever now sticks out.
  const content = document.createElementNS(SVG_NS, 'g')
  const rotated = document.createElementNS(SVG_NS, 'g')
  const transform = scene.getAttribute('transform')
  if (transform) rotated.setAttribute('transform', transform)

  for (const selector of [SITE_SELECTOR, REGISTRY_SELECTOR]) {
    const source = scene.querySelector(selector)
    if (source) rotated.append(source.cloneNode(true))
  }

  content.append(rotated)
  svg.append(content)
  document.body.append(svg)

  return {
    svg,
    content,
    invert: shouldInvertForPrint(surfaceFill(surface)),
    unitsPerPixel: surfaceUnitsPerPixel(surface),
    rotationDeg: rotationOf(transform),
  }
}

/** The angle out of a `rotate(90)` / `rotate(90 1 2)` transform. */
function rotationOf(transform: string | null): number {
  const match = transform ? /rotate\(\s*(-?[\d.]+)/.exec(transform) : null
  const angle = match ? Number(match[1]) : 0
  return Number.isFinite(angle) ? angle : 0
}

/** Metres of plan per CSS pixel of screen, from the live viewBox. */
function surfaceUnitsPerPixel(surface: SVGSVGElement): number {
  const viewBoxWidth = Number(surface.getAttribute('viewBox')?.split(/[\s,]+/)[2] ?? Number.NaN)
  const width = surface.getBoundingClientRect().width
  if (!(viewBoxWidth > 0) || !(width > 0)) return 0
  return viewBoxWidth / width
}

/** The background the plan is drawn on, as a colour we can measure. */
function surfaceFill(surface: SVGSVGElement): string {
  const background = surface.querySelector('rect')
  const fill = background?.getAttribute('fill')
  if (fill) return fill
  return window.getComputedStyle(surface).backgroundColor || '#ffffff'
}

interface ContentBounds {
  x: number
  y: number
  width: number
  height: number
}

function measureContent(sheet: SheetSvg): ContentBounds | null {
  let box: DOMRect
  try {
    box = sheet.content.getBBox()
  } catch {
    return null
  }

  if (!(box.width > 0 && box.height > 0)) return null

  return {
    x: box.x - CONTENT_BLEED_M,
    y: box.y - CONTENT_BLEED_M,
    width: box.width + CONTENT_BLEED_M * 2,
    height: box.height + CONTENT_BLEED_M * 2,
  }
}

interface PrintPrep {
  unitsPerPixel: number
  metresPerMm: number
  mono: boolean
  rotationDeg: number
}

function prepareForPrint(sheet: SheetSvg, prep: PrintPrep): void {
  const elements = sheet.content.querySelectorAll<SVGElement>('*')
  for (const element of elements) {
    if (dropFromSheet(element)) {
      element.remove()
      continue
    }
    resizeForPaper(element, prep)
    reinkForPaper(element, { invert: sheet.invert, mono: prep.mono })
  }
}

/**
 * Pointer targets are drawn transparent and carry no ink; they would
 * reach the PDF as invisible strokes and nothing else.
 */
function dropFromSheet(element: SVGElement): boolean {
  const stroke = element.getAttribute('stroke')
  const fill = element.getAttribute('fill')
  const strokeIsHit = stroke === 'transparent' || element.getAttribute('stroke-opacity') === '0'
  const hasNoFill = !fill || fill === 'none' || fill === 'transparent'
  return strokeIsHit && hasNoFill
}

function resizeForPaper(element: SVGElement, prep: PrintPrep): void {
  // Line weights: `non-scaling-stroke` means the number is screen pixels,
  // which says nothing about paper. Convert to a printed weight, then
  // into metres so it survives the metres-to-millimetres placement.
  if (element.getAttribute('vector-effect') === 'non-scaling-stroke') {
    const screenPx = Number(element.getAttribute('stroke-width') ?? '1')
    element.setAttribute('stroke-width', String(printLineWidthMm(screenPx) * prep.metresPerMm))
    element.removeAttribute('vector-effect')
  }

  if (element.tagName.toLowerCase() !== 'text') return

  const fontSize = Number(element.getAttribute('font-size') ?? '0')
  if (!(fontSize > 0) || !(prep.unitsPerPixel > 0)) return

  const screenPx = fontSize / prep.unitsPerPixel
  element.setAttribute('font-size', String(printTextHeightMm(screenPx) * prep.metresPerMm))

  // On screen a label is drawn with a halo so it stays legible over the
  // plan under it. On paper it sits on white, so the halo buys nothing —
  // and PDF has no `paint-order`, so a halo would be painted over the
  // letters instead of behind them, leaving the label blank.
  element.removeAttribute('stroke')
  element.removeAttribute('stroke-width')
  element.removeAttribute('paint-order')

  // The plan is drawn rotated, which carries the labels round with it. A
  // label that defines no rotation of its own is meant to read upright,
  // so undo the view's rotation about its own anchor. One that does carry
  // a transform — a dimension running along its line — keeps it.
  if (prep.rotationDeg !== 0 && !element.getAttribute('transform')) {
    const x = Number(element.getAttribute('x') ?? '0')
    const y = Number(element.getAttribute('y') ?? '0')
    element.setAttribute('transform', `rotate(${-prep.rotationDeg} ${x} ${y})`)
  }

  // jsPDF ships the standard PDF fonts; naming one keeps the sheet's text
  // measurable instead of falling back per viewer.
  element.setAttribute('font-family', 'helvetica')
}

function reinkForPaper(element: SVGElement, options: { invert: boolean; mono: boolean }): void {
  for (const role of ['stroke', 'fill'] as const) {
    const attribute = element.getAttribute(role)
    if (attribute) {
      element.setAttribute(role, printInk(attribute, { ...options, role }))
    }

    const inline = element.style.getPropertyValue(role)
    if (inline) {
      element.style.setProperty(role, printInk(inline, { ...options, role }))
    }
  }
}

type PdfDoc = {
  setDrawColor: (r: number, g: number, b: number) => void
  setFillColor: (r: number, g: number, b: number) => void
  setTextColor: (r: number, g: number, b: number) => void
  setLineWidth: (width: number) => void
  setFont: (family: string, style?: string) => void
  setFontSize: (size: number) => void
  rect: (x: number, y: number, w: number, h: number, style?: string) => void
  line: (x1: number, y1: number, x2: number, y2: number) => void
  text: (text: string, x: number, y: number) => void
}

const LABEL_MM = 2.1
const VALUE_MM = 3.2
const FRAME_WIDTH_MM = 0.5

/** The border and the title block: everything on the sheet that is not the drawing. */
function drawSheetFurniture(doc: PdfDoc, layout: SheetLayout, request: FloorplanPdfRequest): void {
  const { titleBlock, drawingArea } = layout

  doc.setDrawColor(0, 0, 0)
  doc.setLineWidth(FRAME_WIDTH_MM)
  doc.rect(
    drawingArea.x,
    drawingArea.y,
    drawingArea.width,
    titleBlock.y + titleBlock.height - drawingArea.y,
  )

  doc.setLineWidth(FRAME_WIDTH_MM * 0.6)
  doc.line(titleBlock.x, titleBlock.y, titleBlock.x + titleBlock.width, titleBlock.y)

  const columns = [
    { label: 'Project', value: request.fields.project },
    { label: 'Client', value: request.fields.client },
    { label: 'Drawn by', value: request.fields.designer },
    { label: 'Date', value: formatSheetDate(request.fields.date) },
  ]

  const right = [
    { label: 'Scale', value: formatSheetScale(layout.scaleDenominator) },
    { label: 'Sheet', value: request.fields.sheet },
    { label: 'Size', value: `${request.paper} ${request.orientation}` },
  ]

  const leftWidth = titleBlock.width * 0.62
  const columnWidth = leftWidth / columns.length
  const rightWidth = (titleBlock.width - leftWidth) / right.length

  columns.forEach((column, index) => {
    const x = titleBlock.x + columnWidth * index
    if (index > 0) {
      doc.setLineWidth(FRAME_WIDTH_MM * 0.3)
      doc.line(x, titleBlock.y, x, titleBlock.y + titleBlock.height)
    }
    drawField(doc, column.label, column.value, x + 3, titleBlock.y)
  })

  right.forEach((column, index) => {
    const x = titleBlock.x + leftWidth + rightWidth * index
    doc.setLineWidth(FRAME_WIDTH_MM * 0.3)
    doc.line(x, titleBlock.y, x, titleBlock.y + titleBlock.height)
    drawField(doc, column.label, column.value, x + 3, titleBlock.y)
  })

  // The level the sheet shows, and who drew it, along the foot.
  doc.setFontSize(mmToPt(LABEL_MM))
  doc.setTextColor(110, 110, 110)
  doc.setFont('helvetica', 'normal')
  doc.text(request.fields.level, titleBlock.x + 3, titleBlock.y + titleBlock.height - 3)
  doc.text('Beeaver', titleBlock.x + titleBlock.width - 14, titleBlock.y + titleBlock.height - 3)
}

function drawField(doc: PdfDoc, label: string, value: string, x: number, blockTop: number): void {
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(mmToPt(LABEL_MM))
  doc.setTextColor(120, 120, 120)
  doc.text(label.toUpperCase(), x, blockTop + 5)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(mmToPt(VALUE_MM))
  doc.setTextColor(0, 0, 0)
  doc.text(value || '—', x, blockTop + 10.5)
}

function mmToPt(mm: number): number {
  return (mm * 72) / 25.4
}

function sheetFileName(request: FloorplanPdfRequest): string {
  const stem = `${request.fields.project || 'floor-plan'} ${request.fields.level}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `${stem || 'floor-plan'}.pdf`
}
