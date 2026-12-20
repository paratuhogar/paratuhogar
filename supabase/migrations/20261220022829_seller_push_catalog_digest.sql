-- Keep the original opt-in, privacy, history and retry policies. Only catalog
-- items wait for the digest. A coincident sale and digest share one alert.
set local lock_timeout='3s';
create or replace function pth_seller_push.collect()
returns void language plpgsql security invoker set search_path=pg_catalog as $$
declare
 -- A half-hour boundary is stable across delayed cron runs and transaction retries.
 cutoff constant timestamptz := date_bin(interval '30 minutes', now(), timestamptz '2000-01-01 00:00:00+00');
begin
 if not pg_try_advisory_xact_lock(hashtextextended('seller-push-collect',0)) then return; end if;
 delete from pth_seller_push.devices d where not exists(select 1 from pth_seller_push.live a where a.id=d.id);
 delete from pth_seller_push.jobs where created_at<now()-interval '7 days' or (state='pending' and expires_at<=now());
 delete from pth_seller_push.seen where recorded_at<now()-interval '2 days';
 if not exists(select from pth_seller_push.live where awake) then return;end if;

 with dev as materialized (select * from pth_seller_push.live where awake),
 catalog_devices as materialized (
   select d.* from dev d
   where d.topics && array['new','back','empty','drop','raise','interest']
   and not exists (
     select from pth_seller_push.jobs j
     where j.device=d.id and (j.created_at>=cutoff or (j.state='pending' and j.attempts<6))
       and j.items @? '$[*].product'
   )
 ), changes as materialized (
   select distinct on (i.producto_id,case when i.tipo in ('precio','comision') then i.tipo else 'stock' end)
    i.id, i.producto_id, i.tipo, i.ocurrido_en, i.valor_anterior, i.valor_nuevo
   from public.inventario_eventos i
   where exists(select from catalog_devices) and i.confiable and i.ocurrido_en between now()-interval '24 hours' and now()
   and i.tipo in ('nuevo','reposicion','agotado','precio','comision')
   order by i.producto_id,case when i.tipo in ('precio','comision') then i.tipo else 'stock' end,i.ocurrido_en desc,i.id desc
 ), inventory as (
   select d.id as device, 'inv:'||i.id as k, p.id as product, i.ocurrido_en as ts,
    case
     when i.tipo='agotado' and p.disponible='NO' then 'empty'
     when p.disponible is distinct from 'SI' then null
     when i.tipo='nuevo' then 'new'
     when i.tipo='reposicion' then
      case when 'interest'=any(d.topics) and d.unique_name and exists(
       select 1 from public.seguimientos_clientes f
        where f.gestor=d.nombre and (f.subgestor is null or f.subgestor=d.nombre)
          and f.estado in ('interesado','esperando_pago','nuevo')
          and coalesce(f.nota_corta,'') !~ '^(Posventa:|Cliente protegido importado)'
          and lower(btrim(f.producto))=lower(btrim(p.nombre))
      ) then 'interest' else 'back' end
     when i.tipo='precio' and i.valor_anterior ~ '^[0-9]+([.][0-9]+)?$' and i.valor_nuevo ~ '^[0-9]+([.][0-9]+)?$' then
      case when i.valor_nuevo::numeric=p.precio and i.valor_nuevo::numeric<i.valor_anterior::numeric
       and not (coalesce(p.precio_flexible,'NO')='SI' and coalesce(v.nuevo_precio,0)>=i.valor_anterior::numeric)
       then 'drop' end
     when i.tipo='comision' and d.parent_id is null and i.valor_anterior ~ '^[0-9]+([.][0-9]+)?$' and i.valor_nuevo ~ '^[0-9]+([.][0-9]+)?$' then
      case when i.valor_nuevo::numeric=p.comision and i.valor_nuevo::numeric>i.valor_anterior::numeric then 'raise' end
    end as kind
   from changes i join public.productos p on p.id::text=i.producto_id
   -- First choose the latest state, then hold still-changing products for the next digest.
   join catalog_devices d on d.since<i.ocurrido_en and i.ocurrido_en<cutoff
   left join public.precios_personalizados v on v.producto_id=p.id and v.gestor=d.price_owner
   where (d.parent_id is null or v.visible_subgestor is not false)
   and p.precio>0 and coalesce(p.categoria,'') !~* 'MAYORISTA|B2B|MIPYME'
 ), referral as (
   -- Supplier splits form one alert. The key is opaque and never leaves the DB.
   select d.id as device,'ref:'||encode(sha256(convert_to(coalesce(nullif(c.submission_key,''),c.order_id::text),'UTF8')),'hex') as k,
    null::uuid as product,c.original_at as ts,'referral' as kind
   from pth_points.captures c join dev d on d.owner_id=c.beneficiary_id
   where c.original_at>d.since and c.original_at between now()-interval '24 hours' and now()
    and c.request_snapshot->>'sales_channel'='referral_link'
    and (exists(select from public.pedidos p where p.id=c.order_id and p.estado<>'Cancelado')
      or exists(select from public.pedidos_subgestores s where s.id=c.order_id and s.estado not in ('Cancelado','Rechazado')))
 ), sales as (
   -- A signed, immutable checkout binding, never customer text, identifies
   -- each seller. Parent and child have independent commission eligibility.
   select d.id as device,d.owner_id,p.id,p.fecha_entrega as ts,
     case when d.parent_id is not null then p.comision_subgestor else p.comision_total end as amount,
     case when d.parent_id is not null then p.pago_subgestor else p.pago_gestor end as payment
   from public.pedidos p join pth_customers.confirmed_orders c on c.order_id=p.id
   join dev d on (d.owner_id=c.seller_id and d.parent_id is not distinct from c.parent_id)
     or (d.parent_id is null and d.owner_id=c.parent_id)
   where p.estado='Entregado' and p.fecha_entrega>d.since and p.fecha_entrega between now()-interval '24 hours' and now()
 ), deliveries as (
   select device,'order:'||s.id||':'||a.kind as k,null::uuid as product,s.ts,a.kind
    from sales s cross join (values ('delivered'),('commission'),('available')) a(kind)
   where a.kind='delivered' or (s.amount>0 and (a.kind='commission' or
    (coalesce(s.payment,'Pendiente')<>'Pagado' and not exists(
      select from public.solicitudes_cobro_detalle x join public.solicitudes_cobro r on r.id=x.solicitud_id
       where x.pedido_id=s.id::text and r.gestor_id=s.owner_id and r.estado in ('pendiente','procesando')
    ))))
 ), payments as (
   select d.id as device,'paid:'||r.id as k,null::uuid as product,r.pagado_en as ts,'paid' as kind
   from public.solicitudes_cobro r join dev d on d.owner_id=r.gestor_id
   where r.estado='pagado' and r.pagado_en>d.since and r.pagado_en between now()-interval '24 hours' and now()
 ), signals as materialized (
   select distinct on (e.device,e.k) e.*
   from (select * from inventory union all select * from referral union all select * from deliveries union all select * from payments) e
   join dev d on d.id=e.device and e.kind=any(d.topics)
   order by e.device,e.k,e.ts desc
 ), fresh as (
   insert into pth_seller_push.seen(device,event_key)
    select device,k from signals on conflict do nothing returning device,event_key
 )
 insert into pth_seller_push.jobs(device,items,expires_at)
 select e.device,jsonb_agg(jsonb_strip_nulls(jsonb_build_object('kind',e.kind,'product',e.product)) order by (e.product is not null),e.ts desc,e.kind),
  now()+interval '2 hours'
 from fresh n join signals e on e.device=n.device and e.k=n.event_key group by e.device;
