/** Pictures fetched at once, how far either side of now they are wanted, and how many stay decoded. */
const LANES = 6
const REACH = 14
const KEEP = 8

/**
 * A film as numbered pictures that the scroll plays. Pictures arrive nearest first and are
 * decoded off the main thread, so drawing one is a single copy and scrolling stays smooth.
 */
export function reel(url: (index: number) => string, count: number, onPicture: () => void) {
  const files: (Blob | undefined)[] = []
  const asked = new Set<number>()
  const decoding = new Set<number>()
  const pictures = new Map<number, ImageBitmap>()
  let now = 0
  let busy = 0
  let spread = false
  let closed = false
  let painted = ''

  const wanted = () => {
    for (let step = 0; step <= REACH; step += 1) {
      for (const index of [now + step, now - step]) {
        if (index >= 0 && index < count && !asked.has(index)) return index
      }
    }
    // Then one in every KEEP right through, so a fast scroll always has one close by.
    if (spread) {
      for (let index = 0; index < count; index += KEEP) if (!asked.has(index)) return index
    }
    return -1
  }

  const fetchNext = () => {
    while (!closed && busy < LANES) {
      const index = wanted()
      if (index < 0) return
      asked.add(index)
      busy += 1
      fetch(url(index))
        .then((reply) => (reply.ok ? reply.blob() : undefined))
        .then((file) => {
          files[index] = file
        })
        .catch(() => {})
        .finally(() => {
          busy -= 1
          decode()
          fetchNext()
        })
    }
  }

  const decode = () => {
    for (const [index, picture] of pictures) {
      if (Math.abs(index - now) <= KEEP + 2) continue
      picture.close()
      pictures.delete(index)
    }
    for (let index = Math.max(0, now - KEEP); index <= Math.min(count - 1, now + KEEP); index++) {
      const file = files[index]
      if (!file || pictures.has(index) || decoding.has(index)) continue
      decoding.add(index)
      createImageBitmap(file)
        .then((picture) => {
          if (closed) return picture.close()
          pictures.set(index, picture)
          onPicture()
        })
        .catch(() => {})
        .finally(() => decoding.delete(index))
    }
  }

  const nearest = (index: number) => {
    let best = -1
    for (const at of pictures.keys()) {
      if (best < 0 || Math.abs(at - index) < Math.abs(best - index)) best = at
    }
    return best
  }

  return {
    /** Moves to a moment, whole or between two pictures, and fetches what is round it. */
    seek(moment: number) {
      now = Math.round(moment)
      decode()
      fetchNext()
    },
    /** Fetches a thin spread of the whole film once there is nothing nearer to fetch. */
    fill() {
      spread = true
      fetchNext()
    },
    /** Covers the canvas with this moment. Between two pictures it is a blend of both. */
    paint(canvas: HTMLCanvasElement, moment: number, width: number, height: number) {
      const before = Math.floor(moment)
      const blend = Math.round((moment - before) * 16) / 16
      const pair = pictures.has(before) && (blend === 0 || pictures.has(before + 1))
      const at = pair ? before : nearest(moment)
      const first = pictures.get(at)
      const pen = canvas.getContext('2d', { alpha: false })
      if (!first || !pen || !width || !height) return false
      const key = [at, pair ? blend : 0, width, height].join()
      if (key === painted) return true
      painted = key
      // Never more pixels than the picture has: the browser scales the canvas up for free.
      const cover = Math.max(width / first.width, height / first.height)
      const ratio = Math.min(window.devicePixelRatio || 1, 1 / cover)
      const across = Math.round(width * ratio)
      const down = Math.round(height * ratio)
      if (canvas.width !== across || canvas.height !== down) {
        canvas.width = across
        canvas.height = down
      }
      const w = first.width * cover * ratio
      const h = first.height * cover * ratio
      // The home stands a little below the middle, so that is what a short window keeps.
      const place = [(across - w) / 2, (down - h) * 0.6, w, h] as const
      pen.globalAlpha = 1
      pen.drawImage(first, ...place)
      const second = pair && blend > 0 ? pictures.get(before + 1) : undefined
      if (second) {
        pen.globalAlpha = blend
        pen.drawImage(second, ...place)
      }
      return true
    },
    close() {
      closed = true
      for (const picture of pictures.values()) picture.close()
      pictures.clear()
    },
  }
}
