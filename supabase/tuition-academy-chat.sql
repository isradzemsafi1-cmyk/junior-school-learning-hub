-- SOMA CBE Learning Hub · AI Virtual Academy chat rooms
-- Apply this additive migration in the existing production Supabase SQL Editor.
-- It does not modify authentication, learner accounts, payments or existing tuition tables.

begin;

create table if not exists public.tuition_chat_rooms (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 2 and 100),
  grade text not null check (grade ~ '^Grade (1[0-2]|[1-9])$'),
  room_type text not null default 'general' check (room_type in ('general','subject','classroom')),
  learning_area text,
  active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create unique index if not exists tuition_chat_rooms_unique_scope
on public.tuition_chat_rooms (grade, room_type, coalesce(learning_area,''));

create table if not exists public.tuition_chat_messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.tuition_chat_rooms(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  sender_name text not null default 'Academy member',
  sender_role text not null default 'learner',
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists tuition_chat_messages_room_created
on public.tuition_chat_messages (room_id, created_at);

alter table public.tuition_chat_rooms enable row level security;
alter table public.tuition_chat_messages enable row level security;

-- A learner can only read rooms belonging to the grade on their own profile.
-- Teachers can only access grades/learning areas assigned to them; administrators can manage all rooms.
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
            and (tuition_chat_rooms.room_type = 'general'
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
            and (tuition_chat_rooms.room_type = 'general'
              or a.subject = tuition_chat_rooms.learning_area)
        ))
      )
  )
);

drop policy if exists "admins manage chat rooms" on public.tuition_chat_rooms;
create policy "admins manage chat rooms"
on public.tuition_chat_rooms for update to authenticated
using (exists(select 1 from public.tuition_profiles p where p.id=auth.uid() and p.role='admin'))
with check (exists(select 1 from public.tuition_profiles p where p.id=auth.uid() and p.role='admin'));

drop policy if exists "authorised members read chat messages" on public.tuition_chat_messages;
create policy "authorised members read chat messages"
on public.tuition_chat_messages for select to authenticated
using (
  exists (
    select 1
    from public.tuition_chat_rooms r
    join public.tuition_profiles p on p.id = auth.uid()
    where r.id = tuition_chat_messages.room_id
      and r.active = true
      and (
        p.role = 'admin'
        or (p.role = 'learner' and p.grade = r.grade)
        or (p.role = 'teacher' and exists (
          select 1 from public.tuition_teacher_assignments a
          where a.teacher_id = auth.uid()
            and a.grade = r.grade
            and (r.room_type = 'general' or a.subject = r.learning_area)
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
    select 1
    from public.tuition_chat_rooms r
    join public.tuition_profiles p on p.id = auth.uid()
    where r.id = tuition_chat_messages.room_id
      and r.active = true
      and (
        p.role = 'admin'
        or (p.role = 'learner' and p.grade = r.grade)
        or (p.role = 'teacher' and exists (
          select 1 from public.tuition_teacher_assignments a
          where a.teacher_id = auth.uid()
            and a.grade = r.grade
            and (r.room_type = 'general' or a.subject = r.learning_area)
        ))
      )
  )
);

drop policy if exists "admins moderate chat messages" on public.tuition_chat_messages;
create policy "admins moderate chat messages"
on public.tuition_chat_messages for delete to authenticated
using (exists(select 1 from public.tuition_profiles p where p.id=auth.uid() and p.role='admin'));

-- Never trust sender name or role supplied by the browser.
create or replace function public.set_tuition_chat_sender()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
declare
  profile public.tuition_profiles%rowtype;
begin
  select * into profile from public.tuition_profiles where id = auth.uid();
  if not found then
    raise exception 'An academy profile is required to send messages.';
  end if;
  new.sender_id := auth.uid();
  new.sender_name := coalesce(nullif(profile.full_name,''),'Academy member');
  new.sender_role := coalesce(profile.role,'learner');
  new.body := btrim(new.body);
  if char_length(new.body) < 1 or char_length(new.body) > 2000 then
    raise exception 'Messages must contain between 1 and 2,000 characters.';
  end if;
  return new;
end;
$$;

drop trigger if exists tuition_chat_sender_guard on public.tuition_chat_messages;
create trigger tuition_chat_sender_guard
before insert on public.tuition_chat_messages
for each row execute function public.set_tuition_chat_sender();

grant select, insert, delete on public.tuition_chat_messages to authenticated;
grant select, insert, update on public.tuition_chat_rooms to authenticated;

insert into public.tuition_chat_rooms (title, grade, room_type)
select 'Grade ' || g || ' General Discussion', 'Grade ' || g, 'general'
from generate_series(1,12) as g
on conflict do nothing;

-- Enable realtime updates for newly inserted messages.
do $$
begin
  alter publication supabase_realtime add table public.tuition_chat_messages;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

commit;
