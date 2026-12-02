-- V6.22: secure teacher class/stream assignments and scoped learner/mark access.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;
-- Apply after migrations 001-014 on the V6 development Supabase project.
-- Teacher identities must be linked by school leadership; never trust a browser-supplied role.

create table if not exists public.teacher_class_assignments (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  teacher_id uuid not null references public.staff_profiles(id) on delete cascade,
  grade_id uuid not null references public.school_grades(id) on delete cascade,
  stream_id uuid,
  active boolean not null default true,
  assigned_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  foreign key (grade_id) references public.school_grades(id) on delete cascade,
  foreign key (stream_id) references public.school_streams(id) on delete cascade
);
 
create or replace function public.guard_teacher_class_assignment()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
  if not exists(select 1 from public.staff_profiles sp where sp.id=new.teacher_id and sp.school_id=new.school_id and sp.active) then
    raise exception 'Teacher staff profile must be active and belong to this school';
  end if;
  if not exists(select 1 from public.school_grades g where g.id=new.grade_id and g.school_id=new.school_id) then
    raise exception 'Grade must belong to this school';
  end if;
  if new.stream_id is not null and not exists(select 1 from public.school_streams st where st.id=new.stream_id and st.school_id=new.school_id and st.grade_id=new.grade_id) then
    raise exception 'Stream must belong to this school and selected grade';
  end if;
  return new;
end $$;
drop trigger if exists trg_guard_teacher_class_assignment on public.teacher_class_assignments;
create trigger trg_guard_teacher_class_assignment before insert or update on public.teacher_class_assignments
for each row execute function public.guard_teacher_class_assignment();
create unique index if not exists teacher_class_assignment_unique
on public.teacher_class_assignments(teacher_id, grade_id, coalesce(stream_id, '00000000-0000-0000-0000-000000000000'::uuid));
create index if not exists teacher_class_assignment_lookup
on public.teacher_class_assignments(school_id, teacher_id, grade_id, stream_id) where active;
create unique index if not exists staff_profiles_auth_user_unique
on public.staff_profiles(auth_user_id) where auth_user_id is not null;

alter table public.teacher_class_assignments enable row level security;
create policy "school leaders manage teacher class assignments"
on public.teacher_class_assignments for select to authenticated
using (public.has_school_role(school_id,array['school_owner','director','headteacher','deputy_headteacher','dos','administrator','registrar']));
create policy "teachers read own class assignments"
on public.teacher_class_assignments for select to authenticated
using (exists (
  select 1 from public.staff_profiles sp
  where sp.id=teacher_class_assignments.teacher_id
    and sp.school_id=teacher_class_assignments.school_id
    and sp.auth_user_id=auth.uid() and sp.active=true
));

create or replace function private.teacher_has_class_scope(
  p_school_id uuid, p_grade_id uuid, p_stream_id uuid
) returns boolean
language sql stable security definer set search_path='' as $$
  select public.is_school_member(p_school_id) and (
    public.has_school_role(p_school_id,array['school_owner','director','headteacher','deputy_headteacher','dos','administrator','registrar'])
    or exists (
      select 1 from public.teacher_class_assignments tca
      join public.staff_profiles sp on sp.id=tca.teacher_id and sp.school_id=tca.school_id
      where tca.school_id=p_school_id and tca.grade_id=p_grade_id and tca.active
        and (tca.stream_id is null or tca.stream_id is not distinct from p_stream_id)
        and sp.auth_user_id=auth.uid() and sp.active
    )
  );
$$;

create or replace function private.can_access_assessment_component(
  p_school_id uuid, p_assessment_id uuid, p_component_id uuid
) returns boolean
language sql stable security definer set search_path='' as $$
  select public.is_school_member(p_school_id) and (
    public.has_school_role(p_school_id,array['school_owner','director','headteacher','deputy_headteacher','dos','administrator','registrar'])
    or exists (
      select 1
      from public.staff_profiles sp
      join public.teacher_learning_areas tla
        on tla.teacher_id=sp.id and tla.school_id=sp.school_id and tla.qualified=true
      join public.assessment_components ac
        on ac.learning_area_id=tla.learning_area_id and ac.school_id=tla.school_id
      join public.school_assessments sa
        on sa.id=ac.assessment_id and sa.school_id=ac.school_id
      join public.teacher_class_assignments tca
        on tca.teacher_id=sp.id and tca.school_id=sp.school_id
        and tca.grade_id=sa.grade_id and tca.active
      where sp.school_id=p_school_id and sp.auth_user_id=auth.uid() and sp.active
        and ac.id=p_component_id and ac.assessment_id=p_assessment_id
        and sa.grade_id is not null
    )
  );
