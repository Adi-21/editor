'use client'

import { useEffect } from 'react'
import type { UseFloorplanPanelStateResult } from './use-panel-state'
import type { UseFloorplanToolStateResult } from './use-tool-state'

type UseFloorplanKeyboardShortcutsInput = Pick<
  UseFloorplanPanelStateResult,
  | 'movingNode'
  | 'setShiftPressed'
  | 'setRotationModifierPressed'
  | 'setMovingFloorplanNodeRevision'
  | 'setStairBuildPreviewRotation'
> &
  Pick<UseFloorplanToolStateResult, 'isStairBuildActive'>

export function useFloorplanKeyboardShortcuts({
  movingNode,
  setShiftPressed,
  setRotationModifierPressed,
  setMovingFloorplanNodeRevision,
  setStairBuildPreviewRotation,
  isStairBuildActive,
}: UseFloorplanKeyboardShortcutsInput) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const isEditableTarget =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        Boolean(target?.isContentEditable)

      if (isEditableTarget) {
        return
      }

      if (event.key === 'Shift') {
        setShiftPressed(true)
      }

      if (isStairBuildActive && (event.key === 'r' || event.key === 'R')) {
        setStairBuildPreviewRotation((current) => current + Math.PI / 4)
      } else if (isStairBuildActive && (event.key === 't' || event.key === 'T')) {
        setStairBuildPreviewRotation((current) => current - Math.PI / 4)
      }

      if (
        (movingNode?.type === 'stair' ||
          movingNode?.type === 'item' ||
          movingNode?.type === 'spawn') &&
        (event.key === 'r' || event.key === 'R' || event.key === 't' || event.key === 'T')
      ) {
        setMovingFloorplanNodeRevision((current) => current + 1)
      }

      setRotationModifierPressed(
        event.key === 'Meta' || event.key === 'Control' || event.metaKey || event.ctrlKey,
      )
    }
    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.key === 'Shift') {
        setShiftPressed(false)
      }

      setRotationModifierPressed(event.metaKey || event.ctrlKey)
    }
    const handleBlur = () => {
      setShiftPressed(false)
      setRotationModifierPressed(false)
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    window.addEventListener('blur', handleBlur)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
      window.removeEventListener('blur', handleBlur)
    }
  }, [
    isStairBuildActive,
    movingNode,
    setRotationModifierPressed,
    setStairBuildPreviewRotation,
    setMovingFloorplanNodeRevision,
    setShiftPressed,
  ])
}
