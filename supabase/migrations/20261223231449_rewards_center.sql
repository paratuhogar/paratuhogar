-- Forward-only. Retains existing receipts, balances and the old earning conditions
-- until an administrator chooses the new conditions for future orders.
begin;
set local lock_timeout='4s';
create table pth_points.program (
 singleton boolean primary key default true check(singleton),
 manual boolean not null default false, settlement boolean not null default true,
 team boolean not null default false,
 visit_bonus int not null default 0 check(visit_bonus between 0 and 1000),
 creative_bonus int not null default 10 check(creative_bonus between 0 and 10000),
 creative_cap int not null default 0 check(creative_cap between 0 and 1000),
 conversion_bonus int not null default 0 check(conversion_bonus between 0 and 1000),
 prize_budget bigint not null default 0 check(prize_budget between 0 and 100000000),
 revision int not null default 1
);
insert into pth_points.program(singleton) values(true);
create table pth_points.prizes(
 id uuid primary key default gen_random_uuid(), name text not null check(length(trim(name)) between 2 and 90),
 price int not null check(price between 1 and 1000000), cost_cents int not null check(cost_cents between 1 and 100000000),
 stock int not null check(stock between 0 and 10000), starts date not null, ends date not null, active boolean not null default true,
 check(ends>=starts and date_trunc('quarter',starts::timestamp)=date_trunc('quarter',ends::timestamp))
);
create table pth_points.goals(
 owner uuid primary key, prize uuid not null references pth_points.prizes
);
create table pth_points.exchanges(
 id uuid primary key default gen_random_uuid(),owner uuid not null,prize uuid not null references pth_points.prizes,
 points int not null check(points>0),cost_cents int not null check(cost_cents>0),
 state text not null default 'reserved' check(state in ('reserved','ready','delivered','cancelled')),
 created_at timestamptz not null default clock_timestamp(), updated_at timestamptz not null default clock_timestamp(),note text
);
create index exchanges_by_owner on pth_points.exchanges(owner,state,created_at desc);
create index exchanges_by_prize on pth_points.exchanges(prize,state);
create index reward_quarter on pth_points.exchanges(created_at) where state<>'cancelled';
create table pth_points.creations(
 id uuid primary key default gen_random_uuid(),owner uuid not null, title text not null check(length(trim(title)) between 2 and 100),
 medium text not null check(medium in ('video','historia','promoción','idea')),
 proof text not null check(length(trim(proof)) between 6 and 600), studio_slug text,
 consent boolean not null default false, featured boolean not null default false,
 state text not null default 'pending' check(state in ('pending','approved','rejected')),
 created_at timestamptz not null default clock_timestamp(), resolved_at timestamptz, note text, points int not null check(points>=0)
);
create unique index creations_once on pth_points.creations(lower(trim(proof))) where state<>'rejected';
create index creations_by_owner on pth_points.creations(owner,created_at desc);
create index creations_review on pth_points.creations(state,created_at);
create table pth_points.conversion_awards(
 capture uuid primary key references pth_points.captures, creation uuid not null references pth_points.creations,
 bonus int not null check(bonus>0)
);
create table pth_points.challenges(
 id uuid primary key default gen_random_uuid(),title text not null check(length(trim(title)) between 2 and 100),
 metric text not null check(metric in ('sales','team','first','creative','product','growth','conversion','contest')),
 product_id uuid, starts date not null, ends date not null, target int not null check(target between 1 and 100000),
 bonus int not null check(bonus between 1 and 10000), winners int not null check(winners between 1 and 10000),
 active boolean not null default true,
 check((metric='product')=(product_id is not null)),check(ends>=starts and ends-starts<=92)
);
create table pth_points.challenge_wins(
 challenge uuid not null references pth_points.challenges, owner uuid not null, awarded_at timestamptz not null default clock_timestamp(),
 primary key(challenge,owner)
);
create table pth_points.visits(
 owner uuid not null, day date not null, visitor text not null,
 primary key(owner,day,visitor)
);
create index visits_by_day on pth_points.visits(day,visitor);
create table pth_points.visit_counts(
 owner uuid primary key, clicks bigint not null default 0, rewarded bigint not null default 0
);
create table pth_points.reward_ops(
 key uuid primary key, actor uuid not null, op text not null, payload jsonb not null, result jsonb not null,
 created_at timestamptz not null default clock_timestamp()
);
create trigger rewards_history before update or delete or truncate on pth_points.reward_ops
 for each statement execute function pth_points.immutable();

alter table pth_points.captures add column requires_settlement boolean not null default true, add column team_owner uuid;
create index reward_reference on pth_points.captures(beneficiary_id,order_reference);
create index reward_team on pth_points.captures(team_owner,original_at) where team_owner is not null;
alter table pth_points.movements drop constraint movements_kind_check;
alter table pth_points.movements add constraint movements_kind_check check(kind in
 ('sale_credit','sale_restore','manual_credit','reversal','team','creative','challenge','visits','conversion'));

-- A second credit belongs to a different account. Keep it outside the sale's
-- own balance, pair its exact reversal with the original immutable movement.
create function pth_points.sale_bonus() returns trigger language plpgsql security invoker set search_path=pg_catalog as $$
declare c pth_points.captures%rowtype; bonus int; m record;
begin
 if new.capture_id is null then return new;end if;
 select * into strict c from pth_points.captures where id=new.capture_id;
 if new.points<0 then
  for m in select * from pth_points.movements where request_key in ('team:'||new.reversal_of,'conversion:'||new.reversal_of)
   and not exists(select from pth_points.movements r where r.reversal_of=movements.id) loop
   perform pth_points.append_movement(m.beneficiary_id,null,-m.points,'reversal','Se revirtió la venta vinculada',null,'undo:'||m.id,m.id);
  end loop;
 else
  if c.team_owner is not null then
   perform pth_points.append_movement(c.team_owner,null,2*new.points,'team','Venta de subgestor · '||coalesce(c.order_reference,'equipo'),null,'team:'||new.id);
  end if;
  select a.bonus into bonus from pth_points.conversion_awards a where a.capture=c.id;
  if found then
   perform pth_points.append_movement(new.beneficiary_id,null,bonus,'conversion','Venta de una publicación',null,'conversion:'||new.id);
  end if;
 end if;
 return new;
end;$$;
create trigger credit_reward after insert on pth_points.movements for each row
 when (new.capture_id is not null) execute function pth_points.sale_bonus();

create or replace function pth_points.capture_order(p_source text,p_order jsonb,p_capture jsonb)
returns void language plpgsql security invoker set search_path=pg_catalog as $$
declare cfg pth_points.program%rowtype; parent uuid; v_id uuid; v_beneficiary uuid; v_line jsonb; v_product jsonb; v_rule pth_points.rules%rowtype;
 v_lines jsonb:='[]'; v_points integer; v_quantity integer; v_total bigint:=0; v_issue text;
 v_order_id uuid:=(p_order->>'id')::uuid;
