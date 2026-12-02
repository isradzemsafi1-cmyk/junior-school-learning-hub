-- V6.23: close legacy permissive teacher policies that would OR with scoped policies.
-- Apply after V6.22. This migration is safe when legacy policies are already absent.
drop policy if exists "marks authorised staff read" on public.assessment_marks;
drop policy if exists "marks authorised staff insert" on public.assessment_marks;
drop policy if exists "marks authorised staff update" on public.assessment_marks;
drop policy if exists "marks assigned staff read" on public.assessment_marks;
drop policy if exists "marks assigned staff insert" on public.assessment_marks;
drop policy if exists "marks assigned staff update" on public.assessment_marks;

drop policy if exists "report snapshots authorised read" on public.report_card_snapshots;
drop policy if exists "report snapshots leaders and assigned teachers read" on public.report_card_snapshots;

create policy "report snapshots leaders and assigned teachers read"
on public.report_card_snapshots for select to authenticated
using (
  public.has_school_role(school_id,array['school_owner','director','headteacher','deputy_headteacher','dos','administrator','registrar','auditor'])
  or exists (
    select 1 from public.learners l
    join public.staff_profiles sp on sp.school_id=l.school_id and sp.auth_user_id=auth.uid() and sp.active
    join public.teacher_class_assignments tca on tca.school_id=sp.school_id and tca.teacher_id=sp.id and tca.active
    where l.id=report_card_snapshots.learner_id and l.school_id=report_card_snapshots.school_id
      and tca.grade_id=l.grade_id
      and (tca.stream_id is null or tca.stream_id is not distinct from l.stream_id)
  )
);
