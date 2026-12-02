-- V6.13: allow the trusted workflow RPC to moderate and approve marks.
create or replace function public.guard_assessment_mark_write()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare v_status text; v_school uuid; v_mode text; v_component_max numeric;
begin
 if current_setting('app.internal_assessment_workflow',true)='on' then if tg_op='DELETE' then return old; else return new; end if; end if;
 if tg_op='DELETE' then select status,school_id into v_status,v_school from public.school_assessments where id=old.assessment_id;
 else select status,school_id into v_status,v_school from public.school_assessments where id=new.assessment_id; end if;
 if v_status is distinct from 'open' then raise exception 'Marks can only be changed while an examination is OPEN (current status: %)',coalesce(v_status,'missing'); end if;
 if tg_op<>'DELETE' then
  if new.school_id<>v_school then raise exception 'Assessment and mark must belong to the same school'; end if;
  select scoring_mode,maximum_score into v_mode,v_component_max from public.assessment_components where id=new.component_id and assessment_id=new.assessment_id and school_id=new.school_id;
  if not found then raise exception 'Component does not belong to this examination'; end if;
  if v_mode='numeric' then
   if new.raw_score is not null and (new.raw_score<0 or new.maximum_score is null or new.maximum_score<=0 or new.raw_score>new.maximum_score) then raise exception 'Invalid numeric score'; end if;
   if new.maximum_score is not null and v_component_max is not null and new.maximum_score<>v_component_max then raise exception 'Maximum score must match the component maximum (%)',v_component_max; end if;
  elsif new.raw_score is not null then raise exception 'Use descriptors or evidence for non-numeric components'; end if;
  if new.raw_score is null and nullif(btrim(coalesce(new.achievement_code,'')),'') is null and nullif(btrim(coalesce(new.evidence_reference,'')),'') is null then raise exception 'Enter a score, achievement descriptor or evidence reference'; end if;
 end if;
 if tg_op='DELETE' then return old; else return new; end if;
end $$;

create or replace function public.set_assessment_status(p_assessment_id uuid,p_status text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare a public.school_assessments%rowtype; v_next text;
begin
 select * into a from public.school_assessments where id=p_assessment_id for update;
 if not found then raise exception 'Assessment not found'; end if;
 if not public.is_school_member(a.school_id) then raise exception 'Not authorised'; end if;
 v_next:=case a.status when 'draft' then 'open' when 'open' then 'submitted' when 'submitted' then 'moderation' when 'moderation' then 'approved' when 'approved' then 'locked' when 'locked' then 'archived' else null end;
 if p_status is distinct from v_next then raise exception 'Invalid workflow transition: % -> %. Next permitted status: %',a.status,p_status,coalesce(v_next,'none'); end if;
 if p_status in ('approved','locked','archived') and not public.has_school_role(a.school_id,array['school_owner','director','headteacher','administrator']) then raise exception 'Only school leadership may approve, lock or archive examinations'; end if;
 if p_status='moderation' and not public.has_school_role(a.school_id,array['school_owner','director','headteacher','deputy_headteacher','dos','administrator']) then raise exception 'Only academic leadership can moderate results'; end if;
 if p_status='submitted' and not public.has_school_role(a.school_id,array['school_owner','director','headteacher','deputy_headteacher','dos','administrator','teacher','class_teacher']) then raise exception 'Not authorised to submit results'; end if;
 if p_status='submitted' and not exists(select 1 from public.assessment_marks where assessment_id=a.id and school_id=a.school_id) then raise exception 'Enter at least one result before submitting'; end if;
 if p_status='approved' and exists(select 1 from public.assessment_marks where assessment_id=a.id and school_id=a.school_id and status<>'moderated') then raise exception 'All entered results must be moderated before approval'; end if;
 perform set_config('app.internal_assessment_workflow','on',true);
 update public.school_assessments set status=p_status,approved_by=case when p_status='approved' then auth.uid() else approved_by end,approved_at=case when p_status='approved' then now() else approved_at end,locked_by=case when p_status='locked' then auth.uid() else locked_by end,locked_at=case when p_status='locked' then now() else locked_at end where id=p_assessment_id;
 if p_status='submitted' then update public.assessment_marks set status='submitted' where assessment_id=a.id and school_id=a.school_id and status='draft'; end if;
 if p_status='moderation' then update public.assessment_marks set status='moderated',moderated_by=auth.uid(),moderated_at=now() where assessment_id=a.id and school_id=a.school_id and status='submitted'; end if;
 if p_status='approved' then update public.assessment_marks set status='approved' where assessment_id=a.id and school_id=a.school_id and status='moderated'; end if;
 insert into public.audit_events(school_id,actor_user_id,action,entity_table,entity_id,reason) values(a.school_id,auth.uid(),'assessment_status_changed','school_assessments',a.id::text,a.status||' -> '||p_status);
 return jsonb_build_object('assessment_id',p_assessment_id,'previous_status',a.status,'status',p_status);
end $$;
revoke all on function public.set_assessment_status(uuid,text) from public,anon;
grant execute on function public.set_assessment_status(uuid,text) to authenticated;
