-- V6.16: invitation acceptance is restricted to accounts without another active school membership.
create or replace function public.accept_school_invitation(p_invitation_code uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare i public.school_invitations%rowtype; v_email text;
begin
 if auth.uid() is null then raise exception 'Sign in before accepting an invitation'; end if;
 select lower(email) into v_email from auth.users where id=auth.uid();
 select * into i from public.school_invitations where invitation_code=p_invitation_code for update;
 if not found then raise exception 'Invitation code not found'; end if;
 if i.status<>'pending' or i.expires_at<now() then raise exception 'Invitation is no longer valid'; end if;
 if v_email is distinct from lower(i.email) then raise exception 'Sign in using the invited email address'; end if;
 if exists(select 1 from public.school_memberships where school_id=i.school_id and user_id=auth.uid() and active=true) then
  update public.school_invitations set status='accepted',accepted_by=auth.uid(),accepted_at=now() where id=i.id;
  return jsonb_build_object('accepted',true,'school_id',i.school_id,'role',i.role,'already_member',true);
 end if;
 if exists(select 1 from public.school_memberships where user_id=auth.uid() and active=true) then raise exception 'This account already belongs to another school. Use a separate account for each school workspace in this release.'; end if;
 insert into public.school_memberships(school_id,user_id,role,active) values(i.school_id,auth.uid(),i.role,true);
 update public.school_invitations set status='accepted',accepted_by=auth.uid(),accepted_at=now() where id=i.id;
 insert into public.audit_events(school_id,actor_user_id,action,entity_table,entity_id,reason) values(i.school_id,auth.uid(),'school_invitation_accepted','school_memberships',auth.uid()::text,'Invitation accepted by matching email address');
 return jsonb_build_object('accepted',true,'school_id',i.school_id,'role',i.role);
end $$;
revoke all on function public.accept_school_invitation(uuid) from public,anon;
grant execute on function public.accept_school_invitation(uuid) to authenticated;