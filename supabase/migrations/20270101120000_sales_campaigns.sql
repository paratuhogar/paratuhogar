-- Private labels for Studio publications. No writes to orders, points or payouts.
begin;
create table pth_studio.campaign_links (
 slug text primary key check(slug ~ '^[a-z0-9]{7}$'),
 owner_id uuid not null references public.gestores(id) on delete cascade,
 title text not null check(length(title) between 1 and 54),
 channel text not null check(channel in ('estado','grupo','chat','revolico','telegram','facebook','instagram','otro')),
 product text, created_at timestamptz not null default now()
);
create index campaign_owner_time on pth_studio.campaign_links(owner_id,created_at desc);
alter table pth_studio.campaign_links enable row level security;
revoke all on pth_studio.campaign_links from public,anon,authenticated;

create function public.pth_campaign(p_actor uuid,args jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare
 seller private.shop_accounts%rowtype;
 item jsonb; code text; links jsonb:='[]'; retries int; amount int;
 since_at timestamptz; response jsonb;
begin
 select * into seller from private.shop_accounts where id=p_actor and enabled;
 if not found then raise exception 'private'; end if;
 if args->>'op'='campaign-create' then
  amount:=jsonb_array_length(args->'items');
  if amount is null or amount not between 1 and 100 then raise exception 'limit';end if;
  perform pg_advisory_xact_lock(hashtext('campaign:'||p_actor::text));
  if (select count(*) from pth_studio.campaign_links where owner_id=p_actor and created_at>=now()-interval '1 day')+amount>2000 then
   raise exception 'campaign_limit';
  end if;
  for item in select value from jsonb_array_elements(args->'items') loop
   if item->>'id' is not null and not exists(
    select 1 from public.productos p where p.id::text=item->>'id' and p.disponible='SI' and p.nombre=item->>'name'
    and (seller.parent_id is null or not exists(
      select 1 from public.precios_personalizados x where x.gestor=seller.parent_name
       and x.producto_id=p.id and x.visible_subgestor is false))
   ) then raise exception 'product';end if;
   -- Only the gateway supplies the encoded search value. Never accept a destination URL.
   retries:=0;
   loop
    code:=left(replace(gen_random_uuid()::text,'-',''),7);
    begin
     insert into public.short_links(slug,gestor,original_url) values(code,seller.nombre,
       'https://paratuhogar.org/?ref='||p_actor::text||coalesce('&search='||(item->>'encoded'),'')||'&ms='||code);
     insert into pth_studio.campaign_links(slug,owner_id,title,channel,product)
       values(code,p_actor,args->>'title',args->>'channel',item->>'name');
     exit;
    exception when unique_violation then
     retries:=retries+1;
     if retries>=5 then raise;end if;
    end;
   end loop;
   links:=links||jsonb_build_array(code);
  end loop;
  return jsonb_build_object('slugs',links);
 end if;
 if args->>'op' is distinct from 'campaign-stats' or coalesce(args->>'days','') not in ('7','30','90') then raise exception 'private';end if;
 since_at:=now()-make_interval(days=>(args->>'days')::int);
 -- Count visits once, receipts once per checkout and earned commission once
 -- per delivered supplier row. A child only sees their own assigned share.
 with recent as materialized (
  select v.id,v.slug from pth_studio.visits v join pth_studio.campaign_links l
   on l.slug=v.slug and l.owner_id=v.owner_id and l.product is not distinct from v.product
   where v.owner_id=p_actor and v.created_at>=greatest(since_at,l.created_at)
 ), receipts as (
  select v.slug,c.submission_hash from recent v join pth_studio.conversions c on c.visit_id=v.id
 ), earned as (
  select r.slug,r.submission_hash,
   bool_or(p.estado='Entregado') delivered,
   sum(case when p.estado='Entregado' then
    case when seller.parent_id is null then p.comision_total else p.comision_subgestor end else 0 end) gain
  from receipts r join pth_points.captures a
    on a.beneficiary_id=p_actor and a.original_at>=since_at-interval '30 seconds'
    and a.request_snapshot->>'sales_channel'='referral_link'
    and sha256(convert_to(coalesce(nullif(a.submission_key,''),a.order_id::text),'UTF8'))=r.submission_hash
  left join public.pedidos p on p.id=a.order_id and p.submission_token=a.submission_key
   and ((seller.parent_id is null and a.original_source='pedidos' and p.gestor=seller.nombre and nullif(trim(p.subgestor_nombre),'') is null)
     or (seller.parent_id is not null and a.original_source='pedidos_subgestores' and p.gestor=seller.parent_name and p.subgestor_nombre=seller.nombre))
  group by r.slug,r.submission_hash
 ), totals as (
  select l.title,l.channel,(array_agg(l.slug order by l.created_at desc,l.slug))[1] slug,
   (array_agg(l.product order by l.created_at desc,l.slug))[1] product,
   sum(coalesce(v.n,0)) visits,sum(coalesce(e.n,0)) orders,sum(coalesce(e.d,0)) delivered,
   round(sum(coalesce(e.g,0))::numeric,2) gain
  from pth_studio.campaign_links l
  left join (select slug,count(*) n from recent group by slug) v using(slug)
  left join (select slug,count(*) n,count(*) filter(where delivered) d,sum(gain) g from earned group by slug) e using(slug)
  where l.owner_id=p_actor and (l.created_at>=since_at or v.n>0)
  group by l.title,l.channel
 )
 select coalesce(jsonb_agg(t order by gain desc,orders desc,visits desc,title,channel),'[]') into response from totals t;
 return jsonb_build_object('rows',response);
end $$;
revoke all on function public.pth_campaign(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.pth_campaign(uuid,jsonb) to service_role;
commit;
