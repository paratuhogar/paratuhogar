-- One account can claim the Academy invitation only once, including across devices.
create table public.pth_academy_announcement_ack (
  gestor_id uuid primary key references public.gestores(id) on delete cascade
);
alter table public.pth_academy_announcement_ack enable row level security;
revoke all on public.pth_academy_announcement_ack from public, anon, authenticated, service_role;
grant select, insert on public.pth_academy_announcement_ack to service_role;
