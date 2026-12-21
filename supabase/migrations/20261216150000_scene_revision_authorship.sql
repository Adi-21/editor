-- P1-K01: version history you can read and restore from.
--
-- Two additions, both backwards compatible:
--   1. `scene_revisions.restored_from_version` — set when a revision was made
--      by restoring an older one, so history can say where a graph came from.
--   2. `save_scene` learns `p_author_kind` and `p_restored_from_version`, so a
--      checkpoint records who wrote it instead of labelling everything 'mcp'.
--
-- The function gains two trailing parameters, which Postgres treats as a new
-- overload rather than a replacement, so the old one is dropped first.

alter table public.scene_revisions
  add column if not exists restored_from_version integer;

alter table public.scene_revisions
  drop constraint if exists scene_revisions_author_kind_check;

alter table public.scene_revisions
  add constraint scene_revisions_author_kind_check
  check (author_kind in ('user', 'mcp', 'system'));

-- Reading history is the common query: newest first, per scene.
create index if not exists scene_revisions_scene_version_idx
  on public.scene_revisions (scene_id, version desc);

drop function if exists public.save_scene(
  text, text, text, text, text, text, integer, integer, integer, text, boolean
);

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
  p_require_absent  boolean,
  p_author_kind     text default 'mcp',
  p_restored_from_version integer default null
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
security definer
set search_path = public
as $$
declare
  v_existing    public.scenes%rowtype;
  v_placeholder public.scene_projects%rowtype;
  v_now         timestamptz := now();
  v_created_at  timestamptz;
  v_version     integer;
  v_is_draft    boolean;
  v_project_id  text;
  v_owner_id    text;
  v_thumbnail   text;
begin
  if p_save_mode not in ('draft', 'checkpoint') then
    raise exception 'Unknown saveMode "%"', p_save_mode using errcode = 'PS002';
  end if;

  if p_author_kind not in ('user', 'mcp', 'system') then
    raise exception 'Unknown authorKind "%"', p_author_kind using errcode = 'PS002';
  end if;

  select * into v_existing from public.scenes s where s.id = p_id for update;

  if v_existing.id is not null and p_require_absent then
    raise exception 'Scene "%" already exists',
      p_id using errcode = 'PS002';
  end if;

  if p_expected_version is not null
     and coalesce(v_existing.version, 0) <> p_expected_version then
    raise exception 'Scene "%" expected version % but found %',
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
      scene_id, version, graph_json, author_kind, author_id, created_at,
      restored_from_version
    ) values (
      p_id, v_version, p_graph_json, p_author_kind, v_owner_id, v_now,
      p_restored_from_version
    )
    on conflict (scene_id, version) do update
      set graph_json = excluded.graph_json,
          created_at = excluded.created_at,
          author_kind = excluded.author_kind,
          restored_from_version = excluded.restored_from_version;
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
  text, text, text, text, text, text, integer, integer, integer, text, boolean,
  text, integer
) from public, anon, authenticated;

grant execute on function public.save_scene(
  text, text, text, text, text, text, integer, integer, integer, text, boolean,
  text, integer
) to service_role;
