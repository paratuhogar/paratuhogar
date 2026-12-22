-- Ranking only. The client never needs order lines, buyer information or sales volumes.
create schema if not exists pth_catalog;
revoke all on schema pth_catalog from public, anon, authenticated;
create materialized view pth_catalog.recent_popularity as
with available as (
  select id,lower(btrim(nombre)) as name
  from public.productos where upper(btrim(disponible))='SI'
), names as (
  select name, min(id::text)::uuid as id from available group by name having count(*)=1
), views as (
  select p.id,count(*) as n from available p join public.metricas_vistas v on v.producto_id=p.id::text
  where v.fecha between now()-interval '30 days' and now() group by p.id
), sold as (
  select p.id,sum((parts[1])::int) as n
  from public.pedidos o
  cross join lateral regexp_split_to_table(o.producto,'(?<=\[(?:USD|CUP)\])\s*\+\s*','i') line
  cross join lateral regexp_match(line,'^\s*([1-9][0-9]{0,6})\s*[x×]\s+(.+?)\s*\[(?:USD|CUP)\]\s*$','i') parts
  join names p on p.name=lower(btrim(parts[2]))
  where o.estado='Entregado' and o.fecha_entrega between now()-interval '30 days' and now()
  group by p.id
)
select p.id,case when v.n>0 then rank() over(order by v.n desc nulls last) end as vistas,
  case when s.n>0 then rank() over(order by s.n desc nulls last) end as ventas
from available p left join views v using(id) left join sold s using(id)
where v.n>0 or s.n>0;
create unique index recent_popularity_product on pth_catalog.recent_popularity(id);
revoke all on pth_catalog.recent_popularity from public, anon, authenticated;

create function public.pth_catalog_popularity()
returns table(id uuid, vistas bigint, ventas bigint)
language sql stable security definer set search_path = '' as $$
  select r.id, r.vistas, r.ventas
  from pth_catalog.recent_popularity r
  join public.productos p using(id)
  where upper(btrim(p.disponible))='SI'
$$;
revoke all on function public.pth_catalog_popularity() from public;
grant execute on function public.pth_catalog_popularity() to anon, authenticated;

-- No customer request triggers aggregation. Keep serving the previous list during refresh.
select cron.schedule('pth-catalog-popularity','17 * * * *',
  'refresh materialized view concurrently pth_catalog.recent_popularity');
