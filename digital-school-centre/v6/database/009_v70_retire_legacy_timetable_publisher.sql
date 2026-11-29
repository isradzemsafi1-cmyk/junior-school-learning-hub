-- V7.0: retire the legacy publication RPC.
-- V6.9 publication must go through validate_timetable_version and
-- publish_timetable_version so the slot ledger, qualifications and workload
-- limits are checked atomically before a timetable becomes visible.
revoke execute on function public.publish_timetable(uuid) from public, anon, authenticated;
