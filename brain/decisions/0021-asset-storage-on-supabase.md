---
id: 0021
title: Our assets live in a public Supabase Storage bucket in the scene store's project
status: accepted
date: 2026-12-21
deciders: team (call / chat), recorded by @rinkysiwach
---

## Context
F-07, second half. The catalog's models, thumbnails and plan images hot-link Pascal's Supabase project (`byrpxoiotywskoojsrzd`), which Pascal can change or revoke, and whose licences we haven't audited. Options on the table were Supabase Storage, Vercel Blob and Cloudflare R2. The scene store is already on Supabase (0007).

## Decision
- Supabase Storage, in the **same project** as the scene store. One account, one set of keys.
- One public bucket, `assets` (`supabase/migrations/20261221090000_asset_storage.sql`): 50 MB per file; GLB, PNG, WebP, JPEG, SVG only. No policies on `storage.objects`, so only the service role key writes.
- Paths: `items/<asset-id>/model.glb`, `thumbnail.webp`, `floor-plan.png`. The catalog stores them relative (`/items/<id>/model.glb`); the app's existing resolver prefixes `NEXT_PUBLIC_ASSETS_CDN_URL` = `https://<project>.supabase.co/storage/v1/object/public/assets`. No code change needed.

## Why (and the alternatives we rejected)
- Vercel Blob / Cloudflare R2 → not chosen: a second provider and key set; Supabase already hosts our data.
- A separate Supabase project for assets → rejected for now: more keys, no need yet.

## Consequences
- Moving an item = upload its files, switch its catalog paths to relative ones.
- Still owed for F-07: applying the migration to the live project (needs the project's owner), the first ~20 curated CC0 assets, and the licence of the inherited Pascal items before any of them is copied over (G10).
- If the CDN needs change (heavy traffic, image transforms), only `NEXT_PUBLIC_ASSETS_CDN_URL` and the upload step move.
