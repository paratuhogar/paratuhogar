-- The Edge Function verifies the opaque storefront session. No browser role
-- may call these RPCs or choose an owner. One revision per seller.
create table pth_studio.design_library (
  owner_id uuid primary key references public.gestores(id) on delete cascade,
  revision bigint not null default 1 check (revision > 0),
  items jsonb not null check (jsonb_typeof(items) = 'object' and octet_length(items::text) <= 4194304),
  updated_at timestamptz not null default now()
);
alter table pth_studio.design_library enable row level security;
revoke all on pth_studio.design_library from public, anon, authenticated;
grant select,insert,update on pth_studio.design_library to service_role;

create function public.studio_library_v1(p_owner uuid, p_revision bigint, p_items jsonb)
returns jsonb language plpgsql security invoker set search_path = pg_catalog as $$
declare
  current_revision bigint;
  snapshot jsonb;
begin
  if p_items is not null then
    if p_revision = 0 then
      insert into pth_studio.design_library(owner_id, items) values (p_owner, p_items)
      on conflict (owner_id) do nothing returning revision into current_revision;
    else
      update pth_studio.design_library
      set items = p_items, revision = revision + 1, updated_at = now()
      where owner_id = p_owner and revision = p_revision
      returning revision into current_revision;
    end if;
    if found then
      return jsonb_build_object('revision',current_revision,'saved',true);
    end if;
  end if;
  select revision,items into current_revision,snapshot
    from pth_studio.design_library where owner_id = p_owner;
  return jsonb_build_object('revision',coalesce(current_revision,0),'items',coalesce(snapshot,'{}'::jsonb),'saved',false);
end $$;
revoke all on function public.studio_library_v1(uuid,bigint,jsonb) from public,anon,authenticated;
grant execute on function public.studio_library_v1(uuid,bigint,jsonb) to service_role;
