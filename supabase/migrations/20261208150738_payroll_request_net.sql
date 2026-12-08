-- One source for payroll deductions. Paid history is never backfilled/repriced.
begin;
create schema if not exists pth_nomina;
revoke all on schema pth_nomina from public,anon,authenticated;
alter table public.caja_gestores add column gestor_id uuid references public.gestores(id),
 add column aplicado_usd numeric(12,2) not null default 0 check(aplicado_usd>=0);
alter table public.solicitudes_cobro add column descuento_nomina_usd numeric(12,2) not null default 0 check(descuento_nomina_usd>=0),
 add column motivo_descuento_nomina text, add column neto_pagado_usd numeric(12,2) check(neto_pagado_usd>=0);
create table pth_nomina.aplicaciones(
 solicitud_id uuid not null references public.solicitudes_cobro(id),
 movimiento_id uuid not null references public.caja_gestores(id),
 importe_usd numeric(12,2) not null check(importe_usd>0),
 tipo text not null, nota text, creado_en timestamptz not null default now(),
 primary key(solicitud_id,movimiento_id));
alter table pth_nomina.aplicaciones enable row level security;
revoke all on pth_nomina.aplicaciones from public,anon,authenticated,service_role;
create index on pth_nomina.aplicaciones(movimiento_id);
create index on public.caja_gestores(gestor_id,created_at,id);
create index if not exists solicitudes_cobro_nomina_activas on public.solicitudes_cobro(gestor_id,creado_en,id) where estado in ('pendiente','procesando');
-- Legacy names are bound only if there is exactly one matching account.
update public.caja_gestores c set gestor_id=g.id from public.gestores g
 where c.gestor=g.nombre and (select count(*) from public.gestores x where x.nombre=c.gestor)=1;

create function pth_nomina.proteger_caja() returns trigger language plpgsql security definer set search_path='' as $$
declare v_id uuid; v_count integer; v_aplicado numeric;
begin
 if tg_op='DELETE' then v_id:=old.gestor_id;
 else
  if new.gestor_id is null then
   select count(*),min(id::text)::uuid into v_count,v_id from public.gestores where nombre=new.gestor;
   if v_count<>1 then raise exception 'No se pudo identificar una cuenta única para el movimiento de nómina'; end if;
   new.gestor_id:=v_id;
  else
   v_id:=new.gestor_id;
   if (tg_op='INSERT' or (new.gestor_id,new.gestor) is distinct from (old.gestor_id,old.gestor))
     and not exists(select 1 from public.gestores where id=v_id and nombre=new.gestor) then raise exception 'El nombre no coincide con la cuenta del gestor'; end if;
  end if;
 end if;
 -- UPDATE/DELETE may already own a row lock: do not invert the payment lock order.
 if v_id is not null and not pg_try_advisory_xact_lock(hashtext(v_id::text)) then
  raise exception 'La nómina se está liquidando. Actualiza e intenta de nuevo' using errcode='55P03';
 end if;
 if tg_op='DELETE' then
  if old.aplicado_usd>0 then raise exception 'Un descuento liquidado se conserva en el historial y no puede eliminarse'; end if;
  return old;
 end if;
 if new.tipo not in ('Adelanto','Multa','Bono') or new.monto is null or new.monto::text in ('NaN','Infinity','-Infinity') or new.monto<=0 or new.monto<>round(new.monto,2) then
  raise exception 'Tipo o importe de nómina no válido';
 end if;
 select coalesce(sum(a.importe_usd),0) into v_aplicado from pth_nomina.aplicaciones a where a.movimiento_id=new.id;
 if new.aplicado_usd<>v_aplicado or new.aplicado_usd>new.monto then raise exception 'No se puede modificar el importe ya liquidado'; end if;
 if tg_op='UPDATE' and (old.aplicado_usd>0 or v_aplicado>0) and
  (new.gestor_id,new.gestor,new.tipo,new.monto,new.nota) is distinct from (old.gestor_id,old.gestor,old.tipo,old.monto,old.nota) then
  raise exception 'El movimiento liquidado es inmutable; registra un ajuste separado';
 end if;
 return new;
end $$;
create trigger pth_proteger_caja before insert or update or delete on public.caja_gestores for each row execute function pth_nomina.proteger_caja();

