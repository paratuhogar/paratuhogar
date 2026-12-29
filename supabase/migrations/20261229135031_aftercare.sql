-- Forward only. No historical popups, customer copies or changes to payouts.
begin;
create table private.aftercare (
 owner uuid not null, sale uuid not null, contact boolean not null,
 created timestamptz not null default now(), seen boolean not null default false,
 outcome text not null default 'pending', happy_at timestamptz, due timestamptz, revision integer not null default 0,
 primary key(owner,sale)
);
alter table private.aftercare enable row level security;
revoke all on private.aftercare from public,anon,authenticated;
create index aftercare_queue on private.aftercare(owner,created desc)
 where not seen or outcome in ('pending','waiting','issue','later');
create index aftercare_referrals on pth_points.captures(beneficiary_id,original_at)
 where request_snapshot->>'campaign'='posventa';
create index aftercare_optout on public.pth_op_cards(owner_id,public.pth_op_phone(payload->>'telefono'))
 where payload->>'optout'='true';

create function private.record_aftercare() returns trigger language plpgsql security definer set search_path='' as $$
declare c pth_customers.confirmed_orders%rowtype;
begin
 select * into c from pth_customers.confirmed_orders where order_id=new.id;
 if not found then return new; end if;
 if new.comision_total>0 and (tg_op='INSERT' or old.estado is distinct from 'Entregado' or coalesce(old.comision_total,0)<=0) then
  insert into private.aftercare(owner,sale,contact) values(coalesce(c.parent_id,c.seller_id),new.id,c.parent_id is null) on conflict do nothing;
 end if;
 if c.parent_id is not null and new.comision_subgestor>0 and (tg_op='INSERT' or old.estado is distinct from 'Entregado' or coalesce(old.comision_subgestor,0)<=0) then
  insert into private.aftercare(owner,sale,contact) values(c.seller_id,new.id,true) on conflict do nothing;
 end if;
 return new;
end $$;
revoke all on function private.record_aftercare() from public,anon,authenticated;
create trigger zz_aftercare after insert or update of estado,comision_total,comision_subgestor on public.pedidos
 for each row when(new.estado='Entregado' and (new.comision_total>0 or new.comision_subgestor>0))
 execute function private.record_aftercare();

-- The immutable checkout proof chooses the one account allowed to contact.
create view private.aftercare_live with (security_invoker=true) as
 select a.*,public.pth_op_phone(p.telefono) phone from private.aftercare a
 join public.pedidos p on p.id=a.sale and p.estado='Entregado'
 join pth_customers.confirmed_orders c on c.order_id=a.sale
 join public.gestores g on g.id=a.owner
 where (case when a.contact and c.parent_id is not null then p.comision_subgestor else p.comision_total end)>0
 and ((a.contact and a.owner=c.seller_id and g.parent_id is not distinct from c.parent_id)
   or (not a.contact and a.owner=c.parent_id and g.parent_id is null))
 and p.gestor=coalesce(c.parent_name,c.seller_name)
 and (case when c.parent_id is null then nullif(trim(p.subgestor_nombre),'') is null else p.subgestor_nombre=c.seller_name end);
revoke all on private.aftercare_live from public,anon,authenticated;

