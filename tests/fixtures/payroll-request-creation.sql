-- Deployed request creation bodies, captured read-only 2026-12-08.
CREATE OR REPLACE FUNCTION public.solicitar_cobro_comision(p_gestor_id uuid, p_password text, p_importe_usd numeric, p_metodo_pago text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_gestor public.gestores%rowtype;
  v_now_havana timestamp := clock_timestamp() at time zone 'America/Havana';
  v_dow int;
  v_ciclo_desde date;
  v_disponible numeric(12,2) := 0;
  v_restante numeric(12,2);
  v_solicitud uuid;
  v_order record;
  v_reservado numeric(12,2);
  v_asignar numeric(12,2);
begin
  select * into v_gestor from public.gestores
  where id = p_gestor_id and password = p_password and estado = 'activo';
  if not found then raise exception 'Sesión de gestor no válida o cuenta inactiva'; end if;
  if v_gestor.parent_id is not null then
    raise exception 'Los subgestores solicitan sus comisiones directamente a su gestor principal';
  end if;
  if p_metodo_pago not in ('efectivo_usd','transferencia_cup') then raise exception 'Método de pago no válido'; end if;
  if round(coalesce(p_importe_usd,0),2) <= 0 then raise exception 'El importe debe ser mayor que cero'; end if;

  v_dow := extract(isodow from v_now_havana);
  -- Apertura extraordinaria únicamente el lunes 10 de agosto de 2026.
  -- Al cambiar la fecha en La Habana se restablece automáticamente la regla normal.
  if v_dow in (1,2) and v_now_havana::date <> date '2026-08-10' then
    raise exception 'Las solicitudes se reciben de miércoles a domingo; el pago se realiza el martes';
  end if;
  if v_now_havana::date = date '2026-08-10' then
    v_ciclo_desde := date '2026-08-05';
  else
    v_ciclo_desde := v_now_havana::date - (v_dow - 3);
  end if;
  perform pg_advisory_xact_lock(hashtext(p_gestor_id::text));

  for v_order in
    select p.id::text pedido_id,
      greatest(0,coalesce(p.comision_total,0))::numeric(12,2) comision,
      p.fecha::timestamptz fecha,
      lower(coalesce(p.pago_gestor,'')) pago_legacy
    from public.pedidos p
    where p.estado = 'Entregado'
      and p.gestor = v_gestor.nombre
    order by p.fecha::timestamptz, p.id
  loop
    if v_order.pago_legacy <> 'pagado' then
      select coalesce(sum(d.importe_usd),0) into v_reservado
      from public.solicitudes_cobro_detalle d join public.solicitudes_cobro s on s.id=d.solicitud_id
      where d.pedido_id=v_order.pedido_id and s.gestor_id=p_gestor_id and s.estado not in ('rechazado');
      v_disponible := v_disponible + greatest(v_order.comision-v_reservado,0);
    end if;
  end loop;

  if round(p_importe_usd,2) > round(v_disponible,2) then
    raise exception 'El importe solicitado supera el saldo disponible de $%', to_char(v_disponible,'FM999999990.00');
  end if;

  insert into public.solicitudes_cobro(gestor_id,gestor_nombre,gestor_telefono,parent_id,parent_nombre,tipo_solicitante,importe_usd,metodo_pago,ciclo_desde,ciclo_hasta,fecha_pago_prevista)
  values (v_gestor.id,v_gestor.nombre,v_gestor.telefono,v_gestor.parent_id,null,
    case when v_gestor.parent_id is null then 'gestor' else 'subgestor' end,
    round(p_importe_usd,2),p_metodo_pago,v_ciclo_desde,v_ciclo_desde+4,v_ciclo_desde+6)
  returning id into v_solicitud;
  -- Corrige el nombre del principal sin depender de la forma anterior del INSERT.
  update public.solicitudes_cobro s set parent_nombre=pg.nombre from public.gestores pg
    where s.id=v_solicitud and pg.id=s.parent_id;

  v_restante := round(p_importe_usd,2);
  for v_order in
    select p.id::text pedido_id,
      greatest(0,coalesce(p.comision_total,0))::numeric(12,2) comision,
      lower(coalesce(p.pago_gestor,'')) pago_legacy
    from public.pedidos p where p.estado='Entregado'
      and p.gestor=v_gestor.nombre
    order by p.fecha::timestamptz,p.id
  loop
    exit when v_restante <= 0;
    if v_order.pago_legacy <> 'pagado' then
      select coalesce(sum(d.importe_usd),0) into v_reservado from public.solicitudes_cobro_detalle d
      join public.solicitudes_cobro s on s.id=d.solicitud_id
      where d.pedido_id=v_order.pedido_id and s.gestor_id=p_gestor_id and s.estado <> 'rechazado';
      v_asignar := least(v_restante,greatest(v_order.comision-v_reservado,0));
      if v_asignar > 0 then
        insert into public.solicitudes_cobro_detalle(solicitud_id,pedido_id,importe_usd) values(v_solicitud,v_order.pedido_id,v_asignar);
        v_restante := v_restante-v_asignar;
      end if;
    end if;
  end loop;
  return jsonb_build_object('id',v_solicitud,'importe_usd',round(p_importe_usd,2),'fecha_pago_prevista',v_ciclo_desde+6);
end $function$;

CREATE OR REPLACE FUNCTION public.solicitar_cobro_comision_pedidos(p_gestor_id uuid, p_password text, p_pedidos_ids text[], p_metodo_pago text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_gestor public.gestores%rowtype;
  v_now_havana timestamp := clock_timestamp() at time zone 'America/Havana';
  v_dow int;
  v_ciclo_desde date;
  v_solicitud uuid;
  v_total numeric(12,2) := 0;
  v_order record;
  v_count int := 0;
begin
  select * into v_gestor from public.gestores
  where id=p_gestor_id and password=p_password and estado='activo';
  if not found then raise exception 'Sesión de gestor no válida o cuenta inactiva'; end if;
  if v_gestor.parent_id is not null then raise exception 'Los subgestores solicitan sus comisiones directamente a su gestor principal'; end if;
  if p_metodo_pago not in ('efectivo_usd','transferencia_cup') then raise exception 'Método de pago no válido'; end if;
  if coalesce(cardinality(p_pedidos_ids),0)=0 then raise exception 'Selecciona al menos un pedido'; end if;
  if cardinality(p_pedidos_ids) <> (select count(distinct x) from unnest(p_pedidos_ids) x) then raise exception 'La selección contiene pedidos duplicados'; end if;

  v_dow := extract(isodow from v_now_havana);
  if v_dow = 2 then
    raise exception 'Las solicitudes se reciben de miércoles a lunes; el martes se procesan los pagos';
  end if;
  if v_dow = 1 then v_ciclo_desde := v_now_havana::date - 5;
  else v_ciclo_desde := v_now_havana::date - (v_dow - 3); end if;
  perform pg_advisory_xact_lock(hashtext(p_gestor_id::text));

  for v_order in
    select p.id::text pedido_id, greatest(0,coalesce(p.comision_total,0))::numeric(12,2) comision
    from public.pedidos p
    where p.id::text=any(p_pedidos_ids) and p.gestor=v_gestor.nombre
      and p.estado='Entregado' and lower(coalesce(p.pago_gestor,''))<>'pagado'
    order by p.fecha::timestamptz,p.id
  loop
    if v_order.comision<=0 then raise exception 'Uno de los pedidos no tiene comisión disponible'; end if;
    if exists(
      select 1 from public.solicitudes_cobro_detalle d
      join public.solicitudes_cobro s on s.id=d.solicitud_id
      where d.pedido_id=v_order.pedido_id and s.gestor_id=p_gestor_id and s.estado<>'rechazado'
    ) then raise exception 'El pedido % ya está incluido en otra solicitud',v_order.pedido_id; end if;
    v_total:=v_total+v_order.comision;
    v_count:=v_count+1;
  end loop;
  if v_count<>cardinality(p_pedidos_ids) then raise exception 'Uno o más pedidos no pertenecen al gestor, no están entregados o ya fueron pagados'; end if;

  insert into public.solicitudes_cobro(gestor_id,gestor_nombre,gestor_telefono,tipo_solicitante,importe_usd,metodo_pago,ciclo_desde,ciclo_hasta,fecha_pago_prevista)
  values(v_gestor.id,v_gestor.nombre,v_gestor.telefono,'gestor',round(v_total,2),p_metodo_pago,v_ciclo_desde,v_ciclo_desde+4,v_ciclo_desde+6)
  returning id into v_solicitud;

  insert into public.solicitudes_cobro_detalle(solicitud_id,pedido_id,importe_usd)
  select v_solicitud,p.id::text,greatest(0,coalesce(p.comision_total,0))::numeric(12,2)
  from public.pedidos p where p.id::text=any(p_pedidos_ids);
  return jsonb_build_object('id',v_solicitud,'importe_usd',round(v_total,2),'pedidos',v_count,'fecha_pago_prevista',v_ciclo_desde+6);
end $function$;

