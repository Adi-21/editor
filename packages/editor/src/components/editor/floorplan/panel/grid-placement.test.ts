import { describe, expect, test } from 'bun:test'
import { placesOnFloorplanGrid } from './grid-placement'

// Doors and windows are registered node kinds, but they're placed on walls (wall:enter /
// wall:move / wall:click). Routing them as grid tools sent their pointer moves down the grid
// branch, so a door never followed the pointer onto a wall in 2D.
describe('which build tools get grid events in the 2D plan', () => {
  const registered = (kind: string) => ['door', 'window', 'shelf'].includes(kind)

  test('doors and windows are placed on walls, not on the grid', () => {
    expect(placesOnFloorplanGrid('build', 'door', registered)).toBe(false)
    expect(placesOnFloorplanGrid('build', 'window', registered)).toBe(false)
  })

  test('other registered tools still get grid events', () => {
    expect(placesOnFloorplanGrid('build', 'shelf', registered)).toBe(true)
  })

  test('only while building, and only for registered tools', () => {
    expect(placesOnFloorplanGrid('select', 'shelf', registered)).toBe(false)
    expect(placesOnFloorplanGrid('build', 'wall', registered)).toBe(false)
    expect(placesOnFloorplanGrid('build', null, registered)).toBe(false)
  })
})
