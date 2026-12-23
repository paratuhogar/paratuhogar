-- Every accepted edit produces one immutable version. Concurrent saves of the
-- same base version compete for the same primary key, never overwrite a row.
create table public.pth_investment_revisions (
  revision integer primary key check (revision > 0),
  created_at timestamptz not null default now(),
  actor_id uuid not null,
  operation text not null check (operation in ('funds','product','retail','void','issue','revoke')),
  plan jsonb not null check (jsonb_typeof(plan) = 'object' and jsonb_typeof(plan->'lots') = 'array')
);
alter table public.pth_investment_revisions enable row level security;
revoke all on public.pth_investment_revisions from public, anon, authenticated, service_role;
grant select, insert on public.pth_investment_revisions to service_role;
