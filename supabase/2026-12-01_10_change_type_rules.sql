-- Ticket type change rules (Edit ticket window):
-- * Only someone who may edit the ticket: an Administrator, or the Operator who is its current assignee
--   (same rule as update_ticket_details_secure).
-- * Sub-tasks keep the Sub-task workflow: their type can't change and nothing can be moved to Sub-task.
-- * Completed tickets can't change type (reopen first).
-- * A ticket waiting for approval has that approval cancelled: it goes back to In Progress and to the
--   worker who submitted it (approval_worker).
-- * The reason is optional. Activity rows are written in fixed shapes TicketActivity understands.

create or replace function public.change_ticket_type_secure(p_ticket_id text, p_new_type text, p_reason text, p_actor text, p_role text)
returns public.tickets
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare
  v_ticket public.tickets%rowtype;
  v_type public.ticket_types%rowtype;
  v_old_type_label text;
  v_version public.workflow_versions%rowtype;
  v_old_definition jsonb;
  v_definition jsonb;
  v_now timestamptz := now();
  v_by text := nullif(trim(coalesce(p_actor, '')), '');
  v_reason text := coalesce(nullif(trim(coalesce(p_reason, '')), ''), 'Changed in Edit ticket');
  v_old_type text;
  v_old_state text;
  v_status text;
  v_target text;
  v_group text;
  v_old_group text;
  v_assignee text;
  v_new_assignee text;
  v_worker text;
  v_log jsonb := '[]'::jsonb;
begin
  perform public.assert_ticket_type_actor(p_actor, p_role, array['Administrator', 'Operator']);

  select * into v_ticket from public.tickets where id::text = p_ticket_id for update;
  if not found then raise exception 'Ticket not found'; end if;
  if p_role = 'Operator' and v_ticket.assignee is distinct from v_by then
    raise exception 'Only someone who can edit this ticket can change its type' using errcode = '42501';
  end if;
  if v_ticket.parent_ticket_id is not null or v_ticket.ticket_type_key = 'subtask' then
    raise exception 'Sub-tasks always use the Sub-task workflow; their type cannot be changed';
  end if;
  if p_new_type = 'subtask' then raise exception 'Choose an active ticket type'; end if;

  select * into v_type from public.ticket_types where key = p_new_type and is_active;
  if not found or v_type.workflow_template_id is null then raise exception 'Choose an active ticket type'; end if;

  v_old_type := coalesce(v_ticket.ticket_type_key, v_ticket.ptz_coordinates -> 'metadata' ->> 'type');
  if v_old_type is not distinct from v_type.key then raise exception 'The ticket already has this ticket type'; end if;
  select coalesce(label, v_old_type) into v_old_type_label from public.ticket_types where key = v_old_type;
  v_old_type_label := coalesce(v_old_type_label, v_old_type, 'Unknown');

  select * into v_version from public.current_ticket_type_version(v_type.workflow_template_id);
  if v_version.id is null then raise exception 'This ticket type has no valid workflow'; end if;
  v_definition := v_version.definition;
  if v_ticket.workflow_version_id is not null then
    select v.definition into v_old_definition from public.workflow_versions v where v.id::text = v_ticket.workflow_version_id::text;
  end if;

  v_status := lower(trim(coalesce(v_ticket.status, '')));
  v_old_state := coalesce(v_ticket.workflow_state,
    case v_status when 'done' then 'done' when 'accepted' then 'done' when 'in progress' then 'in_progress' when 'in_progress' then 'in_progress' else null end);
  v_old_group := public.workflow_state_group(v_old_definition, v_old_state);
  if v_ticket.completed_at is not null or v_old_group in ('done', 'accepted') or v_old_state in ('done', 'closed', 'accepted') then
    raise exception 'A completed ticket cannot change type. Reopen it first.';
  end if;

  v_assignee := coalesce(nullif(trim(v_ticket.assignee), ''), 'Unassigned');
  v_new_assignee := v_assignee;
  v_worker := nullif(trim(coalesce(v_ticket.approval_worker, '')), '');

  if v_worker is not null and v_old_state = 'pending_post_approval' then
    -- Waiting for approval: cancel it and hand the work back to the person who submitted it.
    v_target := 'in_progress';
    v_new_assignee := v_worker;
  else
    v_target := public.reconcile_ticket_state(v_old_state, v_old_definition, v_definition);
  end if;
  if not public.workflow_has_state(v_definition, v_target) then
    raise exception 'The new workflow has no matching state for this ticket';
  end if;
  v_group := coalesce(public.workflow_state_group(v_definition, v_target), 'open');
  if v_target is distinct from v_old_state and v_group = 'in_progress' and v_new_assignee = 'Unassigned' then
    raise exception 'Assign the ticket to someone before changing its type';
  end if;

  -- Activity rows
  v_log := v_log || jsonb_build_array(jsonb_build_object('at', v_now, 'by', v_by,
    'text', 'Ticket type changed: ' || v_old_type_label || ' to ' || v_type.label, 'comment', v_reason));
  if v_target is distinct from v_old_state then
    v_log := v_log || jsonb_build_array(jsonb_build_object('at', v_now, 'by', v_by,
      'text', 'Ticket type change moved status: '
        || coalesce((select s ->> 'label' from jsonb_array_elements(v_old_definition -> 'states') s where s ->> 'key' = v_old_state), initcap(replace(coalesce(v_old_state, 'none'), '_', ' ')))
        || ' to '
        || coalesce((select s ->> 'label' from jsonb_array_elements(v_definition -> 'states') s where s ->> 'key' = v_target), initcap(replace(v_target, '_', ' ')))));
    insert into public.ticket_state_history (ticket_id, from_state, to_state, changed_by, changed_at, action_label, note, workflow_version_id)
    values (v_ticket.id, v_old_state, v_target, v_by, v_now, 'Ticket type changed', v_reason, v_version.id);
  end if;
  if v_new_assignee is distinct from v_assignee then
    v_log := v_log || jsonb_build_array(jsonb_build_object('at', v_now, 'by', v_by,
      'text', 'Approval cancelled, handed back to ' || public.user_label(v_new_assignee)));
    insert into public.ticket_assignment_history (ticket_id, from_assignee, to_assignee, changed_by, action_label, note, changed_at)
    values (v_ticket.id, v_assignee, v_new_assignee, v_by, 'Approval cancelled (ticket type changed)', null, v_now);
  end if;

  insert into public.ticket_type_changes (ticket_id, from_type, to_type, from_state, to_state, from_version_id, to_version_id, reason, changed_by, changed_role, changed_at)
  values (v_ticket.id::text, v_old_type, v_type.key, v_old_state, v_target, v_ticket.workflow_version_id::text, v_version.id::text, v_reason, v_by, p_role, v_now);

  update public.tickets
  set ticket_type_key = v_type.key,
      workflow_version_id = v_version.id,
      workflow_state = v_target,
      status = public.workflow_group_status(v_group),
      assignee = v_new_assignee,
      approval_worker = case when v_target = 'pending_post_approval' then approval_worker else null end,
      ptz_coordinates = public.ticket_metadata_set(ptz_coordinates, 'type', to_jsonb(v_type.key)),
      history_log = coalesce(history_log, '[]'::jsonb) || v_log
  where id = v_ticket.id
  returning * into v_ticket;

  return v_ticket;
end $$;
