-- Keep the existing RPC, grants, reason whitelist and atomic history write.
-- Serialize with system settlements before taking the order lock.
do $migration$
declare
  desk text := pg_get_functiondef('public.pth_sales_desk(uuid,jsonb)'::regprocedure);
  history text := pg_get_functiondef('private.record_order_change()'::regprocedure);
  lock_point constant text := $s$if op in ('desk-status','reason') then$s$;
  status_check constant text := $s$if o.estado is distinct from args->>'expected' or o.estado in ('Entregado','Cancelado','Rechazado') then raise exception 'stale';end if;$s$;
  history_check constant text := $s$if new.estado='Cancelado' and (who is null or why is null)$s$;
begin
  if array_length(string_to_array(desk,lock_point),1) is distinct from 2 or
     array_length(string_to_array(desk,status_check),1) is distinct from 2 or
     array_length(string_to_array(history,history_check),1) is distinct from 2 then
    raise exception 'Unexpected sales desk definition';
  end if;
  desk := replace(desk,lock_point,$s$if op='desk-status' and args->>'expected'='Entregado' then
  if not admin or a.rol not in ('admin','superadmin','administrador') or target is distinct from 'Cancelado' then
   raise exception 'stale';
  end if;
  perform pg_advisory_xact_lock(hashtext('pth_liquidar_deuda_sistema'));
 end if;
 $s$ || lock_point);
  execute replace(desk,status_check,$s$if o.estado is distinct from args->>'expected' or o.estado in ('Cancelado','Rechazado') then raise exception 'stale';end if;
  if o.estado='Entregado' then
   if coalesce(o.estado_financiero,'Pendiente') <> 'Pendiente'
      or coalesce(o.pago_gestor,'Pendiente') <> 'Pendiente' or o.pago_gestor_en is not null
      or coalesce(o.pago_subgestor,'Pendiente') <> 'Pendiente'
      or coalesce(o.pago_sistema,'Pendiente') <> 'Pendiente'
      or exists(select from public.solicitudes_cobro_detalle d join public.solicitudes_cobro s on s.id=d.solicitud_id
                where d.pedido_id=key and s.estado is distinct from 'rechazado')
      or exists(select from public.pth_team_receipts h where h.items @> jsonb_build_array(jsonb_build_object('id',key))
                and not exists(select from public.pth_team_reversals r where r.receipt=h.id))
      or exists(select from public.deuda_sistema_detalle d where d.pedido_id=o.id
                and (d.estado='liquidado' or d.liquidacion_id is not null or d.liquidado_en is not null))
      or exists(select from public.liquidaciones_sistema_detalle l where l.pedido_id=o.id)
   then raise exception 'stale';end if;
  end if;$s$);
  -- A generic save must not undo the delivery first and skip the checks.
  execute replace(history,history_check,$s$if old.estado='Entregado' and new.estado is distinct from 'Cancelado' then
  raise exception 'La entrega solo se puede corregir desde la cancelación con motivo.';
 end if;
 $s$ || history_check);
end
$migration$;
