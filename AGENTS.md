# Agent Instructions — Beeaver

Beeaver turns 2D floor plans into 3D designs, for India and the UAE. It's built on a fork of the Pascal editor engine (`pascalorg/editor`, MIT). We follow our own roadmap and do **not** sync with upstream (`brain/decisions/0001-own-roadmap-no-upstream-sync.md`). Internal package names stay `@pascal-app/*`.

## Roadmap & team brain (every task)

- **What to build:** `ROADMAP.md`. Every piece of work maps to an item ID; claim the item before you start. Its Guardrails (G1–G13) apply to every change.
- **Shared memory:** `brain/` records who is doing what, progress, issues and fixes, experiments, decisions and ideas. Run the `brain` skill when you start a roadmap item; when you hit or solve a non-obvious problem, run an experiment, make a lasting decision or have an idea; and **always before ending a session**.
- Before debugging an error from scratch, grep `brain/issues/` for its message.

## Repo Shape

| Path | Purpose |
|---|---|
| `packages/core` | Scene graph, node schemas, stores, event bus, core systems — pure logic, no Three.js |
| `packages/viewer` | Standalone 3D canvas: renderers, viewer systems, presentation state |
| `packages/editor` | Editor UI components reused by the standalone app and embedders |
| `packages/mcp` | MCP server and scene storage adapters |
| `apps/editor` | Standalone editor app — composes `viewer` + `editor` + tools |
| `apps/landing-page` | Public landing page for metasiti.com. Own app, no editor code; see its `README.md` |
| `apps/dashboard` | Internal team dashboard (waitlist today). Own app, Supabase login; see its `README.md` |

## Where to look

- **Brand and design** — `wiki/brand/metasiti-theme.md`: colours, type, components, voice and logo rules for every MetaSiti page, component and piece of text. Read it before any UI or copy change.
- **Architecture rules** — `wiki/architecture/` (read on demand; index in `wiki/architecture/README.md`).
- **Skills (ready workflows)** — `.agents/skills/<name>/SKILL.md`. Same content is reachable as `.claude/skills/`, `.cursor/skills/`, `.codex/skills/` (symlinks to `.agents/skills/`).
- **Repo orientation for humans** — `README.md`, `SETUP.md`, `CONTRIBUTING.md`.

`CLAUDE.md`, `GEMINI.md`, and `.github/copilot-instructions.md` are symlinks to this file. Codex reads this file directly.

## Layer Boundaries (read once, internalise)

- **`packages/core`** owns domain data and pure logic. It must not import Three.js, `packages/viewer`, `apps/editor`, rendering/UI concepts, tools, modes, phases, or view-specific concepts such as floorplan or paint preview.
- **`packages/viewer`** owns the standalone 3D canvas, renderers, viewer systems, and genuine presentation state. It must not know about `useEditor`, editor tools, phases, modes, paint mode, floorplan state, or editor-only presentation vocabulary.
- **`apps/editor`** owns the editing experience: tools, `useEditor`, panels, floorplan helpers, paint mode, keyboard shortcuts, command palette, action menus, cursor badges, and editor-only overlays. Editor features are injected into `<Viewer>` via props and children.

Details, examples, and rationale live in `wiki/architecture/layers.md`, `wiki/architecture/viewer-isolation.md`, `wiki/architecture/systems.md`, `wiki/architecture/renderers.md`, `wiki/architecture/tools.md`.

## When making architecture-sensitive changes

Read the relevant page in `wiki/architecture/` **before** writing code. The page list lives in `wiki/architecture/README.md`. As a minimum:

- Adding a node type → `node-schemas.md`, `renderers.md`, `systems.md`
- Adding a tool → `tools.md`, `spatial-queries.md`, `events.md`
- Adding a system → `systems.md`, `scene-registry.md`
- Anything in `packages/viewer` → `viewer-isolation.md`, `layers.md`
- Anything touching selection → `selection-managers.md`, `scene-registry.md`, `events.md`

## When reviewing a PR

Invoke the `review-architecture` skill (`.agents/skills/review-architecture/SKILL.md`). It loads the required architecture pages, fetches the diff, classifies each new file by layer, and reports findings grouped by severity. Also check the change against the ROADMAP Guardrails.

## Operating rules

- Read the full file before editing. Plan all changes, then make one complete edit.
- When the user corrects you, stop and re-read their message.
- After two consecutive tool failures, stop and change approach.
- Don't introduce backwards-compatibility shims, dead code, or speculative abstractions.
- Don't write new comments unless they explain a non-obvious *why*.
- Validate app changes with `bunx turbo run build --filter=editor` (builds the workspace packages first, then the app) — `tsc` alone misses Server Component boundary errors. Run `bun run test` (all packages) before opening a PR; CI (`.github/workflows/ci.yml`) runs lint on changed files, build, typecheck, unit tests and the Playwright 2D tests (`bun run test:e2e`, in `apps/editor/e2e/`).
