-- V6: allow controlled, audited reopening of locked assessments for corrections.
-- Only school leadership can reopen; all existing marks are retained and reset to draft.
create or replace function public.guard_school_assessment_status_change()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
begin
  if new.status is distinct from old.status
     and current_setting('app.internal_assessment_workflow', true) is distinct from 'on' then
    raise exception 'Change examination status using the authorised assessment workflow';
  end if;
  if old.status = 'locked'
     and new.status is distinct from 'archived'
     and current_setting('app.internal_assessment_workflow', true) is distinct from 'on' then
    raise exception 'Locked examinations can only be reopened through the authorised amendment workflow';
  end if;
  return new;
end
$function$;

create or replace function public.reopen_locked_assessment(
  p_assessment_id uuid,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  a public.school_assessments%rowtype;
begin
  if nullif(btrim(coalesce(p_reason, '')), '') is null or length(btrim(p_reason)) < 8 then
    raise exception 'A clear reopening reason of at least 8 characters is required';
  end if;

  select * into a
  from public.school_assessments
  where id = p_assessment_id
  for update;

  if not found then
    raise exception 'Assessment not found';
  end if;

  if not public.has_school_role(
    a.school_id,
    array['school_owner','director','headteacher','deputy_headteacher','dos','administrator']
  ) then
    raise exception 'Only authorised school leadership may reopen a locked assessment';
  end if;

  if a.status <> 'locked' then
    raise exception 'Only a locked assessment can be reopened (current status: %)', a.status;
  end if;

  perform set_config('app.internal_assessment_workflow', 'on', true);

  update public.school_assessments
  set status = 'open',
      approved_by = null,
      approved_at = null,
      locked_by = null,
      locked_at = null
  where id = a.id;

  update public.assessment_marks
  set status = 'draft',
      moderated_by = null,
      moderated_at = null,
      updated_at = now()
  where assessment_id = a.id
    and school_id = a.school_id;

  insert into public.audit_events(
    school_id, actor_user_id, action, entity_table, entity_id, reason
  )
  values (
    a.school_id, auth.uid(), 'assessment_reopened',
    'school_assessments', a.id::text,
    btrim(p_reason)
  );

  return jsonb_build_object(
    'assessment_id', a.id,
    'previous_status', 'locked',
    'status', 'open',
    'marks_reset_to', 'draft'
  );
end
$function$;

revoke all on function public.reopen_locked_assessment(uuid, text) from public, anon;
grant execute on function public.reopen_locked_assessment(uuid, text) to authenticated;
