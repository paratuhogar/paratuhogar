-- Independent from checkout. Only the gateway can pass a verified account.
begin;
create schema if not exists private;
create table private.shop_settings(
 owner uuid primary key references public.gestores(id) on delete cascade,
 settings jsonb not null, modified timestamptz not null default now()
);
create table private.shop_reviews(
 id uuid primary key default gen_random_uuid(),
 owner uuid not null references public.gestores(id) on delete cascade,
 kind text not null check(kind in ('product','story','portrait')),
 order_key text, product text, alias text not null, quote text not null,
 media uuid, main boolean not null, share boolean not null, permission_at timestamptz not null default now(),
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 reviewed_by uuid, reviewed_at timestamptz, note text,
 unique(owner,order_key,product)
);
create unique index shop_one_bio on private.shop_reviews(owner,kind) where kind<>'product';
create index shop_reviews_feed on private.shop_reviews(status,owner,permission_at desc);
create table private.shop_sets(
 id uuid primary key default gen_random_uuid(), owner uuid not null references public.gestores(id) on delete cascade,
 title text not null, kind text not null check(kind in ('collection','quote')), items jsonb not null,
 created timestamptz not null default now()
);
create index shop_sets_owner on private.shop_sets(owner,created desc);
create table private.shop_interest(
 id uuid primary key default gen_random_uuid(), owner uuid references public.gestores(id) on delete cascade,
 product text, request text not null, phone text not null, permission_at timestamptz not null default now(),
 handled boolean not null default false
);
create index shop_interest_owner on private.shop_interest(owner,permission_at desc);
create table private.shop_cancellation(
 order_key text primary key, reason text not null, actor uuid not null, recorded timestamptz not null default now()
);
create table private.shop_metrics(
 owner uuid references public.gestores(id) on delete cascade, day date, event text, product text, n int not null default 1,
 primary key(owner,day,event,product)
);
create table private.shop_limits(bucket text primary key, until_at timestamptz not null, n int not null);
do $$
declare tbl text;
begin
 foreach tbl in array array['shop_settings','shop_reviews','shop_sets','shop_interest','shop_cancellation','shop_metrics','shop_limits'] loop
  execute format('alter table private.%I enable row level security',tbl);
  execute format('revoke all on private.%I from public,anon,authenticated',tbl);
 end loop;
end $$;

-- The parent and child use different stores. A shared internal name never
-- entitles two accounts to claim the same delivery.
create view private.shop_accounts with (security_invoker=true) as
select a.id,a.nombre,a.parent_id,p.nombre as parent_name,a.rol,
 a.estado='activo' and a.activo is not false and
 (a.parent_id is null or (p.estado='activo' and p.activo is not false and p.parent_id is null)) and
 a.rol in ('gestor','subgestor','admin','superadmin') as enabled,
 count(*) over(partition by a.nombre,(a.parent_id is null),p.nombre)=1 as reliable
from public.gestores a left join public.gestores p on p.id=a.parent_id;
create view private.shop_orders with (security_invoker=true) as
select a.id owner,o.id::text order_key,o.estado,o.producto,o.fecha,o.origen
from private.shop_accounts a join public.pedidos o on a.reliable and a.enabled and
 ((a.parent_id is null and nullif(trim(o.subgestor_nombre),'') is null and o.gestor=a.nombre and o.gestor<>'Venta Directa')
 or (a.parent_id is not null and o.subgestor_nombre=a.nombre and o.gestor=a.parent_name));
create view private.shop_products_sold with (security_invoker=true) as
select distinct o.owner,o.order_key,p.id::text product
from private.shop_orders o
cross join lateral unnest(string_to_array(o.producto,' + ')) d(line)
join public.productos p on trim(regexp_replace(regexp_replace(d.line,'^\s*\d+\s*[xX×]\s*',''),'\s*\[(USD|CUP)\]\s*$','','i'))=trim(p.nombre)
where o.estado='Entregado';
create view private.shop_valid with (security_invoker=true) as
select r.* from private.shop_reviews r join private.shop_accounts a on a.id=r.owner and a.enabled
where (r.kind<>'product' or exists(select 1 from private.shop_products_sold d where d.owner=r.owner and d.order_key=r.order_key and d.product=r.product));
revoke all on private.shop_accounts,private.shop_orders,private.shop_products_sold,private.shop_valid from public,anon,authenticated;

