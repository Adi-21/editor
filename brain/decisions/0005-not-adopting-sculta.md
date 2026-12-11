---
id: 0005
title: Don't adopt sculta (wrong-nebula/sculta); no code, no dependency
status: accepted
date: 2026-12-10
deciders: @adi-21
---

## Context
We were asked whether https://github.com/wrong-nebula/sculta could be used in Beeaver. It was read on 2026-12-10 through its GitHub page, API, README, LICENSE, manifests and core sources; it was not cloned or run.

It is a headless polyhedral modeling kernel for AI agents, written in Rust:
- a pipe DSL (`box(4, 2, 0.4) | cut(cyl(0.5, 1))`)
- CSG booleans, deformers and remeshing
- export to GLB, OBJ, STL, 3MF and STEP
- a CLI, an MCP server, and a WASM npm package (`sculta-3d`)

The license is GPL-3.0-or-later. It has no floor plans, walls, rooms, 2D→3D conversion, image input or furniture catalog. The repo was created on 2026-12-02. It appears to have been renamed from "forma", shipped 5 releases in 5 days, and had 147 open issues and PRs.

## Decision
Don't copy its code and don't depend on it.

## Why (and the alternatives we rejected)
- **Copy code (e.g. CSG, extrude, units)** → rejected. GPL-3.0 would oblige us to license the combined editor as GPL when it's distributed, and every browser user receives it. Our repo is MIT.
- **Ship the `sculta-3d` WASM in the editor bundle** → rejected. It is still GPL code sent to users, and nothing in it maps to our domain. We already have CSG (`three-bvh-csg`), GLB/STL/OBJ/USDZ export (`packages/editor/src/components/editor/export-manager.tsx`), an MCP server (`packages/mcp`) and units (`packages/core/src/lib/units.ts`, F-02).
- **Use the CLI server-side** (GPL-3.0 isn't AGPL, so not distributing it avoids copyleft) → rejected for now. None of our roadmap needs is met by it:
  - PDF (P1-J01) and DXF (P1-J03/J04) aren't supported.
  - For GLB optimisation and LODs (P2-D03), the MIT tools gltf-transform and meshoptimizer are the standard choice.
- **Maturity** made it riskier still: a week old, an unverified star count and benchmarks, and fast churn.

## Consequences
- Revisit only if a roadmap item needs CAD-grade solids (STEP or 3MF), for example a custom-joinery CNC export, and only after a license review.
- Ideas, not code, may be borrowed. One example: validating invariants and rolling back a whole agent edit, for the AI assistant over MCP (P5-02).
