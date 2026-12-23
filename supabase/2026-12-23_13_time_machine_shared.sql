-- Applied 2026-12-23 as migration time_machine_shared_records.
-- Time Machine prototype: one shared store for sites, walks, work, plans, checklists, bills and camera spots.
-- Every record is one row, so two people working on different things never overwrite each other.
create sequence if not exists public.tm_rev_seq;
create table if not exists public.tm_records (
  id text primary key check (length(id) between 3 and 200),
  kind text not null check (length(kind) between 2 and 30),
  site_id text,
  value jsonb,
  deleted boolean not null default false,
  rev bigint not null default nextval('public.tm_rev_seq'),
  updated_by text not null,
  updated_at timestamptz not null default now()
);
create index if not exists tm_records_rev on public.tm_records (rev);
alter table public.tm_records enable row level security;
revoke all on public.tm_records from public, anon, authenticated;
revoke all on sequence public.tm_rev_seq from public, anon, authenticated;
grant select on public.tm_records to authenticated;

-- The signed-in, active user and what they may do. Role is read from the database, not from the token.
create or replace function public.tm_role() returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select role from public.app_users where active and id::text = (auth.jwt() ->> 'app_user');
$$;
revoke all on function public.tm_role() from public, anon;
grant execute on function public.tm_role() to authenticated;

drop policy if exists tm_records_read on public.tm_records;
create policy tm_records_read on public.tm_records for select to authenticated using ((select public.tm_role()) is not null);

-- Saves records. A record changed by someone else since it was read is not overwritten: the caller gets the newer one back.
create or replace function public.tm_save(p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare r jsonb; v_old public.tm_records; v_rev bigint; v_out jsonb := '[]'::jsonb; v_role text := public.tm_role(); v_me text := auth.jwt() ->> 'app_user';
begin
  if v_role is null then raise exception 'Sign in again to save.' using errcode = '42501'; end if;
  if v_role = 'Viewer' then raise exception 'Viewers cannot make changes.' using errcode = '42501'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 500 then raise exception 'Too many records at once.'; end if;
  for r in select * from jsonb_array_elements(p_rows) order by value ->> 'id' loop
    if pg_column_size(r) > 3000000 then raise exception 'Record % is too large.', r ->> 'id'; end if;
    select * into v_old from public.tm_records where id = r ->> 'id' for update;
    if found and v_old.rev <> coalesce((r ->> 'base')::bigint, 0) then
      v_out := v_out || jsonb_build_object('id', v_old.id, 'ok', false, 'rev', v_old.rev);
      continue;
    end if;
    insert into public.tm_records as t (id, kind, site_id, value, deleted, updated_by)
    values (r ->> 'id', r ->> 'kind', r ->> 'site', case when coalesce((r ->> 'deleted')::boolean, false) then null else r -> 'value' end, coalesce((r ->> 'deleted')::boolean, false), v_me)
    on conflict (id) do update set kind = excluded.kind, site_id = excluded.site_id, value = excluded.value, deleted = excluded.deleted,
      rev = nextval('public.tm_rev_seq'), updated_by = excluded.updated_by, updated_at = now()
    returning t.rev into v_rev;
    v_out := v_out || jsonb_build_object('id', r ->> 'id', 'ok', true, 'rev', v_rev);
  end loop;
  return v_out;
end $$;
revoke all on function public.tm_save(jsonb) from public, anon;
grant execute on function public.tm_save(jsonb) to authenticated;

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'tm_records') then
    alter publication supabase_realtime add table public.tm_records;
  end if;
end $$;

-- Drawings and handover papers. Private: opened only by a signed-in user.
insert into storage.buckets (id, name, public, file_size_limit) values ('tm-files', 'tm-files', false, 26214400) on conflict (id) do nothing;
drop policy if exists tm_files_read on storage.objects;
drop policy if exists tm_files_add on storage.objects;
drop policy if exists tm_files_change on storage.objects;
drop policy if exists tm_files_delete on storage.objects;
create policy tm_files_read on storage.objects for select to authenticated using (bucket_id = 'tm-files' and (select public.tm_role()) is not null);
create policy tm_files_add on storage.objects for insert to authenticated with check (bucket_id = 'tm-files' and (select public.tm_role()) in ('Administrator', 'Operator'));
create policy tm_files_change on storage.objects for update to authenticated using (bucket_id = 'tm-files' and (select public.tm_role()) in ('Administrator', 'Operator')) with check (bucket_id = 'tm-files');
create policy tm_files_delete on storage.objects for delete to authenticated using (bucket_id = 'tm-files' and (select public.tm_role()) in ('Administrator', 'Operator'));
notify pgrst, 'reload schema';
