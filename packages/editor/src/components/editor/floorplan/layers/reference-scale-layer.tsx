'use client'

import type { GuideNode, UnitSystem } from '@pascal-app/core'
import { formatLength, lengthFormatFor, lengthUnitFor } from '@pascal-app/core'
import type { GuideUiState } from '../../../../store/use-editor'
import type { WallPlanPoint } from '../../../tools/wall/wall-drafting'
import { toSvgX, toSvgY } from '../geometry'
import type { FloorplanPalette, ReferenceScaleDraft } from '../types'

export function FloorplanReferenceScaleLine({
  end,
  isDraft = false,
  label,
  palette,
  start,
  unitsPerPixel,
}: {
  end: WallPlanPoint
  isDraft?: boolean
  label: string
  palette: FloorplanPalette
  start: WallPlanPoint
  unitsPerPixel: number
}) {
  const x1 = toSvgX(start[0])
  const y1 = toSvgY(start[1])
  const x2 = toSvgX(end[0])
  const y2 = toSvgY(end[1])
  const labelX = (x1 + x2) / 2
  const labelY = (y1 + y2) / 2
  const markerRadius = Math.max(unitsPerPixel * 5, 0.04)
  const labelPaddingX = Math.max(unitsPerPixel * 8, 0.08)
  const labelWidth = Math.max(
    label.length * unitsPerPixel * 7.2 + labelPaddingX * 2,
    unitsPerPixel * 54,
  )

  return (
    <g className={isDraft ? 'reference-scale-draft' : 'reference-scale'} pointerEvents="none">
      <line
        stroke={palette.cursor}
        strokeDasharray="8 6"
        strokeLinecap="round"
        strokeOpacity={isDraft ? 0.95 : 0.9}
        strokeWidth={2.25}
        vectorEffect="non-scaling-stroke"
        x1={x1}
        x2={x2}
        y1={y1}
        y2={y2}
      />
      <circle
        cx={x1}
        cy={y1}
        fill={palette.surface}
        r={markerRadius}
        stroke={palette.cursor}
        strokeWidth={1.75}
        vectorEffect="non-scaling-stroke"
      />
      <circle
        cx={x2}
        cy={y2}
        fill={palette.surface}
        r={markerRadius}
        stroke={palette.cursor}
        strokeWidth={1.75}
        vectorEffect="non-scaling-stroke"
      />
      <g transform={`translate(${labelX} ${labelY - unitsPerPixel * 14})`}>
        <rect
          fill={palette.surface}
          height={unitsPerPixel * 20}
          opacity={0.94}
          rx={unitsPerPixel * 4}
          stroke={palette.cursor}
          strokeOpacity={0.55}
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
          width={labelWidth}
          x={-labelWidth / 2}
          y={-unitsPerPixel * 10}
        />
        <text
          dominantBaseline="middle"
          fill={palette.measurementStroke}
          fontSize={Math.max(unitsPerPixel * 11, 0.08)}
          fontWeight={700}
          pointerEvents="none"
          textAnchor="middle"
        >
          {label}
        </text>
      </g>
    </g>
  )
}

export function FloorplanReferenceScaleLayer({
  draft,
  guideUi,
  guides,
  palette,
  unit,
  unitsPerPixel,
}: {
  draft: ReferenceScaleDraft | null
  guideUi: Record<string, GuideUiState>
  guides: GuideNode[]
  palette: FloorplanPalette
  unit: UnitSystem
  unitsPerPixel: number
}) {
  const visibleReferences = guides
    .filter((guide) => guideUi[guide.id]?.scaleReferenceVisible !== false)
    .map((guide) => guide.scaleReference)
    .filter((reference): reference is NonNullable<GuideNode['scaleReference']> =>
      Boolean(reference),
    )

  return (
    <>
      {visibleReferences.map((reference, index) => (
        <FloorplanReferenceScaleLine
          end={reference.end}
          key={`${reference.label}-${index}-${reference.start.join(',')}-${reference.end.join(',')}`}
          label={reference.label}
          palette={palette}
          start={reference.start}
          unitsPerPixel={unitsPerPixel}
        />
      ))}
      {draft?.start && draft.cursor && (
        <FloorplanReferenceScaleLine
          end={draft.cursor}
          isDraft
          label={`Ref ${formatLength(Math.hypot(draft.cursor[0] - draft.start[0], draft.cursor[1] - draft.start[1]), lengthUnitFor(unit), lengthFormatFor(unit))}`}
          palette={palette}
          start={draft.start}
          unitsPerPixel={unitsPerPixel}
        />
      )}
    </>
  )
}