-- Pure read projection. FIFO interval intersections allocate every cent once,
-- even if a later request is paid first. No writes occur while viewing a list.
create function pth_nomina.distribucion(p_gestor_id uuid)
 returns table(solicitud_id uuid,movimiento_id uuid,importe_usd numeric,tipo text,nota text)
 language sql stable security definer set search_path='' as $$
 with requests as (
  select id, greatest(importe_usd-adelantado_usd,0) capacity,
   coalesce(sum(greatest(importe_usd-adelantado_usd,0)) over(order by creado_en,id rows between unbounded preceding and 1 preceding),0) start_at
  from public.solicitudes_cobro where gestor_id=p_gestor_id and estado in ('pendiente','procesando')
 ), movements as (
  select id,tipo,nota,monto-aplicado_usd capacity,
   coalesce(sum(monto-aplicado_usd) over(order by created_at nulls first,id rows between unbounded preceding and 1 preceding),0) start_at
  from public.caja_gestores where gestor_id=p_gestor_id and tipo in ('Adelanto','Multa') and monto>aplicado_usd
 ) select r.id,m.id,least(r.start_at+r.capacity,m.start_at+m.capacity)-greatest(r.start_at,m.start_at),m.tipo,m.nota
 from requests r join movements m on r.start_at<m.start_at+m.capacity and m.start_at<r.start_at+r.capacity;
$$;
create function pth_nomina.resumen(p_solicitud public.solicitudes_cobro) returns public.solicitudes_cobro
 language plpgsql stable security definer set search_path='' as $$
declare r public.solicitudes_cobro:=p_solicitud;
begin
 if r.estado in ('pendiente','procesando') then
  if exists(select 1 from public.caja_gestores c where c.gestor_id is null and c.gestor=r.gestor_nombre and c.tipo in ('Adelanto','Multa') and c.monto>c.aplicado_usd) then
   raise exception 'Hay un descuento sin cuenta identificada. Revisa la nómina antes de pagar';
  end if;
  select coalesce(sum(d.importe_usd),0),string_agg(d.tipo||' −$'||to_char(d.importe_usd,'FM999999990.00')||case when nullif(trim(d.nota),'') is not null then ': '||d.nota else '' end,' · ' order by d.movimiento_id)
   into r.descuento_nomina_usd,r.motivo_descuento_nomina from pth_nomina.distribucion(r.gestor_id) d where d.solicitud_id=r.id;
  if r.metodo_pago='transferencia_cup' and r.tasa_cup>0 then
   r.importe_cup:=round(greatest(0,r.importe_usd-r.adelantado_usd-r.descuento_nomina_usd)*r.tasa_cup,2);
  end if;
 end if;
 return r;
end $$;

create or replace function public.listar_solicitudes_cobro_beatriz(p_admin_id uuid,p_password text,p_incluir_archivadas boolean default false)
 returns setof public.solicitudes_cobro language plpgsql security definer set search_path='' as $$
begin
 if not public.es_admin_boveda(p_admin_id,p_password) then raise exception 'Acceso reservado a administradores de la Bóveda'; end if;
 return query select (pth_nomina.resumen(s)).* from public.solicitudes_cobro s where p_incluir_archivadas or s.estado<>'archivado' order by s.creado_en desc;
end $$;
create or replace function public.mis_solicitudes_cobro(p_gestor_id uuid,p_password text)
 returns setof public.solicitudes_cobro language sql security definer set search_path='' as $$
 select (pth_nomina.resumen(s)).* from public.solicitudes_cobro s join public.gestores g on g.id=s.gestor_id
 where g.id=p_gestor_id and g.password=p_password order by s.creado_en desc limit 100;
$$;

