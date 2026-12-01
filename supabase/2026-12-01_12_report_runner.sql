-- Server side of Scheduled Reports: claim a due schedule and produce its ticket rows (display values),
-- used by the send-ticket-report edge function (service role only).

create or replace function public.claim_report_schedule(p_id uuid)
returns public.ticket_report_schedules
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare s public.ticket_report_schedules%rowtype;
begin
  select * into s from public.ticket_report_schedules where id = p_id and active and next_run_at <= now() + interval '1 minute' for update skip locked;
  if not found then return null; end if;
  update public.ticket_report_schedules set next_run_at = public.report_schedule_next(s, now() + interval '1 minute') where id = p_id;
  return s;
end $$;

create or replace function public.report_rows(p_owner text, p_scope text)
returns jsonb
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  with inbox as (select ticket_id from public.inbox_tickets_secure(p_owner, coalesce((select role from public.app_users where id::text = p_owner), 'Viewer')) where p_scope = 'inbox'),
       related as (select ticket_id from public.related_tickets_secure(p_owner, coalesce((select role from public.app_users where id::text = p_owner), 'Viewer')) where p_scope = 'related'),
       rows as (
    select t.*, t.ptz_coordinates -> 'metadata' as m, v.definition as def
    from public.tickets t
    left join public.workflow_versions v on v.id::text = t.workflow_version_id::text
    where case p_scope
      when 'assigned_me' then t.assignee = p_owner
      when 'reported_me' then t.reporter = p_owner
      when 'unassigned' then coalesce(nullif(trim(t.assignee), ''), 'Unassigned') = 'Unassigned'
      when 'sla_breached' then t.sla_breached_at is not null and (t.workflow_state = 'sla_rejected' or t.sla_breach_deadline is not null)
      when 'inbox' then t.id in (select ticket_id from inbox)
      when 'related' then t.id in (select ticket_id from related)
      else true
    end
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'title', r.title,
    'description', coalesce(r.description, ''),
    'type', coalesce((select label from public.ticket_types where key = r.ticket_type_key), r.ticket_type_key, ''),
    'status', coalesce((select s ->> 'label' from jsonb_array_elements(r.def -> 'states') s where s ->> 'key' = r.workflow_state), initcap(replace(coalesce(r.workflow_state, r.status, ''), '_', ' '))),
    'priority', initcap(coalesce(r.priority, '')),
    'priorityRank', case r.priority when 'critical' then 0 when 'high' then 1 when 'medium' then 2 else 3 end,
    'nextAction', '',
    'assignee', case when coalesce(nullif(trim(r.assignee), ''), 'Unassigned') = 'Unassigned' then '' else public.user_label(r.assignee) end,
    'reporter', coalesce(public.user_label(r.reporter), ''),
    'location', case when coalesce(r.m ->> 'source', '') = 'EARTH' or coalesce(r.m ->> 'cameraId', '') = '' then 'Earth' else coalesce(r.m ->> 'cameraName', r.camera_name, '') end,
    'dueOn', case when coalesce(r.m -> 'additional' ->> 'dueDate', '') <> '' then (r.m -> 'additional' ->> 'dueDate') || coalesce('T' || nullif(r.m -> 'additional' ->> 'dueTime', ''), '') else '' end,
    'slaBreached', r.sla_breached_at is not null,
    'subtask', r.parent_ticket_id is not null,
    'createdOn', to_char(r.created_at at time zone 'Asia/Kolkata', 'YYYY-MM-DD"T"HH24:MI'),
    'completedOn', coalesce(to_char(r.completed_at at time zone 'Asia/Kolkata', 'YYYY-MM-DD"T"HH24:MI'), '')
  ) order by r.created_at desc), '[]'::jsonb)
  from rows r;
$$;

revoke all on function public.claim_report_schedule(uuid) from public, anon, authenticated;
revoke all on function public.report_rows(text, text) from public, anon, authenticated;
grant execute on function public.claim_report_schedule(uuid) to service_role;
grant execute on function public.report_rows(text, text) to service_role;
