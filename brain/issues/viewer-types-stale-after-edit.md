---
title: Editor/app typecheck sees old @pascal-app/viewer types after editing viewer source
status: solved
area: build, packages/viewer
roadmap:
reported: 2026-05-19 by @adi-21
solved: 2026-05-19 by @adi-21
---

## Symptom
After changing a type or signature in `packages/viewer/src`, typechecking `packages/editor` or `apps/editor` still reports the old signature (or errors against it).

## Root cause
`@pascal-app/viewer` is consumed through its built `dist/` types, not its source. `@pascal-app/editor`, by contrast, is consumed as source and needs no rebuild.

## Tried (and failed)
- Restarting the TypeScript server or the editor. That changes nothing until `dist/` is rebuilt.

## Solution
`cd packages/viewer && bun run build`, then re-run the typecheck.

## Prevent it next time
Run the viewer build before typechecking the editor or app (F-06 should do this in CI and in a root script).