drop function public.gestionar_solicitud_cobro_beatriz(uuid,text,uuid,text,text);
create function public.gestionar_solicitud_cobro_beatriz(p_admin_id uuid,p_password text,p_solicitud_id uuid,p_accion text,p_referencia text default null,p_neto_esperado numeric default null)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.solicitudes_cobro; v_gestor uuid; v_neto numeric(12,2); v_aplicacion record;
begin
 if not public.es_admin_boveda(p_admin_id,p_password) then raise exception 'Acceso reservado a administradores de la Bóveda'; end if;
 if p_accion is null or p_accion not in ('procesando','pagado','rechazado') then raise exception 'Acción no válida'; end if;
 select gestor_id into v_gestor from public.solicitudes_cobro where id=p_solicitud_id;
 if not found then raise exception 'Solicitud no encontrada'; end if;
 perform pg_advisory_xact_lock(hashtext(v_gestor::text));
 select * into r from public.solicitudes_cobro where id=p_solicitud_id for update;
 if r.estado in ('pagado','archivado') then
  if p_accion='pagado' and r.neto_pagado_usd is not null and p_neto_esperado=r.neto_pagado_usd then
   return jsonb_build_object('id',r.id,'estado',r.estado,'neto_pagado_usd',r.neto_pagado_usd,'pagado_en',r.pagado_en);
  end if;
  raise exception 'La solicitud ya está cerrada; no se puede modificar el pago histórico';
 end if;
 if r.estado not in ('pendiente','procesando') then raise exception 'La solicitud no está activa'; end if;
 if p_accion='rechazado' and r.adelantado_usd>0 then raise exception 'No se puede rechazar una solicitud con adelantos entregados'; end if;
 perform 1 from public.caja_gestores where gestor_id=v_gestor order by id for update;
 r:=pth_nomina.resumen(r);
 v_neto:=greatest(0,round(r.importe_usd-r.adelantado_usd-r.descuento_nomina_usd,2));
 if p_accion='pagado' then
  if p_neto_esperado is null then raise exception 'Actualiza la web para confirmar el importe neto antes de pagar'; end if;
  if p_neto_esperado::text in ('NaN','Infinity','-Infinity') or p_neto_esperado<>v_neto then raise exception 'El neto cambió. Actualiza las solicitudes y confirma el nuevo importe'; end if;
  for v_aplicacion in select * from pth_nomina.distribucion(v_gestor) where solicitud_id=r.id loop
   insert into pth_nomina.aplicaciones(solicitud_id,movimiento_id,importe_usd,tipo,nota) values(r.id,v_aplicacion.movimiento_id,v_aplicacion.importe_usd,v_aplicacion.tipo,v_aplicacion.nota);
  end loop;
  update public.caja_gestores c set aplicado_usd=(select sum(a.importe_usd) from pth_nomina.aplicaciones a where a.movimiento_id=c.id)
   where c.id in(select movimiento_id from pth_nomina.aplicaciones where solicitud_id=r.id);
 end if;
 update public.solicitudes_cobro set estado=p_accion,referencia_pago=nullif(trim(p_referencia),''),gestionado_por=p_admin_id,
  pagado_en=case when p_accion='pagado' then now() else pagado_en end,
  descuento_nomina_usd=case when p_accion='pagado' then r.descuento_nomina_usd else 0 end,
  motivo_descuento_nomina=case when p_accion='pagado' then r.motivo_descuento_nomina else null end,
  neto_pagado_usd=case when p_accion='pagado' then v_neto else null end
  ,importe_cup=case when p_accion='pagado' and r.metodo_pago='transferencia_cup' and r.tasa_cup>0 then round(v_neto*r.tasa_cup,2) else importe_cup end
 where id=r.id returning * into r;
 if p_accion='pagado' then
  update public.pedidos p set pago_gestor='Pagado' where p.id::text in(select pedido_id from public.solicitudes_cobro_detalle where solicitud_id=r.id)
   and coalesce((select sum(d.importe_usd) from public.solicitudes_cobro_detalle d join public.solicitudes_cobro s on s.id=d.solicitud_id where d.pedido_id=p.id::text and s.estado in ('pagado','archivado')),0)>=coalesce(p.comision_total,0);
 end if;
 return jsonb_build_object('id',r.id,'estado',r.estado,'neto_pagado_usd',r.neto_pagado_usd,'pagado_en',r.pagado_en);
end $$;

create or replace function public.registrar_adelanto_solicitud_cobro(p_admin_id uuid,p_password text,p_solicitud_id uuid,p_importe_usd numeric,p_nota text default null)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.solicitudes_cobro; v_gestor uuid; v_restante numeric(12,2);
begin
 if not public.es_admin_boveda(p_admin_id,p_password) then raise exception 'Acceso reservado a administradores de la Bóveda'; end if;
 if p_importe_usd is null or p_importe_usd::text in ('NaN','Infinity','-Infinity') or round(p_importe_usd,2)<=0 then raise exception 'El adelanto debe ser mayor que cero'; end if;
 select gestor_id into v_gestor from public.solicitudes_cobro where id=p_solicitud_id;
 perform pg_advisory_xact_lock(hashtext(v_gestor::text));
 select * into r from public.solicitudes_cobro where id=p_solicitud_id and estado in ('pendiente','procesando') for update;
 if not found then raise exception 'La solicitud no está activa o no existe'; end if;
 r:=pth_nomina.resumen(r);
 v_restante:=greatest(0,round(r.importe_usd-r.adelantado_usd-r.descuento_nomina_usd,2));
 if round(p_importe_usd,2)>v_restante then raise exception 'El adelanto supera el saldo neto pendiente de $%',v_restante; end if;
 insert into public.solicitudes_cobro_adelantos(solicitud_id,gestor_id,importe_usd,nota,registrado_por) values(r.id,r.gestor_id,round(p_importe_usd,2),nullif(trim(p_nota),''),p_admin_id);
 update public.solicitudes_cobro set adelantado_usd=round(adelantado_usd+p_importe_usd,2) where id=r.id;
 return jsonb_build_object('solicitud_id',r.id,'restante_usd',v_restante-round(p_importe_usd,2));
