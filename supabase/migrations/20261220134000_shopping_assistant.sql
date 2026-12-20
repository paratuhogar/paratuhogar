-- Read only status by capability, never by customer data or a public order number.
begin;
create table private.shop_tracking(
 id uuid primary key default gen_random_uuid(), proof_hash bytea not null unique,
 orders uuid[] not null, collection uuid references private.shop_sets(id) on delete set null,
 issued timestamptz not null default now()
);
create index shop_tracking_completion on private.shop_tracking(collection) where collection is not null;
create table private.shop_goals(
 owner uuid primary key references public.gestores(id) on delete cascade,
 weekly integer not null check (weekly between 0 and 1000000),
 monthly integer not null check (monthly between 0 and 1000000)
);
create table private.shop_follow(
 offer uuid primary key references private.shop_sets(id) on delete cascade,
 due date not null
);
alter table private.shop_tracking enable row level security;
alter table private.shop_goals enable row level security;
alter table private.shop_follow enable row level security;
revoke all on private.shop_tracking,private.shop_goals,private.shop_follow from anon,authenticated,public;

create or replace function public.pth_shop_plus(p_actor uuid,args jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,private as $$
declare
 op text:=args->>'op'; day0 date:=(now() at time zone 'America/Havana')::date;
 sid uuid:=(args->>'id')::uuid; tok text:=args->>'proof'; ref uuid; ids uuid[]; statuses jsonb;
begin
 if op in ('ticket','status') then
  if nullif(args->>'bucket','') is null then raise exception 'rate';end if;
  insert into private.shop_limits as l(bucket,until_at,n) values(args->>'bucket',now()+interval '1 minute',1)
   on conflict(bucket) do update set n=case when l.until_at<=now() then 1 else l.n+1 end,
   until_at=case when l.until_at<=now() then now()+interval '1 minute' else l.until_at end
   returning n into statuses;
  if statuses::int>90 then return '{}'::jsonb;end if;
  if op='ticket' then
   if tok is null or tok !~ '^pthn[12][.][0-9]{13}[.]p[.][0-9]{1,2}([.][a-f0-9]{64}){5}$' then return '{}'::jsonb;end if;
   select array_agg(id order by id) into ids from public.pedidos
   where submission_token=tok and fecha>now()-interval '7 days';
   if ids is null or cardinality(ids)<>split_part(tok,'.',4)::int then return '{}'::jsonb; end if;
   select s.id into ref from private.shop_sets s
    where s.id=sid and s.created<=now() and exists(
     select from private.shop_orders o where o.owner=s.owner and o.origen='Enlace Compartido'
      and o.order_key=any(ids::text[]));
   insert into private.shop_tracking(proof_hash,orders,collection)
    values(sha256(convert_to(tok,'UTF8')),ids,ref) on conflict(proof_hash) do nothing;
   select id into ref from private.shop_tracking where proof_hash=sha256(convert_to(tok,'UTF8'));
   return jsonb_build_object('id',ref);
  end if;
  select orders into ids from private.shop_tracking where id=sid and issued>now()-interval '60 days';
  if ids is null then return '{}'::jsonb;end if;
  select jsonb_agg(case estado when 'Entregado' then 'Entregado' when 'Cancelado' then 'Cancelado'
    when 'Rechazado' then 'Rechazado' when 'Recogida Almacén' then 'Recogida en almacén'
    when 'Asignado Mensajero' then 'Mensajero asignado' when 'En camino' then 'En camino'
    when 'Pendiente' then 'Pedido recibido' else 'En gestión' end order by array_position(ids::text[],id::text))
   into statuses from public.pedidos where id=any(ids);
  return jsonb_build_object('states',statuses);
 end if;
 if not exists(select from private.shop_accounts a where a.id=p_actor and a.enabled) then raise exception 'private';end if;
 if op='goals' then
  insert into private.shop_goals values(p_actor,(args->>'week')::int,(args->>'month')::int)
  on conflict(owner) do update set weekly=excluded.weekly,monthly=excluded.monthly;
 elsif op='follow' then
  if not exists(select from private.shop_sets where owner=p_actor and id=sid and kind='quote') then raise exception 'private';end if;
  if args->>'due' is null then delete from private.shop_follow where offer=sid;
  else insert into private.shop_follow values(sid,(args->>'due')::date) on conflict(offer) do update set due=excluded.due;
  end if;
 elsif op<>'daily' then raise exception 'unsupported';
 end if;
 return jsonb_build_object('today',day0,
 'goals',(select jsonb_build_object('week',weekly,'month',monthly) from private.shop_goals where owner=p_actor),
 'due',coalesce((select jsonb_object_agg(f.offer,f.due) from private.shop_follow f
    join private.shop_sets s on s.id=f.offer where s.owner=p_actor),'{}'),
 'changes',coalesce((select jsonb_agg(c) from (
  select distinct on (producto_id,tipo) producto_id as id,tipo as kind from public.inventario_eventos
   where confiable and ocurrido_en >= day0::timestamp at time zone 'America/Havana'
   and (tipo='reposicion' or (tipo='precio' and case when valor_anterior::text ~ '^[0-9]+([.][0-9]+)?$'
     and valor_nuevo::text ~ '^[0-9]+([.][0-9]+)?$' then valor_anterior::numeric>valor_nuevo::numeric and valor_nuevo::numeric>0 else false end))
  order by producto_id,tipo,ocurrido_en desc)c),'[]'),
 'wins',coalesce((select jsonb_object_agg(w.id,w.n) from (
  select s.id,count(distinct t.id) n from private.shop_sets s join private.shop_tracking t on t.collection=s.id
  join private.shop_products_sold d on d.owner=s.owner and d.order_key=any(t.orders::text[])
  where s.owner=p_actor and t.issued>=now()-interval '30 days'
   and exists(select from jsonb_array_elements(s.items) it where it->>'id'=d.product)
  group by s.id)w),'{}'));
end$$;
revoke all on function public.pth_shop_plus(uuid,jsonb) from anon,authenticated,public;
grant execute on function public.pth_shop_plus(uuid,jsonb) to service_role;
select cron.schedule('pth-shop-ticket-expiration','26 6 * * *',$job$delete from private.shop_tracking where issued<=now()-interval '60 days'$job$);
commit;
