-- Assignment manager enhancements for Junior School Learning Hub
-- Adds teacher question-paper attachments and secure learner ranking.
alter table public.tuition_assignments
  add column if not exists questions text not null default '',
  add column if not exists attachment_path text,
  add column if not exists attachment_name text;

create index if not exists tuition_assignments_grade_published_due_idx
  on public.tuition_assignments (grade, published, due_at);

create index if not exists tuition_submissions_assignment_score_idx
  on public.tuition_submissions (assignment_id, score desc);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'tuition-assignment-files',
  'tuition-assignment-files',
  false,
  15728640,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'image/jpeg',
    'image/png'
  ]
)
on conflict (id) do update set
  public = false,
  file_size_limit = 15728640,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "tuition teachers upload assignment files" on storage.objects;
create policy "tuition teachers upload assignment files"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'tuition-assignment-files'
  and (storage.foldername(name))[1] = auth.uid()::text
  and public.is_tuition_teacher()
);

drop policy if exists "tuition assignment files visible to assigned learners and teachers" on storage.objects;
create policy "tuition assignment files visible to assigned learners and teachers"
on storage.objects for select to authenticated
using (
  bucket_id = 'tuition-assignment-files'
  and exists (
    select 1 from public.tuition_assignments a
    where a.attachment_path = objects.name
      and (
        public.can_teach_tuition(a.grade, a.subject)
        or (
          a.published = true
          and exists (
            select 1 from public.tuition_profiles p
            where p.id = auth.uid()
              and p.role = 'learner'
              and p.grade = a.grade
          )
        )
      )
  )
);

create or replace function public.get_tuition_assignment_rank(p_submission_id uuid)
returns table(rank bigint, class_size bigint)
language sql
stable
security definer
set search_path = public
as $$
  with target as (
    select s.assignment_id
    from public.tuition_submissions s
    where s.id = p_submission_id
      and s.learner_id = auth.uid()
      and s.status = 'marked'
      and s.score is not null
  ),
  ranked as (
    select s.id,
           rank() over (order by s.score desc) as learner_rank,
           count(*) over () as total_learners
    from public.tuition_submissions s
    join target t on t.assignment_id = s.assignment_id
    where s.status = 'marked' and s.score is not null
  )
  select r.learner_rank, r.total_learners
  from ranked r
  where r.id = p_submission_id;
$$;

revoke all on function public.get_tuition_assignment_rank(uuid) from public;
grant execute on function public.get_tuition_assignment_rank(uuid) to authenticated;
