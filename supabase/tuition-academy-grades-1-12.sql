-- AI Virtual Academy: extend published online assessments to Grades 1–12.
-- Run once in the Supabase SQL Editor after tuition_assessments has been created.
-- Existing Grade 7–9 assessment records remain valid.

begin;

alter table public.tuition_assessments
  drop constraint if exists tuition_assessments_grade_check;

alter table public.tuition_assessments
  add constraint tuition_assessments_grade_check
  check (grade between 1 and 12);

commit;