$$;

create or replace function private.can_access_assessment_mark(
  p_school_id uuid, p_assessment_id uuid, p_component_id uuid, p_learner_id uuid
) returns boolean
language sql stable security definer set search_path='' as $$
  select private.can_access_assessment_component(p_school_id,p_assessment_id,p_component_id)
    and exists (
      select 1 from public.learners l
      join public.school_assessments sa on sa.id=p_assessment_id and sa.school_id=p_school_id
      where l.id=p_learner_id and l.school_id=p_school_id
        and (sa.grade_id is null or l.grade_id=sa.grade_id)
        and private.teacher_has_class_scope(p_school_id,l.grade_id,l.stream_id)
    );
$$;

revoke all on function private.teacher_has_class_scope(uuid,uuid,uuid) from public;
revoke all on function private.can_access_assessment_component(uuid,uuid,uuid) from public;
revoke all on function private.can_access_assessment_mark(uuid,uuid,uuid,uuid) from public;
grant execute on function private.teacher_has_class_scope(uuid,uuid,uuid) to authenticated;
grant execute on function private.can_access_assessment_component(uuid,uuid,uuid) to authenticated;
grant execute on function private.can_access_assessment_mark(uuid,uuid,uuid,uuid) to authenticated;

-- Remove the original all-members learner visibility policy. Leaders retain school-wide access;
-- teachers can see only learners in their assigned grade and (if specified) stream.
drop policy if exists "school members read learners" on public.learners;
create policy "school leaders read all learners"
on public.learners for select to authenticated
using (public.has_school_role(school_id,array['school_owner','director','headteacher','deputy_headteacher','dos','administrator','registrar','auditor']));
create policy "teachers read assigned learners"
on public.learners for select to authenticated
using (
  exists (
    select 1 from public.staff_profiles sp
    join public.teacher_class_assignments tca on tca.teacher_id=sp.id and tca.school_id=sp.school_id
    where sp.school_id=learners.school_id and sp.auth_user_id=auth.uid()
      and sp.active and tca.active and tca.grade_id=learners.grade_id
      and (tca.stream_id is null or tca.stream_id is not distinct from learners.stream_id)
  )
);

-- Remove legacy permissive policies. PostgreSQL combines permissive policies with OR,
-- so leaving these in place would silently defeat the narrower assignment policies.
drop policy if exists "marks authorised staff read" on public.assessment_marks;
drop policy if exists "marks authorised staff insert" on public.assessment_marks;
drop policy if exists "marks authorised staff update" on public.assessment_marks;
drop policy if exists "report snapshots authorised read" on public.report_card_snapshots;

-- Replace component-only mark policies with learner + class + learning-area scoped policies.
drop policy if exists "marks assigned staff read" on public.assessment_marks;
drop policy if exists "marks assigned staff insert" on public.assessment_marks;
drop policy if exists "marks assigned staff update" on public.assessment_marks;
create policy "marks assigned scope read" on public.assessment_marks
for select to authenticated using (
  private.can_access_assessment_mark(school_id,assessment_id,component_id,learner_id)
);
create policy "marks assigned scope insert" on public.assessment_marks
for insert to authenticated with check (
  private.can_access_assessment_mark(school_id,assessment_id,component_id,learner_id)
  and entered_by=auth.uid()
);
create policy "marks assigned scope update" on public.assessment_marks
for update to authenticated using (
  private.can_access_assessment_mark(school_id,assessment_id,component_id,learner_id)
) with check (
  private.can_access_assessment_mark(school_id,assessment_id,component_id,learner_id)
  and entered_by=auth.uid()
);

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

