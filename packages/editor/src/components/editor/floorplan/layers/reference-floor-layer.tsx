'use client'

import { memo } from 'react'
import { clamp } from '../geometry'
import type { ReferenceFloorData } from '../types'

export const FloorplanReferenceFloorLayer = memo(function FloorplanReferenceFloorLayer({
  data,
  opacity,
}: {
  data: ReferenceFloorData | null
  opacity: number
}) {
  if (!data) {
    return null
  }

  const clampedOpacity = clamp(opacity, 0.1, 0.8)

  return (
    <g opacity={clampedOpacity} pointerEvents="none">
      {data.slabPolygons.map(({ path, slab }) => (
        <path
          d={path}
          fill="rgba(100, 116, 139, 0.14)"
          fillRule="evenodd"
          key={slab.id}
          stroke="rgba(100, 116, 139, 0.45)"
          strokeWidth={1.2}
          vectorEffect="non-scaling-stroke"
        />
      ))}

      {data.ceilingPolygons.map(({ ceiling, path }) => (
        <path
          d={path}
          fill="rgba(245, 158, 11, 0.06)"
          fillRule="evenodd"
          key={ceiling.id}
          stroke="rgba(245, 158, 11, 0.28)"
          strokeDasharray="6 4"
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
        />
      ))}

      {data.wallPolygons.map(({ polygon, points, wall }) =>
        polygon.length >= 3 ? (
          <polygon
            fill="rgba(100, 116, 139, 0.18)"
            key={wall.id}
            points={points}
            stroke="rgba(71, 85, 105, 0.7)"
            strokeWidth={1.25}
            vectorEffect="non-scaling-stroke"
          />
        ) : null,
      )}

      {data.fenceEntries.map(({ fence, path }) => (
        <path
          d={path}
          fill="none"
          key={fence.id}
          stroke="rgba(71, 85, 105, 0.65)"
          strokeDasharray="5 4"
          strokeLinecap="round"
          strokeWidth={1.5}
          vectorEffect="non-scaling-stroke"
        />
      ))}

      {data.columnEntries.map(({ column, points }) => (
        <polygon
          fill="rgba(124, 58, 237, 0.12)"
          key={column.id}
          points={points}
          stroke="rgba(88, 28, 135, 0.55)"
          strokeWidth={1.1}
          vectorEffect="non-scaling-stroke"
        />
      ))}

      {data.openingPolygons.map(({ opening, points }) => (
        <polygon
          fill="rgba(255, 255, 255, 0.72)"
          key={opening.id}
          points={points}
          stroke="rgba(51, 65, 85, 0.72)"
          strokeWidth={1.1}
          vectorEffect="non-scaling-stroke"
        />
      ))}

      {data.itemEntries.map(({ item, points }) => (
        <polygon
          fill="rgba(71, 85, 105, 0.12)"
          key={item.id}
          points={points}
          stroke="rgba(71, 85, 105, 0.5)"
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </g>
  )
})