end $$;
revoke all on function pth_seller_push.collect() from public,anon,authenticated;
grant execute on function pth_seller_push.collect() to service_role;

create or replace function public.pth_seller_push_work(p_op text,p_job uuid default null,p_lease uuid default null,p_code int default null,p_device uuid default null)
returns jsonb language plpgsql security invoker set search_path=pg_catalog as $$
declare result jsonb;
begin
 if p_op='claim' then
  with picks as (
   select j.id from pth_seller_push.jobs j join pth_seller_push.live d on j.device=d.id
    where j.state='pending' and j.ready_at<=now() and j.expires_at>now() and d.awake and j.attempts<6
    -- A mixed batch starts with a sale. Serve sales before catalog-only work.
    order by (j.items->0 ? 'product'),j.ready_at,j.id limit 60 for update of j skip locked
  ), leased as (
   update pth_seller_push.jobs j set lease=gen_random_uuid(),ready_at=now()+interval '95 seconds',attempts=attempts+1
   from picks where j.id=picks.id returning j.*
  )
  select coalesce(jsonb_agg(jsonb_build_object('id',j.id,'lease',j.lease,'device',j.device,'endpoint',d.endpoint,
    'auth',d.auth,'p256dh',d.p256dh,'kinds',(select jsonb_agg(distinct x->>'kind') from jsonb_array_elements(j.items)x))
    order by (j.items->0 ? 'product'),j.created_at,j.id),'[]'::jsonb)
   into result from leased j join pth_seller_push.live d on d.id=j.device;
  return result;
 elsif p_op='check' then
  return to_jsonb(exists(select from pth_seller_push.jobs j join pth_seller_push.live d on d.id=j.device
    where d.awake and d.id=p_device and j.id=p_job and j.lease=p_lease and j.state='pending' and j.expires_at>now() and j.ready_at>now()));
 elsif p_op='check_test' then
  return to_jsonb(exists(select from pth_seller_push.live where id=p_device and last_test>now()-interval '40 seconds'));
 elsif p_op='finish' then
  if p_code in (404,410) then
   delete from pth_seller_push.devices d using pth_seller_push.jobs j where j.id=p_job and j.lease=p_lease and j.device=d.id;
  else
   update pth_seller_push.jobs set lease=null,
    state=case when p_code between 200 and 299 then 'sent'
     when (p_code in (0,408,429) or p_code>=500) and attempts<6 then 'pending' else 'failed' end,
    ready_at=now()+make_interval(secs=>least(900,30*(2^attempts)::int))
    where id=p_job and lease=p_lease;
  end if;
  return 'true'::jsonb;
 end if;
 raise exception 'Invalid delivery operation';
end $$;
revoke all on function public.pth_seller_push_work(text,uuid,uuid,int,uuid) from public,anon,authenticated;
grant execute on function public.pth_seller_push_work(text,uuid,uuid,int,uuid) to service_role;
