-- V6.21: CBC achievement code defaults for schools using the eight-level framework.
-- Uses the platform reference ranges already defined in 001_v6_foundation.sql.
-- Schools with custom grading bands are left unchanged.
do $$
declare
  s record;
  band_count integer;
  generic_count integer;
begin
  for s in select id from public.schools loop
    select count(*) into band_count
    from public.school_assessment_bands
    where school_id = s.id;

    select count(*) into generic_count
    from public.school_assessment_bands
    where school_id = s.id
      and name in ('Exceeding','Meeting','Approaching','Below');

    if band_count = 0 or (band_count = 4 and generic_count = 4) then
      delete from public.school_assessment_bands where school_id = s.id;

      insert into public.school_assessment_bands
        (school_id, name, min_percent, max_percent, sort_order)
      values
        (s.id, 'EE1', 90, 100, 1),
        (s.id, 'EE2', 75, 89.99, 2),
        (s.id, 'ME1', 58, 74.99, 3),
        (s.id, 'ME2', 41, 57.99, 4),
        (s.id, 'AE1', 31, 40.99, 5),
        (s.id, 'AE2', 21, 30.99, 6),
        (s.id, 'BE1', 11, 20.99, 7),
        (s.id, 'BE2', 0, 10.99, 8);
    end if;
  end loop;
end $$;

comment on table public.school_assessment_bands is
'School-configurable achievement bands. The V6 CBC analytics module recognises EE1, EE2, ME1, ME2, AE1, AE2, BE1 and BE2 as achievement codes. Schools must verify applicable official thresholds before approving reports.';
