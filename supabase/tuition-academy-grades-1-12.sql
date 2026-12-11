-- AI Virtual Academy: extend every tuition grade constraint to Grades 1–12.
-- Existing Grade 7–9 profiles, teacher assignments, classes, coursework and assessments remain valid.

begin;

alter table public.tuition_profiles
  drop constraint if exists tuition_profiles_grade_check;
alter table public.tuition_profiles
  add constraint tuition_profiles_grade_check
  check (grade is null or grade ~ '^Grade (1[0-2]|[1-9])$');

alter table public.tuition_teacher_assignments
  drop constraint if exists tuition_teacher_assignments_grade_check;
alter table public.tuition_teacher_assignments
  add constraint tuition_teacher_assignments_grade_check
  check (grade ~ '^Grade (1[0-2]|[1-9])$');

alter table public.tuition_assignments
  drop constraint if exists tuition_assignments_grade_check;
alter table public.tuition_assignments
  add constraint tuition_assignments_grade_check
  check (grade ~ '^Grade (1[0-2]|[1-9])$');

alter table public.tuition_class_sessions
  drop constraint if exists tuition_class_sessions_grade_check;
alter table public.tuition_class_sessions
  add constraint tuition_class_sessions_grade_check
  check (grade ~ '^Grade (1[0-2]|[1-9])$');

alter table public.tuition_assessments
  drop constraint if exists tuition_assessments_grade_check;
alter table public.tuition_assessments
  add constraint tuition_assessments_grade_check
  check (grade between 1 and 12);

commit;