begin
 if exists(select 1 from pth_points.captures where order_id=v_order_id) then return;end if;
 if not exists(select 1 from pth_points.config where enabled and started_at<=clock_timestamp()) then return;end if;
 select * into strict cfg from pth_points.program where singleton;
 v_beneficiary:=nullif(p_capture->>'beneficiary_id','')::uuid;
 if p_capture->>'sales_channel' is distinct from 'referral_link' and
    (not cfg.manual or coalesce(p_capture->>'sales_channel','') not in ('manual','direct') or v_beneficiary is null)
 then return;end if;
 if cfg.team and p_source='pedidos_subgestores' then
  select g.parent_id into parent from public.gestores g join public.gestores p on p.id=g.parent_id
  where g.id=v_beneficiary and p.id=(p_order->>'parent_gestor_id')::uuid and p.id<>g.id
    and p.estado='activo' and p.activo is not false and p.parent_id is null;
 end if;
 if v_beneficiary is null and p_source='pedidos' and p_order->>'gestor'='Venta Directa' then return;end if;
 if v_beneficiary is null then v_issue:='missing_beneficiary';
 elsif not exists(select 1 from public.gestores where id=v_beneficiary) then raise exception 'Beneficiario no válido';
 end if;
 if p_source='pedidos_subgestores' and v_beneficiary is distinct from (p_order->>'subgestor_id')::uuid
 then raise exception 'El beneficiario no coincide con el subgestor';end if;
 if jsonb_typeof(p_capture->'lines') is distinct from 'array'
  or jsonb_array_length(p_capture->'lines')=0 then v_issue:=coalesce(v_issue,'unstructured_lines');
 else
  if jsonb_array_length(p_capture->'lines')>100 then raise exception 'Captura demasiado grande';end if;
  for v_line in select value from jsonb_array_elements(p_capture->'lines') loop
   if jsonb_typeof(v_line) is distinct from 'object' or coalesce(v_line->>'cantidad','')!~'^[0-9]{1,5}$'
    or (v_line->>'cantidad')::integer not between 1 and 10000
    or coalesce(v_line->>'producto_id','')!~*'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
   then v_issue:=coalesce(v_issue,'invalid_lines');continue;end if;
   v_quantity:=(v_line->>'cantidad')::integer;
   select to_jsonb(p) into v_product from public.productos p where id=(v_line->>'producto_id')::uuid;
   if v_product is null then v_issue:=coalesce(v_issue,'missing_product');end if;
   select * into v_rule from pth_points.rules where product_id=(v_line->>'producto_id')::uuid and valid_until is null;
   v_points:=coalesce(v_rule.points_per_unit,pth_points.base_points(v_product->>'tamaño_envio'));
   if v_rule.points_per_unit is null and pth_points.base_points(v_product->>'tamaño_envio') is null then v_issue:=coalesce(v_issue,'missing_classification');end if;
   v_lines:=v_lines||jsonb_build_array(jsonb_build_object('product_id',v_line->>'producto_id',
    'product_name',v_product->>'nombre','quantity',v_quantity,'size',v_product->>'tamaño_envio',
    'rule_id',v_rule.id,'points_per_unit',coalesce(v_points,0)));
   v_total:=v_total+v_quantity::bigint*coalesce(v_points,0);
  end loop;
 end if;
 insert into pth_points.captures(order_id,original_source,beneficiary_id,order_reference,submission_key,request_snapshot,total_points,requires_settlement,team_owner)
 values(v_order_id,p_source,v_beneficiary,p_order->>'orden_dia',p_order->>'submission_token',
  coalesce(p_capture,'{}'),v_total,cfg.settlement,parent) returning id into v_id;
 insert into pth_points.earning_state(capture_id,issue) values(v_id,v_issue);
 insert into pth_points.lines(capture_id,product_id,product_name,quantity,size,rule_id,points_per_unit)
 select v_id,(x->>'product_id')::uuid,x->>'product_name',(x->>'quantity')::integer,x->>'size',
  (x->>'rule_id')::uuid,(x->>'points_per_unit')::integer from jsonb_array_elements(v_lines) x;
 perform pth_points.reconcile(v_order_id);
end;
$$;

create or replace function pth_points.reconcile(p_order uuid) returns void language plpgsql security invoker
set search_path=pg_catalog as $$
declare c pth_points.captures%rowtype; s pth_points.earning_state%rowtype;
 v_order jsonb; v_eligible boolean; v_target bigint; v_net bigint; m record; v_beneficiary uuid;
begin
 select * into c from pth_points.captures where order_id=p_order;
 if not found then return;end if;
 select * into strict s from pth_points.earning_state where capture_id=c.id for update;
 -- Approval inserts the same UUID in pedidos before removing its child row.
 select to_jsonb(p) into v_order from public.pedidos p where id=p_order;
 if v_order is null then
  select to_jsonb(p) into v_order from public.pedidos_subgestores p where id=p_order;
 end if;
 v_eligible:=coalesce(v_order->>'estado'='Entregado'
  and (not c.requires_settlement or v_order->>'estado_financiero' in ('Conciliado_Prov','Liquidado_Gestor')),false);
 update pth_points.earning_state set eligible=v_eligible,
  cancelled=v_order is null or lower(coalesce(v_order->>'estado','')) in ('cancelado','cancelada','devuelto','devuelta','rechazado','rechazada')
  where capture_id=c.id;
 v_beneficiary:=coalesce(c.beneficiary_id,s.manual_beneficiary_id);
 if v_beneficiary is null then return;end if;
 v_target:=case when not v_eligible or s.voided then 0
  when s.manual_resolved then s.manual_points when s.issue is null then c.total_points else 0 end;
 select coalesce(sum(points),0) into v_net from pth_points.movements where capture_id=c.id;
 if v_net=v_target then return;end if;
 update pth_points.earning_state set revision=revision+1 where capture_id=c.id returning * into s;
 if v_target=0 then
  for m in select p.* from pth_points.movements p where p.capture_id=c.id and p.points>0
    and not exists(select 1 from pth_points.movements r where r.reversal_of=p.id)
    order by p.created_at,p.id loop
   perform pth_points.append_movement(v_beneficiary,c.id,-m.points,'reversal',
    'Venta sin entrega y conciliación válidas',null,'capture:'||c.id||':'||s.revision||':'||m.id,m.id);
  end loop;
 elsif v_net=0 then
  perform pth_points.append_movement(v_beneficiary,c.id,v_target,
   case when s.revision=1 and not s.manual_resolved then 'sale_credit' else 'sale_restore' end,
   case when s.revision=1 and not c.requires_settlement then 'Venta entregada' when s.revision=1 then 'Venta entregada y conciliada' else 'Elegibilidad de venta restaurada' end,
   null,'capture:'||c.id||':'||s.revision);
 else raise exception 'Estado de puntos incoherente; requiere revisión';
 end if;
end;
$$;

