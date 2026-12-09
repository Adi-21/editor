---
title: Next build fails when a Server Component imports the @pascal-app/editor barrel (tsc stays green)
status: solved
area: build, apps/editor
roadmap:
reported: 2026-05-19 by @adi-21
solved: 2026-05-19 by @adi-21
---

## Symptom
`bun run build` in `apps/editor` (Next/Turbopack) fails on a React Server Component boundary error, while `tsc --noEmit` reports no errors. The exact error text wasn't recorded; paste it here next time it appears.

## Root cause
`@pascal-app/editor` is a source barrel with no `'use client'`. If a server page (`app/scenes`, `app/palettes`, `app/scene/[id]`, `app/templates`…) imports even one symbol from it at runtime, the bundle pulls in hook-using client files. TypeScript can't see RSC boundaries, so `tsc` passes.

## Tried (and failed)
- Relying on `tsc --noEmit` for validation. It doesn't catch this class of error.

## Solution
- Server pages must not import the editor barrel at runtime. Use `import type` (erased at compile time) or inline the constants.
- Keep helpers that import the barrel in `'use client'` modules. That's how the 2026-05-19 fix worked: `lib/palettes.ts` was made barrel-free, `createSceneWithPalette` moved to `lib/create-scene-with-palette.ts` (`'use client'`), and `'use client'` was added to `settings-panel/index.tsx` and `keyboard-shortcuts-dialog.tsx`. `components/scene-card.tsx` needs `'use client'` for the same reason.

## Prevent it next time
**Always validate with `bunx turbo run build --filter=editor`**, which catches RSC errors on every route in one pass, not just `tsc`. (Building inside `apps/editor` directly fails on a fresh clone; see [app-build-cant-resolve-workspace-package](app-build-cant-resolve-workspace-package.md).) Covered by F-06 (CI runs the build on every PR).
