import type { SVGProps } from 'react'

// 32-unit grid, 1.75 stroke, square ends, mitred corners (wiki/brand/metasiti-theme.md).
const PATHS = {
  select: 'M9 6v19l5.5-5.5L18 27l3-1.5-3.5-7.5H25z',
  wall: 'M5 11h22v10H5zM5 16h22M12 11v5M20 16v5',
  door: 'M8 27V5h11v22M19 27h5M8 27H5M15 16h1.5',
  window: 'M6 6h20v20H6zM16 6v20M6 16h20',
  measure: 'M4 20 20 4l8 8-16 16zM9 15l2 2M12 12l3 3M15 9l2 2M18 6l3 3',
  plan: 'M5 5h22v22H5zM5 17h9M18 17h9M18 5v7M18 17v10',
  cube: 'M16 4 27 10v12l-11 6-11-6V10zM5 10l11 6 11-6M16 16v12',
  walk: 'M16 9a2 2 0 1 0 0-4M13 27l3-8 3 3v5M12 14l4-3 4 4 3 1M16 11v8',
  share: 'M16 4v16M10 10l6-6 6 6M6 18v10h20V18',
  upload: 'M16 22V6M10 12l6-6 6 6M5 26h22',
  search: 'M14 5a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM21 21l6 6',
  close: 'M8 8l16 16M24 8 8 24',
  check: 'M6 17l7 7L26 9',
  warning: 'M16 4 29 27H3zM16 12v8M16 23v1.5',
  history: 'M5 16a11 11 0 1 0 3.2-7.8M5 5v6h6M16 10v7l4.5 2.5',
  plus: 'M16 6v20M6 16h20',
} as const

export type IconName = keyof typeof PATHS

export function Icon({
  name,
  size = 24,
  ...props
}: { name: IconName; size?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height={size}
      stroke="currentColor"
      strokeLinecap="square"
      strokeLinejoin="miter"
      strokeWidth={1.75}
      viewBox="0 0 32 32"
      width={size}
      {...props}
    >
      <path d={PATHS[name]} />
    </svg>
  )
}
