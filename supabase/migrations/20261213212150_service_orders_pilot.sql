-- Isolated test orders. No triggers, links or writes to the sales ledger.
begin;
create schema pth_service_pilot;
revoke all on schema pth_service_pilot from public, anon, authenticated;
grant usage on schema pth_service_pilot to service_role;

create table pth_service_pilot.settings (
  singleton boolean primary key default true check(singleton),
  revision integer not null default 1,
  -- Missing keys mean undecided. These settings cannot generate payment records.
  commissions jsonb not null default '{}'::jsonb check(jsonb_typeof(commissions)='object'),
  commission_revision integer not null default 1,
  rates jsonb not null check(jsonb_typeof(rates)='object'),
  updated_by uuid,
  updated_at timestamptz not null default now()
);
insert into pth_service_pilot.settings(rates) values
('{"install1":2000,"install1.5":3000,"install2":4000,"remove1":1000,"remove1.5":1500,"remove2":2000,
  "maintenance1":2000,"maintenance1.5":3000,"maintenance2":4000,"diagnosis":500,
  "panel":3500,"cable":50,"small":15000,"medium":20000,"large":25000,"solarMaintenance":5000}');

create table pth_service_pilot.orders (
  id integer generated always as identity primary key,
  attempt uuid not null unique,
  created_at timestamptz not null default now(),
  actor_id uuid not null,
  author text not null,
  client jsonb not null,
  job jsonb not null,
  estimate jsonb not null,
  tariff_revision integer not null,
  revision integer not null default 1,
  state text not null default 'new' check(state in ('new','review','quoted','scheduled','done','cancelled')),
  price integer check(price>0),
  updated_by uuid,
  updated_at timestamptz not null default now()
);
alter table pth_service_pilot.settings enable row level security;
alter table pth_service_pilot.orders enable row level security;
revoke all on all tables in schema pth_service_pilot from public, anon, authenticated;
grant select,update on pth_service_pilot.settings to service_role;
grant select,insert,update on pth_service_pilot.orders to service_role;
grant usage on all sequences in schema pth_service_pilot to service_role;

create function public.pth_service_pilot(p_actor_id uuid,p_operation text,p_body jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  actor_name text;
  cfg pth_service_pilot.settings;
  item pth_service_pilot.orders;
  result jsonb;
  target text:=p_body->>'state';
  ver integer:=(p_body->>'revision')::integer;
begin
  select nombre into actor_name from public.gestores
    where id=p_actor_id and parent_id is null and estado='activo' and activo is not false
      and lower(rol) in ('admin','administrador','superadmin');
  if not found then raise insufficient_privilege; end if;

  if p_operation='list' then
    select coalesce(jsonb_agg(to_jsonb(r)-'attempt' order by r.id desc),'[]'::jsonb) into result
    from (select * from pth_service_pilot.orders
          where id < coalesce((p_body->>'before')::integer,2147483647)
          order by id desc limit 50) r;
    return jsonb_build_object('orders',result);
  elsif p_operation='commissions' then
    update pth_service_pilot.settings
      set commissions=p_body->'commissions',commission_revision=commission_revision+1,
          updated_by=p_actor_id,updated_at=now()
      where singleton and commission_revision=ver returning * into cfg;
    if not found then raise sqlstate 'PT409'; end if;
    return jsonb_build_object('commissions',cfg.commissions,'commissionRevision',cfg.commission_revision);
  elsif p_operation='rates' or p_operation='config' then
    if p_operation='rates' then
      update pth_service_pilot.settings set rates=p_body->'rates', revision=revision+1,
        updated_by=p_actor_id,updated_at=now() where singleton and revision=ver returning * into cfg;
      if not found then raise sqlstate 'PT409'; end if;
    else
      select * into strict cfg from pth_service_pilot.settings where singleton;
    end if;
    result:=jsonb_build_object('rates',cfg.rates,'revision',cfg.revision);
    if p_operation='config' then
      result:=result||jsonb_build_object('commissions',cfg.commissions,'commissionRevision',cfg.commission_revision);
    end if;
    return result;
  elsif p_operation='create' then
    select * into strict cfg from pth_service_pilot.settings where singleton for share;
    if cfg.revision=ver then
      insert into pth_service_pilot.orders(attempt,actor_id,author,client,job,estimate,tariff_revision)
        values ((p_body->>'key')::uuid,p_actor_id,actor_name,p_body->'client',p_body->'job',p_body->'estimate',ver)
        on conflict (attempt) do nothing returning * into item;
    end if;
    -- A retry can recover a successful write even if rates changed afterwards.
    if item.id is null then
      select * into item from pth_service_pilot.orders where attempt=(p_body->>'key')::uuid;
      if not found or item.actor_id<>p_actor_id or item.tariff_revision is distinct from ver
        or item.client is distinct from p_body->'client' or item.job is distinct from p_body->'job'
      then raise sqlstate 'PT409'; end if;
    end if;
  elsif p_operation='state' then
    select * into item from pth_service_pilot.orders where id=(p_body->>'id')::integer for update;
    if not found or item.revision is distinct from ver then raise sqlstate 'PT409'; end if;
    if (case item.state
      when 'new' then target in ('review','quoted','cancelled')
      when 'review' then target in ('quoted','cancelled')
      when 'quoted' then target in ('scheduled','review','cancelled')
      when 'scheduled' then target in ('done','review','cancelled')
      else false end) is not true then raise sqlstate 'PT400'; end if;
    if target='quoted' and coalesce((p_body->>'price')::integer,0)<=0 then raise sqlstate 'PT400'; end if;
    update pth_service_pilot.orders set state=target, revision=revision+1,updated_by=p_actor_id,updated_at=now(),
      price=case when target='quoted' then (p_body->>'price')::integer when target='review' then null else price end
      where id=item.id returning * into item;
  else raise sqlstate 'PT400';
  end if;
  return to_jsonb(item)-'attempt';
end;
$$;
revoke all on function public.pth_service_pilot(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.pth_service_pilot(uuid,text,jsonb) to service_role;
commit;
