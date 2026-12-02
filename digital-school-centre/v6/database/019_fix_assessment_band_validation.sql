-- V6.18: corrected validation of duplicate school grading-band names.
create or replace function public.save_school_assessment_bands(p_bands jsonb)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_school uuid;r jsonb;v_name text;v_min numeric;v_max numeric;v_order integer:=0;v_prev_max numeric:=-1;v_count integer:=0;
begin
 select school_id into v_school from public.school_memberships where user_id=auth.uid() and active=true order by created_at limit 1;
 if v_school is null or not public.has_school_role(v_school,array['school_owner','director','headteacher','administrator']) then raise exception 'Only school leadership can configure grading bands'; end if;
 if jsonb_typeof(p_bands)<>'array' or jsonb_array_length(p_bands)>20 then raise exception 'Provide an array of up to 20 grading bands'; end if;
 for r in select value from jsonb_array_elements(p_bands) loop
  v_name:=btrim(coalesce(r->>'name',''));if nullif(r->>'min','') is null or nullif(r->>'max','') is null then raise exception 'Each band needs minimum and maximum percentages';end if;
  v_min:=(r->>'min')::numeric;v_max:=(r->>'max')::numeric;
  if v_name='' or v_min<0 or v_max>100 or v_min>v_max then raise exception 'Each band needs a name and valid percentage range';end if;
  if v_min<=v_prev_max then raise exception 'Grading bands must not overlap';end if;
  if (select count(*) from jsonb_array_elements(p_bands) e where btrim(coalesce(e.value->>'name',''))=v_name)>1 then raise exception 'Grading band names must be unique';end if;
  v_prev_max:=v_max;v_count:=v_count+1;
 end loop;
 delete from public.school_assessment_bands where school_id=v_school;
 for r in select value from jsonb_array_elements(p_bands) order by (value->>'min')::numeric loop
  v_order:=v_order+1;insert into public.school_assessment_bands(school_id,name,min_percent,max_percent,sort_order) values(v_school,btrim(r->>'name'),(r->>'min')::numeric,(r->>'max')::numeric,v_order);
 end loop;
 return jsonb_build_object('saved',true,'count',v_count);
end $$;
revoke all on function public.save_school_assessment_bands(jsonb) from public,anon;
grant execute on function public.save_school_assessment_bands(jsonb) to authenticated;