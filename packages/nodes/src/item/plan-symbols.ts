import type { FloorplanGeometry, FloorplanStyle, PlanSymbol } from '@pascal-app/core'

/**
 * Line-style plan symbols (P1-G01), drawn from the item's true width × depth so they are
 * always to scale. Local frame: origin at the footprint centre, x across the width, y across
 * the depth with the back at -y and the front at +y. The caller draws the outline and places
 * the result with a group transform.
 */
export function planSymbolDetails(
  symbol: PlanSymbol,
  width: number,
  depth: number,
  style: FloorplanStyle,
): FloorplanGeometry[] {
  const hw = width / 2
  const hd = depth / 2
  const back = -hd
  const front = hd
  const short = Math.min(width, depth)

  const rect = (x: number, y: number, w: number, h: number, r = 0): FloorplanGeometry => ({
    kind: 'rect',
    x,
    y,
    width: w,
    height: h,
    rx: r,
    ry: r,
    fill: 'none',
    ...style,
  })
  const line = (x1: number, y1: number, x2: number, y2: number): FloorplanGeometry => ({
    kind: 'line',
    x1,
    y1,
    x2,
    y2,
    ...style,
  })
  const circle = (cx: number, cy: number, r: number): FloorplanGeometry => ({
    kind: 'circle',
    cx,
    cy,
    r,
    fill: 'none',
    ...style,
  })
  const ellipse = (cx: number, cy: number, rx: number, ry: number): FloorplanGeometry => ({
    kind: 'path',
    d: `M ${cx - rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx - rx} ${cy} Z`,
    fill: 'none',
    ...style,
  })

  switch (symbol) {
    case 'bed-single':
    case 'bed-double': {
      const pillows = symbol === 'bed-double' ? 2 : 1
      const gap = width * 0.06
      const pillowW = (width - gap * (pillows + 1)) / pillows
      const pillowD = Math.min(depth * 0.14, 0.35)
      const sheetY = back + gap + pillowD + depth * 0.08
      const fold = Math.min(width * 0.3, front - sheetY)
      return [
        ...Array.from({ length: pillows }, (_, i) =>
          rect(-hw + gap + i * (pillowW + gap), back + gap, pillowW, pillowD, pillowD * 0.3),
        ),
        // Turned-down sheet: a fold line with its corner folded back
        line(-hw, sheetY, hw, sheetY),
        line(-hw, sheetY + fold, -hw + fold, sheetY),
      ]
    }
    case 'sofa':
    case 'armchair': {
      const backD = depth * 0.25
      const armW = Math.min(width * 0.15, 0.25)
      const seats = symbol === 'sofa' ? Math.max(2, Math.round((width - 2 * armW) / 0.6)) : 1
      const seatW = (width - 2 * armW) / seats
      return [
        line(-hw, back + backD, hw, back + backD),
        line(-hw + armW, back + backD, -hw + armW, front),
        line(hw - armW, back + backD, hw - armW, front),
        ...Array.from({ length: seats - 1 }, (_, i) => {
          const x = -hw + armW + (i + 1) * seatW
          return line(x, back + backD, x, front)
        }),
      ]
    }
    case 'chair':
      return [line(-hw, back + depth * 0.18, hw, back + depth * 0.18)]
    case 'table':
      return []
    case 'wardrobe': {
      // Hanging rail along the middle, with hangers across it
      const hangers = Math.max(2, Math.floor(width / 0.25))
      const step = width / (hangers + 1)
      return [
        line(-hw, 0, hw, 0),
        ...Array.from({ length: hangers }, (_, i) => {
          const x = -hw + (i + 1) * step
          return line(x - step * 0.3, -hd * 0.6, x + step * 0.3, hd * 0.6)
        }),
      ]
    }
    case 'cabinet':
      return [line(-hw, front - depth * 0.12, hw, front - depth * 0.12)]
    case 'wc': {
      const tankD = depth * 0.25
      const bowlRy = (depth - tankD) * 0.45
      return [
        rect(-hw * 0.85, back, width * 0.85, tankD, short * 0.04),
        ellipse(0, back + tankD + bowlRy + depth * 0.03, hw * 0.75, bowlRy),
      ]
    }
    case 'basin':
      return [
        ellipse(0, depth * 0.08, hw * 0.75, hd * 0.6),
        circle(0, back + depth * 0.12, short * 0.05),
      ]
    case 'bathtub': {
      const inset = short * 0.1
      return [
        rect(-hw + inset, back + inset, width - 2 * inset, depth - 2 * inset, short * 0.2),
        circle(-hw + inset * 2.5, 0, short * 0.04),
      ]
    }
    case 'shower':
      return [line(-hw, back, hw, front), line(hw, back, -hw, front), circle(0, 0, short * 0.05)]
    case 'counter':
      return [line(-hw, back + depth * 0.15, hw, back + depth * 0.15)]
    case 'hob': {
      const r = short * 0.16
      return [-1, 1].flatMap((sx) =>
        [-1, 1].map((sy) => circle((sx * width) / 4, (sy * depth) / 4, r)),
      )
    }
    case 'fridge':
      return [
        line(-hw, front - depth * 0.1, hw, front - depth * 0.1),
        line(-hw, back, hw, front - depth * 0.1),
      ]
    case 'washer':
      return [
        circle(0, depth * 0.05, short * 0.32),
        line(-hw, back + depth * 0.15, hw, back + depth * 0.15),
      ]
  }
}
