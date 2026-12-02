-- V6.19: allow invitations only for currently supported staff workspace roles.
create or replace function public.create_school_invitation(p_email text,p_role text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_school uuid;v_id uuid;v_code uuid;
begin
 select school_id into v_school from public.school_memberships where user_id=auth.uid() and active=true order by created_at limit 1;
 if v_school is null then raise exception 'No active school membership'; end if;
 if not public.has_school_role(v_school,array['school_owner','director','headteacher','administrator']) then raise exception 'Only school leadership can invite users'; end if;
 if lower(trim(coalesce(p_email,''))) !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception 'Enter a valid email address'; end if;
 if p_role not in ('director','headteacher','deputy_headteacher','dos','administrator','registrar','teacher','class_teacher','bursar','accountant','librarian','transport_manager','storekeeper','auditor') then raise exception 'This role is not available for invitation in the current release'; end if;
 insert into public.school_invitations(school_id,email,role,invited_by) values(v_school,lower(trim(p_email)),p_role,auth.uid()) returning id,invitation_code into v_id,v_code;
 return jsonb_build_object('id',v_id,'email',lower(trim(p_email)),'role',p_role,'invitation_code',v_code,'expires_in_days',14);
end $$;
revoke all on function public.create_school_invitation(text,text) from public,anon;
grant execute on function public.create_school_invitation(text,text) to authenticated;