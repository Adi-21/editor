/**
 * A copy of the plan, prepared for output (P1-J01, P1-J02).
 *
 * Both outputs — the PDF sheet and the social image — are the same plan
 * with the same two problems to solve, so they share this: take the drawn
 * layers out of the live 2D SVG, measure what is there, and re-size the
 * things that were sized for a screen rather than for the output.
 *
 * The plan's user units are metres, so placing it is one multiplication.
 * What cannot survive that multiplication unaltered is anything sized in
 * screen pixels at the current zoom: line weights carrying
 * `vector-effect="non-scaling-stroke"`, and text. The caller says how big
 * those should be in its own output units — millimetres for paper, pixels
 * for an image — and how many metres one of those units is worth.
 */

import { printInk, shouldInvertForPrint } from './print-ink'

const SVG_NS = 'http://www.w3.org/2000/svg'

const SURFACE_SELECTOR = '[data-floorplan-surface]'
const SCENE_SELECTOR = '[data-floorplan-scene]'
const SITE_SELECTOR = '[data-floorplan-site]'
const REGISTRY_SELECTOR = '.floorplan-registry-layer'

/** A little air around the drawing so nothing touches the frame. */
export const CONTENT_BLEED_M = 0.25

export interface SheetSvg {
  svg: SVGSVGElement
  content: SVGGElement
  /** The surface the plan is drawn on, which decides whether ink is flipped. */
  invert: boolean
  /**
   * Metres per screen pixel in the plan as it is drawn right now, read
   * off the live viewBox. Line weights and text are sized in screen
   * pixels at the current zoom, so this is what converts them.
   */
  unitsPerPixel: number
  /** The floor plan view rotation, which upright labels have to undo. */
  rotationDeg: number
}

export interface ContentBounds {
  x: number
  y: number
  width: number
  height: number
}

/**
 * Copy the drawn layers into a detached SVG, mounted off-screen because
 * `getBBox` only answers for something that has been laid out. Returns
 * `null` when the 2D plan is not on screen to copy.
 */
export function buildSheetSvg(): SheetSvg | null {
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
  // the rotation on the inner one, gives the extent the output actually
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

/** The extent of everything drawn, in metres, with its bleed. */
export function measureContent(sheet: SheetSvg): ContentBounds | null {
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

export interface OutputPrep {
  /** Metres of plan in one of the output's own units (a mm, a pixel). */
  metresPerOutputUnit: number
  /** Black and white: every stroke black, pale fills dropped to paper. */
  mono: boolean
  /** A screen line weight, in output units. */
  lineWidth: (screenPx: number) => number
  /** A screen text height, in output units. */
  textHeight: (screenPx: number) => number
  /**
   * The font to name on text. PDF wants one of its standard fonts; an
   * image is rasterised by the browser and can have the real stack.
   */
  fontFamily: string
}

export function prepareForOutput(sheet: SheetSvg, prep: OutputPrep): void {
  for (const element of sheet.content.querySelectorAll<SVGElement>('*')) {
    if (isPointerTarget(element)) {
      element.remove()
      continue
    }
    resizeForOutput(element, sheet, prep)
    reink(element, { invert: sheet.invert, mono: prep.mono })
  }
}

/**
 * Pointer targets are drawn transparent and carry no ink; they would
 * reach the output as invisible strokes and nothing else.
 */
function isPointerTarget(element: SVGElement): boolean {
  const stroke = element.getAttribute('stroke')
  const fill = element.getAttribute('fill')
  const strokeIsHit = stroke === 'transparent' || element.getAttribute('stroke-opacity') === '0'
  const hasNoFill = !fill || fill === 'none' || fill === 'transparent'
  return strokeIsHit && hasNoFill
}

function resizeForOutput(element: SVGElement, sheet: SheetSvg, prep: OutputPrep): void {
  // Line weights: `non-scaling-stroke` means the number is screen pixels,
  // which says nothing about the output. Convert to an output weight,
  // then into metres so it survives the placement.
  if (element.getAttribute('vector-effect') === 'non-scaling-stroke') {
    const screenPx = Number(element.getAttribute('stroke-width') ?? '1')
    element.setAttribute(
      'stroke-width',
      String(prep.lineWidth(screenPx) * prep.metresPerOutputUnit),
    )
    element.removeAttribute('vector-effect')
  }

  if (element.tagName.toLowerCase() !== 'text') return

  const fontSize = Number(element.getAttribute('font-size') ?? '0')
  if (!(fontSize > 0) || !(sheet.unitsPerPixel > 0)) return

  const screenPx = fontSize / sheet.unitsPerPixel
  element.setAttribute('font-size', String(prep.textHeight(screenPx) * prep.metresPerOutputUnit))

  // On screen a label is drawn with a halo so it stays legible over the
  // plan under it. In an output it sits on white, so the halo buys
  // nothing — and PDF has no `paint-order`, so a halo would be painted
  // over the letters instead of behind them, leaving the label blank.
  element.removeAttribute('stroke')
  element.removeAttribute('stroke-width')
  element.removeAttribute('paint-order')

  // The plan is drawn rotated, which carries the labels round with it. A
  // label that defines no rotation of its own is meant to read upright,
  // so undo the view's rotation about its own anchor. One that does carry
  // a transform — a dimension running along its line — keeps it.
  if (sheet.rotationDeg !== 0 && !element.getAttribute('transform')) {
    const x = Number(element.getAttribute('x') ?? '0')
    const y = Number(element.getAttribute('y') ?? '0')
    element.setAttribute('transform', `rotate(${-sheet.rotationDeg} ${x} ${y})`)
  }

  element.setAttribute('font-family', prep.fontFamily)
}

function reink(element: SVGElement, options: { invert: boolean; mono: boolean }): void {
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
