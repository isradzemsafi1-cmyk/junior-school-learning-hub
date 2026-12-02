-- V6.25: keep membership lookup SECURITY DEFINER helpers out of the exposed API schema.
create or replace function private.is_school_member(target_school uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select exists (
    select 1 from public.school_memberships m
    where m.school_id=target_school and m.user_id=auth.uid() and m.active=true
  );
$$;
create or replace function private.has_school_role(target_school uuid,allowed_roles text[])
returns boolean language sql stable security definer set search_path='' as $$
  select exists (
    select 1 from public.school_memberships m
    where m.school_id=target_school and m.user_id=auth.uid()
      and m.active=true and m.role=any(allowed_roles)
  );
$$;
revoke all on function private.is_school_member(uuid) from public,anon;
revoke all on function private.has_school_role(uuid,text[]) from public,anon;
grant execute on function private.is_school_member(uuid) to authenticated;
grant execute on function private.has_school_role(uuid,text[]) to authenticated;

create or replace function public.is_school_member(target_school uuid)
returns boolean language sql stable security invoker set search_path='' as $$
  select private.is_school_member(target_school);
$$;
create or replace function public.has_school_role(target_school uuid,allowed_roles text[])
returns boolean language sql stable security invoker set search_path='' as $$
  select private.has_school_role(target_school,allowed_roles);
$$;
revoke all on function public.is_school_member(uuid) from public,anon;
revoke all on function public.has_school_role(uuid,text[]) from public,anon;
grant execute on function public.is_school_member(uuid) to authenticated;
grant execute on function public.has_school_role(uuid,text[]) to authenticated;
