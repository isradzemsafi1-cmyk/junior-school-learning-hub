-- V6.14: prevent direct status edits that bypass the audited examination workflow.
create or replace function public.guard_school_assessment_status_change()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if new.status is distinct from old.status and current_setting('app.internal_assessment_workflow',true) is distinct from 'on' then
  raise exception 'Use set_assessment_status to change examination status';
 end if;
 if old.status='locked' and new.status is distinct from 'archived' then raise exception 'Locked examinations cannot be reopened'; end if;
 return new;
end $$;
drop trigger if exists trg_guard_school_assessment_status_change on public.school_assessments;
create trigger trg_guard_school_assessment_status_change before update of status on public.school_assessments for each row execute function public.guard_school_assessment_status_change();
