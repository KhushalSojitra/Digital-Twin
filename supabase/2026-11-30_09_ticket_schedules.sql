-- Auto-scheduling of tickets (recurring maintenance).
-- A schedule points at a source ticket. Every day at 00:00 Asia/Kolkata the runner copies every due
-- schedule's source ticket into a new ticket: same title, description, priority, type, location,
-- reference ("before") snapshot, additional settings and assignee; reporter = the schedule's creator;
-- deadline = that midnight + deadline_days days + deadline_hours hours.

create table if not exists public.ticket_schedules (
  id uuid primary key default gen_random_uuid(),
  source_ticket_id text not null references public.tickets(id) on delete cascade,
  created_by text not null,
  frequency text not null check (frequency in ('daily', 'weekly', 'monthly', 'yearly')),
  weekday int check (weekday between 0 and 6),          -- 0 = Sunday (weekly)
  month_day int check (month_day between 1 and 31),     -- monthly / yearly
  month_last boolean not null default false,            -- monthly: last day of the month
  month int check (month between 1 and 12),             -- yearly
  deadline_days int not null default 0 check (deadline_days between 0 and 365),
  deadline_hours int not null default 0 check (deadline_hours between 0 and 23),
  active boolean not null default true,
  last_run_on date,
  next_run_on date,
  run_count int not null default 0,
  last_ticket_id text,
  last_error text,
  created_at timestamptz not null default now(),
  check (deadline_days * 24 + deadline_hours > 0),
  check (frequency <> 'weekly' or weekday is not null),
  check (frequency <> 'monthly' or month_last or month_day is not null),
  check (frequency <> 'yearly' or (month is not null and month_day is not null))
);
create index if not exists ticket_schedules_source_idx on public.ticket_schedules (source_ticket_id);

alter table public.ticket_schedules enable row level security;
drop policy if exists ticket_schedules_read_signed_in on public.ticket_schedules;
create policy ticket_schedules_read_signed_in on public.ticket_schedules for select to authenticated using (true);
revoke insert, update, delete on public.ticket_schedules from anon, authenticated;
grant select on public.ticket_schedules to authenticated;

-- Is the schedule due on day d?
create or replace function public.ticket_schedule_due_on(s public.ticket_schedules, d date)
returns boolean language sql immutable as $$
  select case s.frequency
    when 'daily' then true
    when 'weekly' then extract(dow from d)::int = s.weekday
    when 'monthly' then
      case when s.month_last then d = (date_trunc('month', d) + interval '1 month - 1 day')::date
           -- a date beyond the month's length (31 in a 30-day month) runs on the month's last day
           else extract(day from d)::int = least(s.month_day, extract(day from (date_trunc('month', d) + interval '1 month - 1 day'))::int)
      end
    when 'yearly' then
      extract(month from d)::int = s.month
      and extract(day from d)::int = least(s.month_day, extract(day from (date_trunc('month', d) + interval '1 month - 1 day'))::int)
    else false
  end;
$$;

create or replace function public.ticket_schedule_next(s public.ticket_schedules, p_from date)
returns date language plpgsql immutable as $$
declare d date := p_from;
begin
  for i in 0..400 loop
    if public.ticket_schedule_due_on(s, d) then return d; end if;
    d := d + 1;
  end loop;
  return null;
end $$;

create or replace function public.ist_today() returns date language sql stable as $$
  select (now() at time zone 'Asia/Kolkata')::date;
$$;

-- ---------------------------------------------------------------- secure RPCs (service role only)

create or replace function public.create_ticket_schedule_secure(p_schedule jsonb, p_actor text, p_role text)
returns public.ticket_schedules
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare
  v_ticket public.tickets%rowtype;
  v_row public.ticket_schedules%rowtype;
  v_freq text := lower(trim(coalesce(p_schedule ->> 'frequency', '')));
begin
  perform public.assert_ticket_type_actor(p_actor, p_role, array['Administrator', 'Operator']);
  select * into v_ticket from public.tickets where id = p_schedule ->> 'source_ticket_id';
  if not found then raise exception 'Ticket not found'; end if;
  if v_ticket.parent_ticket_id is not null then raise exception 'Sub-tasks cannot be scheduled. Schedule the main ticket.'; end if;
  if exists (select 1 from public.ticket_schedules where source_ticket_id = v_ticket.id) then
    raise exception 'This ticket already has a schedule. Change it from the Scheduled tab.';
  end if;

  v_row.id := gen_random_uuid();
  v_row.source_ticket_id := v_ticket.id;
  v_row.created_by := p_actor;
  v_row.frequency := v_freq;
  v_row.weekday := case when v_freq = 'weekly' then (p_schedule ->> 'weekday')::int end;
  v_row.month_last := v_freq = 'monthly' and coalesce((p_schedule ->> 'month_last')::boolean, false);
  v_row.month_day := case when v_freq in ('monthly', 'yearly') and not v_row.month_last then (p_schedule ->> 'month_day')::int end;
  v_row.month := case when v_freq = 'yearly' then (p_schedule ->> 'month')::int end;
  v_row.deadline_days := coalesce((p_schedule ->> 'deadline_days')::int, 0);
  v_row.deadline_hours := coalesce((p_schedule ->> 'deadline_hours')::int, 0);
  v_row.active := true;
  v_row.run_count := 0;
  v_row.created_at := now();
  if v_freq = 'yearly' and v_row.month_day > extract(day from (make_date(2024, v_row.month, 1) + interval '1 month - 1 day'))::int then
    raise exception 'That date does not exist in the chosen month';
  end if;
  -- the first ticket is made at the next midnight that matches
  v_row.next_run_on := public.ticket_schedule_next(v_row, public.ist_today() + 1);

  insert into public.ticket_schedules select v_row.* returning * into v_row;
  return v_row;
