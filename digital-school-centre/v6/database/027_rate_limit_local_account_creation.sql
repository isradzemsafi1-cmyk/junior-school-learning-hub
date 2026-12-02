-- Rate-limit the public, no-email account creation endpoint.
-- The Edge Function uses the service role; browser roles receive no table access.
create table if not exists public.account_creation_attempts (
  id bigint generated always as identity primary key,
  ip_hash text not null,
  created_at timestamptz not null default now()
);

create index if not exists account_creation_attempts_ip_created_idx
  on public.account_creation_attempts (ip_hash, created_at desc);

alter table public.account_creation_attempts enable row level security;
revoke all on table public.account_creation_attempts from anon, authenticated;
grant all on table public.account_creation_attempts to service_role;