-- Link an existing staff register entry to an existing teacher account.
create or replace function private.link_teacher_account(p_staff_id uuid,p_user_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_school uuid; v_role text; v_email text;
begin
  select school_id,email into v_school,v_email from public.staff_profiles
    where id=p_staff_id and active for update;
  if not found then raise exception 'Active staff record not found'; end if;
  if not public.has_school_role(v_school,array['school_owner','director','headteacher','administrator']) then
    raise exception 'Only school leadership can link teacher accounts';
  end if;
  if not exists(select 1 from auth.users where id=p_user_id) then raise exception 'Auth account not found'; end if;
  if exists(select 1 from public.school_memberships where school_id=v_school and user_id=p_user_id and role<>'teacher') then
    raise exception 'This account already has a different role in this school; use the authorised role-management process';
  end if;
  update public.staff_profiles set auth_user_id=p_user_id where id=p_staff_id and school_id=v_school;
  insert into public.school_memberships(school_id,user_id,role,active)
    values(v_school,p_user_id,'teacher',true)
    on conflict(school_id,user_id) do update set active=true
    where public.school_memberships.role='teacher';
  insert into public.audit_events(school_id,actor_user_id,action,entity_table,entity_id,reason)
    values(v_school,auth.uid(),'teacher_account_linked','staff_profiles',p_staff_id::text,'Teacher account linked by school leadership');
  return jsonb_build_object('linked',true,'staff_id',p_staff_id,'user_id',p_user_id);
end $$;
revoke all on function private.link_teacher_account(uuid,uuid) from public,anon;
grant execute on function private.link_teacher_account(uuid,uuid) to authenticated;

-- Assign a teacher to a grade and optionally a specific stream.
create or replace function private.assign_teacher_class(
  p_staff_id uuid,p_grade_id uuid,p_stream_id uuid default null
) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_school uuid; v_role text;
begin
  select school_id into v_school from public.staff_profiles where id=p_staff_id and active for update;
  if not found then raise exception 'Active staff record not found'; end if;
  if not public.has_school_role(v_school,array['school_owner','director','headteacher','administrator']) then
    raise exception 'Only school leadership can assign classes';
  end if;
  if not exists(select 1 from public.school_grades where id=p_grade_id and school_id=v_school) then raise exception 'Grade does not belong to this school'; end if;
  if p_stream_id is not null and not exists(select 1 from public.school_streams where id=p_stream_id and school_id=v_school and grade_id=p_grade_id) then
    raise exception 'Stream must belong to the selected grade';
  end if;
  update public.teacher_class_assignments
    set active=true,assigned_by=auth.uid()
    where school_id=v_school and teacher_id=p_staff_id and grade_id=p_grade_id
      and stream_id is not distinct from p_stream_id;
  if not found then
    insert into public.teacher_class_assignments(school_id,teacher_id,grade_id,stream_id,assigned_by)
      values(v_school,p_staff_id,p_grade_id,p_stream_id,auth.uid());
  end if;
  insert into public.audit_events(school_id,actor_user_id,action,entity_table,entity_id,reason)
    values(v_school,auth.uid(),'teacher_class_assigned','teacher_class_assignments',p_staff_id::text,'Class assignment created');
  return jsonb_build_object('assigned',true,'staff_id',p_staff_id,'grade_id',p_grade_id,'stream_id',p_stream_id);
end $$;
revoke all on function private.assign_teacher_class(uuid,uuid,uuid) from public,anon;
grant execute on function private.assign_teacher_class(uuid,uuid,uuid) to authenticated;

-- Teacher may register learners only in the teacher's assigned class/stream.
create or replace function private.teacher_register_learner(
  p_admission_number text,p_full_name text,p_grade_id uuid,p_stream_id uuid default null
) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_school uuid; v_id uuid;
begin
  select school_id into v_school from public.school_memberships
    where user_id=auth.uid() and active and role='teacher' limit 1;
  if v_school is null then raise exception 'Teacher school membership not found'; end if;
  if not private.teacher_has_class_scope(v_school,p_grade_id,p_stream_id) then raise exception 'You are not assigned to this class or stream'; end if;
  if nullif(btrim(p_admission_number),'') is null or nullif(btrim(p_full_name),'') is null then raise exception 'Admission number and learner name are required'; end if;
  insert into public.learners(school_id,admission_number,full_name,grade_id,stream_id,enrolment_status)
    values(v_school,btrim(p_admission_number),btrim(p_full_name),p_grade_id,p_stream_id,'active')
    returning id into v_id;
  insert into public.audit_events(school_id,actor_user_id,action,entity_table,entity_id,reason)
    values(v_school,auth.uid(),'learner_registered_by_teacher','learners',v_id::text,'Learner registered in assigned class');
  return jsonb_build_object('learner_id',v_id,'registered',true);
end $$;
revoke all on function private.teacher_register_learner(text,text,uuid,uuid) from public,anon;
grant execute on function private.teacher_register_learner(text,text,uuid,uuid) to authenticated;


-- Link by the teacher's already-registered account email; no user ID needs to be copied.
create or replace function private.link_teacher_account_by_email(p_staff_id uuid,p_email text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_school uuid; v_user uuid; v_count integer;
begin
  select school_id into v_school from public.staff_profiles where id=p_staff_id and active for update;
  if not found then raise exception 'Active staff record not found'; end if;
  if not public.has_school_role(v_school,array['school_owner','director','headteacher','administrator']) then
    raise exception 'Only school leadership can link teacher accounts';
  end if;
  select count(*),(array_agg(id))[1] into v_count,v_user from auth.users where lower(email)=lower(btrim(p_email));
  if v_count=0 then raise exception 'No registered account found for that email. Ask the teacher to create an account first.'; end if;
  if v_count>1 then raise exception 'More than one account matched this email. Contact platform support.'; end if;
  return private.link_teacher_account(p_staff_id,v_user);
end $$;
revoke all on function private.link_teacher_account_by_email(uuid,text) from public,anon;
grant execute on function private.link_teacher_account_by_email(uuid,text) to authenticated;

create or replace function private.assign_teacher_learning_area(p_staff_id uuid,p_learning_area_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_school uuid;
begin
  select school_id into v_school from public.staff_profiles where id=p_staff_id and active for update;
  if not found then raise exception 'Active staff record not found'; end if;
  if not public.has_school_role(v_school,array['school_owner','director','headteacher','administrator']) then
    raise exception 'Only school leadership can assign learning areas';
  end if;
  if not exists(select 1 from public.learning_areas where id=p_learning_area_id and school_id=v_school) then
    raise exception 'Learning area does not belong to this school';
  end if;
  insert into public.teacher_learning_areas(school_id,teacher_id,learning_area_id,qualified)
    values(v_school,p_staff_id,p_learning_area_id,true)
    on conflict(teacher_id,learning_area_id) do update set qualified=true;
  insert into public.audit_events(school_id,actor_user_id,action,entity_table,entity_id,reason)
    values(v_school,auth.uid(),'teacher_learning_area_assigned','teacher_learning_areas',p_staff_id::text,'Learning area assigned by school leadership');
  return jsonb_build_object('assigned',true,'staff_id',p_staff_id,'learning_area_id',p_learning_area_id);
end $$;
revoke all on function private.assign_teacher_learning_area(uuid,uuid) from public,anon;
grant execute on function private.assign_teacher_learning_area(uuid,uuid) to authenticated;


-- Public RPC entry points are SECURITY INVOKER wrappers. Privileged implementations and
-- RLS helper functions remain in the non-exposed private schema.
create or replace function public.link_teacher_account_by_email(p_staff_id uuid,p_email text)
returns jsonb language sql security invoker set search_path='' as $$
  select private.link_teacher_account_by_email(p_staff_id,p_email);
$$;
create or replace function public.assign_teacher_class(p_staff_id uuid,p_grade_id uuid,p_stream_id uuid default null)
returns jsonb language sql security invoker set search_path='' as $$
  select private.assign_teacher_class(p_staff_id,p_grade_id,p_stream_id);
$$;
create or replace function public.assign_teacher_learning_area(p_staff_id uuid,p_learning_area_id uuid)
returns jsonb language sql security invoker set search_path='' as $$
  select private.assign_teacher_learning_area(p_staff_id,p_learning_area_id);
$$;
create or replace function public.teacher_register_learner(p_admission_number text,p_full_name text,p_grade_id uuid,p_stream_id uuid default null)
returns jsonb language sql security invoker set search_path='' as $$
  select private.teacher_register_learner(p_admission_number,p_full_name,p_grade_id,p_stream_id);
$$;
revoke all on function public.link_teacher_account_by_email(uuid,text) from public,anon;
revoke all on function public.assign_teacher_class(uuid,uuid,uuid) from public,anon;
revoke all on function public.assign_teacher_learning_area(uuid,uuid) from public,anon;
revoke all on function public.teacher_register_learner(text,text,uuid,uuid) from public,anon;
grant execute on function public.link_teacher_account_by_email(uuid,text) to authenticated;
grant execute on function public.assign_teacher_class(uuid,uuid,uuid) to authenticated;
grant execute on function public.assign_teacher_learning_area(uuid,uuid) to authenticated;
grant execute on function public.teacher_register_learner(text,text,uuid,uuid) to authenticated;

grant execute on function private.teacher_has_class_scope(uuid,uuid,uuid) to authenticated;
grant execute on function private.can_access_assessment_component(uuid,uuid,uuid) to authenticated;
grant execute on function private.can_access_assessment_mark(uuid,uuid,uuid,uuid) to authenticated;
grant execute on function private.link_teacher_account(uuid,uuid) to authenticated;
grant execute on function private.link_teacher_account_by_email(uuid,text) to authenticated;
grant execute on function private.assign_teacher_class(uuid,uuid,uuid) to authenticated;
grant execute on function private.assign_teacher_learning_area(uuid,uuid) to authenticated;
grant execute on function private.teacher_register_learner(text,text,uuid,uuid) to authenticated;
