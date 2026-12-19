-- Only the separate, server-authenticated reporting function can access these
-- tables. No triggers or writes on the sales, referral or accounting tables.
create schema pth_studio;
revoke all on schema pth_studio from public,anon,authenticated;
grant usage on schema pth_studio to service_role;

create table pth_studio.visits (
 id uuid primary key,
 owner_id uuid not null,
 slug text not null check (slug ~ '^[a-z0-9]{7}$'),
 product text,
 created_at timestamptz not null default clock_timestamp()
);
create index studio_owner_time on pth_studio.visits(owner_id,created_at desc);
create table pth_studio.conversions (
 submission_hash bytea primary key,
 visit_id uuid not null references pth_studio.visits(id)
);
create index studio_visit_conversions on pth_studio.conversions(visit_id);
alter table pth_studio.visits enable row level security;
alter table pth_studio.conversions enable row level security;
revoke all on all tables in schema pth_studio from public,anon,authenticated;
grant select,insert on all tables in schema pth_studio to service_role;

create function public.studio_event_v1(p_owner uuid,p_slug text,p_visit uuid,p_product text,p_proofs text[])
returns void language plpgsql security invoker set search_path=pg_catalog as $$
declare v_start timestamptz;
begin
 if cardinality(p_proofs)>30 or length(p_product)>512 then return; end if;
 insert into pth_studio.visits(id,owner_id,slug,product)
 values(p_visit,p_owner,p_slug,p_product) on conflict do nothing;
 if coalesce(cardinality(p_proofs),0)=0 then return; end if;
 select created_at into v_start from pth_studio.visits
 where id=p_visit and owner_id=p_owner and slug=p_slug and product is not distinct from p_product;
 if v_start is null or v_start<now()-interval '24 hours' then return; end if;
 -- A single checkout can generate one receipt per supplier. Count its submission once.
 insert into pth_studio.conversions(submission_hash,visit_id)
 select distinct sha256(convert_to(coalesce(nullif(c.submission_key,''),c.order_id::text),'UTF8')),p_visit
 from pth_points.captures c
 where c.beneficiary_id=p_owner and c.original_at>=v_start-interval '30 seconds'
 and c.original_at<=now() and c.request_snapshot->>'sales_channel'='referral_link'
 and encode(sha256(convert_to(p_visit::text||':'||c.order_reference,'UTF8')),'hex')=any(p_proofs)
 and (p_product is null or exists(select 1 from pth_points.lines l
  where l.capture_id=c.id and l.product_name=p_product))
 on conflict do nothing;
end $$;

create function public.studio_stats_v1(p_owner uuid)
returns table(publication text,slug text,name text,created_at timestamptz,visits bigint,orders bigint,conversions bigint)
language sql stable security invoker set search_path=pg_catalog as $$
 select v.slug,v.slug,v.product,min(v.created_at),count(distinct v.id),
  count(c.submission_hash),count(distinct c.visit_id)
 from pth_studio.visits v left join pth_studio.conversions c on c.visit_id=v.id
 where v.owner_id=p_owner
 group by v.slug,v.product order by min(v.created_at) desc
$$;
revoke all on function public.studio_event_v1(uuid,text,uuid,text,text[]) from public,anon,authenticated;
revoke all on function public.studio_stats_v1(uuid) from public,anon,authenticated;
grant execute on function public.studio_event_v1(uuid,text,uuid,text,text[]) to service_role;
grant execute on function public.studio_stats_v1(uuid) to service_role;
