-- F-07 · Our own asset storage (decision 0021).
--
-- One public bucket, `assets`, in the same Supabase project as the scene store.
-- Files live at `items/<asset-id>/model.glb`, `thumbnail.webp`, `floor-plan.png`;
-- the catalog stores those paths relative (`/items/<id>/model.glb`) and the app
-- prefixes NEXT_PUBLIC_ASSETS_CDN_URL
-- (https://<project>.supabase.co/storage/v1/object/public/assets).
--
-- Public = anyone can read a file by its URL. There are no policies on
-- storage.objects for this bucket, so only the service role key can upload,
-- replace or delete.
--
-- Apply with the Supabase CLI (`supabase db push`) or by pasting this file into
-- the project's SQL editor. It is idempotent.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'assets',
  'assets',
  true,
  52428800, -- 50 MB per file
  array['model/gltf-binary', 'image/png', 'image/webp', 'image/jpeg', 'image/svg+xml']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
