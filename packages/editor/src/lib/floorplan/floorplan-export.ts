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
 * Taking the copy and re-sizing what was sized for a screen is shared
 * with the image export and lives in `sheet-source.ts`. What is left here
 * is the paper: the page, the scale, the border and the title block.
 */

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
import { buildSheetSvg, measureContent, prepareForOutput } from './sheet-source'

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

    prepareForOutput(sheet, {
      metresPerOutputUnit: metresPerMm(layout.scaleDenominator),
      mono: request.colourMode === 'mono',
      lineWidth: printLineWidthMm,
      textHeight: printTextHeightMm,
      // jsPDF ships the standard PDF fonts; naming one keeps the sheet's
      // text measurable instead of falling back per viewer.
      fontFamily: 'helvetica',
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
