'use client'

import Lenis from 'lenis'
import { useEffect } from 'react'
import 'lenis/dist/lenis.css'

/** Eases the wheel and the jumps to anchors, so the film and the page glide instead of stepping. */
export function Smooth() {
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let lenis: Lenis | null = null
    const start = () => {
      lenis?.destroy()
      lenis = reduced.matches
        ? null
        : new Lenis({ autoRaf: true, anchors: true, lerp: 0.085, wheelMultiplier: 0.9 })
    }
    start()
    reduced.addEventListener('change', start)
    return () => {
      reduced.removeEventListener('change', start)
      lenis?.destroy()
    }
  }, [])
  return null
}
