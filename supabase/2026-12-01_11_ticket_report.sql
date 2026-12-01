-- Ticket Management "report" features: saved views, audit history, scheduled email reports, duplicate.
-- Browsers write these rows directly (no Vercel call); RLS scopes them to the signed-in user through the
-- app_user claim of the short-lived DB token minted by /api/db-token.

create or replace function public.jwt_app_user() returns text language sql stable as $$
  select nullif(auth.jwt() ->> 'app_user', '');
$$;

-- ------------------------------------------------------------------ saved views
create table if not exists public.ticket_report_views (
  id uuid primary key default gen_random_uuid(),
  owner text not null,
  name text not null check (char_length(name) between 1 and 50),
  description text not null default '' check (char_length(description) <= 300),
  config jsonb not null default '{}'::jsonb,
  shared_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ticket_report_views_owner_idx on public.ticket_report_views (owner);
create unique index if not exists ticket_report_views_one_shared on public.ticket_report_views (shared_default) where shared_default;
alter table public.ticket_report_views enable row level security;
drop policy if exists trv_read on public.ticket_report_views;
drop policy if exists trv_insert on public.ticket_report_views;
drop policy if exists trv_update on public.ticket_report_views;
drop policy if exists trv_delete on public.ticket_report_views;
-- Any signed-in user can open a view by link; menus list only their own and the shared default.
create policy trv_read on public.ticket_report_views for select to authenticated using (public.jwt_app_user() is not null);
create policy trv_insert on public.ticket_report_views for insert to authenticated
  with check (owner = public.jwt_app_user() and not shared_default);
create policy trv_update on public.ticket_report_views for update to authenticated
  using (owner = public.jwt_app_user()) with check (owner = public.jwt_app_user());
create policy trv_delete on public.ticket_report_views for delete to authenticated using (owner = public.jwt_app_user());
grant select, insert, update, delete on public.ticket_report_views to authenticated;

-- Only this function changes shared_default (one view at a time, any user may set it on their own view).
create or replace function public.set_report_view_shared_default(p_id uuid, p_on boolean)
returns void language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare v_me text := public.jwt_app_user();
begin
  if v_me is null then raise exception 'Sign in to continue'; end if;
  if not exists (select 1 from public.ticket_report_views where id = p_id and owner = v_me) then
    raise exception 'Only the owner of a view can share it as the default';
  end if;
  if p_on then
    update public.ticket_report_views set shared_default = false where shared_default and id <> p_id;
  end if;
  update public.ticket_report_views set shared_default = p_on, updated_at = now() where id = p_id;
end $$;
revoke all on function public.set_report_view_shared_default(uuid, boolean) from public, anon;
grant execute on function public.set_report_view_shared_default(uuid, boolean) to authenticated;

create or replace function public.trv_guard_shared() returns trigger language plpgsql as $$
begin
  -- browsers cannot flip shared_default through a plain update
  if current_user = 'authenticated' and new.shared_default is distinct from old.shared_default then
    new.shared_default := old.shared_default;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists trv_guard_shared on public.ticket_report_views;
create trigger trv_guard_shared before update on public.ticket_report_views for each row execute function public.trv_guard_shared();

-- ------------------------------------------------------------------ audit history
create table if not exists public.ticket_report_audit (
  id bigint generated always as identity primary key,
  actor text not null,
  category text not null check (category in ('filters', 'sorting', 'grouping', 'columns', 'views', 'export', 'schedules')),
  action text not null check (char_length(action) <= 200),
  detail text not null default '' check (char_length(detail) <= 500),
  at timestamptz not null default now()
);
create index if not exists ticket_report_audit_actor_idx on public.ticket_report_audit (actor, at desc);
alter table public.ticket_report_audit enable row level security;
drop policy if exists tra_read on public.ticket_report_audit;
drop policy if exists tra_insert on public.ticket_report_audit;
create policy tra_read on public.ticket_report_audit for select to authenticated using (actor = public.jwt_app_user());
create policy tra_insert on public.ticket_report_audit for insert to authenticated with check (actor = public.jwt_app_user());
grant select, insert on public.ticket_report_audit to authenticated;
grant usage on sequence public.ticket_report_audit_id_seq to authenticated;

-- ------------------------------------------------------------------ scheduled email reports
create table if not exists public.ticket_report_schedules (
  id uuid primary key default gen_random_uuid(),
  owner text not null,
  name text not null check (char_length(name) between 1 and 80),
  frequency text not null check (frequency in ('daily', 'weekly', 'monthly')),
  weekday int check (weekday between 0 and 6),
  month_day int check (month_day between 1 and 31),
  hour int not null check (hour between 0 and 23),
  minute int not null check (minute in (0, 15, 30, 45)),
  format text not null check (format in ('xlsx', 'pdf', 'json')),
  view_id uuid references public.ticket_report_views(id) on delete set null,
  scope text not null default 'all',
  recipients text[] not null default '{}',
  active boolean not null default true,
  next_run_at timestamptz,
  last_sent_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  check (frequency <> 'weekly' or weekday is not null),
  check (frequency <> 'monthly' or month_day is not null),
  check (cardinality(recipients) <= 20)
);
alter table public.ticket_report_schedules enable row level security;
drop policy if exists trs_all on public.ticket_report_schedules;
create policy trs_all on public.ticket_report_schedules for all to authenticated
  using (owner = public.jwt_app_user()) with check (owner = public.jwt_app_user());
grant select, insert, update, delete on public.ticket_report_schedules to authenticated;

-- next run, in Asia/Kolkata wall time, strictly after p_after
create or replace function public.report_schedule_next(s public.ticket_report_schedules, p_after timestamptz)
returns timestamptz language plpgsql stable as $$
declare
  d date := (p_after at time zone 'Asia/Kolkata')::date;
  t timestamptz;
  last int;
begin
  for i in 0..400 loop
    last := extract(day from (date_trunc('month', d) + interval '1 month - 1 day'))::int;
    if s.frequency = 'daily'
       or (s.frequency = 'weekly' and extract(dow from d)::int = s.weekday)
       or (s.frequency = 'monthly' and extract(day from d)::int = least(s.month_day, last)) then
      t := (d::timestamp + make_interval(hours => s.hour, mins => s.minute)) at time zone 'Asia/Kolkata';
      if t > p_after then return t; end if;
    end if;
    d := d + 1;
  end loop;
  return null;
end $$;

create or replace function public.trs_set_next() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' or new.frequency is distinct from old.frequency or new.weekday is distinct from old.weekday
     or new.month_day is distinct from old.month_day or new.hour is distinct from old.hour or new.minute is distinct from old.minute
     or (new.active and not old.active) then
    new.next_run_at := public.report_schedule_next(new, now());
  end if;
  return new;
end $$;
drop trigger if exists trs_set_next on public.ticket_report_schedules;
create trigger trs_set_next before insert or update on public.ticket_report_schedules for each row execute function public.trs_set_next();

-- every 15 minutes: hand each due schedule to the edge function, which claims it before sending
create or replace function public.dispatch_report_schedules() returns int
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare s record; n int := 0;
begin
  for s in select id from public.ticket_report_schedules where active and next_run_at <= now() + interval '1 minute' loop
    perform net.http_post(
      url := 'https://okkgnwiqcupflocoobes.supabase.co/functions/v1/send-ticket-report',
      body := jsonb_build_object('schedule_id', s.id),
      headers := jsonb_build_object('Content-Type', 'application/json'));
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.dispatch_report_schedules() from public, anon, authenticated;
select cron.unschedule(jobid) from cron.job where jobname = 'ticket-report-schedules';
select cron.schedule('ticket-report-schedules', '*/15 * * * *', $$select public.dispatch_report_schedules()$$);

-- ------------------------------------------------------------------ duplicate a ticket
create or replace function public.duplicate_ticket_secure(p_ticket_id text, p_actor text, p_role text)
returns public.tickets
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare src public.tickets%rowtype; v_meta jsonb; v_new public.tickets%rowtype;
begin
  perform public.assert_ticket_type_actor(p_actor, p_role, array['Administrator', 'Operator']);
  select * into src from public.tickets where id = p_ticket_id;
  if not found then raise exception 'Ticket not found'; end if;
  if src.parent_ticket_id is not null then raise exception 'Sub-tasks cannot be duplicated. Duplicate the main ticket.'; end if;
  v_meta := case when jsonb_typeof(src.ptz_coordinates -> 'metadata') = 'object' then src.ptz_coordinates -> 'metadata' else '{}'::jsonb end;
  v_meta := (v_meta - 'completedAt' - 'completion' - 'followers' - 'snapshots' - 'scheduleId' - 'scheduledFrom')
    || case when jsonb_typeof(v_meta -> 'snapshots' -> 'before') = 'object'
            then jsonb_build_object('snapshots', jsonb_build_object('before', v_meta -> 'snapshots' -> 'before')) else '{}'::jsonb end;
  select * into v_new from public.create_ticket_secure(
    jsonb_build_object(
      'id', 'OE-' || lpad((floor(random() * 1000000))::int::text, 6, '0') || '-' || gen_random_uuid()::text,
      'title', left(src.title || ' (copy)', 300),
      'description', coalesce(src.description, ''),
      'priority', src.priority,
      'assignee', 'Unassigned',
      'camera_name', src.camera_name,
      'ptz_coordinates', jsonb_set(coalesce(src.ptz_coordinates, '{}'::jsonb), '{metadata}', v_meta)),
    coalesce(src.ticket_type_key, 'standard'), p_actor, p_role);
  return v_new;
end $$;
revoke all on function public.duplicate_ticket_secure(text, text, text) from public, anon, authenticated;
grant execute on function public.duplicate_ticket_secure(text, text, text) to service_role;
