-- DEPLOYMENT BLOCKER — NOT APPLIED AUTOMATICALLY.
-- Review against the live schema, then run once in the Supabase SQL Editor BEFORE
-- merging the change that stops the browser sending `role` to tuition_profiles.
--
-- Why: the tuition_profiles table definition and its RLS policies are not in this
-- repository, so it cannot be confirmed that (a) new rows default to 'learner' or
-- (b) a signed-in user cannot set or change their own role. This script does not
-- create or change any RLS policy; it only adds a column default and a narrow
-- trigger so browser (anon/authenticated) requests can never choose a role.
-- Server code using the service-role key (netlify/functions/admin-api.mjs) and the
-- SQL Editor are unaffected and remain the only way to grant teacher/admin.
--
-- Pre-checks (run first and review the output):
--   select column_name, data_type, column_default, is_nullable
--     from information_schema.columns
--    where table_schema = 'public' and table_name = 'tuition_profiles' and column_name = 'role';
--   select role, count(*) from public.tuition_profiles group by role;
--   select polname, polcmd, pg_get_expr(polqual, polrelid) as using_expr,
--          pg_get_expr(polwithcheck, polrelid) as check_expr
--     from pg_policy where polrelid = 'public.tuition_profiles'::regclass;

begin;

alter table public.tuition_profiles alter column role set default 'learner';
update public.tuition_profiles set role = 'learner' where role is null;

create or replace function public.tuition_profiles_guard_role()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  -- Requests made with a browser session (PostgREST anon/authenticated roles).
  if coalesce(auth.role(), '') in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.role := 'learner';
    elsif new.role is distinct from old.role then
      raise exception 'The account role can only be changed by an administrator.'
        using errcode = '42501';
    end if;
  end if;
  if new.role is null then
    new.role := 'learner';
  end if;
  return new;
end;
$$;

drop trigger if exists tuition_profiles_role_guard on public.tuition_profiles;
create trigger tuition_profiles_role_guard
before insert or update on public.tuition_profiles
for each row execute function public.tuition_profiles_guard_role();

commit;
