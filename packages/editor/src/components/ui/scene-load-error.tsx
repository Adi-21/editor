'use client'

import { Button } from './primitives/button'

export type SceneLoadErrorKind = 'newer-version' | 'failed'

const COPY: Record<SceneLoadErrorKind, { title: string; body: string }> = {
  'newer-version': {
    title: 'This scene needs a newer version of the app',
    body: 'It was saved by a newer version, so it can’t be opened safely here. Nothing has been changed. Reload to get the latest version.',
  },
  failed: {
    title: 'This scene couldn’t be opened',
    body: 'Nothing has been changed, and nothing will be saved until it opens. Reload to try again.',
  },
}

export function SceneLoadError({ kind }: { kind: SceneLoadErrorKind }) {
  const { title, body } = COPY[kind]
  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center bg-background/80 p-6 backdrop-blur-md">
      <div
        className="w-full max-w-md rounded-lg border border-border bg-background p-5 text-start shadow-xl"
        role="alert"
      >
        <h2 className="font-semibold text-base text-foreground">{title}</h2>
        <p className="mt-2 text-muted-foreground text-sm">{body}</p>
        <Button className="mt-4 min-h-11" onClick={() => window.location.reload()} type="button">
          Reload
        </Button>
      </div>
    </div>
  )
}
