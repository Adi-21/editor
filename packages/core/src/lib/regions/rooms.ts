import type { RegionPack, RegionRoomType } from './types'

// One colour per kind of room, so a plan reads at a glance in any region.
export const ROOM_KIND_COLORS: Record<RegionRoomType['kind'], string> = {
  living: '#f59e0b',
  sleeping: '#6366f1',
  wet: '#06b6d4',
  service: '#64748b',
  outdoor: '#22c55e',
  circulation: '#ec4899',
}

export function findRoomType(pack: RegionPack, roomTypeId: string | undefined) {
  return roomTypeId ? pack.roomTypes.find((r) => r.id === roomTypeId) : undefined
}

// What a zone becomes when someone picks a room type: its id, its fill colour, and its name
// unless someone typed their own. New zones are `Zone N` (draw tool) or `Room N` (from walls).
export function applyRoomType(
  pack: RegionPack,
  roomTypeId: string,
  current: { name?: string; roomType?: string } = {},
): { roomType: string; color: string; name?: string } | null {
  const type = findRoomType(pack, roomTypeId)
  if (!type) return null
  const isDefaultName =
    hasDefaultName(current.name) ||
    current.name?.trim() === findRoomType(pack, current.roomType)?.label
  const next = { roomType: type.id, color: ROOM_KIND_COLORS[type.kind] }
  return isDefaultName ? { ...next, name: type.label } : next
}

function hasDefaultName(name: string | undefined) {
  const n = name?.trim() ?? ''
  return n === '' || /^(Zone|Room|Flat) \d+$/.test(n)
}

export const FLAT_COLOR = '#94a3b8'

/**
 * What a zone becomes when someone marks it as a flat (P1-D04): an outline around that flat's
 * rooms. Keeps a name someone typed; otherwise `Flat N`, numbering after the existing flats.
 */
export function markAsFlat(current: { name?: string }, existingFlats: number) {
  // A flat is drawn by hand around rooms; it must not keep following one room's walls.
  const patch = {
    zoneKind: 'flat' as const,
    roomType: undefined,
    color: FLAT_COLOR,
    autoFromWalls: false,
  }
  return hasDefaultName(current.name) ? { ...patch, name: `Flat ${existingFlats + 1}` } : patch
}

type Ring = ReadonlyArray<readonly [number, number]>

export function polygonArea(ring: Ring): number {
  let sum = 0
  for (let i = 0; i < ring.length; i++) {
    const [x0, y0] = ring[i]!
    const [x1, y1] = ring[(i + 1) % ring.length]!
    sum += x0 * y1 - x1 * y0
  }
  return Math.abs(sum) / 2
}

// Length and width of a room: the smallest rectangle that fits around it, tried along
// every wall direction. For a rectangular room this is its exact L × W, however it's rotated.
export function roomSize(ring: Ring): { length: number; width: number } {
  let best: { length: number; width: number } | null = null
  let bestArea = Infinity
  for (let i = 0; i < ring.length; i++) {
    const [x0, y0] = ring[i]!
    const [x1, y1] = ring[(i + 1) % ring.length]!
    const dx = x1 - x0
    const dy = y1 - y0
    const len = Math.hypot(dx, dy)
    if (len < 1e-9) continue
    const ux = dx / len
    const uy = dy / len
    let minA = Infinity
    let maxA = -Infinity
    let minB = Infinity
    let maxB = -Infinity
    for (const [x, y] of ring) {
      const a = (x - x0) * ux + (y - y0) * uy
      const b = -(x - x0) * uy + (y - y0) * ux
      minA = Math.min(minA, a)
      maxA = Math.max(maxA, a)
      minB = Math.min(minB, b)
      maxB = Math.max(maxB, b)
    }
    const w = maxA - minA
    const h = maxB - minB
    if (w * h < bestArea - 1e-9) {
      bestArea = w * h
      best = { length: Math.max(w, h), width: Math.min(w, h) }
    }
  }
  return best ?? { length: 0, width: 0 }
}
