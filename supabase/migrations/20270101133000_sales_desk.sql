-- Only the gateway selects the actor. No identity numbers, notes or documents in the directory.
begin;
create table private.client_book(
 owner_id uuid references public.gestores(id) on delete cascade, phone text check(phone ~ '^[0-9]{8,15}$'),
 name text not null check(length(name) between 1 and 90), updated_at timestamptz not null default now(),
 primary key(owner_id,phone)
);
create table private.client_addresses(
 id uuid primary key default gen_random_uuid(),owner_id uuid not null,phone text not null,
 municipality text not null,locality text not null,address text not null,house text not null,
 foreign key(owner_id,phone) references private.client_book(owner_id,phone) on delete cascade,
 unique(owner_id,phone,municipality,locality,address,house)
);
alter table private.client_addresses enable row level security;
revoke all on private.client_addresses from public,anon,authenticated;
create table private.client_actions(
 owner_id uuid not null, phone text not null, created_at timestamptz not null default now(),
 product text, quote_id uuid, quote_title text,
 foreign key(owner_id,phone) references private.client_book(owner_id,phone) on delete cascade
);
create index client_recent on private.client_actions(owner_id,phone,created_at desc);
create unique index client_quote_once on private.client_actions(owner_id,phone,quote_id);
create table private.order_changes(
 seq bigint generated always as identity primary key, order_key text not null, occurred timestamptz not null default clock_timestamp(),
 previous text, current_state text not null, actor uuid, reason text
);
create index order_changes_recent on private.order_changes(order_key,seq desc);
alter table private.client_book enable row level security;
alter table private.client_actions enable row level security;
alter table private.order_changes enable row level security;
revoke all on private.client_book,private.client_actions,private.order_changes from public,anon,authenticated;

-- Observe transitions from other existing workflows too. Never guess a missing actor.
create function private.record_order_change() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare who uuid:=nullif(current_setting('pth.desk_actor',true),'')::uuid;
 why text:=nullif(current_setting('pth.desk_reason',true),'');
begin
 if new.estado='Cancelado' and (who is null or why is null) then raise exception 'reason_required';end if;
 insert into private.order_changes(order_key,previous,current_state,actor,reason)
 values(new.id::text,old.estado,new.estado,who,why);
 return new;
end $$;
revoke all on function private.record_order_change() from public,anon,authenticated;
create trigger desk_order_transition after update of estado on public.pedidos
 for each row when(old.estado is distinct from new.estado) execute function private.record_order_change();

create view private.desk_orders with (security_invoker=true) as
 select a.id owner_id, public.pth_op_phone(p.telefono) phone,p.id,p.cliente,p.estado,p.fecha,p.orden_dia,p.producto,p.total,
 p.municipio,split_part(p.direccion,' [NOTA:',1) direccion,p.garantia_venta,p.garantia_dias,p.fecha_entrega
 from private.shop_accounts a join public.pedidos p on
 ((a.parent_id is null and p.gestor=a.nombre and nullif(trim(p.subgestor_nombre),'') is null)
 or (a.parent_id is not null and p.gestor=a.parent_name and p.subgestor_nombre=a.nombre))
 where a.enabled and a.reliable;
revoke all on private.desk_orders from public,anon,authenticated;

