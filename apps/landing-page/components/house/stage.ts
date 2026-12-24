import type { HouseScene } from './scene'

type Watcher = (house: HouseScene | null) => void

let house: HouseScene | null = null
const watchers = new Set<Watcher>()

/**
 * The page has one house, which the film builds. The film offers it here once every moment
 * of it has been drawn, so another part of the page can borrow it instead of building a second.
 */
export function offerHouse(next: HouseScene | null) {
  house = next
  for (const tell of watchers) tell(next)
}

/** Tells `tell` which house is on offer, now and whenever that changes. Returns how to stop. */
export function watchHouse(tell: Watcher) {
  watchers.add(tell)
  tell(house)
  return () => {
    watchers.delete(tell)
  }
}
