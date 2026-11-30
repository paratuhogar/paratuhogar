-- Server-resolved identity for NEW checkouts. No historic rows or money change.
-- Install before the gateway starts sending _binding_seller_id.
begin;
create or replace function public.pth_insert_checkout(p_table text,p_rows jsonb)
returns jsonb language plpgsql security invoker set search_path=pg_catalog,pg_temp as $$
declare phone text; attempt text; item jsonb; seller_id text;
 clean_rows jsonb:='[]'; sellers jsonb:='{}'; old_context text; receipt jsonb;
begin
 if current_user<>'service_role' then raise sqlstate '42501' using message='Inserción reservada al servidor';end if;
 if p_table is null or p_table not in ('pedidos','pedidos_subgestores')
  or jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 30
 then raise exception 'Lote no válido';end if;
 attempt:=p_rows->0->>'submission_token';
 perform pg_advisory_xact_lock(hashtextextended('checkout-insert:'||split_part(attempt,'.',5),0));
 for phone in select distinct pth_customers.canonical_phone(value->>'telefono')
  from jsonb_array_elements(p_rows) where pth_customers.canonical_phone(value->>'telefono') is not null order by 1
 loop perform pg_advisory_xact_lock(hashtextextended('customer-binding:'||phone,0));end loop;
 for item in select value from jsonb_array_elements(p_rows) loop
  if jsonb_typeof(item) is distinct from 'object' then raise exception 'Fila no válida';end if;
  if item?'_binding_seller_id' then
   seller_id:=item->>'_binding_seller_id';
   if p_table<>'pedidos' or jsonb_typeof(item->'_binding_seller_id') is distinct from 'string'
    or coalesce(seller_id,'')!~*'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    or coalesce(item->>'id','')!~*'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
   then raise sqlstate 'PVS02' using message='Identificador de vendedor no válido';end if;
   sellers:=sellers||jsonb_build_object(item->>'id',seller_id);
  end if;
  clean_rows:=clean_rows||jsonb_build_array(item-'_binding_seller_id');
 end loop;
 -- Scoped to this RPC/transaction and keyed by exact new-row ID. Never accept
 -- a prior call's context for a row whose gateway omitted the identity.
 old_context:=current_setting('pth.checkout_sellers',true);
 perform set_config('pth.checkout_sellers',sellers::text,true);
 begin
  receipt:=pth_customers.insert_checkout_before_bindings(p_table,clean_rows);
 exception when others then
  perform set_config('pth.checkout_sellers',coalesce(old_context,''),true);
  raise;
 end;
 perform set_config('pth.checkout_sellers',coalesce(old_context,''),true);
 return receipt;
end;$$;
revoke all on function public.pth_insert_checkout(text,jsonb) from public,anon,authenticated;
grant execute on function public.pth_insert_checkout(text,jsonb) to service_role;

create or replace function pth_customers.bind_confirmed_order()
returns trigger language plpgsql security invoker set search_path=pg_catalog,pg_temp as $$
declare
 v_phone text; seller public.gestores%rowtype; parent public.gestores%rowtype;
 source public.pedidos_subgestores%rowtype; confirmation pth_customers.confirmed_orders%rowtype;
 owner_name text; owner_count integer; occurred timestamptz; activity text; source_json jsonb;
 verified_id text;