create function public.pth_sales_desk(p_actor uuid,args jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare
 a private.shop_accounts%rowtype; o public.pedidos%rowtype; pending public.pedidos_subgestores%rowtype;
 op text:=args->>'op'; key text:=args->>'order'; ph text:=args->>'phone';
 q text:=lower(coalesce(args->>'query','')); why text:=args->>'reason'; target text:=args->>'status';
 admin boolean; own boolean; card uuid; label text; product_name text; quote_label text;
 result jsonb; payment jsonb; due timestamptz;
begin
 select * into a from private.shop_accounts where id=p_actor;
 if not found then raise exception 'private';end if;
 admin:=a.parent_id is null and coalesce(a.rol,'') in ('admin','superadmin','administrador','logistica') and
  exists(select from public.gestores where id=p_actor and activo is not false and estado='activo');
 if (not coalesce(a.enabled and a.reliable,false)) and not (admin and op in ('desk-status','desk-history','desk-report','reason')) then raise exception 'private';end if;

 if op='desk-status' and target='Cancelado' and (why is null or why not in ('Error comercial','Duplicado','Sin existencias','Decisión del cliente','Precio','Mensajería','Demora','Sin respuesta','Otra oferta','Otro')) then raise exception 'reason_required';end if;
 if op='desk-clients' then
  with contacts as (
   select phone,cliente name,fecha at_time,1 priority,1 n,(estado='Entregado')::int delivered,
    case when estado='Entregado' then total else 0 end amount from private.desk_orders where owner_id=p_actor
   union all select phone,name,updated_at,0,0,0,0 from private.client_book where owner_id=p_actor
   union all select public.pth_op_phone(payload->>'telefono'),payload->>'cliente',null,2,0,0,0
    from public.pth_op_cards where owner_id=p_actor
  ), grouped as (
   select phone,(array_agg(name order by priority,at_time desc nulls last) filter(where nullif(trim(name),'') is not null))[1] name,
    sum(n) orders,sum(delivered) delivered,sum(amount) amount,max(at_time) latest
   from contacts where phone ~ '^[0-9]{8,15}$' group by phone
   having q='' or bool_or(strpos(lower(name),q)>0) or strpos(phone,q)>0
  ) select coalesce(jsonb_agg(t),'[]') into result from
   (select *,count(*) over() matches from grouped order by latest desc nulls last,phone limit 40 offset (args->>'offset')::int)t;
  return jsonb_build_object('rows',result);
 end if;
 if op='desk-report' then
  with scoped as (
   select case when admin then coalesce(nullif(p.subgestor_nombre,''),p.gestor,'Sin asignar') else a.nombre end seller,
    case when admin and nullif(p.subgestor_nombre,'') is not null then p.gestor end principal,
    p.estado,c.reason from public.pedidos p left join private.shop_cancellation c on c.order_key=p.id::text
    where p.fecha>=now()-interval '30 days' and (admin or exists(select from private.desk_orders d where d.owner_id=p_actor and d.id=p.id))
   union all
   select case when admin then s.subgestor_nombre else a.nombre end,case when admin then s.parent_gestor_nombre end,'Cancelado',e.reason
    from public.pedidos_subgestores s join private.order_changes e on e.order_key=s.id::text and e.current_state='Retirado'
    where s.created_at>=now()-interval '30 days' and (admin or s.subgestor_id=p_actor)
  ) select coalesce(jsonb_agg(t),'[]') into result from (
   select seller,principal,count(*) total,count(*) filter(where estado='Cancelado') cancelled,
    count(*) filter(where estado='Cancelado' and reason in ('Error comercial','Duplicado')) avoidable,
    count(*) filter(where estado='Cancelado' and reason='Sin existencias') stock,
    count(*) filter(where estado='Cancelado' and reason='Decisión del cliente') customer,
    count(*) filter(where estado='Cancelado' and reason is null) unknown
   from scoped group by seller,principal order by cancelled desc,seller)t;
  return jsonb_build_object('rows',result);
 end if;
 if op='desk-quotes' then
  select coalesce(jsonb_agg(t),'[]') into result from
   (select id,title,created,items from private.shop_sets where owner=p_actor and kind='quote' and strpos(lower(title),q)>0
    order by created desc,id limit 60 offset (args->>'offset')::int)t;
  return jsonb_build_object('rows',result);
 end if;
 if op in ('desk-address','desk-remove-address','desk-save','desk-card','desk-contact','desk-follow','desk-quote') then
  if ph is null or ph !~ '^[0-9]{8,15}$' then raise exception 'private';end if;
  perform pg_advisory_xact_lock(hashtext(p_actor::text));
  if op='desk-save' then
   insert into private.client_book(owner_id,phone,name) values(p_actor,ph,args->>'name')
    on conflict(owner_id,phone) do update set name=excluded.name,updated_at=now();
  end if;
  label:=coalesce((select name from private.client_book where owner_id=p_actor and phone=ph),
   (select coalesce(nullif(trim(cliente),''),'Sin nombre') from private.desk_orders where owner_id=p_actor and phone=ph order by fecha desc limit 1),
   (select coalesce(nullif(payload->>'cliente',''),'Sin nombre') from public.pth_op_cards where owner_id=p_actor and public.pth_op_phone(payload->>'telefono')=ph limit 1));
  if label is null then raise exception 'private';end if;
  if op='desk-address' then
   if not exists(select from public.tarifas_mensajeria where municipio=args->>'municipality' and localidad=args->>'locality') then raise exception 'zone';end if;
   insert into private.client_book(owner_id,phone,name) values(p_actor,ph,left(label,90)) on conflict do nothing;
   insert into private.client_addresses(owner_id,phone,municipality,locality,address,house)
    values(p_actor,ph,args->>'municipality',args->>'locality',args->>'address',args->>'house') on conflict do nothing;
  elsif op='desk-remove-address' then
   delete from private.client_addresses where owner_id=p_actor and phone=ph and id=(args->>'id')::uuid;
   if not found then raise exception 'private';end if;
  end if;
  if op in ('desk-contact','desk-follow','desk-quote') then
   if exists(select from public.pth_op_cards where owner_id=p_actor and public.pth_op_phone(payload->>'telefono')=ph and payload->>'optout'='true')
   then raise exception 'optout';end if;
   if op='desk-follow' then
    due:=(args->>'due')::timestamptz;
    if due is null or due<=now() then raise exception 'due';end if;
    select id into card from public.pth_op_cards where owner_id=p_actor and public.pth_op_phone(payload->>'telefono')=ph
      and payload->>'estado' in ('nuevo','interesado','esperando_pago') order by id limit 1 for update;
    if found then
     update public.pth_op_cards set payload=payload||jsonb_build_object('proximo_contacto',due,'updated_at',now()),rev=rev+1 where id=card and owner_id=p_actor;
    else
     card:=gen_random_uuid();
     insert into public.pth_op_cards(id,owner_id,payload) values(card,p_actor,jsonb_build_object('id',card,'gestor',a.nombre,
      'telefono',ph,'cliente',label,'estado','nuevo','stage','manual','proximo_contacto',due,'created_at',now(),'updated_at',now(),'history','[]'::jsonb));
    end if;
   else
    if op='desk-quote' then
     select title into quote_label from private.shop_sets where id=(args->>'quote')::uuid and owner=p_actor and kind='quote';
     if not found then raise exception 'private';end if;
    elsif args->>'product' is not null then
     select p.nombre into product_name from public.productos p where p.id::text=args->>'product'
      and (a.parent_id is null or not exists(select from public.precios_personalizados x where x.gestor=a.parent_name and x.producto_id=p.id and x.visible_subgestor is false));
     if not found then raise exception 'product';end if;
    end if;
    insert into private.client_book(owner_id,phone,name) values(p_actor,ph,left(label,90)) on conflict do nothing;
    insert into private.client_actions(owner_id,phone,product,quote_id,quote_title) values(p_actor,ph,product_name,(args->>'quote')::uuid,quote_label);
   end if;
  end if;
  with orders as materialized (select * from private.desk_orders where owner_id=p_actor and phone=ph),
  cards as (select payload x from public.pth_op_cards where owner_id=p_actor and public.pth_op_phone(payload->>'telefono')=ph),
  actions as (select * from private.client_actions where owner_id=p_actor and phone=ph)
  select jsonb_build_object('phone',ph,'name',label,
   'orders',coalesce((select jsonb_agg(b order by fecha desc) from
    (select id,cliente,estado,fecha,orden_dia,producto,total,municipio,direccion,garantia_venta,garantia_dias,fecha_entrega,
     (select jsonb_agg(jsonb_build_object('status',w.estado,'until',w.garantia_fin)) from public.casos_garantia w
       where w.pedido_id=o2.id::text and w.gestor=a.nombre) cases from orders o2)b),'[]'),
   'addresses',coalesce((select jsonb_agg(jsonb_build_object('id',id,'municipio',municipality,'localidad',locality,'address',address,'number',house) order by municipality,address)
    from private.client_addresses where owner_id=p_actor and phone=ph),'[]'),
   'blocked',exists(select from cards where x->>'optout'='true'),
   'last',greatest((select max(created_at) from actions),(select max(nullif(x->>'ultimo_contacto','')::timestamptz) from cards)),
   'due',(select min((x->>'proximo_contacto')::timestamptz) from cards where x->>'estado' in ('nuevo','interesado','esperando_pago')),
   'products',coalesce((select jsonb_agg(distinct name) from (select product name from actions union select x->>'producto' from cards)z where nullif(name,'') is not null),'[]'),
   'quotes',coalesce((select jsonb_agg(jsonb_build_object('id',quote_id,'title',quote_title,'at',created_at,'items',s.items) order by created_at desc)
      from actions left join private.shop_sets s on s.id=quote_id and s.owner=p_actor where quote_id is not null),'[]')
  ) into result;
  return result;
 end if;

 -- Serialize a withdrawal with the existing approval workflow. Keep its final
 -- decision marker so a concurrent reviewer cannot approve a withdrawn order.
 if args->>'queue'='true' and op in ('desk-status','desk-history') then
  perform pg_advisory_xact_lock(hashtextextended(key,0));
  select * into pending from public.pedidos_subgestores where id::text=key for update;
  if not found or pending.subgestor_id is distinct from p_actor or pending.parent_gestor_id is distinct from a.parent_id
    or a.parent_id is null or exists(select from public.pedidos where id::text=key) then raise exception 'stale';end if;
  if op='desk-history' then
   return jsonb_build_object('status',pending.estado,'created',pending.created_at,'events',coalesce((
    select jsonb_agg(jsonb_build_object('from','En revisión','to',case when decision='reject' then 'Rechazado' else 'Corregido' end,
      'by',actor_name,'at',created_at,'reason',case when actor_id=p_actor then reason end) order by created_at)
    from public.pth_subgestor_review_events where pedido_id=pending.id),'[]'));
  end if;
  if target is distinct from 'Cancelado' or why is null or pending.estado is distinct from 'Pendiente Aprobacion' then raise exception 'stale';end if;
  insert into public.pth_subgestor_review_events(pedido_id,decision,actor_id,actor_name,parent_id,reference,reason,snapshot)
   values(pending.id,'reject',p_actor,a.nombre,a.parent_id,pending.orden_dia,why,jsonb_build_object('producto',pending.producto,'cliente',pending.cliente));
  update public.pedidos_subgestores set estado='Rechazado' where id=pending.id;
  insert into private.order_changes(order_key,previous,current_state,actor,reason) values(key,pending.estado,'Retirado',p_actor,why);
  return jsonb_build_object('status','Rechazado');
 end if;
 if op in ('desk-status','reason') then
  select * into o from public.pedidos where id::text=key for update;
 else
  select * into o from public.pedidos where id::text=key;
 end if;
 if o.id is null then raise exception 'private';end if;
 own:=exists(select from private.desk_orders where owner_id=p_actor and id=o.id);
 if not own and not (admin and op in ('desk-status','desk-history','reason')) and not
   (a.parent_id is null and coalesce(o.gestor=a.nombre,false) and op in ('desk-commission','desk-history')) then raise exception 'private';end if;
 if op='desk-status' then
  if o.estado is distinct from args->>'expected' or o.estado in ('Entregado','Cancelado','Rechazado') then raise exception 'stale';end if;
  if not admin and (o.estado<>'Pendiente' or target<>'Cancelado') then raise exception 'private';end if;
  if target is null or target not in ('Pendiente','Recogida Almacén','Asignado Mensajero','Entregado','Cancelado') then raise exception 'private';end if;
  if target='Cancelado' then
   insert into private.shop_cancellation values(key,why,p_actor,now()) on conflict(order_key) do update set reason=excluded.reason,actor=p_actor,recorded=now();
  end if;
  perform set_config('pth.desk_actor',p_actor::text,true);
  perform set_config('pth.desk_reason',coalesce(why,''),true);
  update public.pedidos set estado=target where id=o.id;
  perform set_config('pth.desk_actor','',true);
  perform set_config('pth.desk_reason','',true);
  return jsonb_build_object('status',target);
 elsif op='reason' then
  if not admin or a.rol not in ('admin','superadmin') or o.estado is distinct from 'Cancelado' then raise exception 'private';end if;
  if exists(select from private.order_changes where order_key=key and current_state='Cancelado') then raise exception 'stale';end if;
  insert into private.shop_cancellation values(key,why,p_actor,now()) on conflict do nothing;
  if not found then raise exception 'stale';end if;
  return '{}'::jsonb;
 elsif op='desk-history' then
  select jsonb_build_object('status',o.estado,'created',o.fecha,'reason',c.reason,
   'events',coalesce((select jsonb_agg(jsonb_build_object('from',e.previous,'to',e.current_state,'at',e.occurred,
    'by',g.nombre,'reason',e.reason) order by e.seq) from private.order_changes e left join public.gestores g on g.id=e.actor
    where e.order_key=key),'[]')) into result from (select 1) z left join private.shop_cancellation c on c.order_key=key;
  return result;
 elsif op='desk-repeat' then
  if o.estado<>'Entregado' then raise exception 'stale';end if;
  select jsonb_agg(jsonb_build_object('id',p.id,'reference',p.orden_dia,'name',p.cliente,'phone',p.phone,
    'municipio',p.municipio,'address',p.direccion,'product',p.producto,'total',p.total,
    'service',s.servicio_mensajeria,
    'lines',(select jsonb_agg(jsonb_build_object('id',l.product_id,'name',l.product_name,'qty',l.quantity))
      from pth_points.captures c join pth_points.lines l on l.capture_id=c.id where c.order_id=p.id and c.beneficiary_id=p_actor)
   ) order by (p.id=o.id) desc,p.id) into result from private.desk_orders p join public.pedidos s on s.id=p.id
    where p.owner_id=p_actor and p.estado='Entregado' and (p.id=o.id or
    (nullif(o.submission_token,'') is not null and s.submission_token=o.submission_token and p.phone=public.pth_op_phone(o.telefono)));
  return jsonb_build_object('orders',result);
 elsif op='desk-commission' then
  if a.parent_id is null then
   select jsonb_build_object('id',s.id,'status',s.estado,'amount',d.importe_usd,'method',s.metodo_pago,'requested',s.creado_en,
    'scheduled',s.fecha_pago_prevista,'paid',s.pagado_en) into payment from public.solicitudes_cobro_detalle d
    join public.solicitudes_cobro s on s.id=d.solicitud_id where d.pedido_id=key and s.gestor_id=p_actor order by s.creado_en desc limit 1;
  else
   select jsonb_build_object('id',h.id,'method',h.details->>'method','paid',h.details->>'date','status','pagado') into payment
   from public.pth_team_receipts h where h.member_id=p_actor and h.owner_id=a.parent_id and h.items @> jsonb_build_array(jsonb_build_object('id',key))
   and not exists(select from public.pth_team_reversals r where r.receipt=h.id) order by h.created_at desc limit 1;
  end if;
  select l.title,l.channel into label,product_name from pth_points.captures c join pth_studio.conversions v
   on v.submission_hash=sha256(convert_to(coalesce(nullif(c.submission_key,''),c.order_id::text),'UTF8'))
   join pth_studio.visits t on t.id=v.visit_id join pth_studio.campaign_links l on l.slug=t.slug and l.owner_id=p_actor
   where c.order_id=o.id and c.beneficiary_id=p_actor and t.owner_id=p_actor;
  return jsonb_build_object('amount',case when a.parent_id is null then o.comision_total else o.comision_subgestor end,
   'team',case when a.parent_id is null and nullif(o.subgestor_nombre,'') is not null then o.comision_subgestor end,
   'paid',case when a.parent_id is null then o.pago_gestor else o.pago_subgestor end,
   'status',o.estado,'payment',payment,'product',o.producto,'total',o.total,'delivery',o.costo_mensajeria,
   'date',o.fecha,'delivered',o.fecha_entrega,'reference',o.orden_dia,'source',o.origen,'campaign',label,'channel',product_name);
 end if;
 raise exception 'private';
end $$;
revoke all on function public.pth_sales_desk(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.pth_sales_desk(uuid,jsonb) to service_role;
commit;
