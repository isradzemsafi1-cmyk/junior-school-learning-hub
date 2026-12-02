-- V6.12: enforce examination integrity and add email-bound school invitations.
create or replace function public.guard_assessment_mark_write()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare v_status text; v_school uuid; v_mode text; v_component_max numeric;
begin
 if tg_op='DELETE' then select status,school_id into v_status,v_school from public.school_assessments where id=old.assessment_id;
 else select status,school_id into v_status,v_school from public.school_assessments where id=new.assessment_id; end if;
 if v_status is distinct from 'open' then raise exception 'Marks can only be changed while an examination is OPEN (current status: %)',coalesce(v_status,'missing'); end if;
 if tg_op<>'DELETE' then
  if new.school_id<>v_school then raise exception 'Assessment and mark must belong to the same school'; end if;
  select scoring_mode,maximum_score into v_mode,v_component_max from public.assessment_components where id=new.component_id and assessment_id=new.assessment_id and school_id=new.school_id;
  if not found then raise exception 'Component does not belong to this examination'; end if;
  if v_mode='numeric' then
   if new.raw_score is not null and (new.raw_score<0 or new.maximum_score is null or new.maximum_score<=0 or new.raw_score>new.maximum_score) then raise exception 'Invalid numeric score'; end if;
   if new.maximum_score is not null and v_component_max is not null and new.maximum_score<>v_component_max then raise exception 'Maximum score must match the component maximum (%)',v_component_max; end if;
  elsif new.raw_score is not null then raise exception 'Use a descriptor or evidence for non-numeric components'; end if;
  if new.raw_score is null and nullif(btrim(coalesce(new.achievement_code,'')),'') is null and nullif(btrim(coalesce(new.evidence_reference,'')),'') is null then raise exception 'Enter a score, achievement descriptor or evidence reference'; end if;
 end if;
 if tg_op='DELETE' then return old; else return new; end if;
end $$;
drop trigger if exists trg_guard_assessment_mark_write on public.assessment_marks;
create trigger trg_guard_assessment_mark_write before insert or update or delete on public.assessment_marks for each row execute function public.guard_assessment_mark_write();

create or replace function public.guard_assessment_component_write()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare v_status text;
begin
 if tg_op='DELETE' then select status into v_status from public.school_assessments where id=old.assessment_id;
 else select status into v_status from public.school_assessments where id=new.assessment_id; end if;
 if v_status is distinct from 'draft' then raise exception 'Components can only be changed while the examination is DRAFT'; end if;
 if tg_op='DELETE' then return old; else return new; end if;
end $$;
drop trigger if exists trg_guard_assessment_component_write on public.assessment_components;
create trigger trg_guard_assessment_component_write before insert or update or delete on public.assessment_components for each row execute function public.guard_assessment_component_write();

create table if not exists public.school_invitations(
 id uuid primary key default gen_random_uuid(), school_id uuid not null references public.schools(id) on delete cascade,
 email text not null, role text not null check(role in ('director','headteacher','deputy_headteacher','dos','administrator','registrar','teacher','class_teacher','bursar','accountant','librarian','transport_manager','storekeeper','auditor')),
 invitation_code uuid not null unique default gen_random_uuid(),
 status text not null default 'pending' check(status in ('pending','accepted','revoked','expired')),
 invited_by uuid not null references auth.users(id), expires_at timestamptz not null default(now()+interval '14 days'),
 accepted_by uuid references auth.users(id), accepted_at timestamptz, created_at timestamptz not null default now()
);
create index if not exists idx_school_invitations_school_status on public.school_invitations(school_id,status,created_at desc);
alter table public.school_invitations enable row level security;
drop policy if exists "school leaders manage invitations" on public.school_invitations;
create policy "school leaders manage invitations" on public.school_invitations for all to authenticated
using(public.has_school_role(school_id,array['school_owner','director','headteacher','administrator']))
with check(public.has_school_role(school_id,array['school_owner','director','headteacher','administrator']));
revoke all on public.school_invitations from anon,authenticated;
grant select,insert,update on public.school_invitations to authenticated;

create or replace function public.create_school_invitation(p_email text,p_role text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_school uuid; v_id uuid; v_code uuid;
begin
 select school_id into v_school from public.school_memberships where user_id=auth.uid() and active=true order by created_at limit 1;
 if v_school is null then raise exception 'No active school membership'; end if;
 if not public.has_school_role(v_school,array['school_owner','director','headteacher','administrator']) then raise exception 'Only school leadership can invite users'; end if;
 if lower(trim(coalesce(p_email,''))) !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception 'Enter a valid email address'; end if;
 if p_role not in ('director','headteacher','deputy_headteacher','dos','administrator','registrar','teacher','class_teacher','bursar','accountant','librarian','transport_manager','storekeeper','auditor') then raise exception 'Role cannot be invited'; end if;
 insert into public.school_invitations(school_id,email,role,invited_by) values(v_school,lower(trim(p_email)),p_role,auth.uid()) returning id,invitation_code into v_id,v_code;
 return jsonb_build_object('id',v_id,'email',lower(trim(p_email)),'role',p_role,'invitation_code',v_code,'expires_in_days',14);
end $$;
create or replace function public.accept_school_invitation(p_invitation_code uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare i public.school_invitations%rowtype; v_email text;
begin
 if auth.uid() is null then raise exception 'Sign in before accepting an invitation'; end if;
 select lower(email) into v_email from auth.users where id=auth.uid();
 select * into i from public.school_invitations where invitation_code=p_invitation_code for update;
 if not found then raise exception 'Invitation code not found'; end if;
 if i.status<>'pending' or i.expires_at<now() then raise exception 'Invitation is no longer valid'; end if;
 if v_email is distinct from lower(i.email) then raise exception 'Sign in using the email address to which this invitation was issued'; end if;
 if exists(select 1 from public.school_memberships where school_id=i.school_id and user_id=auth.uid() and active=true) then
  update public.school_invitations set status='accepted',accepted_by=auth.uid(),accepted_at=now() where id=i.id;
  return jsonb_build_object('accepted',true,'school_id',i.school_id,'role',i.role,'already_member',true);
 end if;
 insert into public.school_memberships(school_id,user_id,role,active) values(i.school_id,auth.uid(),i.role,true);
 update public.school_invitations set status='accepted',accepted_by=auth.uid(),accepted_at=now() where id=i.id;
 insert into public.audit_events(school_id,actor_user_id,action,entity_table,entity_id,reason)
 values(i.school_id,auth.uid(),'school_invitation_accepted','school_memberships',auth.uid()::text,'Invitation accepted by matching email address');
 return jsonb_build_object('accepted',true,'school_id',i.school_id,'role',i.role);
end $$;
revoke all on function public.create_school_invitation(text,text) from public,anon;
revoke all on function public.accept_school_invitation(uuid) from public,anon;
grant execute on function public.create_school_invitation(text,text) to authenticated;
grant execute on function public.accept_school_invitation(uuid) to authenticated;
