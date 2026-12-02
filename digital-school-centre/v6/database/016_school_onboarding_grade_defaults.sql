-- V6.14: seed default grade bands for new Kenya CBE school workspaces.
create or replace function public.create_school_workspace(
 p_legal_name text,p_display_name text,p_slug text,p_school_type text default 'private',
 p_school_model text default 'day',p_county text default null,p_sub_county text default null
) returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare new_school_id uuid; stage_pre uuid; stage_low uuid; stage_up uuid; stage_junior uuid; stage_senior uuid; stage_based uuid; stage_alt uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if length(trim(coalesce(p_legal_name,'')))<3 or length(trim(coalesce(p_display_name,'')))<2 then raise exception 'Enter a valid school name'; end if;
 if p_slug !~ '^[a-z0-9][a-z0-9-]{2,49}$' then raise exception 'School URL name must be 3-50 lowercase letters, numbers or hyphens'; end if;
 if exists(select 1 from public.school_memberships where user_id=auth.uid() and active=true) then raise exception 'This account already belongs to a school. Ask the school administrator to invite you to any additional school workspace.'; end if;
 select id into stage_pre from public.education_stages where code='PRE_PRIMARY';
 select id into stage_low from public.education_stages where code='LOWER_PRIMARY';
 select id into stage_up from public.education_stages where code='UPPER_PRIMARY';
 select id into stage_junior from public.education_stages where code='JUNIOR_SCHOOL';
 select id into stage_senior from public.education_stages where code='SENIOR_SCHOOL';
 select id into stage_based from public.education_stages where code='STAGE_BASED';
 select id into stage_alt from public.education_stages where code='ALTERNATIVE';
 insert into public.schools(legal_name,display_name,slug,school_type,school_model,county,sub_county) values(trim(p_legal_name),trim(p_display_name),p_slug,p_school_type,p_school_model,p_county,p_sub_county) returning id into new_school_id;
 insert into public.school_memberships(school_id,user_id,role,active) values(new_school_id,auth.uid(),'school_owner',true);
 insert into public.school_grades(school_id,stage_id,name,sort_order,active) values
 (new_school_id,stage_pre,'PP1',1,true),(new_school_id,stage_pre,'PP2',2,true),
 (new_school_id,stage_low,'Grade 1',3,true),(new_school_id,stage_low,'Grade 2',4,true),(new_school_id,stage_low,'Grade 3',5,true),
 (new_school_id,stage_up,'Grade 4',6,true),(new_school_id,stage_up,'Grade 5',7,true),(new_school_id,stage_up,'Grade 6',8,true),
 (new_school_id,stage_junior,'Grade 7',9,true),(new_school_id,stage_junior,'Grade 8',10,true),(new_school_id,stage_junior,'Grade 9',11,true),
 (new_school_id,stage_senior,'Grade 10',12,true),(new_school_id,stage_senior,'Grade 11',13,true),(new_school_id,stage_senior,'Grade 12',14,true),
 (new_school_id,stage_based,'Stage-based',15,true),(new_school_id,stage_alt,'Alternative curriculum',16,true);
 insert into public.audit_events(school_id,actor_user_id,action,entity_table,entity_id,reason)
 values(new_school_id,auth.uid(),'school_workspace_created','schools',new_school_id::text,'Self-service registration with default grade structure');
 return new_school_id;
end $$;
revoke all on function public.create_school_workspace(text,text,text,text,text,text,text) from public,anon;
grant execute on function public.create_school_workspace(text,text,text,text,text,text,text) to authenticated;
