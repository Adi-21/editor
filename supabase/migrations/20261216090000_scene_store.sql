-- F-01 · Hosted scene storage for Beeaver.
--
-- Mirrors the SQLite schema in packages/mcp/src/storage/sqlite-scene-store.ts so
-- both backends satisfy the same SceneStore contract (ROADMAP guardrail G7).
--
-- Apply with the Supabase CLI (`supabase db push`) or by pasting this file into
-- the project's SQL editor. It is idempotent.

-- ── Tables ──────────────────────────────────────────────────────────────────

create table if not exists public.scenes (
  id            text primary key,
  name          text        not null check (char_length(name) between 1 and 200),
  project_id    text,
  owner_id      text,
  thumbnail_url text,
  version       integer     not null check (version >= 1),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  size_bytes    integer     not null check (size_bytes >= 0),
  node_count    integer     not null check (node_count >= 0),
  -- Text, not jsonb: the graph hash must match the exact bytes the client sent,
  -- and jsonb normalises key order and whitespace.
  graph_json    text        not null
);

create index if not exists scenes_project_updated_idx
  on public.scenes (project_id, updated_at desc);

create index if not exists scenes_owner_updated_idx
  on public.scenes (owner_id, updated_at desc);

create index if not exists scenes_updated_idx
  on public.scenes (updated_at desc, id asc);

