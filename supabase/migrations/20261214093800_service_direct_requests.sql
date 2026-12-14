-- Keep one logistics queue. Only a seller request can earn a commission.
begin;
alter table pth_service_pilot.requests
  add column source text not null default 'seller' check (source in ('seller','customer')),
  add column origin_hash text,
  alter column actor_id drop not null,
  alter column rule drop not null,
  drop constraint requests_check,
  add constraint service_ownership check (
    (source='customer')=(actor_id is null) and
    (source='seller')=(rule is not null) and
    (source='seller' or payout_id is null)),
  add constraint service_completion check (
    (state='done')=(collected_at is not null) and
    (state='done' and source='seller')=(earned is not null));
create index service_direct_recent on pth_service_pilot.requests(created_at desc) where source='customer';

create or replace function public.pth_services(p_actor_id uuid,p_operation text,p_body jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  origin text:=case p_operation when 'direct' then 'customer' else 'seller' end;
  phone_digits text:=right(regexp_replace(p_body#>>'{client,phone}','[^0-9]','','g'),8);
  network text:=p_body->>'originHash';
  who record;
  staff boolean;
  cfg pth_service_pilot.settings;
  item pth_service_pilot.requests;
  result jsonb;
  target text:=p_body->>'state';
  ver integer:=(p_body->>'revision')::integer;
  rule_key text:=(p_body#>>'{job,service}')||'.'||(p_body#>>'{job,task}');
  fee jsonb;
  credit integer;
  today date:=(clock_timestamp() at time zone 'America/Havana')::date;
  weekday int:=extract(isodow from today);
  cycle_start date;
  cash_id uuid;
  method text:=p_body->>'method';
begin
  select id,nombre,telefono,lower(rol) as role into who from public.gestores
    where id=p_actor_id and parent_id is null and estado='activo' and activo is not false
      and lower(rol) in ('admin','administrador','superadmin','gestor');
  if p_operation in ('public_catalog','direct') then
    if p_actor_id is not null then raise insufficient_privilege; end if;
    staff:=false;
  else
    if not found then raise insufficient_privilege; end if;
    staff:=who.role<>'gestor';
  end if;

  if p_operation in ('portal','publication','publish','pause','submit','public_catalog','direct') then
    if p_operation in ('publish','pause') then
      if who.role<>'superadmin' then raise insufficient_privilege; end if;
      select * into strict cfg from pth_service_pilot.settings where singleton for update;
      if cfg.launch_revision is distinct from ver or (p_operation='publish' and
        (cfg.commission_revision is distinct from (p_body->>'commissionRevision')::integer
        or cfg.revision is distinct from (p_body->>'rateRevision')::integer)) then
        raise sqlstate 'PT409';
      end if;
      if p_operation='publish' and cfg.commissions='{}'::jsonb then raise sqlstate 'PT422'; end if;
      update pth_service_pilot.settings set
        published_rules=case when p_operation='publish' then commissions else '{}'::jsonb end,
        launch_revision=launch_revision+1,published_by=who.id,published_at=now()
        where singleton returning * into cfg;
    else
      select * into strict cfg from pth_service_pilot.settings where singleton for share;
    end if;
    if p_operation in ('publication','publish','pause') then
      if not staff then raise insufficient_privilege; end if;
      return jsonb_build_object('published',cfg.published_rules,'launchRevision',cfg.launch_revision,
        'canLaunch',who.role='superadmin','publishedAt',cfg.published_at);
    end if;
    if p_operation='public_catalog' then
      -- Only the server can call this RPC. It filters the rate keys by job before returning the catalog.
      return jsonb_build_object('published',coalesce((select jsonb_object_agg(k,true)
        from jsonb_object_keys(cfg.published_rules) k),'{}'::jsonb),
        'launchRevision',cfg.launch_revision,'revision',cfg.revision,'rates',cfg.rates);
    end if;
    if p_operation='portal' then
      return jsonb_build_object('published',cfg.published_rules,'launchRevision',cfg.launch_revision,
        'revision',cfg.revision,'rates',cfg.rates);
    end if;
    fee:=cfg.published_rules->rule_key;
    if fee is not null and cfg.revision=ver and cfg.launch_revision=(p_body->>'launchRevision')::integer then
      if origin='customer' then
        -- Bound public submissions without counting a retry as a new order.
        perform pg_advisory_xact_lock(3210,hashtext(phone_digits));
        if network is not null then perform pg_advisory_xact_lock(3211,hashtext(network)); end if;
        if not exists(select 1 from pth_service_pilot.requests where attempt=(p_body->>'key')::uuid) and
          exists(select 1 from pth_service_pilot.requests r where r.source='customer'
            and r.created_at>now()-interval '10 minutes'
            having count(*) filter (where right(regexp_replace(r.client->>'phone','[^0-9]','','g'),8)=phone_digits)>=5
              or count(*) filter (where r.origin_hash=network)>=25) then
          raise sqlstate 'PT429';
        end if;
      end if;
      insert into pth_service_pilot.requests(attempt,source,actor_id,author,client,job,estimate,tariff_revision,rule,launch_revision,origin_hash)
        values((p_body->>'key')::uuid,origin,who.id,coalesce(who.nombre,'Cliente directo'),p_body->'client',
          p_body->'job',p_body->'estimate',ver,case when origin='seller' then fee end,cfg.launch_revision,network)
        on conflict(attempt) do nothing returning * into item;
    end if;
    if item.id is null then
      select * into item from pth_service_pilot.requests where attempt=(p_body->>'key')::uuid;
      if not found or item.source<>origin or item.actor_id is distinct from who.id or item.job is distinct from p_body->'job' or item.client is distinct from p_body->'client'
          or item.tariff_revision is distinct from ver or item.launch_revision is distinct from (p_body->>'launchRevision')::integer then
        if fee is null then raise sqlstate 'PT423'; end if;
        raise sqlstate 'PT409';
      end if;
    end if;
    if origin='customer' then
      return jsonb_build_object('id',item.id,'source',item.source,'created_at',item.created_at,
        'state',item.state,'estimate',item.estimate);
    end if;
  elsif p_operation in ('queue','mine') then
    -- Even administrators in sales mode see just their own work and balance.
    if p_operation='mine' then staff:=false; end if;
    select coalesce(jsonb_agg(to_jsonb(q)-'attempt'-'actor_id'-'updated_by'-'payout_id'-'origin_hash' order by q.id desc),'[]'::jsonb) into result
    from (select r.*,s.estado as payout from pth_service_pilot.requests r
      left join public.solicitudes_cobro s on s.id=r.payout_id
      where (staff or (r.source='seller' and r.actor_id=who.id)) and r.id<coalesce((p_body->>'before')::integer,2147483647)
      order by r.id desc limit 50) q;
    return jsonb_build_object('orders',result,'available',case when not staff then (
      select coalesce(sum(r.earned),0) from pth_service_pilot.requests r
      left join public.solicitudes_cobro s on s.id=r.payout_id
      where r.source='seller' and r.actor_id=who.id and (r.payout_id is null or s.estado='rechazado')) end);
  elsif p_operation='progress' then
    if not staff then raise insufficient_privilege; end if;
    select * into item from pth_service_pilot.requests where id=(p_body->>'id')::integer for update;
    if not found or item.revision is distinct from ver then raise sqlstate 'PT409'; end if;
    if (case item.state
      when 'new' then target in ('review','quoted','cancelled')
      when 'review' then target in ('quoted','cancelled')
      when 'quoted' then target in ('scheduled','review','cancelled')
      when 'scheduled' then target in ('done','review','cancelled')
      else false end) is not true then raise sqlstate 'PT400'; end if;
    if target='quoted' and coalesce((p_body->>'price')::integer,0)<=0 then raise sqlstate 'PT400'; end if;
    -- Reject a quote that would leave the job impossible to settle in cents.
    if target='quoted' and item.rule->>'type'='percent'
       and round((p_body->>'price')::numeric*(item.rule->>'value')::numeric/10000)<1 then
      raise sqlstate 'PT425';
    end if;
    if target='done' then
      if item.price is null or item.price is distinct from (p_body->>'collected')::integer then raise sqlstate 'PT400'; end if;
      if item.source='seller' then
        credit:=case item.rule->>'type'
          when 'fixed' then (item.rule->>'value')::integer
          when 'percent' then round(item.price::numeric*(item.rule->>'value')::numeric/10000)::integer end;
        if coalesce(credit,0)<=0 then raise sqlstate 'PT400'; end if;
      end if;
    end if;
    update pth_service_pilot.requests set state=target,revision=revision+1,updated_by=who.id,updated_at=now(),
      price=case when target='quoted' then (p_body->>'price')::integer when target='review' then null else price end,
      earned=credit,collected_at=case when target='done' then now() end
      where id=item.id returning * into item;
  elsif p_operation='withdraw' then
    if method is null or method not in ('efectivo_usd','transferencia_cup') then raise sqlstate 'PT400'; end if;
    -- Same account lock, weekly window and settlement flow as product commissions.
    perform pg_advisory_xact_lock(hashtext(who.id::text));
    select * into item from pth_service_pilot.requests where id=(p_body->>'id')::integer and source='seller' and actor_id=who.id for update;
    if not found or item.revision is distinct from ver or item.earned is null or
      (item.payout_id is not null and not exists(select 1 from public.solicitudes_cobro where id=item.payout_id and estado='rechazado'))
      then raise sqlstate 'PT409'; end if;
    if weekday=2 then raise sqlstate 'PT424'; end if;
    cycle_start:=today-case when weekday=1 then 5 else weekday-3 end;
    insert into public.solicitudes_cobro(gestor_id,gestor_nombre,gestor_telefono,tipo_solicitante,importe_usd,metodo_pago,
        ciclo_desde,ciclo_hasta,fecha_pago_prevista,notas)
      values(who.id,who.nombre,who.telefono,'gestor',item.earned/100.0,method,cycle_start,cycle_start+4,cycle_start+6,
        'Servicio SRV-'||item.id) returning id into cash_id;
    insert into public.solicitudes_cobro_detalle(solicitud_id,pedido_id,importe_usd)
      values(cash_id,'SRV-'||item.id,item.earned/100.0);
    update pth_service_pilot.requests set payout_id=cash_id,revision=revision+1,updated_at=now() where id=item.id;
    return jsonb_build_object('requested',true);
  else raise sqlstate 'PT400';
  end if;
  return to_jsonb(item)-'attempt'-'actor_id'-'updated_by'-'payout_id'-'origin_hash';
end $$;
revoke all on function public.pth_services(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.pth_services(uuid,text,jsonb) to service_role;
commit;
