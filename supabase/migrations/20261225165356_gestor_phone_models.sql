create table public.gestor_phone_models (
  gestor_id uuid not null references public.gestores(id) on delete cascade,
  model text not null check (char_length(model) between 2 and 64),
  source text not null check (source in ('auto','manual')),
  created_at timestamptz not null default now(),
  primary key (gestor_id, model)
);
alter table public.gestor_phone_models enable row level security;
revoke all on public.gestor_phone_models from public, anon, authenticated;
grant insert, select on public.gestor_phone_models to service_role;
