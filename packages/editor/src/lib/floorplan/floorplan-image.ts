/**
 * Floor plan PNG/JPG export (P1-J02).
 *
 * The same copy of the plan the PDF is made from, rasterised instead of
 * written as vectors: `sheet-source.ts` takes the drawn layers out of the
 * live SVG and re-sizes what was sized for a screen, this file decides how
 * big a pixel is and paints the result.
 *
 * The browser does the rasterising. A self-contained SVG loaded into an
 * `<img>` renders at whatever size we ask for, so the plan is drawn once
 * at the output's own resolution rather than scaled up from screen pixels
 * — which is why a hi-res export is sharp and not a blown-up screenshot.
 */

import { FloorplanExportError } from './floorplan-export'
import {
  IMAGE_PRESETS,
  type ImageLayout,
  type ImagePreset,
  imageFileName,
  imageLineWidthPx,
  imageTextHeightPx,
  JPEG_QUALITY,
  resolveImageLayout,
} from './image-layout'
import { buildSheetSvg, measureContent, prepareForOutput } from './sheet-source'

/** Paper. The re-inking in `print-ink.ts` assumes the plan lands on white. */
const PAPER = '#ffffff'

const CAPTION_INK = '#5b5b5b'

/**
 * A real font stack, not a PDF standard font. An SVG rendered inside an
 * `<img>` is sandboxed and cannot fetch a web font, so this has to be
 * families the machine already has, or the caption falls back to Times.
 */
const IMAGE_FONT =
  "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"

export interface FloorplanImageFields {
  project: string
  level: string
}

export interface FloorplanImageRequest {
  preset: ImagePreset
  /** Write the project and level along the foot of the image. */
  caption: boolean
  fields: FloorplanImageFields
}

export interface FloorplanImageResult {
  blob: Blob
  fileName: string
  layout: ImageLayout
}

export { IMAGE_PRESETS }

export async function exportFloorplanImage(
  request: FloorplanImageRequest,
): Promise<FloorplanImageResult> {
  const sheet = buildSheetSvg()
  if (!sheet) {
    throw new FloorplanExportError('Open the 2D plan first — that is what the image is drawn from.')
  }

  try {
    const bounds = measureContent(sheet)
    if (!bounds) {
      throw new FloorplanExportError('There is nothing on this level to export yet.')
    }

    const { preset } = request
    const layout = resolveImageLayout({
      content: { width: bounds.width, height: bounds.height },
      preset,
      caption: request.caption,
    })

    const longEdge = Math.max(preset.width, preset.height)
    prepareForOutput(sheet, {
      metresPerOutputUnit: layout.metresPerPixel,
      // An image is not a drawing issued for construction, so it keeps the
      // plan's colour; only the PDF offers a black-and-white sheet.
      mono: false,
      lineWidth: (screenPx) => imageLineWidthPx(screenPx, longEdge),
      textHeight: (screenPx) => imageTextHeightPx(screenPx, longEdge),
      fontFamily: IMAGE_FONT,
    })

    // The off-screen styles that let `getBBox` work would otherwise be
    // serialised with it, and the inline width would beat the attribute.
    sheet.svg.removeAttribute('style')
    sheet.svg.setAttribute('viewBox', `${bounds.x} ${bounds.y} ${bounds.width} ${bounds.height}`)
    sheet.svg.setAttribute('width', String(Math.round(layout.drawing.width)))
    sheet.svg.setAttribute('height', String(Math.round(layout.drawing.height)))

    const drawing = await rasterise(sheet.svg)

    const canvas = document.createElement('canvas')
    canvas.width = layout.canvas.width
    canvas.height = layout.canvas.height

    const ctx = canvas.getContext('2d')
    if (!ctx) {
      throw new FloorplanExportError('This browser would not give us a canvas to draw on.')
    }

    ctx.fillStyle = PAPER
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(
      drawing,
      layout.drawing.x,
      layout.drawing.y,
      layout.drawing.width,
      layout.drawing.height,
    )

    if (layout.caption) {
      drawCaption(ctx, layout.caption, request.fields)
    }

    return {
      blob: await toBlob(canvas, preset),
      fileName: imageFileName(request.fields.project, request.fields.level, preset),
      layout,
    }
  } finally {
    sheet.svg.remove()
  }
}

function drawCaption(
  ctx: CanvasRenderingContext2D,
  caption: NonNullable<ImageLayout['caption']>,
  fields: FloorplanImageFields,
): void {
  const parts = [fields.project.trim(), fields.level.trim()].filter(Boolean)
  if (parts.length === 0) return

  ctx.fillStyle = CAPTION_INK
  ctx.font = `${caption.fontPx}px ${IMAGE_FONT}`
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(parts.join('  ·  '), caption.x, caption.baseline)
}

/**
 * Serialise the sheet and let the browser draw it. An object URL rather
 * than a data URL: a large plan serialises to more than some browsers
 * accept in a URL, and this avoids the percent-encoding entirely.
 */
async function rasterise(svg: SVGSVGElement): Promise<HTMLImageElement> {
  const markup = new XMLSerializer().serializeToString(svg)
  const url = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml;charset=utf-8' }))

  try {
    const image = new Image()
    image.decoding = 'sync'
    image.src = url
    await image.decode()
    return image
  } catch (cause) {
    throw new FloorplanExportError(
      'The plan could not be turned into an image. Try the PDF export instead.',
      { cause },
    )
  } finally {
    URL.revokeObjectURL(url)
  }
}

function toBlob(canvas: HTMLCanvasElement, preset: ImagePreset): Promise<Blob> {
  const type = preset.format === 'jpeg' ? 'image/jpeg' : 'image/png'
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob)
        else reject(new FloorplanExportError('The image came back empty.'))
      },
      type,
      preset.format === 'jpeg' ? JPEG_QUALITY : undefined,
    )
  })
}
