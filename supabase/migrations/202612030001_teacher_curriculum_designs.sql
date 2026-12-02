create table if not exists public.teacher_curriculum_designs(id uuid primary key default gen_random_uuid(),grade text not null check(grade ~ '^Grade (1[0-2]|[1-9])$'),learning_area text not null,pathway text,source_name text not null,design_version text,source_url text,content jsonb not null default '{}'::jsonb,created_by uuid not null references auth.users(id) on delete cascade,created_at timestamptz not null default now(),constraint teacher_curriculum_designs_content_object check(jsonb_typeof(content)='object'));
create index if not exists teacher_curriculum_designs_lookup_idx on public.teacher_curriculum_designs(grade,learning_area,pathway,created_at desc);
alter table public.teacher_curriculum_designs enable row level security;
drop policy if exists "Signed-in teachers can read shared curriculum designs" on public.teacher_curriculum_designs;
create policy "Signed-in teachers can read shared curriculum designs" on public.teacher_curriculum_designs for select to authenticated using(true);
drop policy if exists "Teachers can share reviewed curriculum designs" on public.teacher_curriculum_designs;
create policy "Teachers can share reviewed curriculum designs" on public.teacher_curriculum_designs for insert to authenticated with check(auth.uid()=created_by);
drop policy if exists "Authors can update their curriculum designs" on public.teacher_curriculum_designs;
create policy "Authors can update their curriculum designs" on public.teacher_curriculum_designs for update to authenticated using(auth.uid()=created_by) with check(auth.uid()=created_by);