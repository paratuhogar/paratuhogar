-- Solo lectura. Guardar la columna resumen como assets/gestores/corte.json tras revisar el corte.
with dia as (select (now() at time zone 'America/Havana')::date as hoy)
select json_build_object(
 'fecha', (select hoy from dia),
 'entregas', count(*),
 'liquidados', count(*) filter(where pago_gestor='Pagado' and comision_total>0),
 'productos', (select count(*) from public.productos where disponible='SI' and precio>0),
 'premios', coalesce((select json_agg(x) from (
   select name,price,ends from pth_points.prizes,dia
   where active and stock>0 and hoy between starts and ends order by price,name limit 4
 ) x),'[]'::json)
) resumen from public.pedidos where estado='Entregado';
