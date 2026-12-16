'use client'

import {
  type AnyNode,
  type AnyNodeId,
  DimensionChainNode,
  type DimensionChainSide,
  type EventSuffix,
  emitter,
  type GridEvent,
  type NodeEvent,
  nearestChainSide,
  type PlanBounds,
  type PlanPoint,
  planBoundsFromWalls,
  useScene,
} from '@pascal-app/core'
import { triggerSFX } from '@pascal-app/editor'
import { useViewer } from '@pascal-app/viewer'
import { Html } from '@react-three/drei'
import { useCallback, useEffect, useMemo, useState } from 'react'

/** Same kinds the dimension tool listens on: a click lands on whatever mesh is in front. */
const CLICK_TRIGGER_KINDS = [
  'wall',
  'slab',
  'ceiling',
  'item',
  'shelf',
  'fence',
  'column',
  'door',
  'window',
  'stair',
  'stair-segment',
  'roof',
  'roof-segment',
  'zone',
] as const

const SIDE_LABEL: Record<DimensionChainSide, string> = {
  north: 'Top',
  south: 'Bottom',
  east: 'Right',
  west: 'Left',
}

type ClickEvent = GridEvent | NodeEvent<AnyNode>

/** Where the preview line for a side runs, just outside the plan. */
function sideLine(side: DimensionChainSide, bounds: PlanBounds): [PlanPoint, PlanPoint] {
  const gap = 1
  switch (side) {
    case 'north':
      return [
        [bounds.minX, bounds.maxY + gap],
        [bounds.maxX, bounds.maxY + gap],
      ]
    case 'south':
      return [
        [bounds.minX, bounds.minY - gap],
        [bounds.maxX, bounds.minY - gap],
      ]
    case 'east':
      return [
        [bounds.maxX + gap, bounds.minY],
        [bounds.maxX + gap, bounds.maxY],
      ]
    case 'west':
      return [
        [bounds.minX - gap, bounds.minY],
        [bounds.minX - gap, bounds.maxY],
      ]
  }
}

/**
 * Places a dimension chain. One click: the side nearest the pointer gets
 * the chain, with all three bands. Everything it measures is derived, so
 * there is nothing else to ask for at placement time.
 */
const DimensionChainTool = () => {
  const activeLevelId = useViewer((state) => state.selection.levelId)
  const [side, setSide] = useState<DimensionChainSide | null>(null)

  const bounds = useMemo<PlanBounds | null>(() => {
    const walls = Object.values(useScene.getState().nodes).filter(
      (node): node is AnyNode => (node as AnyNode).type === 'wall',
    )
    return planBoundsFromWalls(walls as never)
  }, [])

  const sideFor = useCallback(
    (event: ClickEvent): DimensionChainSide | null => {
      if (!bounds) return null
      const local = (event as GridEvent).localPosition ?? event.position
      return nearestChainSide([local[0], local[2]], bounds)
    },
    [bounds],
  )

  useEffect(() => {
    if (!activeLevelId) return

    const onMove = (event: GridEvent) => setSide(sideFor(event))

    const onClick = (event: ClickEvent) => {
      const picked = sideFor(event)
      if (!picked) return

      const node = DimensionChainNode.parse({ side: picked, name: 'Dimension chain' })
      useScene.getState().createNode(node, activeLevelId as AnyNodeId)
      useViewer.getState().setSelection({ selectedIds: [node.id] })
      triggerSFX('sfx:structure-build')

      const native = (event as { nativeEvent?: unknown }).nativeEvent as
        | { stopPropagation?: () => void }
        | undefined
      native?.stopPropagation?.()
      ;(event as { stopPropagation?: () => void }).stopPropagation?.()
    }

    emitter.on('grid:move', onMove)
    emitter.on('grid:click', onClick)
    type ClickKey = `${(typeof CLICK_TRIGGER_KINDS)[number]}:${EventSuffix}`
    for (const kind of CLICK_TRIGGER_KINDS) {
      emitter.on(`${kind}:click` as ClickKey, onClick as never)
    }

    return () => {
      emitter.off('grid:move', onMove)
      emitter.off('grid:click', onClick)
      for (const kind of CLICK_TRIGGER_KINDS) {
        emitter.off(`${kind}:click` as ClickKey, onClick as never)
      }
    }
  }, [activeLevelId, sideFor])

  if (!activeLevelId) return null

  if (!bounds) {
    return null
  }

  const preview = side ? sideLine(side, bounds) : null

  return (
    <group>
      {preview && (
        <>
          <mesh
            position={[
              (preview[0][0] + preview[1][0]) / 2,
              0.02,
              (preview[0][1] + preview[1][1]) / 2,
            ]}
            rotation={[
              -Math.PI / 2,
              0,
              -Math.atan2(preview[1][1] - preview[0][1], preview[1][0] - preview[0][0]),
            ]}
          >
            <planeGeometry
              args={[
                Math.hypot(preview[1][0] - preview[0][0], preview[1][1] - preview[0][1]),
                0.08,
              ]}
            />
            <meshBasicMaterial color="#22d3ee" depthTest={false} transparent opacity={0.9} />
          </mesh>
          <Html
            center
            position={[
              (preview[0][0] + preview[1][0]) / 2,
              0.3,
              (preview[0][1] + preview[1][1]) / 2,
            ]}
            style={{ pointerEvents: 'none' }}
          >
            <div className="whitespace-nowrap rounded-md bg-black/80 px-2 py-1 font-medium text-[11px] text-white">
              {side ? `Dimension the ${SIDE_LABEL[side].toLowerCase()} side` : ''}
            </div>
          </Html>
        </>
      )}
    </group>
  )
}

export default DimensionChainTool