create or replace function public.pth_shop_action(p_actor uuid, args jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,private as $$
declare
 op text:=args->>'op'; sid uuid:=(args->>'owner')::uuid; rid uuid:=(args->>'id')::uuid;
 pid text:=args->>'product'; oid text:=args->>'order'; kind text:=args->>'kind';
 who private.shop_accounts%rowtype; admin boolean:=false; item private.shop_reviews%rowtype;
 outdata jsonb; old_media uuid; today date:=(now() at time zone 'America/Havana')::date;
begin
 if p_actor is not null then
  select * into who from private.shop_accounts where id=p_actor and enabled;
  if not found then raise exception 'invalid_account';end if;
  admin:=who.parent_id is null and who.rol in ('admin','superadmin');
 elsif op not in ('shop','image','event','interest','stories') then raise exception 'private';end if;
 if sid is not null and not exists(select 1 from private.shop_accounts where id=sid and enabled) then raise exception 'invalid_store';end if;
 if op in ('event','interest') then
  if nullif(args->>'bucket','') is null then raise exception 'limit';end if;
  insert into private.shop_limits as t values(args->>'bucket',now()+interval '1 hour',1)
   on conflict(bucket) do update set n=case when t.until_at<now() then 1 else t.n+1 end,
   until_at=case when t.until_at<now() then now()+interval '1 hour' else t.until_at end
   returning to_jsonb(n) into outdata;
  if outdata::int>(case when op='interest' then 6 else 240 end) then raise exception 'limit'; end if;
  if op='interest' then
   if args->'permission' is distinct from 'true'::jsonb then raise exception 'consent';end if;
   if pid is not null and not exists(select 1 from public.productos where id::text=pid) then raise exception 'product';end if;
   if not exists(select from private.shop_interest where owner is not distinct from sid and phone=args->>'phone' and request=args->>'request' and not handled and permission_at>now()-interval '1 day') then
    insert into private.shop_interest(owner,product,request,phone) values(sid,pid,args->>'request',args->>'phone');
   end if;
  elsif sid is not null and args->>'event' in ('visit','view','ask','cart','recommend') then
   if pid is not null and not exists(select 1 from public.productos where id::text=pid) then return '{}'::jsonb;end if;
   insert into private.shop_metrics as m(owner,day,event,product) values(sid,today,args->>'event',coalesce(pid,'')) on conflict(owner,day,event,product) do update set n=m.n+1;
  end if;
  return '{}'::jsonb;
 end if;
 if op='image' then
  select * into item from private.shop_valid where id=rid;
  if not found or item.media is null or not (admin or coalesce(item.owner=p_actor,false) or (item.status='approved' and (item.main or coalesce(item.owner=sid,false)))) then raise exception 'private';end if;
  return jsonb_build_object('media',item.media);
 end if;
 if op in ('shop','stories') then
  return jsonb_build_object(
   'settings',(select settings from private.shop_settings where owner=sid),
   'portrait',(select id from private.shop_valid where owner=sid and shop_valid.kind='portrait' and status='approved'),
   'set',(select jsonb_build_object('title',title,'kind',s.kind,'items',items) from private.shop_sets s where id=rid and owner=sid),
   'reviews',coalesce((select jsonb_agg(e) from (
    select r.id,r.alias,r.quote,r.product,(r.media is not null) photo
    from private.shop_valid r where r.status='approved' and
    case when op='stories' then r.kind='story' and r.main else r.kind='product' and
    (case when sid is null then r.main else r.owner=sid end) and (pid is null or r.product=pid) end
    order by r.reviewed_at desc limit 12) e),'[]'));
 end if;
 if op='save' then
  insert into private.shop_settings values(p_actor,args->'settings',now()) on conflict(owner) do update set settings=excluded.settings,modified=now();
 elsif op='review' then
  if args->'permission' is distinct from 'true'::jsonb then raise exception 'consent';end if;
  if kind='product' and not exists(select 1 from private.shop_products_sold where owner=p_actor and order_key=oid and product=pid) then raise exception 'delivery';end if;
  if kind<>'product' then oid:=null;pid:=null; end if;
  insert into private.shop_reviews(owner,kind,order_key,product,alias,quote,media,main,share)
  values(p_actor,kind,oid,pid,args->>'alias',args->>'quote',(args->>'media')::uuid,
    kind<>'portrait' and (args->>'main')::boolean,kind='product' and (args->>'share')::boolean) returning id into rid;
 elsif op='withdraw' then
  delete from private.shop_reviews where id=rid and owner=p_actor returning media into old_media;
  if not found then raise exception 'private'; end if;
 elsif op='moderate' and admin then
  if args->>'status' not in ('approved','rejected') or not exists(select from private.shop_valid r where r.id=rid and r.owner<>p_actor) then raise exception 'moderation';end if;
  update private.shop_reviews set status=args->>'status',reviewed_at=now(),reviewed_by=p_actor,note=args->>'note' where id=rid and owner<>p_actor;
 elsif op='set' then
  if (select count(*) from private.shop_sets where owner=p_actor)>=60 then raise exception 'limit';end if;
  if exists(select from jsonb_array_elements(args->'items') line where not exists(select from public.productos p where p.id::text=line->>'id' and p.disponible='SI')) then raise exception 'product';end if;
  insert into private.shop_sets(owner,title,kind,items) values(p_actor,args->>'title',kind,args->'items') returning id into rid;
 elsif op='drop' then
  delete from private.shop_sets where owner=p_actor and id=rid;
 elsif op='done' then
  delete from private.shop_interest where id=rid and (owner=p_actor or (owner is null and admin));
 elsif op='reason' and admin then
  if not exists(select from public.pedidos where id::text=oid and estado='Cancelado') then raise exception 'order';end if;
  insert into private.shop_cancellation values(oid,args->>'reason',p_actor,now()) on conflict(order_key) do update set reason=excluded.reason,actor=p_actor,recorded=now();
 elsif op='admin' and admin then
  return jsonb_build_object('reviews',coalesce((select jsonb_agg(b) from (select r.id,r.kind,r.quote,r.alias,r.product,r.status,r.main,r.share,r.media is not null photo,r.owner=p_actor as own from private.shop_valid r order by (r.status='pending') desc,r.permission_at desc limit 200)b),'[]'),
   'reasons',coalesce((select jsonb_object_agg(reason,n) from (select coalesce(c.reason,'Sin clasificar') reason,count(*) n from public.pedidos p left join private.shop_cancellation c on c.order_key=p.id::text where p.estado='Cancelado' and p.fecha>=(today-29)::timestamp at time zone 'America/Havana' group by 1)b),'{}'),
   'requests',coalesce((select jsonb_agg(i) from private.shop_interest i where owner is null and permission_at>now()-interval '30 days'),'[]'));
 elsif op='mine' then
  return jsonb_build_object('admin',admin,
   'settings',(select settings from private.shop_settings where owner=p_actor),
   'reviews',coalesce((select jsonb_agg(b) from (select r.id,r.kind,r.order_key,r.product,r.alias,r.quote,r.media is not null photo,r.status,r.main,
    r.share and r.status='approved' and exists(select 1 from private.shop_valid v where v.id=r.id) as share,
    r.note from private.shop_reviews r where r.owner=p_actor order by r.permission_at desc)b),'[]'),
   'orders',coalesce((select jsonb_agg(d) from private.shop_products_sold d where d.owner=p_actor),'[]'),
   'sets',coalesce((select jsonb_agg(s order by created desc) from private.shop_sets s where owner=p_actor),'[]'),
   'requests',coalesce((select jsonb_agg(i order by permission_at desc) from private.shop_interest i where owner=p_actor and permission_at>now()-interval '30 days'),'[]'),
   'metrics',coalesce((select jsonb_agg(t) from (select event,product,sum(n) n from private.shop_metrics where owner=p_actor and day>=today-29 group by 1,2)t),'[]'),
   'sales',(select jsonb_build_object('orders',count(*),'delivered',count(*) filter(where estado='Entregado')) from private.shop_orders where owner=p_actor and origen='Enlace Compartido' and fecha>=(today-29)::timestamp at time zone 'America/Havana'));
 else raise exception 'private';
 end if;
 return jsonb_build_object('id',rid,'removed',old_media);
end $$;
revoke all on function public.pth_shop_action(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.pth_shop_action(uuid,jsonb) to service_role;

-- Prune even when nobody submits a new request. Local PGlite has no cron.
do $maintenance$
begin
 if exists(select 1 from pg_extension where extname='pg_cron') then
  perform cron.schedule('pth-shop-cleanup','17 * * * *',$job$
   delete from private.shop_interest where permission_at<=now()-interval '30 days';
   delete from private.shop_limits where until_at<=now();
   delete from private.shop_metrics where day<(now() at time zone 'America/Havana')::date-29;
  $job$);
 end if;
end $maintenance$;
commit;
