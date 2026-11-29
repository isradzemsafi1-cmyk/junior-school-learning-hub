-- V7.0: tighten execute grants for timetable SECURITY DEFINER routines.
-- Trigger functions execute through their trigger and do not need client EXECUTE grants.
begin;
revoke execute on function public.guard_timetable_entry_version_state() from public, anon, authenticated;
-- Validation and publication are authenticated school-workspace operations.
-- Their function bodies independently check school membership and role.
revoke execute on function public.validate_timetable_version(uuid) from public, anon;
revoke execute on function public.publish_timetable_version(uuid) from public, anon;
grant execute on function public.validate_timetable_version(uuid) to authenticated;
grant execute on function public.publish_timetable_version(uuid) to authenticated;
commit;