create or replace function pth_points.cash_snapshot(p_beneficiary uuid) returns jsonb language plpgsql security invoker
set search_path=pg_catalog as $$
declare ids uuid[]; earned bigint; spent bigint; dollars bigint; held bigint; active_hold bigint; r record;
begin
 -- Only cash operations take this account lock. Existing sale/capture locks
 -- stay unchanged, avoiding order->capture->account inversions during bulk edits.
 perform pg_advisory_xact_lock(hashtextextended('points-cash-account:'||p_beneficiary::text,0));
 -- Exact-reversal FK checks take KEY SHARE on the positive movement. UPDATE
 -- locks fence those debits without changing the immutable earnings book.
 -- NOWAIT is essential: a bulk reversal may hold credit keys in another order.
 select coalesce(array_agg(id),'{}'::uuid[]) into ids from
  (select id from pth_points.movements where beneficiary_id=p_beneficiary and points>0 order by id for update nowait) locked;
 -- Exclude positive credits committed after the lock scan; they weren't fenced.
 select coalesce(sum(points),0) into earned from pth_points.movements where id=any(ids) or reversal_of=any(ids);
 select coalesce(sum(points),0),coalesce(sum(usd),0) into spent,dollars from pth_points.cash_entries where beneficiary_id=p_beneficiary;
 select coalesce(sum(points),0) into held from pth_points.cash_payouts
  where beneficiary_id=p_beneficiary and state in ('requested','approved','in_payment');
 -- Cash and equipment share one account lock, one available balance and
 -- the same newest-first release policy if a credited sale is reversed.
 select spent+coalesce(sum(points) filter(where state='delivered'),0),
        held+coalesce(sum(points) filter(where state in ('reserved','ready')),0)
 into spent,held from pth_points.exchanges where owner=p_beneficiary;
 for r in select id,points,created_at,revision,true as cash from pth_points.cash_payouts
  where beneficiary_id=p_beneficiary and state in ('requested','approved')
  union all select id,points,created_at,0,false from pth_points.exchanges
  where owner=p_beneficiary and state in ('reserved','ready')
  order by created_at desc,id desc loop
  exit when held<=greatest(earned-spent,0);
  if r.cash then
   update pth_points.cash_payouts set state='cancelled',revision=revision+1,
    reason='Los puntos que respaldaban esta solicitud se revirtieron.' where id=r.id;
   insert into pth_points.cash_events(payout_id,operation,state,revision,reason)
    values(r.id,'backing_reversed','cancelled',r.revision+1,'Los puntos que respaldaban esta solicitud se revirtieron.');
  else
   update pth_points.exchanges set state='cancelled',updated_at=clock_timestamp(),
    note='Se revirtieron los puntos de respaldo.' where id=r.id;
  end if;
  held:=held-r.points;
 end loop;
 select coalesce(sum(points),0) into active_hold from pth_points.cash_payouts
  where beneficiary_id=p_beneficiary and state='in_payment';
 return jsonb_build_object('beneficiary',(select jsonb_build_object('id',id,'name',coalesce(nombre,'Cuenta sin identificar')) from public.gestores where id=p_beneficiary),
  'enabled',(select enabled from pth_points.cash_config where singleton),'rate',3,'earnedConfirmed',earned,
  'available',greatest(earned-spent-held,0),'reserved',held,'redeemedPoints',spent,'paidUsd',dollars,
  'deficit',greatest(spent+active_hold-earned,0));
end;$$;


-- Network pseudonym supplied only by the gateway. One qualified visit per
-- referral per Cuban day, with a global cap per source. No plain IP stored.
create function public.pth_reward_visit(p_ref text,p_visitor text) returns void
language plpgsql security invoker set search_path=pg_catalog as $$
declare seller uuid; today date:=(now() at time zone 'America/Havana')::date; rate int; v pth_points.visit_counts%rowtype;
begin
 select visit_bonus into rate from pth_points.program where singleton;
 if rate<=0 or p_visitor is null or p_visitor!~'^[a-f0-9]{64}$' or length(p_ref)>200 or
 not exists(select from pth_points.config where enabled and started_at<=now()) then return;end if;
 select (array_agg(id))[1] into seller from public.gestores where (id::text=p_ref or nombre=p_ref)
  and estado='activo' and activo is not false and lower(rol) in ('gestor','subgestor') having count(*)=1;
 if seller is null then return;end if;
 perform pg_advisory_xact_lock(hashtextextended('refvisit:'||p_visitor,0));
 if (select count(*) from pth_points.visits where day=today and visitor=p_visitor)>=5 then return;end if;
 insert into pth_points.visits values(seller,today,p_visitor) on conflict do nothing;
 if not found then return;end if;
 insert into pth_points.visit_counts as totals(owner,clicks) values(seller,1)
 on conflict(owner) do update set clicks=totals.clicks+1 returning * into v;
 if v.clicks%200=0 then
  perform pth_points.append_movement(seller,null,rate,'visits','200 visitas válidas',null,'visits:'||seller||':'||v.clicks);
  update pth_points.visit_counts set rewarded=rewarded+rate where owner=seller;
 end if;
 delete from pth_points.visits where day<today-2;
end;$$;

create function pth_points.progress(p_owner uuid,h pth_points.challenges) returns int
language plpgsql stable security invoker set search_path=pg_catalog as $$
declare d1 timestamptz:=h.starts::timestamp at time zone 'America/Havana';
 d2 timestamptz:=(h.ends+1)::timestamp at time zone 'America/Havana';
 d0 timestamptz:=(h.starts-(h.ends-h.starts+1))::timestamp at time zone 'America/Havana';
 n int; previous int; attempts int;
begin
 if h.metric in ('creative','contest') then
  return (select count(*) from pth_points.creations where owner=p_owner and state='approved'
    and created_at>=d1 and created_at<d2 and (h.metric='creative' or featured));
 end if;
 if h.metric='first' and exists(select 1 from pth_points.captures c join pth_points.earning_state s on s.capture_id=c.id
  where c.beneficiary_id=p_owner and c.original_at<d1 and s.eligible and not s.voided) then return 0;end if;
 with sales as (
  select coalesce(nullif(c.submission_key,''),c.order_id::text) receipt,c.original_at,
    (s.eligible and not s.voided and (s.issue is null or s.manual_resolved)) as ok
  from pth_points.captures c join pth_points.earning_state s on s.capture_id=c.id
  where c.original_at>=d0 and c.original_at<d2
   and ((h.metric='team' and c.team_owner=p_owner) or (h.metric<>'team' and c.beneficiary_id=p_owner))
   and (h.metric<>'product' or exists(select from pth_points.lines l where l.capture_id=c.id and l.product_id=h.product_id))
   and (h.metric<>'conversion' or c.request_snapshot->>'sales_channel'='referral_link'))
 select count(distinct receipt) filter(where original_at>=d1 and ok),
        count(distinct receipt) filter(where original_at<d1 and ok),
        count(distinct receipt) filter(where original_at>=d1) into n,previous,attempts from sales;
 return case h.metric when 'growth' then greatest(n-previous,0) when 'conversion' then
   case when attempts>=5 then floor(100.0*n/attempts)::int else 0 end
   when 'first' then least(1,n) else n end;
end;$$;


create table pth_points.disputes(
 id uuid primary key default gen_random_uuid(), owner uuid not null,
 subject text not null check(subject in ('sale','team','visits','creative','challenge','exchange','other')),
 reference text not null check(length(trim(reference)) between 2 and 120),
 note text not null check(length(trim(note)) between 8 and 500),
 state text not null default 'open' check(state in ('open','corrected','explained','rejected')),
 created_at timestamptz not null default clock_timestamp(), answered_at timestamptz, answered_by uuid, reply text,
 check((state='open')=(answered_at is null))
);
create unique index one_open_dispute on pth_points.disputes(owner,subject,lower(trim(reference))) where state='open';
create index disputes_queue on pth_points.disputes(state,created_at);
create index disputes_by_owner on pth_points.disputes(owner,created_at desc);
create table pth_points.notices(
 id bigint generated always as identity primary key, owner uuid not null, event text not null,
 title text not null, detail text not null, created_at timestamptz not null default clock_timestamp(),
 seen_at timestamptz, unique(owner,event)
);
create index notice_history on pth_points.notices(owner,created_at desc,id desc);
create index notice_unread on pth_points.notices(owner,id) where seen_at is null;
create index rewards_by_date on pth_points.movements(created_at);
create index reward_lines_by_product on pth_points.lines(product_id,capture_id);
create index creative_conversions on pth_points.conversion_awards(creation);
create index rewards_challenge_owner on pth_points.challenge_wins(owner,awarded_at);
create index rewards_goals_prize on pth_points.goals(prize);