end $$;

-- The legacy payroll buttons must not bypass a reservation made in Requests.
create function pth_nomina.proteger_pago_pedido() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if lower(coalesce(old.pago_gestor,''))='pagado' and lower(coalesce(new.pago_gestor,''))<>'pagado' and exists(
  select 1 from public.solicitudes_cobro_detalle d join public.solicitudes_cobro s on s.id=d.solicitud_id where d.pedido_id=new.id::text and s.estado in ('pagado','archivado')) then
  raise exception 'Esta liquidación está cerrada en el historial de solicitudes y no se puede deshacer solo el pedido';
 end if;
 if lower(coalesce(new.pago_gestor,''))='pagado' and lower(coalesce(old.pago_gestor,''))<>'pagado' and exists(
  select 1 from public.solicitudes_cobro_detalle d join public.solicitudes_cobro s on s.id=d.solicitud_id where d.pedido_id=new.id::text and s.estado in ('pendiente','procesando')) then
  raise exception 'Este pedido pertenece a una solicitud activa. Liquídalo desde Solicitudes de cobro';
 end if;
 return new;
end $$;
create trigger pth_proteger_pago_pedido before update of pago_gestor on public.pedidos for each row execute function pth_nomina.proteger_pago_pedido();

create function public.liquidar_nomina_gestor(p_admin_id uuid,p_password text,p_gestor_nombre text,p_pedidos_ids text[],p_neto_esperado numeric,p_incluir_bonos boolean default false)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare v_gestor uuid; v_count integer; v_total numeric(12,2); v_bonos numeric(12,2):=0; v_solicitud uuid; v_result jsonb; b record;
begin
 if not public.es_admin_boveda(p_admin_id,p_password) then raise exception 'Acceso reservado a administradores de la Bóveda'; end if;
 select count(*),min(id::text)::uuid into v_count,v_gestor from public.gestores where nombre=p_gestor_nombre;
 if v_count<>1 then raise exception 'No se pudo identificar una cuenta única para liquidar la nómina'; end if;
 perform pg_advisory_xact_lock(hashtext(v_gestor::text));
 if exists(select 1 from public.solicitudes_cobro where gestor_id=v_gestor and estado in ('pendiente','procesando')) then raise exception 'Este gestor tiene solicitudes activas. Liquídalas desde Solicitudes de cobro'; end if;
 if p_pedidos_ids is null or cardinality(p_pedidos_ids)<>(select count(distinct x) from unnest(p_pedidos_ids) x) then raise exception 'Selección de pedidos no válida'; end if;
 perform 1 from public.caja_gestores where gestor_id=v_gestor order by id for update;
 perform 1 from public.pedidos where id::text=any(p_pedidos_ids) order by id for update;
 select count(*),coalesce(sum(greatest(coalesce(comision_total,0),0)),0) into v_count,v_total from public.pedidos
  where id::text=any(p_pedidos_ids) and gestor=p_gestor_nombre and estado='Entregado' and lower(coalesce(pago_gestor,''))<>'pagado';
 if v_count<>cardinality(p_pedidos_ids) then raise exception 'Los pedidos cambiaron, ya se pagaron o no pertenecen al gestor. Actualiza la nómina'; end if;
 if exists(select 1 from public.solicitudes_cobro_detalle d join public.solicitudes_cobro s on s.id=d.solicitud_id where d.pedido_id=any(p_pedidos_ids) and s.estado<>'rechazado') then raise exception 'Un pedido ya pertenece a otra solicitud. Actualiza la nómina'; end if;
 if p_incluir_bonos then select coalesce(sum(monto-aplicado_usd),0) into v_bonos from public.caja_gestores where gestor_id=v_gestor and tipo='Bono'; end if;
 v_total:=round(v_total+v_bonos,2);
 if v_total<=0 then raise exception 'No hay saldo de nómina pendiente'; end if;
 insert into public.solicitudes_cobro(gestor_id,gestor_nombre,gestor_telefono,tipo_solicitante,importe_usd,metodo_pago,ciclo_desde,ciclo_hasta,fecha_pago_prevista,notas)
  select id,nombre,telefono,'gestor',v_total,'efectivo_usd',(now() at time zone 'America/Havana')::date,(now() at time zone 'America/Havana')::date,(now() at time zone 'America/Havana')::date,'Liquidación desde nómina' from public.gestores where id=v_gestor returning id into v_solicitud;
 insert into public.solicitudes_cobro_detalle(solicitud_id,pedido_id,importe_usd) select v_solicitud,id::text,greatest(coalesce(comision_total,0),0) from public.pedidos where id::text=any(p_pedidos_ids);
 v_result:=public.gestionar_solicitud_cobro_beatriz(p_admin_id,p_password,v_solicitud,'pagado','Liquidación desde nómina',p_neto_esperado);
 if p_incluir_bonos then
  for b in select * from public.caja_gestores where gestor_id=v_gestor and tipo='Bono' and monto>aplicado_usd order by id loop
   insert into pth_nomina.aplicaciones(solicitud_id,movimiento_id,importe_usd,tipo,nota) values(v_solicitud,b.id,b.monto-b.aplicado_usd,b.tipo,b.nota);
   update public.caja_gestores set aplicado_usd=monto where id=b.id;
  end loop;
 end if;
 return v_result;