-- Projects claimed before their first save. The SQLite store keeps these in
-- memory; a serverless instance cannot, so they get a table.
create table if not exists public.scene_projects (
  id            text primary key,
  name          text        not null check (char_length(name) between 1 and 200),
  owner_id      text,
  thumbnail_url text,
  is_private    boolean     not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists public.scene_revisions (
  scene_id    text        not null references public.scenes (id) on delete cascade,
  version     integer     not null check (version >= 1),
  graph_json  text        not null,
  author_kind text        not null,
  author_id   text,
  created_at  timestamptz not null default now(),
  primary key (scene_id, version)
);

create table if not exists public.scene_events (
  event_id   bigint generated always as identity primary key,
  scene_id   text        not null references public.scenes (id) on delete cascade,
  version    integer     not null check (version >= 1),
  kind       text        not null,
  created_at timestamptz not null default now(),
  graph_json text        not null
);

create index if not exists scene_events_scene_event_idx
  on public.scene_events (scene_id, event_id);

-- ── Row level security ──────────────────────────────────────────────────────
--
-- On with no policies: only the service-role key (which bypasses RLS) reaches
-- these tables, so the anon key shipped to browsers reads nothing. Per-user
-- policies arrive with auth in Phase 4 — until then the Next.js route handlers
-- are the only door, and they check BEEAVER_SCENE_API_TOKEN.

alter table public.scenes          enable row level security;
alter table public.scene_projects  enable row level security;
alter table public.scene_revisions enable row level security;
alter table public.scene_events    enable row level security;

revoke all on public.scenes          from anon, authenticated;
revoke all on public.scene_projects  from anon, authenticated;
revoke all on public.scene_revisions from anon, authenticated;
revoke all on public.scene_events    from anon, authenticated;

-- ── Atomic save ─────────────────────────────────────────────────────────────
--
-- PostgREST has no multi-statement transactions, so the version check, the
-- scene write and the history row live in one function. Raised SQLSTATEs are
-- mapped back to SceneStore errors in supabase-scene-store.ts:
--   PS001 → SceneVersionConflictError
--   PS002 → SceneInvalidError (id already taken)

create or replace function public.save_scene(
  p_id              text,
  p_name            text,
  p_project_id      text,
  p_owner_id        text,
  p_thumbnail_url   text,
  p_graph_json      text,
  p_size_bytes      integer,
  p_node_count      integer,
  p_expected_version integer,
  p_save_mode       text,
  p_require_absent  boolean
)
returns table (
  id            text,
  name          text,
  project_id    text,
  owner_id      text,
  thumbnail_url text,
  version       integer,
  created_at    timestamptz,
  updated_at    timestamptz,
  size_bytes    integer,
  node_count    integer,
  graph_json    text,
  was_draft     boolean
)
language plpgsql
as $$
declare
  v_existing    public.scenes%rowtype;
  v_placeholder public.scene_projects%rowtype;
  v_now         timestamptz := now();
  v_version     integer;
  v_is_draft    boolean;
  v_created_at  timestamptz;
  v_project_id  text;
  v_owner_id    text;
  v_thumbnail   text;
begin
  if p_save_mode not in ('draft', 'checkpoint') then
    raise exception 'Unknown saveMode "%"', p_save_mode using errcode = 'PS002';
  end if;

  -- FOR UPDATE: concurrent saves of the same scene queue here instead of
  -- racing on the version number.
  select * into v_existing from public.scenes s where s.id = p_id for update;

  if v_existing.id is not null and p_require_absent then
    raise exception
      'Scene with id "%" already exists. Pass a different id or provide expectedVersion to overwrite.',
      p_id using errcode = 'PS002';
  end if;

  if p_expected_version is not null
     and coalesce(v_existing.version, 0) <> p_expected_version then
    raise exception 'Scene "%" version mismatch: expected %, got %',
      p_id, p_expected_version, coalesce(v_existing.version, 0) using errcode = 'PS001';
  end if;

  select * into v_placeholder from public.scene_projects p where p.id = p_id for update;

  v_is_draft   := p_save_mode = 'draft' and v_existing.id is not null;
  v_version    := case
                    when v_existing.id is null then 1
                    when v_is_draft then v_existing.version
                    else v_existing.version + 1
                  end;
  v_created_at := coalesce(v_existing.created_at, v_placeholder.created_at, v_now);
  v_project_id := coalesce(
                    p_project_id,
                    v_existing.project_id,
                    case when v_placeholder.id is not null then p_id else null end
                  );
  v_owner_id   := coalesce(p_owner_id, v_existing.owner_id, v_placeholder.owner_id);
  v_thumbnail  := coalesce(p_thumbnail_url, v_existing.thumbnail_url, v_placeholder.thumbnail_url);

  if v_existing.id is null then
    insert into public.scenes (
      id, name, project_id, owner_id, thumbnail_url, version,
      created_at, updated_at, size_bytes, node_count, graph_json
    ) values (
      p_id, p_name, v_project_id, v_owner_id, v_thumbnail, v_version,
      v_created_at, v_now, p_size_bytes, p_node_count, p_graph_json
    );
  else
    update public.scenes s
       set name          = p_name,
           project_id    = v_project_id,
           owner_id      = v_owner_id,
           thumbnail_url = v_thumbnail,
           version       = v_version,
           updated_at    = v_now,
           size_bytes    = p_size_bytes,
           node_count    = p_node_count,
           graph_json    = p_graph_json
     where s.id = p_id;
  end if;

  -- Drafts rewrite the working model in place, so they leave no history row.
  if not v_is_draft then
    insert into public.scene_revisions (
      scene_id, version, graph_json, author_kind, author_id, created_at
    ) values (
      p_id, v_version, p_graph_json, 'mcp', v_owner_id, v_now
    )
    on conflict (scene_id, version) do update
      set graph_json = excluded.graph_json,
          created_at = excluded.created_at;
  end if;

  if v_placeholder.id is not null then
    delete from public.scene_projects p where p.id = p_id;
  end if;

  return query
    select s.id, s.name, s.project_id, s.owner_id, s.thumbnail_url, s.version,
           s.created_at, s.updated_at, s.size_bytes, s.node_count, s.graph_json,
           v_is_draft
      from public.scenes s
     where s.id = p_id;
end;
$$;

revoke all on function public.save_scene(
  text, text, text, text, text, text, integer, integer, integer, text, boolean
) from public, anon, authenticated;

grant execute on function public.save_scene(
  text, text, text, text, text, text, integer, integer, integer, text, boolean
) to service_role;
