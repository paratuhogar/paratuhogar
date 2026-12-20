-- The checkout already records a verified beneficiary and channel. There is
-- no trigger, extra write or notification request on the order path.
create schema pth_order_notices;
revoke all on schema pth_order_notices from public, anon, authenticated;
grant usage on schema pth_order_notices to service_role;

create table pth_order_notices.launch (
  singleton boolean primary key default true check (singleton),
  started_at timestamptz not null default clock_timestamp()
);
insert into pth_order_notices.launch default values;
create table pth_order_notices.seen (
  owner_id uuid not null,
  order_id uuid not null,
  seen_at timestamptz not null default clock_timestamp(),
  primary key (owner_id, order_id)
);
create table pth_order_notices.welcome_seen (
  owner_id uuid primary key,
  seen_at timestamptz not null default clock_timestamp()
);
alter table pth_order_notices.welcome_seen enable row level security;
alter table pth_order_notices.launch enable row level security;
alter table pth_order_notices.seen enable row level security;
revoke all on all tables in schema pth_order_notices from public, anon, authenticated;
grant select on pth_order_notices.launch, pth_order_notices.seen to service_role;
grant insert on pth_order_notices.seen to service_role;
grant select,insert on pth_order_notices.welcome_seen to service_role;

create function public.referral_order_notices_v1(p_owner uuid, p_seen uuid[], p_welcome_seen boolean)
returns jsonb language plpgsql security invoker set search_path=pg_catalog as $$
declare
  boundary timestamptz := (select started_at from pth_order_notices.launch);
  result jsonb;
begin
  if p_welcome_seen then
    insert into pth_order_notices.welcome_seen(owner_id) values(p_owner)
    on conflict do nothing;
  end if;
  -- Acknowledge only the receipts actually displayed. A newer concurrent
  -- purchase stays unread, including on other devices.
  if cardinality(p_seen)>0 then
    insert into pth_order_notices.seen(owner_id,order_id)
    select p_owner,c.order_id from pth_points.captures c
    where c.beneficiary_id=p_owner and c.original_at>=boundary
      and c.request_snapshot->>'sales_channel'='referral_link'
      and c.order_id=any(p_seen)
    on conflict do nothing;
  end if;
  -- Group supplier receipts without sending submission keys or customer data.
  with purchases as (
    select array_agg(c.order_id) receipts
    from pth_points.captures c
    where c.beneficiary_id=p_owner and c.original_at>=boundary
      and c.request_snapshot->>'sales_channel'='referral_link'
      and not exists (select 1 from pth_order_notices.seen s
                      where s.owner_id=p_owner and s.order_id=c.order_id)
      and (exists (select 1 from public.pedidos p where p.id=c.order_id)
        or exists (select 1 from public.pedidos_subgestores p where p.id=c.order_id))
    group by coalesce(nullif(c.submission_key,''),c.order_id::text)
    order by max(c.original_at) desc, min(c.order_id::text)
    limit 50
  )
  select coalesce(jsonb_agg(receipts),'[]'::jsonb) into result from purchases;
  return jsonb_build_object('purchases',result,'welcome',
    not exists(select 1 from pth_order_notices.welcome_seen where owner_id=p_owner));
end $$;
revoke all on function public.referral_order_notices_v1(uuid,uuid[],boolean) from public,anon,authenticated;
grant execute on function public.referral_order_notices_v1(uuid,uuid[],boolean) to service_role;