end $$;

drop function if exists public.listar_historial_solicitudes_cobro_beatriz(uuid,text,integer,text);
create function public.listar_historial_solicitudes_cobro_beatriz(p_admin_id uuid,p_password text,p_limit integer default 200,p_gestor_nombre text default null)
 returns table(solicitud_id uuid,gestor_nombre text,gestor_telefono text,parent_nombre text,tipo_solicitante text,importe_usd numeric,metodo_pago text,estado text,creado_en timestamptz,pagado_en timestamptz,fecha_pago_prevista date,referencia_pago text,pedidos jsonb,motivo_adelanto text,descuento_nomina_usd numeric,neto_pagado_usd numeric,motivo_descuento_nomina text)
 language plpgsql security definer set search_path='' as $$
begin
 if not public.es_admin_boveda(p_admin_id,p_password) then raise exception 'Acceso reservado a administradores de la Bóveda'; end if;
 return query select s.id,s.gestor_nombre,s.gestor_telefono,s.parent_nombre,s.tipo_solicitante,s.importe_usd,s.metodo_pago,s.estado,s.creado_en,s.pagado_en,s.fecha_pago_prevista,s.referencia_pago,
  coalesce((select jsonb_agg(jsonb_build_object('pedido_id',d.pedido_id,'importe_usd',d.importe_usd,'orden_dia',p.orden_dia,'producto',p.producto,'fecha',p.fecha) order by p.fecha,d.id) from public.solicitudes_cobro_detalle d left join public.pedidos p on p.id::text=d.pedido_id where d.solicitud_id=s.id),'[]'::jsonb),
  (select string_agg(nullif(trim(a.nota),''),' · ' order by a.creado_en) from public.solicitudes_cobro_adelantos a where a.solicitud_id=s.id),
  s.descuento_nomina_usd,s.neto_pagado_usd,s.motivo_descuento_nomina
 from public.solicitudes_cobro s where s.estado in ('pagado','archivado') and (nullif(trim(coalesce(p_gestor_nombre,'')),'') is null or lower(trim(s.gestor_nombre))=lower(trim(p_gestor_nombre)))
 order by coalesce(s.pagado_en,s.creado_en) desc nulls last,s.creado_en desc limit greatest(1,least(coalesce(p_limit,200),500));
end $$;
revoke all on function public.liquidar_nomina_gestor(uuid,text,text,text[],numeric,boolean) from public,anon,authenticated;
grant execute on function public.liquidar_nomina_gestor(uuid,text,text,text[],numeric,boolean) to service_role;
revoke all on function public.listar_historial_solicitudes_cobro_beatriz(uuid,text,integer,text) from public,anon,authenticated;
grant execute on function public.listar_historial_solicitudes_cobro_beatriz(uuid,text,integer,text) to service_role;
revoke all on all functions in schema pth_nomina from public,anon,authenticated,service_role;
revoke all on function public.gestionar_solicitud_cobro_beatriz(uuid,text,uuid,text,text,numeric) from public,anon,authenticated;
grant execute on function public.gestionar_solicitud_cobro_beatriz(uuid,text,uuid,text,text,numeric) to service_role;
notify pgrst,'reload schema';
commit;
