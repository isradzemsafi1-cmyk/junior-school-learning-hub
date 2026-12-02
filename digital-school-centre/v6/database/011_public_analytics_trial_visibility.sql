-- V6.10.1: allow a school in active trial to share explicitly published aggregate analytics.
-- Suspended and closed schools remain hidden. Publishing still requires authorised leadership.
create or replace function public.get_public_exam_analytics(p_school_slug text)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select case when s.id is null then null else jsonb_build_object(
    'school_name', s.display_name,
    'county', s.county,
    'assessments', coalesce((
      select jsonb_agg(
        jsonb_build_object('published_at', p.published_at, 'snapshot', p.snapshot)
        order by p.published_at desc
      )
      from public.public_exam_analytics p
      where p.school_id = s.id
    ), '[]'::jsonb)
  ) end
  from public.schools s
  where s.slug = lower(trim(p_school_slug))
    and s.status in ('active', 'trial')
  limit 1;
$$;
revoke all on function public.get_public_exam_analytics(text) from public;
grant execute on function public.get_public_exam_analytics(text) to anon, authenticated;