-- A goal notification is issued once per prize. Snapshot reads also catch
-- released cash holds and targets selected after the points were earned.
create function pth_points.goal_notice(who uuid,available bigint default null) returns void
language plpgsql security invoker set search_path=pg_catalog as $$
declare prize_row pth_points.prizes%rowtype;
begin
 select p.* into prize_row from pth_points.goals g join pth_points.prizes p on p.id=g.prize
 where g.owner=who and p.active and p.ends>=(now() at time zone 'America/Havana')::date
 and not exists(select from pth_points.notices n where n.owner=who and n.event='goal:'||p.id);
 if not found then return;end if;
 if available is null then
  select coalesce((select sum(points) from pth_points.movements where beneficiary_id=who),0)
    -coalesce((select sum(points) from pth_points.cash_entries where beneficiary_id=who),0)
    -coalesce((select sum(points) from pth_points.cash_payouts where beneficiary_id=who and state in ('requested','approved','in_payment')),0)
    -coalesce((select sum(points) from pth_points.exchanges where owner=who and state<>'cancelled'),0)
  into available;
 end if;
 if available>=prize_row.price then
  insert into pth_points.notices(owner,event,title,detail)
   values(who,'goal:'||prize_row.id,'¡Alcanzaste tu meta!',prize_row.name||' · Revisa las fechas y la disponibilidad en Premios.')
   on conflict(owner,event) do nothing;
 end if;
end;$$;
create function pth_points.notice_event() returns trigger
language plpgsql security invoker set search_path=pg_catalog as $$
begin
 if tg_table_name='movements' then
  insert into pth_points.notices(owner,event,title,detail) values(new.beneficiary_id,'entry:'||new.id,
   case when new.kind='creative' then 'Contenido aprobado' when new.points<0 then 'Ajuste del saldo'
        when new.kind='challenge' then 'Reto premiado' else 'Puntos recibidos' end,
   (case when new.points>0 then '+' else '' end)||new.points||' pts · '||new.reason);
  if new.points>0 then perform pth_points.goal_notice(new.beneficiary_id);end if;
 elsif tg_table_name='exchanges' then
  insert into pth_points.notices(owner,event,title,detail)
   select new.owner,'exchange:'||new.id||':'||new.state,
    case new.state when 'ready' then 'Premio listo para entregar' when 'cancelled' then 'Reserva cancelada' else 'Premio entregado' end,
    p.name||' · '||new.points||' pts'||coalesce(' · '||new.note,'') from pth_points.prizes p where id=new.prize;
 elsif tg_table_name='creations' then
  insert into pth_points.notices(owner,event,title,detail) values(new.owner,'review:'||new.id,'Contenido revisado',new.title||' · '||coalesce(new.note,'Rechazado'));
 else
  insert into pth_points.notices(owner,event,title,detail) values(new.owner,'answer:'||new.id,'Respuesta a tu reclamación',new.reference||' · '||new.reply);
 end if;
 return new;
end;$$;
create trigger reward_earned after insert on pth_points.movements for each row execute function pth_points.notice_event();
create trigger reward_ready after update of state on pth_points.exchanges for each row when(old.state<>new.state) execute function pth_points.notice_event();
create trigger reward_rejected after update of state on pth_points.creations for each row when(old.state<>new.state and new.state='rejected') execute function pth_points.notice_event();
create trigger reward_answered after update of state on pth_points.disputes for each row when(old.state<>new.state) execute function pth_points.notice_event();

-- Only the holder can associate a quarterly ranking position with their own identity.
create function pth_points.quarter_view(who uuid,q date) returns jsonb
language sql stable security invoker set search_path=pg_catalog as $$
 with scores as (
  select m.beneficiary_id, sum(m.points) points, count(*) filter(where m.kind='creative') creative,
   count(*) filter(where m.kind='challenge') wins,count(*) filter(where m.kind='team') team,
   count(*) filter(where m.capture_id is not null) sales,count(*) filter(where m.kind='visits') visits
  from pth_points.movements m join public.gestores g on g.id=m.beneficiary_id
  where m.created_at>=q::timestamp at time zone 'America/Havana' and m.created_at<(q+interval '3 months') at time zone 'America/Havana'
    and g.activo is not false and g.estado='activo' and lower(g.rol) in ('gestor','subgestor')
    and m.points>0 and not exists(select from pth_points.movements r where r.reversal_of=m.id)
  group by m.beneficiary_id
 ), ranked as (
  select dense_rank() over(order by points desc) pos,points,beneficiary_id=who mine,
   'Comercial '||upper(left(md5(beneficiary_id::text||q::text),6)) alias from scores
 )
 select jsonb_build_object('start',q,'end',(q+interval '3 months')::date-1,
  'self',coalesce((select to_jsonb(s)-'beneficiary_id' from scores s where beneficiary_id=who),'{}'),
  'board',coalesce((select jsonb_agg(t order by pos,alias) from (select * from ranked order by pos,alias limit 10)t),'[]'),
  'place',(select pos from ranked where mine),'participants',(select count(*) from scores));
$$;
-- The scenario is a snapshot, never an automatic liability or payment.
create function pth_points.forecast() returns jsonb
language sql stable security invoker set search_path=pg_catalog as $$
 with amounts as (
  select beneficiary_id as id,points as delta from pth_points.movements
  union all select beneficiary_id,-points from pth_points.cash_entries
  union all select beneficiary_id,-points from pth_points.cash_payouts where state in ('requested','approved','in_payment')
  union all select owner,-points from pth_points.exchanges where state<>'cancelled'
 ), balances as (select id,sum(delta) balance from amounts group by id)
 select jsonb_build_object('free',coalesce(sum(greatest(0,balance)),0),'deficit',coalesce(sum(greatest(0,-balance)),0),
  'eligible',count(*) filter(where balance>=3),'cash',coalesce(sum(floor(greatest(0,balance)/3)),0),
  'held_cash',(select coalesce(sum(usd),0) from pth_points.cash_payouts where state in ('requested','approved','in_payment')),
  'held_prizes',(select coalesce(sum(cost_cents),0) from pth_points.exchanges where state in ('reserved','ready')))
 from balances;
$$;

