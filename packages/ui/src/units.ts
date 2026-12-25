// Metres everywhere (theme): lengths "4.60 m", areas "18.4 m²", gaps under a metre in cm.

export function formatLength(metres: number): string {
  return `${metres.toFixed(2)} m`
}

/** One decimal, dropped when it's zero: "18.4 m²", "108 m²" (the theme's sample flat). */
export function formatArea(squareMetres: number): string {
  return `${Number(squareMetres.toFixed(1))} m²`
}

/** "53 cm" under a metre, "1.20 m" from there. */
export function formatGap(metres: number): string {
  return Math.abs(metres) < 1 ? `${Math.round(metres * 100)} cm` : formatLength(metres)
}
