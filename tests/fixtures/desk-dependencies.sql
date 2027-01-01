alter table public.pedidos add column cliente text,add column telefono text,add column direccion text,add column municipio text,add column orden_dia text,add column total numeric,add column costo_mensajeria numeric,add column pago_gestor text,add column pago_subgestor text,add column fecha_entrega timestamptz,add column garantia_venta text,add column garantia_dias int,add column servicio_mensajeria text,add column ci text;
alter table pth_points.lines add column product_id text,add column quantity int;
create function public.pth_op_phone(t text) returns text language sql immutable as $$
 select case when length(n)=8 then '53'||n else n end from (select regexp_replace(t,'[^0-9]','','g') n) f
$$;
create table public.pth_op_cards(id uuid primary key,owner_id uuid,payload jsonb,rev bigint default 1);
create table public.casos_garantia(pedido_id text,gestor text,estado text,garantia_fin date);
create table public.solicitudes_cobro_detalle(solicitud_id uuid,pedido_id text,importe_usd numeric);
create table public.solicitudes_cobro(id uuid,gestor_id uuid,estado text,metodo_pago text,creado_en timestamptz,fecha_pago_prevista date,pagado_en timestamptz);
create table public.pth_team_receipts(id uuid,owner_id uuid,member_id uuid,details jsonb,items jsonb,created_at timestamptz);
create table public.pth_team_reversals(receipt uuid);
create table public.pedidos_subgestores(id uuid,subgestor_id uuid,parent_gestor_id uuid,orden_dia text,estado text,producto text,cliente text,created_at timestamptz,subgestor_nombre text,parent_gestor_nombre text);
create table public.pth_subgestor_review_events(pedido_id uuid,decision text,actor_id uuid,actor_name text,parent_id uuid,reference text,reason text,snapshot jsonb,created_at timestamptz default now());