-- One filtered list per request. The extra row is the next-page indicator.
create function pth_points.activity(who uuid,adm boolean,screen text,skip_n int,filters jsonb) returns jsonb
language plpgsql stable security invoker set search_path=pg_catalog as $$
declare term text:=lower(trim(coalesce(filters->>'search',''))); chosen text:=coalesce(filters->>'filter',''); rows jsonb;
begin
 if length(term)>120 or length(chosen)>40 then raise sqlstate 'PT400' using message='Filtro demasiado largo.';end if;
 if screen='disputes' then
  select jsonb_agg(t) into rows from (
   select d.id,d.subject,d.reference,d.note,d.reply,d.state,d.created_at,d.answered_at,case when adm then g.nombre end nombre,
    case when adm then d.owner end owner
   from pth_points.disputes d left join public.gestores g on g.id=d.owner
   where (adm or d.owner=who) and (chosen='' or d.state=chosen)
    and (term='' or strpos(lower(concat_ws(' ',d.reference,d.note,d.reply,case when adm then g.nombre end)),term)>0)
   order by (d.state='open') desc,d.created_at desc,d.id limit 31 offset skip_n)t;
 elsif screen='notices' then
  select jsonb_agg(t) into rows from (
   select id::text,title,detail,created_at,seen_at from pth_points.notices
   where owner=who and (chosen='' or (chosen='new')=(seen_at is null))
    and (term='' or strpos(lower(title||' '||detail),term)>0)
   order by created_at desc,id desc limit 31 offset skip_n)t;
 elsif screen='entries' then
  select jsonb_agg(t) into rows from (
   select m.kind,m.points,m.reason,m.created_at,c.order_reference from pth_points.movements m
   left join pth_points.captures c on c.id=m.capture_id
   where m.beneficiary_id=who and (chosen='' or m.kind=chosen or (chosen='sale_credit' and m.kind='sale_restore'))
    and (term='' or strpos(lower(concat_ws(' ',m.reason,c.order_reference)),term)>0)
   order by m.created_at desc,m.id limit 31 offset skip_n)t;
 elsif screen='my_exchanges' then
  select jsonb_agg(t) into rows from (
   select e.id,e.prize,e.points,e.state,e.created_at,e.note,p.name from pth_points.exchanges e join pth_points.prizes p on p.id=e.prize
   where e.owner=who and (chosen='' or e.state=chosen) and (term='' or strpos(lower(concat_ws(' ',p.name,e.note)),term)>0)
   order by e.created_at desc,e.id limit 31 offset skip_n)t;
 elsif screen='my_creations' then
  select jsonb_agg(t) into rows from (
   select title,medium,state,note,points,featured,created_at from pth_points.creations
   where owner=who and (chosen='' or state=chosen) and (term='' or strpos(lower(concat_ws(' ',title,medium,note)),term)>0)
   order by created_at desc,id limit 31 offset skip_n)t;
 elsif screen='my_pending' then
  select jsonb_agg(t) into rows from (
   select c.order_reference,c.original_at,(case when c.team_owner=who then 2 else 1 end)*c.total_points as pts,
    case when s.issue is not null and not s.manual_resolved then 'En revisión' when p.estado='Entregado' then 'Falta conciliación' else 'Falta entrega' end as why
   from pth_points.captures c join pth_points.earning_state s on s.capture_id=c.id left join public.pedidos p on p.id=c.order_id
   where (c.beneficiary_id=who or c.team_owner=who) and not s.cancelled and (not s.eligible or (s.issue is not null and not s.manual_resolved)) and not s.voided
   and (chosen='' or (chosen='team')=(c.team_owner is not distinct from who))
   and (term='' or strpos(lower(coalesce(c.order_reference,'')),term)>0)
   order by c.original_at desc,c.id limit 31 offset skip_n)t;
 else raise sqlstate 'PT400' using message='Consulta desconocida.';
 end if;
 return jsonb_build_object('rows',coalesce(rows,'[]'));
end;$$;

-- Explicitly scoped read model. No customer identity or checkout tokens leave SQL.
create function pth_points.reward_view(who uuid,adm boolean,screen text,skip_n int)
returns jsonb language plpgsql security invoker set search_path=pg_catalog as $$
declare today date:=(now() at time zone 'America/Havana')::date;
 q date:=date_trunc('quarter',today::timestamp)::date;
 start_month timestamptz:=date_trunc('month',now() at time zone 'America/Havana') at time zone 'America/Havana';
 cfg jsonb; snap jsonb; output jsonb; used bigint; budget bigint;