begin
 v_phone:=pth_customers.canonical_phone(new.telefono);
 if v_phone is null then return new;end if;
 source_json:=to_jsonb(new);
 if tg_table_name='pedidos' and nullif(btrim(coalesce(source_json->>'subgestor_nombre','')),'') is null
  and nullif(btrim(coalesce(source_json->>'gestor','')),'') is null then return new;end if;
 if tg_table_name='pedidos' and coalesce(source_json->>'gestor','') in ('Venta Directa','Directo')
  and nullif(btrim(coalesce(source_json->>'subgestor_nombre','')),'') is null then return new;end if;
 if current_user<>'service_role' then raise sqlstate '42501' using message='Asignación reservada al servidor';end if;
 perform pg_advisory_xact_lock(hashtextextended('customer-binding:'||v_phone,0));
 if tg_table_name='pedidos_subgestores' then
  select * into seller from public.gestores where id=new.subgestor_id;
  if not found or seller.nombre is distinct from new.subgestor_nombre or seller.parent_id is distinct from new.parent_gestor_id then
   raise exception 'Subgestor no válido';end if;
  select * into parent from public.gestores where id=seller.parent_id;
  if not found or parent.nombre is distinct from new.parent_gestor_nombre or parent.parent_id is not null
   or parent.estado is distinct from 'activo' or parent.activo=false then raise exception 'Gestor principal no válido';end if;
 elsif nullif(btrim(coalesce(source_json->>'subgestor_nombre','')),'') is not null then
  -- Preserve the existing approval proof and ownership without reassigning it.
  select * into source from public.pedidos_subgestores where id=new.id;
  if not found or pth_customers.canonical_phone(source.telefono) is distinct from v_phone
   or source.parent_gestor_nombre is distinct from new.gestor or source.subgestor_nombre is distinct from new.subgestor_nombre
   or source.submission_token is distinct from new.submission_token
   or source.orden_dia is distinct from new.orden_dia or source.proveedor is distinct from new.proveedor
  then raise exception 'Pedido de subgestor no verificable';end if;
  select * into confirmation from pth_customers.confirmed_orders where order_id=new.id;
  if found and (confirmation.source_table<>'pedidos_subgestores'
   or confirmation.seller_id is distinct from source.subgestor_id
   or confirmation.seller_name is distinct from source.subgestor_nombre
   or confirmation.parent_id is distinct from source.parent_gestor_id
   or confirmation.parent_name is distinct from source.parent_gestor_nombre)
  then raise exception 'La confirmación del subgestor no coincide con el pedido';end if;
  return new;
 else
  verified_id:=coalesce(nullif(current_setting('pth.checkout_sellers',true),''),'{}')::jsonb->>new.id::text;
  if verified_id is not null then
   select * into seller from public.gestores where id=verified_id::uuid and nombre=new.gestor and parent_id is null;
   if not found then raise sqlstate 'PVS02' using message='El vendedor verificado no coincide con el pedido';end if;
  else
   -- Compatibility only: an older caller must never pick an arbitrary homonym.
   if (select count(*) from public.gestores where nombre=new.gestor and parent_id is null)<>1
   then raise sqlstate 'PVS01' using message='La cuenta de atención necesita identificación única';end if;
   select * into seller from public.gestores where nombre=new.gestor and parent_id is null;
  end if;
 end if;
 if seller.estado is distinct from 'activo' or seller.activo=false or lower(coalesce(seller.rol,'')) in ('mensajero','logistica')
 then raise sqlstate 'PVS02' using message='Vendedor no activo';end if;
 if exists(select 1 from pth_customers.confirmed_orders where order_id=new.id)
 then raise exception 'El pedido ya tiene una confirmación de asignación';end if;
 select count(distinct agent_name),min(agent_name)
  into owner_count,owner_name from public.customer_bindings b where pth_customers.canonical_phone(b.phone)=v_phone;
 if owner_count>1 then raise exception 'Asignaciones contradictorias del cliente';end if;
 occurred:=clock_timestamp();
 activity:=case when owner_count=0 then 'primera_compra' else 'compra_recurrente' end;
 if owner_count=0 then
  owner_name:=seller.nombre;
  insert into public.customer_bindings(phone,agent_name,protected_until,last_activity_at,last_activity_type,last_purchase_at,last_order_id,updated_at)
   values(v_phone,owner_name,null,occurred,activity,occurred,new.id::text,occurred);
  insert into pth_customers.binding_owners(phone,owner_id,created_at) values(v_phone,seller.id,occurred);
 else
  update public.customer_bindings b set last_activity_at=occurred,last_activity_type=activity,
   last_purchase_at=occurred,last_order_id=new.id::text,updated_at=occurred
   where pth_customers.canonical_phone(b.phone)=v_phone;
 end if;
 insert into public.customer_binding_events(phone,agent_name,event_type,order_id,occurred_at,protected_until,metadata)
  values(v_phone,owner_name,activity,new.id::text,occurred,null,
   jsonb_build_object('closing_agent',seller.nombre,'seller_id',seller.id,'source_table',tg_table_name));
 insert into pth_customers.confirmed_orders(order_id,phone,seller_id,seller_name,parent_id,parent_name,source_table,confirmed_at)
  values(new.id,v_phone,seller.id,seller.nombre,parent.id,parent.nombre,tg_table_name,occurred);
 return new;
end;$$;
revoke all on function pth_customers.bind_confirmed_order() from public,anon,authenticated;
grant execute on function pth_customers.bind_confirmed_order() to service_role;
notify pgrst, 'reload schema';
commit;
