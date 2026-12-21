import { describe, expect, test } from 'bun:test'
import { type AssetInput, assetMetadataGaps, ItemNode } from './item'

const base: AssetInput = {
  id: 'sofa',
  category: 'furniture',
  name: 'Sofa',
  thumbnail: '/items/sofa/thumbnail.webp',
  src: '/items/sofa/model.glb',
  dimensions: [2, 0.8, 0.9],
}

const complete: AssetInput = {
  ...base,
  floorPlanUrl: '/items/sofa/floor-plan.svg',
  regions: ['IN'],
  roomTypes: ['hall'],
  licence: { id: 'CC0-1.0', source: 'https://example.com/sofa' },
}

describe('asset metadata standard (G10)', () => {
  test('lists every missing field', () => {
    expect(assetMetadataGaps(base)).toEqual(['planSymbol', 'regions', 'roomTypes', 'licence'])
  })

  test('a complete asset has no gaps', () => {
    expect(assetMetadataGaps(complete)).toEqual([])
  })

  test('a vector plan symbol or a plan image both count as the 2D symbol', () => {
    const { floorPlanUrl: _, ...withoutImage } = complete
    expect(assetMetadataGaps({ ...withoutImage, planSymbol: 'sofa' })).toEqual([])
    expect(assetMetadataGaps(withoutImage)).toEqual(['planSymbol'])
  })

  test('empty lists count as missing', () => {
    expect(assetMetadataGaps({ ...complete, regions: [], roomTypes: [] })).toEqual([
      'regions',
      'roomTypes',
    ])
  })

  test('items saved before the standard still load (G3)', () => {
    expect(ItemNode.safeParse({ asset: base }).success).toBe(true)
  })

  test('the new fields round-trip; unknown regions and empty licence ids are rejected', () => {
    expect(ItemNode.parse({ asset: complete }).asset.licence?.id).toBe('CC0-1.0')
    expect(ItemNode.safeParse({ asset: { ...complete, regions: ['FR'] } }).success).toBe(false)
    expect(ItemNode.safeParse({ asset: { ...complete, licence: { id: '' } } }).success).toBe(false)
  })
})