begin
 select to_jsonb(p)-'singleton' into cfg from pth_points.program p;
 if not adm then cfg:=cfg-'prize_budget';end if;
 cfg:=cfg||jsonb_build_object('enabled',(select enabled from pth_points.config where singleton),
  'cash',(select enabled from pth_points.cash_config where singleton));
 if screen='badge' then
  snap:=pth_points.cash_snapshot(who);
 perform pth_points.goal_notice(who,(snap->>'available')::bigint);
  return jsonb_build_object('available',snap->'available','cfg',cfg,'unread',(select count(*) from pth_points.notices where owner=who and seen_at is null),
   'goal',(select price from pth_points.goals g join pth_points.prizes p on p.id=g.prize where owner=who and active and ends>=today),
   'rules',coalesce((select jsonb_object_agg(product_id,points_per_unit) from pth_points.rules
     where valid_until is null and points_per_unit is not null),'{}'));
 end if;
 if screen='results' then
  return jsonb_build_object('orders',coalesce((select jsonb_object_agg(c.order_id,
   jsonb_build_object('state',case when s.cancelled or s.voided then 'cancelled'
    when s.issue is not null and not s.manual_resolved then 'review' when s.eligible then 'earned' else 'pending' end,
    'team',c.team_owner=who,'points',(case when s.manual_resolved then s.manual_points else c.total_points end)*(case when c.team_owner=who then 2 else 1 end),
    'lines',case when s.manual_resolved then '[]'::jsonb else (select jsonb_agg(jsonb_build_array(l.product_name,l.quantity*l.points_per_unit*(case when c.team_owner=who then 2 else 1 end))) from pth_points.lines l where l.capture_id=c.id) end))
   from pth_points.captures c join pth_points.earning_state s on s.capture_id=c.id where c.beneficiary_id=who or c.team_owner=who),'{}'),
   'other',coalesce((select jsonb_agg(jsonb_build_array(day,category,amount)) from (
    select (m.created_at at time zone 'America/Havana')::date as day,coalesce(r.kind,m.kind) category,sum(m.points) amount
    from pth_points.movements m left join pth_points.movements r on r.id=m.reversal_of
    where m.beneficiary_id=who and m.capture_id is null and coalesce(r.kind,m.kind)<>'team' group by 1,2) x),'[]'));
 end if;
 if screen='admin' and not adm then raise sqlstate 'PT403' using message='Solo Administración';end if;
 if screen in ('deliveries','review','audit') then
  if not adm then raise sqlstate 'PT403' using message='Solo Administración';end if;
  if screen='review' then
   return jsonb_build_object('rows',coalesce((select jsonb_agg(t) from (
    select c.*,g.nombre,case when c.consent then g.id end as referral from pth_points.creations c join public.gestores g on g.id=c.owner
    order by (c.state='pending') desc,c.created_at desc,c.id limit 31 offset skip_n)t),'[]'));
  elsif screen='audit' then
   return jsonb_build_object('rows',coalesce((select jsonb_agg(t) from (
    select o.op,o.created_at,g.nombre,o.result,o.payload-'key' as changes from pth_points.reward_ops o join public.gestores g on g.id=o.actor
    where o.op not in ('goal','submit','dispute','seen') order by o.created_at desc,o.key limit 31 offset skip_n)t),'[]'));
  else
   return jsonb_build_object('rows',coalesce((select jsonb_agg(t) from (
    select e.*,p.name,g.nombre from pth_points.exchanges e join public.gestores g on g.id=e.owner join pth_points.prizes p on p.id=e.prize
    order by (e.state in ('reserved','ready')) desc,e.created_at desc,e.id limit 31 offset skip_n)t),'[]'));
  end if;
 end if;
 select coalesce(sum(cost_cents),0) into used from pth_points.exchanges
 where state<>'cancelled' and created_at>=q::timestamp at time zone 'America/Havana';
 select prize_budget into budget from pth_points.program;
 output:=jsonb_build_object('cfg',cfg,'today',today,'prizes',coalesce((select jsonb_agg(t) from (
  select p.id,p.name,p.price,p.starts,p.ends,p.active,
   (case when p.starts>=(q+interval '3 months')::date then 0 else used end)+p.cost_cents<=budget funded,
   exists(select from pth_points.exchanges e where e.prize=p.id and e.owner=who and e.state in ('reserved','ready')) booked,case when adm then p.cost_cents end cost_cents,case when adm then p.stock end stock,
   p.stock-(select count(*) from pth_points.exchanges e where e.prize=p.id and e.state<>'cancelled') as remaining
  from pth_points.prizes p where p.ends>=today and (adm or p.active) order by p.price,p.id)t),'[]'),
  'challenges',coalesce((select jsonb_agg(t) from (
    select h.*,(select nombre from public.productos where id=h.product_id) product_name,case when not adm then pth_points.progress(who,h) end as progress,
    exists(select from pth_points.challenge_wins w where w.challenge=h.id and w.owner=who) won,
    (select count(*) from pth_points.challenge_wins w where w.challenge=h.id) as claimed
    from pth_points.challenges h where (adm or h.active) and h.ends>=today-30 order by h.ends desc,h.id)t),'[]'));
 if screen='admin' then
  return output||jsonb_build_object(
    'budget_used',used,'forecast',pth_points.forecast(),
    'open_disputes',(select count(*) from pth_points.disputes where state='open'),
    'prize_cost',(select coalesce(sum(cost_cents),0) from pth_points.exchanges where state='delivered' and created_at>=q::timestamp at time zone 'America/Havana'),
    'cash_paid',(select coalesce(sum(usd),0) from pth_points.cash_entries where created_at>=q::timestamp at time zone 'America/Havana'),
    'pending',(select count(*) from pth_points.creations where state='pending'),
    'reserved',(select count(*) from pth_points.exchanges where state in ('reserved','ready')),
    'issued',(select coalesce(sum(points),0) from pth_points.movements where created_at>=q::timestamp at time zone 'America/Havana'),
    'committed',(select coalesce(sum(points),0) from pth_points.exchanges where state in ('reserved','ready'))+
      (select coalesce(sum(points),0) from pth_points.cash_payouts where state in ('requested','approved','in_payment')));
 end if;
 snap:=pth_points.cash_snapshot(who);
 perform pth_points.goal_notice(who,(snap->>'available')::bigint);
 return output||jsonb_build_object(
  'quarter',pth_points.quarter_view(who,q),
  'unread',(select count(*) from pth_points.notices where owner=who and seen_at is null),
  'recent',(select coalesce(jsonb_agg(t),'[]') from (select title,detail from pth_points.notices where owner=who and seen_at is null order by id desc limit 2)t),
  'models',coalesce((select jsonb_object_agg(product_id,units) from (
    select l.product_id,sum(l.quantity) units from pth_points.lines l join pth_points.captures c on c.id=l.capture_id
    join pth_points.earning_state s on s.capture_id=c.id
    where c.beneficiary_id=who and c.original_at>=now()-interval '90 days' and s.eligible and not s.voided and s.issue is null
    group by l.product_id order by units desc limit 50)t),'{}'),
  'available',snap->'available','reserved',snap->'reserved','redeemed',snap->'redeemedPoints','goal',(select prize from pth_points.goals where owner=who),
  'clicks',coalesce((select clicks from pth_points.visit_counts where owner=who),0),
  'approved',(select count(*) from pth_points.creations where owner=who and state='approved' and resolved_at>=start_month),
  'exchanges',coalesce((select jsonb_agg(t) from (
   select e.id,e.prize,e.points,e.state,e.created_at,e.note,p.name from pth_points.exchanges e join pth_points.prizes p on p.id=e.prize
   where e.owner=who order by e.created_at desc limit 30)t),'[]'),
  'creations',coalesce((select jsonb_agg(t) from (
   select title,medium,state,note,points,featured,created_at from pth_points.creations where owner=who order by created_at desc limit 30)t),'[]'),
  'gallery',coalesce((select jsonb_agg(t) from (
   select c.title,c.medium,c.proof,c.studio_slug,c.owner as referral from pth_points.creations c
    join public.gestores g on g.id=c.owner and g.activo is not false and g.estado='activo'
    where c.state='approved' and c.consent and c.featured
    order by c.resolved_at desc limit 12)t),'[]'),
  'team',coalesce((select jsonb_agg(t) from (
   select g.nombre,count(c.id) filter(where s.eligible and not s.voided and (s.issue is null or s.manual_resolved)) as sales,
    coalesce(sum((case when s.manual_resolved then s.manual_points else c.total_points end)*2)
    filter(where s.eligible and not s.voided and (s.issue is null or s.manual_resolved)),0) as points
   from public.gestores g left join pth_points.captures c on c.beneficiary_id=g.id and c.team_owner=who
    left join pth_points.earning_state s on s.capture_id=c.id where g.parent_id=who group by g.id,g.nombre order by points desc)t),'[]'),
  'pending_orders',coalesce((select jsonb_agg(t) from (
   select c.order_reference,(case when c.team_owner=who then 2 else 1 end)*c.total_points as pts,
    case when s.issue is not null and not s.manual_resolved then 'En revisión' when p.estado='Entregado' then 'Falta conciliación' else 'Falta entrega' end as why
   from pth_points.captures c join pth_points.earning_state s on s.capture_id=c.id left join public.pedidos p on p.id=c.order_id
   where (c.beneficiary_id=who or c.team_owner=who) and not s.cancelled and (not s.eligible or (s.issue is not null and not s.manual_resolved)) and not s.voided
   order by c.original_at desc limit 20)t),'[]'));
end;$$;


alter table pth_points.conversion_awards add column receipt bytea not null unique;
create function public.pth_rewards(p_actor uuid,p_op text,p_body jsonb) returns jsonb
language plpgsql security invoker set search_path=pg_catalog as $$
declare
 adm boolean; cfg pth_points.program%rowtype; prev pth_points.reward_ops%rowtype;
 pr pth_points.prizes%rowtype; ex pth_points.exchanges%rowtype; cr pth_points.creations%rowtype;
 ch pth_points.challenges%rowtype; credit record; snap jsonb; owner_id uuid;
 today date:=(now() at time zone 'America/Havana')::date;
 q timestamptz:=date_trunc('quarter',now() at time zone 'America/Havana') at time zone 'America/Havana';
 k uuid; obj uuid; msg text:=btrim(p_body->>'note'); dest text:=p_body->>'state';
 result jsonb; screen text:=coalesce(p_body->>'screen','center');
