'use client'

import { useRef } from 'react'

/** The tower's photoreal walkthrough: a button in the dock and the player it opens over the page. */
export function Walkthrough({ disabled }: { disabled: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const video = useRef<HTMLVideoElement>(null)

  const open = () => {
    dialog.current?.showModal()
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      video.current?.play().catch(() => {})
    }
  }

  return (
    <>
      <button
        className="tower__key tower__key--play"
        disabled={disabled}
        onClick={open}
        type="button"
      >
        <svg aria-hidden="true" height="14" viewBox="0 0 14 14" width="14">
          <path
            d="M3 1.6v10.8a.6.6 0 0 0 .9.5l9-5.4a.6.6 0 0 0 0-1L3.9 1.1a.6.6 0 0 0-.9.5z"
            fill="currentColor"
          />
        </svg>
        Photoreal walkthrough
      </button>
      {/* Lenis would otherwise keep scrolling the page behind the open player. */}
      <dialog
        aria-label="Photoreal walkthrough of the tower"
        className="walkthrough"
        data-lenis-prevent
        onClose={() => video.current?.pause()}
        ref={dialog}
      >
        <form className="walkthrough__veil" method="dialog">
          <button aria-label="Close the walkthrough" tabIndex={-1} type="submit" />
        </form>
        <div className="walkthrough__sheet">
          <video
            aria-label="The tower from the air, then a walk past a dining table into the living room, then a bedroom on a high floor."
            controls
            muted
            playsInline
            poster="/media/tower-walkthrough.jpg"
            preload="none"
            ref={video}
            src="/media/tower-walkthrough.mp4"
          />
          <form className="walkthrough__foot" method="dialog">
            <p>
              Generated from frames of this 3D model. Rooms beyond the first frame of a shot are
              illustrative.
            </p>
            <button className="tower__key tower__key--back" type="submit">
              Close
            </button>
          </form>
        </div>
      </dialog>
    </>
  )
}
