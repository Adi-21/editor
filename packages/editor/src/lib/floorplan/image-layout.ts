/**
 * Image sizes for sending a plan (P1-J02).
 *
 * Pure pixel maths, no DOM. The sizes are the ones the places people
 * actually send a plan to will accept without re-cutting it: WhatsApp
 * re-compresses anything over about 1600px, and Instagram publishes at
 * 1080 wide whatever you give it, in three shapes.
 */

export type ImageFormat = 'png' | 'jpeg'

/**
 * `canvas` fills a fixed frame — Instagram crops anything else. On
 * `longest-edge` the plan keeps its own shape and only its long side is
 * capped, which is what a chat wants: no bands of empty paper.
 */
export type ImageFitMode = 'canvas' | 'longest-edge'

export type ImagePresetId =
  | 'whatsapp'
  | 'instagram-post'
  | 'instagram-square'
  | 'instagram-story'
  | 'hi-res'

export interface ImagePreset {
  id: ImagePresetId
  label: string
  note: string
  fit: ImageFitMode
  /** The frame, or for `longest-edge` the cap on the long side. */
  width: number
  height: number
  format: ImageFormat
}

export const IMAGE_PRESETS: readonly ImagePreset[] = [
  {
    id: 'whatsapp',
    label: 'WhatsApp',
    note: "Keeps the plan's shape, under WhatsApp's own limit",
    fit: 'longest-edge',
    width: 1600,
    height: 1600,
    format: 'jpeg',
  },
  {
    id: 'instagram-post',
    label: 'Instagram post',
    note: '4:5 — the tallest a feed post may be',
    fit: 'canvas',
    width: 1080,
    height: 1350,
    format: 'jpeg',
  },
  {
    id: 'instagram-square',
    label: 'Instagram square',
    note: '1:1 — safe in any grid',
    fit: 'canvas',
    width: 1080,
    height: 1080,
    format: 'jpeg',
  },
  {
    id: 'instagram-story',
    label: 'Story',
    note: '9:16 — full screen on a phone',
    fit: 'canvas',
    width: 1080,
    height: 1920,
    format: 'jpeg',
  },
  {
    id: 'hi-res',
    label: 'Hi-res PNG',
    note: 'For slides, printing, or sending on untouched',
    fit: 'longest-edge',
    width: 3000,
    height: 3000,
    format: 'png',
  },
] as const

/** Paper showing round the drawing, as a share of the shorter side. */
export const IMAGE_MARGIN_RATIO = 0.06

export const JPEG_QUALITY = 0.92

export interface ImageSize {
  width: number
  height: number
}

export interface ImageLayout {
  canvas: ImageSize
  /** Where the plan is drawn, in pixels from the canvas's top left. */
  drawing: { x: number; y: number; width: number; height: number }
  /** Metres of building in one pixel — what the plan's sizes scale by. */
  metresPerPixel: number
  caption: { x: number; baseline: number; fontPx: number } | null
}

export interface ImageLayoutInput {
  /** Bounds of everything being drawn, in metres. */
  content: ImageSize
  preset: ImagePreset
  /** Write the project and level under the plan. */
  caption: boolean
}

const MIN_CONTENT_M = 0.5

export function imageCaptionFontPx(longEdge: number): number {
  return Math.round(Math.min(46, Math.max(16, longEdge * 0.022)))
}

export function resolveImageLayout(input: ImageLayoutInput): ImageLayout {
  const { preset } = input
  const content = {
    width: Math.max(input.content.width, MIN_CONTENT_M),
    height: Math.max(input.content.height, MIN_CONTENT_M),
  }

  const longEdge = Math.max(preset.width, preset.height)
  const fontPx = imageCaptionFontPx(longEdge)
  const captionBand = input.caption ? Math.round(fontPx * 1.8) : 0

  if (preset.fit === 'canvas') {
    const canvas = { width: preset.width, height: preset.height }
    const margin = Math.round(Math.min(canvas.width, canvas.height) * IMAGE_MARGIN_RATIO)
    const availableWidth = canvas.width - margin * 2
    const availableHeight = canvas.height - margin * 2 - captionBand
    const scale = Math.min(availableWidth / content.width, availableHeight / content.height)
    const width = content.width * scale
    const height = content.height * scale

    return {
      canvas,
      drawing: {
        x: (canvas.width - width) / 2,
        y: margin + (availableHeight - height) / 2,
        width,
        height,
      },
      metresPerPixel: 1 / scale,
      caption: input.caption ? { x: margin, baseline: canvas.height - margin, fontPx } : null,
    }
  }

  // longest-edge: the frame is cut to the plan rather than the other way.
  const margin = Math.round(longEdge * IMAGE_MARGIN_RATIO)
  const scale = (longEdge - margin * 2) / Math.max(content.width, content.height)
  const width = content.width * scale
  const height = content.height * scale
  const canvas = {
    width: Math.round(width + margin * 2),
    height: Math.round(height + margin * 2 + captionBand),
  }

  return {
    canvas,
    drawing: { x: margin, y: margin, width, height },
    metresPerPixel: 1 / scale,
    caption: input.caption ? { x: margin, baseline: canvas.height - margin, fontPx } : null,
  }
}

/**
 * A screen line weight in output pixels. A hairline that is 1px on screen
 * would be 1px on a 3000px image too — invisible — so weights scale with
 * the image, and are clamped so a plan never turns into a blot.
 */
export function imageLineWidthPx(screenPx: number, longEdge: number): number {
  if (!Number.isFinite(screenPx) || screenPx <= 0) return 1.2
  return Math.min(8, Math.max(1.2, screenPx * (longEdge / 1200)))
}

/** The same for text, with a floor set by what is readable on a phone. */
export function imageTextHeightPx(screenPx: number, longEdge: number): number {
  if (!Number.isFinite(screenPx) || screenPx <= 0) return 16
  return Math.min(64, Math.max(14, screenPx * (longEdge / 1200)))
}

export function imageFileName(project: string, level: string, preset: ImagePreset): string {
  const stem = `${project || 'floor-plan'} ${level} ${preset.id}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `${stem || 'floor-plan'}.${preset.format === 'jpeg' ? 'jpg' : 'png'}`
}

export function findImagePreset(id: ImagePresetId): ImagePreset {
  const preset = IMAGE_PRESETS.find((candidate) => candidate.id === id)
  if (!preset) throw new Error(`Unknown image preset: ${id}`)
  return preset
}
