-- One row per opted-in Studio visit. No contact details, camera data or order numbers.
begin;
create table pth_studio.sala (
 visit_id uuid primary key references pth_studio.visits(id) on delete cascade,
 steps text[] not null default '{}'
);
alter table pth_studio.sala enable row level security;
revoke all on pth_studio.sala from public,anon,authenticated;
grant select,insert,update on pth_studio.sala to service_role;

create function public.sala_event_v1(p_owner uuid,p_slug text,p_visit uuid,p_product text,p_proofs text[],p_steps text[])
returns void language plpgsql security invoker set search_path=pg_catalog as $$
begin
 if p_product is null or cardinality(p_steps)>6 or not p_steps <@ array['abrir','camara','comparar','foto','consulta','carrito'] then return; end if;
 perform public.studio_event_v1(p_owner,p_slug,p_visit,p_product,p_proofs);
 insert into pth_studio.sala as s(visit_id,steps)
 select id,p_steps from pth_studio.visits
 where id=p_visit and owner_id=p_owner and slug=p_slug and product=p_product and created_at>=now()-interval '24 hours'
 on conflict(visit_id) do update set steps=array(select distinct unnest(s.steps||excluded.steps))
 where not s.steps @> excluded.steps;
end $$;

create function public.sala_stats_v1(p_owner uuid)
returns table(product text, visits bigint, opens bigint, camera bigint, compare bigint, photo bigint, ask bigint, cart bigint, orders bigint, delivered bigint)
language sql stable security invoker set search_path=pg_catalog as $$
 with visits as (
  select v.id,v.product,s.steps from pth_studio.visits v join pth_studio.sala s on s.visit_id=v.id
  where v.owner_id=p_owner and v.created_at>=now()-interval '30 days'
 ), receipts as (
  select distinct c.visit_id,c.submission_hash,v.product from visits v join pth_studio.conversions c on c.visit_id=v.id
 ), deliveries as (
  select distinct r.visit_id,r.submission_hash from receipts r
  join pth_points.captures a on a.beneficiary_id=p_owner and a.original_at>=now()-interval '31 days'
    and sha256(convert_to(coalesce(nullif(a.submission_key,''),a.order_id::text),'UTF8'))=r.submission_hash
  join public.pedidos p on p.id=a.order_id and p.estado='Entregado'
  where exists(select 1 from pth_points.lines l where l.capture_id=a.id and l.product_name=r.product)
 )
 select v.product,count(distinct v.id),
  count(distinct v.id) filter(where 'abrir'=any(v.steps)),
  count(distinct v.id) filter(where 'camara'=any(v.steps)),
  count(distinct v.id) filter(where 'comparar'=any(v.steps)),
  count(distinct v.id) filter(where 'foto'=any(v.steps)),
  count(distinct v.id) filter(where 'consulta'=any(v.steps)),
  count(distinct v.id) filter(where 'carrito'=any(v.steps)),
  count(r.submission_hash),count(d.submission_hash)
 from visits v left join receipts r on r.visit_id=v.id
 left join deliveries d on d.visit_id=v.id and d.submission_hash=r.submission_hash
 group by v.product order by 2 desc,v.product
$$;
revoke all on function public.sala_event_v1(uuid,text,uuid,text,text[],text[]), public.sala_stats_v1(uuid) from public,anon,authenticated;
grant execute on function public.sala_event_v1(uuid,text,uuid,text,text[],text[]), public.sala_stats_v1(uuid) to service_role;
commit;