create function public.pth_aftercare(p_id uuid,p_token text,p_action text default 'inbox',
 p_ids uuid[] default '{}',p_revision int default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 r private.aftercare_live%rowtype; cards jsonb; stats jsonb; claimed uuid[]; agenda boolean:=false;
 today date:=(now() at time zone 'America/Havana')::date;
begin
 if not exists(select from public.gestores g join public.pth_secure_sessions s on s.gestor_id=g.id
  left join public.gestores parent on parent.id=g.parent_id
  where g.id=p_id and g.estado='activo' and g.activo is not false and g.rol in ('gestor','subgestor','admin','superadmin')
  and (g.parent_id is null or (parent.estado='activo' and parent.activo is not false and parent.parent_id is null))
  and s.expires_at>now() and s.token_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex')
  and s.credential_hash=encode(sha256(convert_to(g.password,'UTF8')),'hex'))
 then raise exception 'invalid session'; end if;
 if cardinality(p_ids)>500 then raise exception 'batch';end if;
 if p_action='seen' then
  with updated as (
   update private.aftercare a set seen=true from private.aftercare_live l
   where a.owner=p_id and a.sale=any(p_ids) and not a.seen and l.owner=a.owner and l.sale=a.sale
   returning a.sale
  ) select array_agg(sale) into claimed from updated;
  return jsonb_build_object('ids',coalesce(claimed,'{}'));
 end if;
 if p_action not in ('inbox','list') then
  if cardinality(p_ids)<>1 or p_action not in ('happy','review','photo','issue','resolved','waiting','later','exclude','pending','sent') then raise exception 'invalid action';end if;
  perform pg_advisory_xact_lock(hashtext(p_id::text));
  select * into r from private.aftercare_live where owner=p_id and sale=p_ids[1] and contact;
  if not found or r.revision is distinct from p_revision or r.outcome='exclude'
   or (r.outcome='issue' and p_action not in ('resolved','exclude'))
   or (p_action='resolved' and r.outcome<>'issue') then raise exception 'refresh';end if;
  if p_action='exclude' then
   agenda:=true;
   if nullif(r.phone,'') is null then raise exception 'phone';end if;
   -- Reuse the agenda's opt-out and its delta index, including for future sales.
   update public.pth_op_cards set payload=payload||jsonb_build_object('optout',true,'estado','cerrado','updated_at',now()),rev=rev+1
    where owner_id=p_id and public.pth_op_phone(payload->>'telefono')=r.phone and payload->>'optout' is distinct from 'true';
   if not found and not exists(select from public.pth_op_cards where owner_id=p_id and payload->>'optout'='true' and public.pth_op_phone(payload->>'telefono')=r.phone) then
    insert into public.pth_op_cards(id,owner_id,payload)
     select id,p_id,jsonb_build_object('id',id,'optout',true,'estado','cerrado','telefono',r.phone,'cliente','No contactar','history','[]'::jsonb,'created_at',now(),'updated_at',now(),'proximo_contacto',now())
     from (select gen_random_uuid() id) t;
   end if;
  elsif p_action not in ('later','pending') then
   update public.pth_op_cards set payload=payload||jsonb_build_object('estado','cerrado','updated_at',now()),rev=rev+1
    where owner_id=p_id and payload->>'stage'='posventa' and split_part(payload->>'pedido_id',',',1)=r.sale::text
    and payload->>'estado' in ('nuevo','interesado');
   agenda:=found;
  end if;
  update private.aftercare set seen=true,outcome=p_action,revision=revision+1,
   happy_at=case when p_action='happy' then now() when p_action='issue' then null else happy_at end,
   due=case p_action when 'later' then now()+interval '1 day' when 'waiting' then now()+interval '2 days' end
   where owner=p_id and sale=r.sale;
  return jsonb_build_object('agenda',agenda,'revision',r.revision+1,'due',(select due from private.aftercare where owner=p_id and sale=r.sale));
 end if;
 select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
   'id',l.sale,'fresh',case when not l.seen then true end,'team',case when not l.contact then true end,
   'stage',l.outcome,'rev',l.revision,'due',l.due,
   'blocked',case when l.contact and exists(select from public.pth_op_cards o where o.owner_id=p_id
      and o.payload->>'optout'='true' and public.pth_op_phone(o.payload->>'telefono')=l.phone) then true end
 )) order by l.created desc),'[]') into cards from private.aftercare_live l where l.owner=p_id
 and (not l.seen or (l.contact and (l.outcome in ('pending','waiting','later','issue')
  or (p_action='list' and l.created>=now()-interval '30 days'))));
 if p_action='list' then
  select jsonb_build_object(
   'happy',(select count(distinct phone) from private.aftercare_live where owner=p_id and happy_at>=now()-interval '30 days'),
   'visits',coalesce((select sum(n) from private.shop_metrics where owner=p_id and day>=today-29 and event='aftercare'),0),
   'reviews',(select count(distinct order_key) from private.shop_reviews where owner=p_id and kind='product' and status<>'rejected' and permission_at>=now()-interval '30 days'),
   'orders',count(*),'delivered',count(*) filter(where p.estado='Entregado'))
   into stats from pth_points.captures c left join public.pedidos p on p.id=c.order_id
   where c.beneficiary_id=p_id and c.original_at>=now()-interval '30 days'
    and c.request_snapshot->>'campaign'='posventa' and c.request_snapshot->>'sales_channel'='referral_link';
 end if;
 return jsonb_build_object('cards',cards,'stats',stats);
end $$;
revoke all on function public.pth_aftercare(uuid,text,text,uuid[],int) from public;
grant execute on function public.pth_aftercare(uuid,text,text,uuid[],int) to anon,authenticated;

-- The same rate-limited visit request counts both total and referred traffic.
create function public.pth_aftercare_visit(p_actor uuid,args jsonb) returns jsonb
 language plpgsql security definer set search_path='' as $$
begin
 if args->>'event' is distinct from 'visit' or args->>'op' is distinct from 'event' or args->>'owner' is null then raise exception 'private';end if;
 perform public.pth_shop_action(null,args);
 insert into private.shop_metrics as m(owner,day,event,product)
 values((args->>'owner')::uuid,(now() at time zone 'America/Havana')::date,'aftercare','')
 on conflict(owner,day,event,product) do update set n=m.n+1;
 return '{}';
end $$;
revoke all on function public.pth_aftercare_visit(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.pth_aftercare_visit(uuid,jsonb) to service_role;
commit;
