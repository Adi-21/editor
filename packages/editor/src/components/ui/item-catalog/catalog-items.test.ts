import { describe, expect, test } from 'bun:test'
import { assetMetadataGaps, getRegionPack } from '@pascal-app/core'
import { CATALOG_ITEMS } from './catalog-items'

// Inherited Pascal items carry no region yet. Once an item is tagged for a region it is curated,
// so it must meet the whole asset metadata standard (G10).
describe('catalog items tagged for a region', () => {
  const curated = CATALOG_ITEMS.filter((item) => item.regions?.length)

  test('meet the asset metadata standard', () => {
    for (const item of curated) {
      expect({ id: item.id, gaps: assetMetadataGaps(item) }).toEqual({ id: item.id, gaps: [] })
    }
  })

  test("use room types from their regions' packs", () => {
    for (const item of curated) {
      const packs = (item.regions ?? []).map(getRegionPack)
      const known = new Set(packs.flatMap((pack) => pack.roomTypes.map((type) => type.id)))
      for (const roomType of item.roomTypes ?? []) {
        expect({ id: item.id, roomType, known: known.has(roomType) }).toEqual({
          id: item.id,
          roomType,
          known: true,
        })
      }
    }
  })
})
