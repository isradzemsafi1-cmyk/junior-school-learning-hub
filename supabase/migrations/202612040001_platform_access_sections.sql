-- Central premium-access catalogue foundation.
-- Payment amounts remain server-owned in netlify/lib/platform-catalog.mjs.
-- This table is an admin-managed map of which product grants access to which centre.
create table if not exists public.platform_access_sections (
  section_key text primary key,
  section_name text not null,
  access_model text not null check (access_model in ('free','pay_per_resource','one_time','subscription','hybrid')),
  free_preview_enabled boolean not null default true,
  enabled boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.platform_access_sections enable row level security;
revoke all on public.platform_access_sections from anon, authenticated;
grant select on public.platform_access_sections to service_role;

insert into public.platform_access_sections
  (section_key,section_name,access_model,free_preview_enabled,enabled)
values
 ('learner-centre','Learner Centre','pay_per_resource',true,true),
 ('ksef-project-centre','KSEF Project Centre','one_time',true,true),
 ('futuretech-academy','FutureTech Academy','hybrid',true,false),
 ('teacher-centre','Teacher Centre','pay_per_resource',true,true),
 ('teacher-document-studio','Teacher Document Studio','pay_per_resource',true,false),
 ('tuition-centre','Tuition Centre','pay_per_resource',true,true),
 ('digital-school-centre','Digital School Centre','subscription',true,false),
 ('career-guidance-centre','Career Guidance Centre','hybrid',true,true),
 ('edugames-world','EduGames World','hybrid',true,false),
 ('mathquest-plus','MathQuest+','hybrid',true,false)
on conflict (section_key) do update set
 section_name=excluded.section_name,
 access_model=excluded.access_model,
 free_preview_enabled=excluded.free_preview_enabled,
 updated_at=now();

comment on table public.platform_access_sections is
'Central section-level monetisation settings. Enabled flags are staged for sections with verified purchase and delivery flows; free previews remain enabled by default.';