begin
 select lower(g.rol) in ('admin','superadmin','administrador') and g.parent_id is null into adm
 from public.gestores g where g.id=p_actor and g.activo is not false and g.estado='activo'
 and lower(g.rol) in ('admin','superadmin','administrador','subgestor','gestor');
 if not found then raise sqlstate 'PT403' using message='Cuenta no autorizada.';end if;
 if p_op='read' and screen in ('disputes','notices','my_exchanges','my_creations','my_pending','entries') then
  return pth_points.activity(p_actor,adm,screen,greatest(0,coalesce((p_body->>'offset')::int,0)),p_body);
 end if;
 if p_op='read' and screen in ('badge','results','center','admin','review','deliveries','audit') then
  return pth_points.reward_view(p_actor,adm,screen,greatest(0,coalesce((p_body->>'offset')::int,0)));
 end if;
 if p_body->>'key' is null or length(msg)>(case when p_op='dispute' then 500 else 400 end) then raise sqlstate 'PT400' using message='Revisa los datos.';end if;
 k:=(p_body->>'key')::uuid; obj:=(p_body->>'id')::uuid;
 perform pg_advisory_xact_lock(hashtextextended('reward:'||k,0));
 select * into prev from pth_points.reward_ops where key=k;
 if found then
  if prev.actor<>p_actor or prev.op<>p_op or prev.payload<>p_body then raise sqlstate 'PT409' using message='Operación en conflicto.';end if;
  return prev.result;
 end if;
 if not adm and p_op not in ('goal','reserve','submit','claim','exchange','dispute','seen') then
  raise sqlstate 'PT403' using message='Solo Administración puede hacer este cambio.';
 end if;
 if adm and p_op in ('goal','reserve','submit','claim','dispute','seen') then raise sqlstate 'PT403' using message='Solo para vendedores.';end if;
 if p_op not in ('exchange','settings','pause_prize','pause_challenge','dispute','answer','seen') and not exists(
  select from pth_points.config where enabled and started_at<=now()) then
  raise sqlstate 'PT409' using message='El programa está en pausa.';end if;
 select * into strict cfg from pth_points.program;
 case p_op
 when 'seen' then
  update pth_points.notices set seen_at=clock_timestamp()
   where owner=p_actor and seen_at is null and id<=(p_body->>'through')::bigint;
 when 'dispute' then
  perform pg_advisory_xact_lock(hashtextextended('dispute:'||p_actor,0));
  if (select count(*) from pth_points.disputes where owner=p_actor and state='open')>=10 then
    raise sqlstate 'PT409' using message='Ya tienes diez reclamaciones en revisión.';end if;
  if exists(select from pth_points.disputes where owner=p_actor and subject=p_body->>'subject' and state='open' and lower(trim(reference))=lower(btrim(p_body->>'reference'))) then
    raise sqlstate 'PT409' using message='Esa referencia ya tiene una reclamación abierta.';end if;
  insert into pth_points.disputes(owner,subject,reference,note) values(p_actor,p_body->>'subject',btrim(p_body->>'reference'),msg) returning id into obj;
 when 'answer' then
  if coalesce(length(msg),0)<5 or dest is null or dest not in ('corrected','explained','rejected') then
   raise sqlstate 'PT400' using message='Escribe una respuesta para el gestor.';end if;
  update pth_points.disputes set reply=msg,answered_by=p_actor,answered_at=clock_timestamp(),state=dest where id=obj and state='open';
  if not found then raise sqlstate 'PT409' using message='La reclamación ya fue atendida.';end if;
 when 'settings' then
  update pth_points.program set manual=(p_body->>'manual')::boolean,settlement=(p_body->>'settlement')::boolean,
   team=(p_body->>'team')::boolean,creative_cap=(p_body->>'creative_cap')::int,creative_bonus=(p_body->>'creative_bonus')::int,
   visit_bonus=(p_body->>'visit_bonus')::int,conversion_bonus=(p_body->>'conversion_bonus')::int,
   prize_budget=(p_body->>'prize_budget')::bigint,revision=revision+1
   where revision=(p_body->>'revision')::int;
  if not found then raise sqlstate 'PT409' using message='Cambió la configuración. Actualiza antes de guardar.';end if;
 when 'prize' then
  insert into pth_points.prizes(name,price,cost_cents,stock,starts,ends) values
   (btrim(p_body->>'name'),(p_body->>'price')::int,(p_body->>'cost_cents')::int,(p_body->>'stock')::int,
   (p_body->>'starts')::date,(p_body->>'ends')::date) returning id into obj;
 when 'stock' then
  select * into pr from pth_points.prizes where id=obj for update;
  if not found or pr.stock is distinct from (p_body->>'previous')::int then
   raise sqlstate 'PT409' using message='El inventario cambió. Actualiza antes de editarlo.';end if;
  if (p_body->>'stock')::int<(select count(*) from pth_points.exchanges where prize=obj and state<>'cancelled') then
   raise sqlstate 'PT409' using message='No puedes retirar unidades reservadas o entregadas.';end if;
  update pth_points.prizes set stock=(p_body->>'stock')::int where id=obj;
 when 'pause_prize' then
  update pth_points.prizes set active=(p_body->>'active')::boolean where id=obj;
  if not found then raise sqlstate 'PT400' using message='Premio desconocido.';end if;
 when 'goal','reserve' then
  if p_op='reserve' then
   snap:=pth_points.cash_snapshot(p_actor);
   select * into strict cfg from pth_points.program for update;
  end if;
  select * into pr from pth_points.prizes where id=obj and active and ends>=today for update;
  if not found then raise sqlstate 'PT409' using message='El premio ya no está disponible.';end if;
  if p_op='goal' then
   if pr.stock<=(select count(*) from pth_points.exchanges where prize=obj and state<>'cancelled')
    or pr.cost_cents+(select coalesce(sum(cost_cents),0) from pth_points.exchanges where created_at>=q and state<>'cancelled' and pr.starts<(date_trunc('quarter',today::timestamp)+interval '3 months')::date)>cfg.prize_budget then
     raise sqlstate 'PT409' using message='No queda disponibilidad para esa meta.';end if;
   insert into pth_points.goals values(p_actor,obj) on conflict(owner) do update set prize=excluded.prize;
  else
   if pr.starts>today or pr.price is distinct from (p_body->>'price')::int or pr.price>(snap->>'available')::bigint then
    raise sqlstate 'PT409' using message='Verifica las fechas, el precio y el saldo disponible.';end if;
   if exists(select from pth_points.exchanges where prize=obj and owner=p_actor and state in ('reserved','ready')) or
    (select count(*) from pth_points.exchanges where prize=obj and state<>'cancelled')>=pr.stock then
    raise sqlstate 'PT409' using message='Ya tienes una reserva o se agotó el premio.';end if;
   if pr.cost_cents+(select coalesce(sum(cost_cents),0) from pth_points.exchanges where created_at>=q and state<>'cancelled')>cfg.prize_budget then
    raise sqlstate 'PT409' using message='Sin presupuesto disponible este trimestre.';end if;
   insert into pth_points.exchanges(owner,prize,points,cost_cents) values(p_actor,pr.id,pr.price,pr.cost_cents) returning id into obj;
  end if;
 when 'exchange' then
  select owner into owner_id from pth_points.exchanges where id=obj and (adm or owner=p_actor);
  if not found then raise sqlstate 'PT403' using message='Reserva no disponible.';end if;
  perform pth_points.cash_snapshot(owner_id);
  select * into strict ex from pth_points.exchanges where id=obj for update;
  if not coalesce((ex.state='reserved' and dest='cancelled') or
    (adm and ((ex.state='reserved' and dest='ready') or (ex.state='ready' and dest in ('cancelled','delivered')))),false)
  then raise sqlstate 'PT409' using message='El estado cambió. Actualiza las reservas.';end if;
  if adm and dest='cancelled' and coalesce(msg,'')='' then raise sqlstate 'PT400' using message='Indica el motivo de la cancelación.';end if;
  update pth_points.exchanges set state=dest,updated_at=clock_timestamp(),note=msg where id=obj;
 when 'challenge' then
  if (p_body->>'metric'='product' and not exists(select from public.productos where id=(p_body->>'product_id')::uuid))
   or (p_body->>'metric'='first' and (p_body->>'target')::int<>1)
   or (p_body->>'metric'='conversion' and (p_body->>'target')::int>100)
  then raise sqlstate 'PT400' using message='Revisa el producto o la meta.';end if;
  insert into pth_points.challenges(title,metric,product_id,starts,ends,target,bonus,winners)
   values(btrim(p_body->>'title'),p_body->>'metric',(p_body->>'product_id')::uuid,(p_body->>'starts')::date,(p_body->>'ends')::date,
     (p_body->>'target')::int,(p_body->>'bonus')::int,(p_body->>'winners')::int) returning id into obj;
 when 'pause_challenge' then
  update pth_points.challenges set active=(p_body->>'active')::boolean where id=obj;
  if not found then raise sqlstate 'PT400' using message='Reto desconocido.';end if;
 when 'claim' then
  select * into ch from pth_points.challenges where id=obj and active and ends between today-30 and today-1 for update;
  if not found or (select count(*) from pth_points.challenge_wins where challenge=obj)>=ch.winners
    or pth_points.progress(p_actor,ch)<ch.target then
   raise sqlstate 'PT409' using message='Reto fuera de plazo, sin cupos o meta sin cumplir.';end if;
  insert into pth_points.challenge_wins(challenge,owner) values(obj,p_actor);
  perform pth_points.append_movement(p_actor,null,ch.bonus,'challenge',ch.title,null,'challenge:'||obj||':'||p_actor);
 when 'submit' then
  perform pg_advisory_xact_lock(hashtextextended('reward-creator:'||p_actor,0));
  if cfg.creative_cap=0 or cfg.creative_bonus=0 or
    (select count(*) from pth_points.creations where owner=p_actor and state='pending')>=cfg.creative_cap then
    raise sqlstate 'PT409' using message='Envíos en pausa o límite de revisiones alcanzado.';end if;
  if (p_body->>'medium'<>'idea' and p_body->>'proof'!~'^https://[^[:space:]]+$') or
    (p_body->>'studio_slug' is not null and p_body->>'studio_slug'!~'^[a-z0-9]{7}$') then
   raise sqlstate 'PT400' using message='Revisa el enlace de la publicación.';end if;
  insert into pth_points.creations(owner,title,medium,proof,studio_slug,consent,points)
   values(p_actor,btrim(p_body->>'title'),p_body->>'medium',btrim(p_body->>'proof'),p_body->>'studio_slug',
    coalesce((p_body->>'consent')::boolean,false),cfg.creative_bonus) returning id into obj;
 when 'review','feature','conversion' then
  select * into cr from pth_points.creations where id=obj for update;
  if not found then raise sqlstate 'PT400' using message='No se encontró el contenido.';end if;
  if p_op='review' then
   if cr.state<>'pending' or dest is null or dest not in ('approved','rejected') or (dest='rejected' and coalesce(msg,'')='') then
    raise sqlstate 'PT409' using message='Revisa el estado y explica cualquier rechazo.';end if;
   if dest='approved' then
    perform pg_advisory_xact_lock(hashtextextended('reward-creator:'||cr.owner,0));
    if (select count(*) from pth_points.creations where owner=cr.owner and state='approved' and
      resolved_at>=date_trunc('month',now() at time zone 'America/Havana') at time zone 'America/Havana')>=cfg.creative_cap then
     raise sqlstate 'PT409' using message='Límite mensual de aprobaciones alcanzado.';end if;
    perform pth_points.append_movement(cr.owner,null,cr.points,'creative',cr.title,p_actor,'creative:'||obj);
   end if;
   update pth_points.creations set state=dest,note=msg,resolved_at=now() where id=obj;
  elsif p_op='feature' then
   if cr.state<>'approved' or not cr.consent or cr.medium='idea' then
    raise sqlstate 'PT409' using message='Se requiere una publicación aprobada y autorizada.';end if;
   update pth_points.creations set featured=(p_body->>'active')::boolean where id=obj;
  else
   if cr.state<>'approved' or cr.medium='idea' or cfg.conversion_bonus<=0 or coalesce(msg,'')='' then
    raise sqlstate 'PT409' using message='Verifica la aprobación, el bono y la evidencia de venta.';end if;
   if (select count(*) from pth_points.captures c where c.beneficiary_id=cr.owner and c.order_reference=btrim(p_body->>'reference'))>1 then
    raise sqlstate 'PT409' using message='Referencia repetida. Indica el identificador completo del pedido.';end if;
   select c.id,m.id as movement,sha256(convert_to(coalesce(nullif(c.submission_key,''),c.order_id::text),'UTF8')) as receipt
    into credit from pth_points.captures c join pth_points.earning_state s on s.capture_id=c.id
    join pth_points.movements m on m.capture_id=c.id and m.points>0
    where c.beneficiary_id=cr.owner and (c.order_reference=btrim(p_body->>'reference') or c.order_id::text=btrim(p_body->>'reference'))
     and s.eligible and not s.voided
     and c.request_snapshot->>'sales_channel'='referral_link'
     and not exists(select from pth_points.movements r where r.reversal_of=m.id)
    order by c.original_at desc limit 1 for update of s;
   if not found or (cr.studio_slug is not null and not exists(
    select from pth_studio.visits v join pth_studio.conversions co on co.visit_id=v.id
     where v.owner_id=cr.owner and v.slug=cr.studio_slug and co.submission_hash=credit.receipt)) then
    raise sqlstate 'PT409' using message='No hay una venta válida de ese gestor y publicación.';end if;
   insert into pth_points.conversion_awards values(credit.id,obj,cfg.conversion_bonus,credit.receipt);
   perform pth_points.append_movement(cr.owner,null,cfg.conversion_bonus,'conversion','Venta · '||cr.title,p_actor,'conversion:'||credit.movement);
  end if;
 else raise sqlstate 'PT400' using message='Operación desconocida.';
 end case;
 result:=jsonb_build_object('ok',true,'id',obj);
 insert into pth_points.reward_ops(key,actor,op,payload,result) values(k,p_actor,p_op,p_body,result);
 return result;
