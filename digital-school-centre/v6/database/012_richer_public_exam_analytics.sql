-- V6.11: richer aggregate-only public exam analytics snapshots.
-- Never includes learner identifiers, individual marks, comments, merit lists or report cards.
create or replace function public.publish_public_exam_analytics(p_assessment_id uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_school_id uuid; v_status text; v_snapshot jsonb;
begin
 select school_id,status into v_school_id,v_status from public.school_assessments where id=p_assessment_id;
 if not found then raise exception 'Assessment not found'; end if;
 if not public.has_school_role(v_school_id,array['school_owner','director','headteacher','administrator']) then raise exception 'Only authorised school leadership may publish public analytics'; end if;
 if v_status not in ('approved','locked') then raise exception 'Only approved or locked examinations can be published'; end if;
 select jsonb_build_object(
  'assessment_name',a.name,'assessment_type',a.assessment_type,'grade_name',coalesce(g.name,'All grades'),
  'academic_year',ay.name,'term_name',at.name,'assessment_date',coalesce(a.closes_on,a.opens_on,a.created_at::date),
  'learners_assessed',coalesce(t.learners_assessed,0),'results_count',coalesce(t.results_count,0),
  'average_percentage',t.average_percentage,'median_percentage',t.median_percentage,
  'highest_percentage',t.highest_percentage,'lowest_percentage',t.lowest_percentage,'standard_deviation',t.standard_deviation,
  'learning_areas',coalesce((select jsonb_agg(jsonb_build_object('name',z.area_name,'learners_assessed',z.learners_assessed,'results_count',z.results_count,'average_percentage',z.average_percentage,'median_percentage',z.median_percentage,'highest_percentage',z.highest_percentage,'lowest_percentage',z.lowest_percentage) order by z.area_name)
   from (select la.name area_name,count(distinct m.learner_id)::integer learners_assessed,count(*)::integer results_count,
    round(avg(100.0*m.raw_score/nullif(m.maximum_score,0)),1) average_percentage,
    round((percentile_cont(0.5) within group(order by 100.0*m.raw_score/nullif(m.maximum_score,0)))::numeric,1) median_percentage,
    round(max(100.0*m.raw_score/nullif(m.maximum_score,0))::numeric,1) highest_percentage,
    round(min(100.0*m.raw_score/nullif(m.maximum_score,0))::numeric,1) lowest_percentage
    from public.assessment_marks m join public.assessment_components c on c.id=m.component_id and c.school_id=m.school_id
    join public.learning_areas la on la.id=c.learning_area_id and la.school_id=c.school_id
    where m.assessment_id=a.id and m.school_id=a.school_id and m.raw_score is not null and m.maximum_score>0 group by la.name) z),'[]'::jsonb),
  'grade_comparison',coalesce((select jsonb_agg(jsonb_build_object('grade_name',q.grade_name,'learners_assessed',q.learners_assessed,'results_count',q.results_count,'average_percentage',q.average_percentage) order by q.grade_name)
   from (select coalesce(sg.name,'Unassigned') grade_name,count(distinct m.learner_id)::integer learners_assessed,count(*)::integer results_count,round(avg(100.0*m.raw_score/nullif(m.maximum_score,0)),1) average_percentage
    from public.assessment_marks m join public.learners l on l.id=m.learner_id and l.school_id=m.school_id
    left join public.school_grades sg on sg.id=l.grade_id and sg.school_id=l.school_id
    where m.assessment_id=a.id and m.school_id=a.school_id and m.raw_score is not null and m.maximum_score>0 group by sg.name) q),'[]'::jsonb),
  'stream_comparison',coalesce((select jsonb_agg(jsonb_build_object('grade_name',q.grade_name,'stream_name',q.stream_name,'learners_assessed',q.learners_assessed,'results_count',q.results_count,'average_percentage',q.average_percentage) order by q.grade_name,q.stream_name)
   from (select coalesce(sg.name,'Unassigned') grade_name,coalesce(ss.name,'Unassigned') stream_name,count(distinct m.learner_id)::integer learners_assessed,count(*)::integer results_count,round(avg(100.0*m.raw_score/nullif(m.maximum_score,0)),1) average_percentage
    from public.assessment_marks m join public.learners l on l.id=m.learner_id and l.school_id=m.school_id
    left join public.school_grades sg on sg.id=l.grade_id and sg.school_id=l.school_id
    left join public.school_streams ss on ss.id=l.stream_id and ss.school_id=l.school_id
    where m.assessment_id=a.id and m.school_id=a.school_id and m.raw_score is not null and m.maximum_score>0 group by sg.name,ss.name) q),'[]'::jsonb),
  'achievement_distribution',coalesce((select jsonb_agg(jsonb_build_object('descriptor',q.descriptor,'count',q.result_count) order by q.descriptor)
   from (select achievement_code descriptor,count(*)::integer result_count from public.assessment_marks where assessment_id=a.id and school_id=a.school_id and achievement_code is not null and btrim(achievement_code)<>'' group by achievement_code) q),'[]'::jsonb)
 ) into v_snapshot
 from public.school_assessments a
 left join public.school_grades g on g.id=a.grade_id and g.school_id=a.school_id
 left join public.academic_years ay on ay.id=a.academic_year_id and ay.school_id=a.school_id
 left join public.academic_terms at on at.id=a.term_id and at.school_id=a.school_id
 left join lateral (select count(distinct learner_id)::integer learners_assessed,count(*)::integer results_count,
  round(avg(100.0*raw_score/nullif(maximum_score,0)),1) average_percentage,
  round((percentile_cont(0.5) within group(order by 100.0*raw_score/nullif(maximum_score,0)))::numeric,1) median_percentage,
  round(max(100.0*raw_score/nullif(maximum_score,0))::numeric,1) highest_percentage,
  round(min(100.0*raw_score/nullif(maximum_score,0))::numeric,1) lowest_percentage,
  round(stddev_pop(100.0*raw_score/nullif(maximum_score,0))::numeric,1) standard_deviation
  from public.assessment_marks where assessment_id=a.id and school_id=a.school_id and raw_score is not null and maximum_score>0) t on true
 where a.id=p_assessment_id;
 insert into public.public_exam_analytics(school_id,assessment_id,snapshot,published_by,published_at)
 values(v_school_id,p_assessment_id,v_snapshot,auth.uid(),now())
 on conflict(assessment_id) do update set snapshot=excluded.snapshot,published_by=excluded.published_by,published_at=excluded.published_at;
 return jsonb_build_object('published',true,'snapshot',v_snapshot);
end $$;
revoke all on function public.publish_public_exam_analytics(uuid) from public,anon;
grant execute on function public.publish_public_exam_analytics(uuid) to authenticated;
comment on function public.publish_public_exam_analytics(uuid) is 'Publishes aggregate-only analytics for approved or locked exams after leadership authorisation.';