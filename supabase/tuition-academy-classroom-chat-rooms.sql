-- Add a dedicated virtual-classroom discussion room for each grade.
-- Assigned teachers of that grade and learners of that grade can participate.
begin;

drop policy if exists "academy chat rooms visible to authorised members" on public.tuition_chat_rooms;
create policy "academy chat rooms visible to authorised members"
on public.tuition_chat_rooms for select to authenticated
using (
  exists (
    select 1 from public.tuition_profiles p
    where p.id = auth.uid()
      and (
        p.role = 'admin'
        or (p.role = 'learner' and p.grade = tuition_chat_rooms.grade)
        or (p.role = 'teacher' and exists (
          select 1 from public.tuition_teacher_assignments a
          where a.teacher_id = auth.uid()
            and a.grade = tuition_chat_rooms.grade
            and (tuition_chat_rooms.room_type in ('general','classroom')
              or a.subject = tuition_chat_rooms.learning_area)
        ))
      )
  )
);

drop policy if exists "assigned teachers and admins create chat rooms" on public.tuition_chat_rooms;
create policy "assigned teachers and admins create chat rooms"
on public.tuition_chat_rooms for insert to authenticated
with check (
  created_by = auth.uid()
  and exists (
    select 1 from public.tuition_profiles p
    where p.id = auth.uid()
      and (
        p.role = 'admin'
        or (p.role = 'teacher' and exists (
          select 1 from public.tuition_teacher_assignments a
          where a.teacher_id = auth.uid()
            and a.grade = tuition_chat_rooms.grade
            and (tuition_chat_rooms.room_type in ('general','classroom')
              or a.subject = tuition_chat_rooms.learning_area)
        ))
      )
  )
);

drop policy if exists "authorised members read chat messages" on public.tuition_chat_messages;
create policy "authorised members read chat messages"
on public.tuition_chat_messages for select to authenticated
using (
  exists (
    select 1 from public.tuition_chat_rooms r
    join public.tuition_profiles p on p.id = auth.uid()
    where r.id = tuition_chat_messages.room_id and r.active = true
      and (
        p.role = 'admin'
        or (p.role = 'learner' and p.grade = r.grade)
        or (p.role = 'teacher' and exists (
          select 1 from public.tuition_teacher_assignments a
          where a.teacher_id = auth.uid() and a.grade = r.grade
            and (r.room_type in ('general','classroom') or a.subject = r.learning_area)
        ))
      )
  )
);

drop policy if exists "members send messages to authorised rooms" on public.tuition_chat_messages;
create policy "members send messages to authorised rooms"
on public.tuition_chat_messages for insert to authenticated
with check (
  sender_id = auth.uid()
  and exists (
    select 1 from public.tuition_chat_rooms r
    join public.tuition_profiles p on p.id = auth.uid()
    where r.id = tuition_chat_messages.room_id and r.active = true
      and (
        p.role = 'admin'
        or (p.role = 'learner' and p.grade = r.grade)
        or (p.role = 'teacher' and exists (
          select 1 from public.tuition_teacher_assignments a
          where a.teacher_id = auth.uid() and a.grade = r.grade
            and (r.room_type in ('general','classroom') or a.subject = r.learning_area)
        ))
      )
  )
);

insert into public.tuition_chat_rooms (title, grade, room_type)
select 'Grade ' || g || ' Virtual Classroom Discussion', 'Grade ' || g, 'classroom'
from generate_series(1,12) as g
on conflict do nothing;

commit;
