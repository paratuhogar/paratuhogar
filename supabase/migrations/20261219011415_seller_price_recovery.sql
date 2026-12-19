-- The existing price_pairs trigger owns uniqueness, including legacy pairs.
-- One transaction. Abort rather than waiting behind sales or a price edit.
set local lock_timeout = '5s';
lock table public.precios_personalizados in share row exclusive mode;
create table pth_commission_private.price_archive (
  id uuid primary key, snapshot jsonb not null, archived_at timestamptz not null default now()
);
alter table pth_commission_private.price_archive enable row level security;
revoke all on pth_commission_private.price_archive from public, anon, authenticated, service_role;

insert into pth_commission_private.price_archive(id,snapshot)
select p.id,to_jsonb(p) from public.precios_personalizados p
join (select gestor,producto_id from public.precios_personalizados
      group by gestor,producto_id having count(*)>1) d using(gestor,producto_id);

-- Only exact commercial matches. Preserve the complete group if any field differs.
with identical as (
  select gestor,producto_id,(array_agg(id order by created_at desc nulls last,id))[1] keep_id
  from public.precios_personalizados group by gestor,producto_id
  having count(*)>1 and count(distinct (nuevo_precio,comision_subgestor,visible_subgestor))=1
)
delete from public.precios_personalizados p using identical d
where p.gestor=d.gestor and p.producto_id=d.producto_id and p.id<>d.keep_id;

create table pth_commission_private.price_resolution (
  actor_id uuid not null, product_id uuid not null, previous jsonb not null, chosen jsonb not null,
  resolved_at timestamptz not null default now()
);
alter table pth_commission_private.price_resolution enable row level security;
revoke all on pth_commission_private.price_resolution from public, anon, authenticated, service_role;

create function public.pth_save_seller_price(p_actor uuid,p_product uuid,p_price numeric,
 p_share numeric,p_visible boolean,p_expected jsonb,p_confirm boolean)
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare
  seller public.gestores%rowtype;
  product public.productos%rowtype;
  saved public.precios_personalizados%rowtype;
  current_rows jsonb;
  target jsonb;
  keeper uuid;
begin
  select * into seller from public.gestores where id=p_actor for share;
  if not found or seller.parent_id is not null or seller.activo is false or seller.estado is distinct from 'activo'
    or lower(coalesce(seller.rol,'')) not in ('gestor','admin','administrador','superadmin')
    or nullif(trim(seller.nombre),'') is null then
    raise exception using errcode='42501',message='Cuenta no disponible';
  end if;
  select * into product from public.productos where id=p_product for share;
  if not found or product.disponible is distinct from 'SI' or product.precio is null
    or p_price is null or p_share is null or p_visible is null
    or p_price::text in ('NaN','Infinity','-Infinity') or p_share::text in ('NaN','Infinity','-Infinity')
    or p_price<>round(p_price,2) or p_share<>round(p_share,2) or p_share<0
    or p_price<product.precio or (product.precio_flexible is distinct from 'SI' and p_price<>product.precio)
    or p_share>coalesce(product.comision,0)+p_price-product.precio then
    raise exception using errcode='22023',message='Revisa el precio y la comisión';
  end if;
  insert into pth_commission_private.price_pairs(gestor,producto_id,row_count)
    values(seller.nombre,p_product,0) on conflict(gestor,producto_id) do nothing;
  perform 1 from pth_commission_private.price_pairs where gestor=seller.nombre and producto_id=p_product for update;
  select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) into current_rows from (
    select id,nuevo_precio,comision_subgestor,visible_subgestor from public.precios_personalizados
    where gestor=seller.nombre and producto_id=p_product order by id for update
  ) r;
  target:=jsonb_build_object('nuevo_precio',p_price,'comision_subgestor',p_share,'visible_subgestor',p_visible);
  -- A lost reply may be retried, but never replay an edit over a later one.
  if jsonb_array_length(current_rows)=1 and current_rows->0 @> target then return current_rows->0; end if;
  if jsonb_typeof(p_expected) is distinct from 'array' or not (p_expected @> current_rows and current_rows @> p_expected)
    or jsonb_array_length(current_rows)<>jsonb_array_length(p_expected)
    or (jsonb_array_length(current_rows)>1 and p_confirm is not true) then
    raise exception using errcode='PPC01',message='Confirma la configuración vigente';
  end if;
  if jsonb_array_length(current_rows)=0 then
    insert into public.precios_personalizados(gestor,producto_id,nuevo_precio,comision_subgestor,visible_subgestor)
      values(seller.nombre,p_product,p_price,p_share,p_visible) returning * into strict saved;
  else
    keeper:=(current_rows->0->>'id')::uuid;
    if jsonb_array_length(current_rows)>1 then
      -- Keep the exact versions confirmed by the seller even if a legacy client changed a row after the migration.
      insert into pth_commission_private.price_resolution(actor_id,product_id,previous,chosen)
        values(p_actor,p_product,current_rows,target);
      delete from public.precios_personalizados where gestor=seller.nombre and producto_id=p_product and id<>keeper;
    end if;
    update public.precios_personalizados set nuevo_precio=p_price,comision_subgestor=p_share,visible_subgestor=p_visible
      where id=keeper and gestor=seller.nombre and producto_id=p_product returning * into strict saved;
  end if;
  return jsonb_build_object('id',saved.id,'nuevo_precio',saved.nuevo_precio,
     'comision_subgestor',saved.comision_subgestor,'visible_subgestor',saved.visible_subgestor);
end $$;
revoke all on function public.pth_save_seller_price(uuid,uuid,numeric,numeric,boolean,jsonb,boolean) from public, anon, authenticated;
grant execute on function public.pth_save_seller_price(uuid,uuid,numeric,numeric,boolean,jsonb,boolean) to service_role;
