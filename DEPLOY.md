# Deploying Beeaver to Vercel

The repo is set up to deploy `apps/editor` (the Next.js app) to Vercel from
the `main` branch of `github.com/Adi-21/editor`. All Beeaver branding,
config, and Vercel hints are committed.

## One-time Vercel setup

1. Go to <https://vercel.com/new>
2. **Import Git Repository** → select `Adi-21/editor`
3. When prompted for project settings, point Vercel at the right sub-folder:
   - **Root Directory:** `apps/editor`
   - (Framework will auto-detect as **Next.js**)
   - **Build / Install commands:** leave at defaults — `apps/editor/vercel.json`
     already overrides them to use Bun + Turborepo (`bun run build --filter=editor`).
4. Add **Environment Variables** (Settings → Environment Variables). The
   minimum to get the static pages rendering is just `NEXT_PUBLIC_APP_URL`.
   For real scene save/load you also need `SUPABASE_URL`,
   `SUPABASE_SERVICE_ROLE_KEY` and `BEEAVER_SCENE_API_TOKEN`, plus the
   database set up in [Scene storage](#scene-storage) below. Full list with
   descriptions: see [`.env.example`](./.env.example).
5. **Deploy**. The first build takes ~3–5 min (large Three.js / WebGPU bundle).

## Domain setup

1. In Vercel → Project → **Settings → Domains** add `beeaver.in`.
2. Update your DNS provider with the records Vercel shows (typically an
   A or CNAME).
3. Once verified, Vercel auto-issues the HTTPS cert.

## Scene storage

The app picks its `SceneStore` backend from the environment:

| Environment | Backend | Where scenes live |
|---|---|---|
| No Supabase vars | `sqlite` | `~/.pascal/data/pascal.db` on the machine |
| `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` | `supabase` | Postgres, in your project |

`PASCAL_SCENE_STORE` (`sqlite` or `supabase`) forces one either way.

**A Vercel deploy must use the Supabase backend.** Functions get a per-instance
`/tmp` and nothing else, so the SQLite file either never lands or dies with the
instance — that is the bug in
[`brain/issues/scenes-not-persisted-on-vercel.md`](./brain/issues/scenes-not-persisted-on-vercel.md).

Set it up once:

1. Create a project at <https://supabase.com> (region closest to your users —
   Mumbai `ap-south-1` for India).
2. Apply the schema. With the Supabase CLI linked to the project:

   ```bash
   supabase db push
   ```

   Or open **SQL Editor** in the dashboard and run the files in
   [`supabase/migrations/`](./supabase/migrations/) in filename order, as-is.
   `20261216090000_scene_store.sql` creates `scenes`, `scene_projects`,
   `scene_revisions`, `scene_events` and the `save_scene` function, and turns on
   row level security; `20261216150000_scene_revision_authorship.sql` adds the
   version-history columns and replaces `save_scene`.
3. Copy **Project URL** and the **service_role** key from
   Settings → API into `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
4. Redeploy, then check `/api/health`.

The service-role key bypasses RLS and must stay server-side. The tables have
RLS on with **no policies**, so the anon key reads nothing; the route handlers
in `apps/editor/app/api/scenes/` are the only door, and they check
`BEEAVER_SCENE_API_TOKEN`. Per-user policies land with auth in Phase 4.

To verify a real project end to end, run the integration test against it:

```bash
SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... bun test integration
```

## What works without any env vars

- `/` — local editor (scenes don't persist; everything stays in memory)
- `/start`, `/templates`, `/scenes` (empty list), `/palettes`, `/privacy`, `/terms`
- The 3D viewer, 2D plan, prompt/comment popovers, day-night arc

## What needs env vars set

- Persistent scene save/load → `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` +
  `BEEAVER_SCENE_API_TOKEN` (and the migration applied)
- `/present` share links resolving correctly → `NEXT_PUBLIC_APP_URL`
- Origin-locked API → `BEEAVER_SCENE_API_ORIGINS`

## Catalog assets warning

The 110-item furniture catalog currently hot-links Pascal's Supabase bucket
(`byrpxoiotywskoojsrzd.supabase.co`). It will *work* on a Vercel deploy
(public URLs), but:

- Pascal can revoke / change those URLs at any time.
- The 3D model files have their own licenses we haven't audited.

Our own assets go in Supabase Storage, in the same project as the scenes
([decision 0021](./brain/decisions/0021-asset-storage-on-supabase.md)):

1. Apply
   [`supabase/migrations/20261221090000_asset_storage.sql`](./supabase/migrations/20261221090000_asset_storage.sql)
   (same way as the scene schema). It creates a public `assets` bucket that
   only the service role key can write to.
2. Upload files to `items/<asset-id>/model.glb`, `thumbnail.webp`,
   `floor-plan.png`, and give the catalog entry relative paths
   (`src: '/items/<asset-id>/model.glb'`).
3. Copy `apps/editor/public/material` and `apps/editor/public/items` into the
   bucket at the same paths (`material/...`, `items/...`). Do this before
   step 4: that variable goes in front of **every** relative asset path, not
   only the catalog's. The material library's textures (`/material/...`, 209
   files) and the MCP server's built-in items (`/items/<id>/...`, 23 items)
   use it too, and would point at files the bucket does not have.
4. Set `NEXT_PUBLIC_ASSETS_CDN_URL` to
   `https://<project>.supabase.co/storage/v1/object/public/assets` and redeploy.

Send each file with its real content type (`model/gltf-binary` for `.glb`).
The bucket refuses any type outside its list.

While the variable is empty, relative paths load from
`https://editor.pascal.app` (the fallback in
`packages/viewer/src/lib/asset-url.ts`), so textures and the MCP items depend
on Pascal's site until step 4.

Items keep their Pascal URLs until they move (F-07); move only items whose
licence is known (G10).

## Waitlist and team dashboard

Same Supabase project ([decision 0022](./brain/decisions/0022-waitlist-and-team-dashboard.md)):

1. Apply [`supabase/migrations/20261225090000_waitlist.sql`](./supabase/migrations/20261225090000_waitlist.sql).
2. Deploy the function: `supabase functions deploy waitlist --no-verify-jwt`, then
   `supabase secrets set WAITLIST_ALLOWED_ORIGINS=https://metasiti.com,https://www.metasiti.com`.
   (`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are provided to functions automatically.)
3. Build the landing page with
   `NEXT_PUBLIC_WAITLIST_ENDPOINT=https://<project>.supabase.co/functions/v1/waitlist`.
4. Dashboard: see [`apps/dashboard/README.md`](./apps/dashboard/README.md) (env vars, inviting teammates, redirect URL).

## Troubleshooting

**Build fails with `dotenv: ENOENT .env.local`** — fixed in this commit; the
build script no longer wraps `next build` in `dotenv-cli`.

**Build fails with `Module not found '@pascal-app/nodes'`** — fixed; the
package is in `transpilePackages` of `next.config.ts`.

**RSC boundary error on `/scenes`** — already debugged in May; verify nothing
in `apps/editor/lib/palettes.ts` re-introduces a runtime import of
`@pascal-app/editor` (it must stay `import type` only).