end $$;

create or replace function public.update_ticket_schedule_secure(p_id uuid, p_op text, p_actor text, p_role text)
returns public.ticket_schedules
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare v_row public.ticket_schedules%rowtype;
begin
  perform public.assert_ticket_type_actor(p_actor, p_role, array['Administrator', 'Operator']);
  select * into v_row from public.ticket_schedules where id = p_id for update;
  if not found then raise exception 'Schedule not found'; end if;
  if v_row.created_by <> p_actor and p_role <> 'Administrator' then
    raise exception 'Only the person who created this schedule or an Administrator can change it';
  end if;
  if p_op = 'pause' then
    update public.ticket_schedules set active = false where id = p_id returning * into v_row;
  elsif p_op = 'resume' then
    update public.ticket_schedules
      set active = true, last_error = null,
          next_run_on = public.ticket_schedule_next(v_row, public.ist_today() + 1)
      where id = p_id returning * into v_row;
  elsif p_op = 'delete' then
    delete from public.ticket_schedules where id = p_id;
  else
    raise exception 'Invalid request';
  end if;
  return v_row;
end $$;

revoke all on function public.create_ticket_schedule_secure(jsonb, text, text) from public, anon, authenticated;
revoke all on function public.update_ticket_schedule_secure(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.create_ticket_schedule_secure(jsonb, text, text) to service_role;
grant execute on function public.update_ticket_schedule_secure(uuid, text, text, text) to service_role;

-- ---------------------------------------------------------------- runner

create or replace function public.run_ticket_schedules(p_day date default null)
returns int
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare
  v_day date := coalesce(p_day, public.ist_today());
  s public.ticket_schedules%rowtype;
  src public.tickets%rowtype;
  v_role text;
  v_assignee text;
  v_due timestamp;
  v_meta jsonb;
  v_add jsonb;
  v_new public.tickets%rowtype;
  v_made int := 0;
begin
  for s in select * from public.ticket_schedules
           where active and (last_run_on is null or last_run_on < v_day)
           order by created_at for update skip locked
  loop
    if not public.ticket_schedule_due_on(s, v_day) then
      continue;
    end if;
    begin
      select * into src from public.tickets where id = s.source_ticket_id;
      select role into v_role from public.app_users where id::text = s.created_by and active;
      if v_role is null then raise exception 'The person who created this schedule is no longer active'; end if;

      -- same assignee, if that person is still active
      v_assignee := case when exists (select 1 from public.app_users u where u.id::text = src.assignee and u.active)
                         then src.assignee else 'Unassigned' end;

      v_due := v_day::timestamp + make_interval(days => s.deadline_days, hours => s.deadline_hours);
      v_meta := case when jsonb_typeof(src.ptz_coordinates -> 'metadata') = 'object' then src.ptz_coordinates -> 'metadata' else '{}'::jsonb end;
      v_add := case when jsonb_typeof(v_meta -> 'additional') = 'object' then v_meta -> 'additional' else '{}'::jsonb end;
      v_add := v_add || jsonb_build_object('dueDate', to_char(v_due, 'YYYY-MM-DD'), 'dueTime', to_char(v_due, 'HH24:MI'));
      v_meta := (v_meta - 'completedAt' - 'completion' - 'followers' - 'snapshots')
        || jsonb_build_object('additional', v_add, 'scheduleId', s.id::text, 'scheduledFrom', src.id)
        || case when jsonb_typeof(v_meta -> 'snapshots' -> 'before') = 'object'
                then jsonb_build_object('snapshots', jsonb_build_object('before', v_meta -> 'snapshots' -> 'before'))
                else '{}'::jsonb end;

      select * into v_new from public.create_ticket_secure(
        jsonb_build_object(
          'id', 'OE-' || lpad((floor(random() * 1000000))::int::text, 6, '0') || '-' || gen_random_uuid()::text,
          'title', src.title,
          'description', coalesce(src.description, ''),
          'priority', src.priority,
          'assignee', v_assignee,
          'camera_name', src.camera_name,
          'ptz_coordinates', jsonb_set(coalesce(src.ptz_coordinates, '{}'::jsonb), '{metadata}', v_meta)),
        coalesce(src.ticket_type_key, 'standard'),
        s.created_by,
        case when v_role in ('Administrator', 'Operator') then v_role else 'Operator' end);

      update public.ticket_schedules
        set last_run_on = v_day, run_count = run_count + 1, last_ticket_id = v_new.id, last_error = null,
            next_run_on = public.ticket_schedule_next(s, v_day + 1)
        where id = s.id;
      v_made := v_made + 1;
    exception when others then
      update public.ticket_schedules
        set last_run_on = v_day, last_error = left(sqlerrm, 500),
            next_run_on = public.ticket_schedule_next(s, v_day + 1)
        where id = s.id;
    end;
  end loop;
  return v_made;
end $$;

revoke all on function public.run_ticket_schedules(date) from public, anon, authenticated;

-- 00:00 Asia/Kolkata = 18:30 UTC
select cron.unschedule(jobid) from cron.job where jobname = 'ticket-schedules';
select cron.schedule('ticket-schedules', '30 18 * * *', $$select public.run_ticket_schedules()$$);
