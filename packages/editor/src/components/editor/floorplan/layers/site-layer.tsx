'use client'

import type { Point2D, SiteNode } from '@pascal-app/core'
import { memo } from 'react'

export const FLOORPLAN_SITE_COLOR = '#10b981'

export type SitePolygonEntry = {
  site: SiteNode
  polygon: Point2D[]
  points: string
}

export const FloorplanSiteLayer = memo(function FloorplanSiteLayer({
  isEditing,
  sitePolygon,
}: {
  isEditing: boolean
  sitePolygon: SitePolygonEntry | null
}) {
  if (!sitePolygon) {
    return null
  }

  return (
    <polygon
      // The PDF export (P1-J01) copies the plan out of the live SVG and
      // needs to pick the property line out of it by hand.
      data-floorplan-site=""
      fill={FLOORPLAN_SITE_COLOR}
      fillOpacity={isEditing ? 0.12 : 0.08}
      pointerEvents="none"
      points={sitePolygon.points}
      stroke={FLOORPLAN_SITE_COLOR}
      strokeDasharray={isEditing ? '0.16 0.1' : undefined}
      strokeLinejoin="round"
      strokeOpacity={isEditing ? 0.92 : 0.72}
      strokeWidth={isEditing ? '0.08' : '0.06'}
      vectorEffect="non-scaling-stroke"
    />
  )
})
