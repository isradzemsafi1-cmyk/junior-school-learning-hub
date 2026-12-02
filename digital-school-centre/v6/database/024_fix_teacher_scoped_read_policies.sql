-- V6.24: evaluate teacher class scope through the private definer helper.
-- Direct joins to staff_profiles are subject to staff-profile RLS and hide the teacher's
-- own profile from teacher accounts, causing false denials in learner/report reads.
drop policy if exists "teachers read assigned learners" on public.learners;
create policy "teachers read assigned learners"
on public.learners for select to authenticated
using (private.teacher_has_class_scope(school_id,grade_id,stream_id));

drop policy if exists "report snapshots leaders and assigned teachers read" on public.report_card_snapshots;
create policy "report snapshots leaders and assigned teachers read"
on public.report_card_snapshots for select to authenticated
using (
  public.has_school_role(school_id,array['school_owner','director','headteacher','deputy_headteacher','dos','administrator','registrar','auditor'])
  or exists (
    select 1 from public.learners l
    where l.id=report_card_snapshots.learner_id and l.school_id=report_card_snapshots.school_id
      and private.teacher_has_class_scope(report_card_snapshots.school_id,l.grade_id,l.stream_id)
  )
);
