-- V6.26: trigger-only SECURITY DEFINER functions are not RPC endpoints.
-- Existing triggers continue to invoke these functions; clients must not call them directly.
revoke all on function public.guard_assessment_component_write() from public,anon,authenticated;
revoke all on function public.guard_assessment_mark_write() from public,anon,authenticated;
revoke all on function public.guard_locked_assessment_marks() from public,anon,authenticated;
revoke all on function public.guard_school_assessment_status_change() from public,anon,authenticated;
