'use client'

import { useCallback } from 'react'
import type { WallPlanPoint } from '../../../tools/wall/wall-drafting'
import { rotatePlanVector, toPlanPointFromSvgPoint } from '../geometry'
import type { SvgPoint } from '../types'
import type { UseFloorplanPanelStateResult } from './use-panel-state'

type UseFloorplanClientPointInput = Pick<
  UseFloorplanPanelStateResult,
  'svgRef' | 'floorplanSceneRef' | 'buildingRotationY'
>

export function useFloorplanClientPoint({
  svgRef,
  floorplanSceneRef,
  buildingRotationY,
}: UseFloorplanClientPointInput) {
  const getSvgPointFromClientPoint = useCallback(
    (clientX: number, clientY: number): SvgPoint | null => {
      const svg = svgRef.current
      const target = floorplanSceneRef.current ?? svg
      const ctm = target?.getScreenCTM()
      if (!(svg && ctm)) {
        return null
      }

      const screenPoint = svg.createSVGPoint()
      screenPoint.x = clientX
      screenPoint.y = clientY
      const transformedPoint = screenPoint.matrixTransform(ctm.inverse())

      return { x: transformedPoint.x, y: transformedPoint.y }
    },
    [svgRef, floorplanSceneRef],
  )

  const getPlanPointFromClientPoint = useCallback(
    (clientX: number, clientY: number): WallPlanPoint | null => {
      const svgPoint = getSvgPointFromClientPoint(clientX, clientY)
      if (!svgPoint) {
        return null
      }

      if (!floorplanSceneRef.current && buildingRotationY !== 0) {
        const [unrotX, unrotY] = rotatePlanVector(svgPoint.x, svgPoint.y, -buildingRotationY)
        return toPlanPointFromSvgPoint({ x: unrotX, y: unrotY })
      }

      return toPlanPointFromSvgPoint(svgPoint)
    },
    [getSvgPointFromClientPoint, buildingRotationY, floorplanSceneRef],
  )

  return { getSvgPointFromClientPoint, getPlanPointFromClientPoint }
}

export type UseFloorplanClientPointResult = ReturnType<typeof useFloorplanClientPoint>
