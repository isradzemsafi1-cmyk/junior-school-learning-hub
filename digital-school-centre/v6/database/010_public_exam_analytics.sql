-- V6.10: public, anonymous, aggregate-only examination analytics.
-- Run after migrations 001-009. No learner-level rows or marks are exposed publicly.
create table if not exists public.public_exam_analytics (
 id uuid primary key default gen_random_uuid(),
 school_id uuid not null references public.schools(id) on delete cascade,
 assessment_id uuid not null references public.school_assessments(id) on delete cascade,
 snapshot jsonb not null,
 published_by uuid references auth.users(id),
 published_at timestamptz not null default now(),
 unique (assessment_id),
 foreign key (assessment_id, school_id) references public.school_assessments(id, school_id) on delete cascade
);
alter table public.public_exam_analytics enable row level security;
revoke all on public.public_exam_analytics from anon, authenticated;

create or replace function public.publish_public_exam_analytics(p_assessment_id uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_school_id uuid; v_status text; v_snapshot jsonb;
begin
 select school_id,status into v_school_id,v_status from public.school_assessments where id=p_assessment_id;
 if not found then raise exception 'Assessment not found'; end if;
 if not public.has_school_role(v_school_id,array['school_owner','director','headteacher','administrator']) then
  raise exception 'Only authorised school leadership may publish public analytics';
 end if;
 if v_status not in ('approved','locked') then raise exception 'Only approved or locked examinations can be published'; end if;
 select jsonb_build_object(
  'assessment_name',a.name,'assessment_type',a.assessment_type,
  'grade_name',coalesce(g.name,'All grades'),
  'learners_assessed',coalesce(t.learners_assessed,0),
  'average_percentage',t.average_percentage,
  'learning_areas',coalesce((
   select jsonb_agg(jsonb_build_object('name',z.area_name,'learners_assessed',z.learners_assessed,
    'average_percentage',z.average_percentage,'results_count',z.results_count) order by z.area_name)
   from (
    select la.name area_name,count(distinct m.learner_id)::integer learners_assessed,
     round(avg(100.0*m.raw_score/nullif(m.maximum_score,0)),1) average_percentage,count(*)::integer results_count
    from public.assessment_marks m
    join public.assessment_components c on c.id=m.component_id and c.school_id=m.school_id
    join public.learning_areas la on la.id=c.learning_area_id and la.school_id=c.school_id
    where m.assessment_id=a.id and m.school_id=a.school_id and m.raw_score is not null and m.maximum_score>0
    group by la.name
   ) z
  ),'[]'::jsonb)
 ) into v_snapshot
 from public.school_assessments a
 left join public.school_grades g on g.id=a.grade_id and g.school_id=a.school_id
 left join lateral (
  select count(distinct learner_id)::integer learners_assessed,
   round(avg(100.0*raw_score/nullif(maximum_score,0)),1) average_percentage
  from public.assessment_marks where assessment_id=a.id and school_id=a.school_id
   and raw_score is not null and maximum_score>0
 ) t on true where a.id=p_assessment_id;
 insert into public.public_exam_analytics(school_id,assessment_id,snapshot,published_by,published_at)
 values(v_school_id,p_assessment_id,v_snapshot,auth.uid(),now())
 on conflict(assessment_id) do update set snapshot=excluded.snapshot,published_by=excluded.published_by,published_at=excluded.published_at;
 return jsonb_build_object('published',true,'snapshot',v_snapshot);
end $$;
revoke all on function public.publish_public_exam_analytics(uuid) from public,anon;
grant execute on function public.publish_public_exam_analytics(uuid) to authenticated;

create or replace function public.get_public_exam_analytics(p_school_slug text)
returns jsonb language sql stable security definer set search_path=public,pg_temp as $$
 select case when s.id is null then null else jsonb_build_object(
  'school_name',s.display_name,'county',s.county,
  'assessments',coalesce((select jsonb_agg(jsonb_build_object('published_at',p.published_at,'snapshot',p.snapshot)
   order by p.published_at desc) from public.public_exam_analytics p where p.school_id=s.id),'[]'::jsonb)
 ) end from public.schools s where s.slug=lower(trim(p_school_slug)) and s.status='active' limit 1;
$$;
revoke all on function public.get_public_exam_analytics(text) from public;
grant execute on function public.get_public_exam_analytics(text) to anon,authenticated;
comment on table public.public_exam_analytics is 'Explicitly published aggregate-only exam analytics; no learner identifiers, individual marks or report cards.';