exception when unique_violation then raise sqlstate 'PT409' using message='Ya se registró este contenido, venta o premio.';
 when check_violation or not_null_violation or data_exception then raise sqlstate 'PT400' using message='Revisa los valores y las fechas del formulario.';
 when lock_not_available then raise sqlstate 'PT409' using message='Saldo en actualización. Vuelve a intentarlo.';
end;$$;

do $$ declare t text;begin
 foreach t in array array['notices','disputes','program','prizes','goals','exchanges','creations','conversion_awards','challenges','challenge_wins','visits','visit_counts','reward_ops'] loop
  execute format('alter table pth_points.%I enable row level security',t);
  execute format('revoke all on table pth_points.%I from public,anon,authenticated,service_role',t);
  execute format('grant select,insert on table pth_points.%I to service_role',t);
 end loop;
end;$$;
grant usage on sequence pth_points.notices_id_seq to service_role;
grant update(seen_at) on pth_points.notices to service_role;
grant update(state,reply,answered_by,answered_at) on pth_points.disputes to service_role;
grant update on pth_points.program,pth_points.prizes,pth_points.goals,pth_points.exchanges,pth_points.creations,pth_points.challenges,pth_points.visit_counts to service_role;
grant delete on pth_points.visits to service_role;
revoke all on function public.pth_rewards(uuid,text,jsonb),public.pth_reward_visit(text,text),pth_points.sale_bonus(),
 pth_points.quarter_view(uuid,date),pth_points.forecast(),pth_points.activity(uuid,boolean,text,integer,jsonb),pth_points.goal_notice(uuid,bigint),pth_points.notice_event(),
 pth_points.progress(uuid,pth_points.challenges),pth_points.reward_view(uuid,boolean,text,integer) from public,anon,authenticated;
grant execute on function public.pth_rewards(uuid,text,jsonb),public.pth_reward_visit(text,text),pth_points.sale_bonus(),
 pth_points.quarter_view(uuid,date),pth_points.forecast(),pth_points.activity(uuid,boolean,text,integer,jsonb),pth_points.goal_notice(uuid,bigint),pth_points.notice_event(),
 pth_points.progress(uuid,pth_points.challenges),pth_points.reward_view(uuid,boolean,text,integer) to service_role;
commit;
