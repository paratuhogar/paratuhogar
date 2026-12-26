-- Apply after subgestor-review and seller_profile. Only the gateway can invoke these operations.
begin;
set local lock_timeout='4s';
-- Private pre-release reconciliation snapshot. No passwords, customer details or API grants.
create schema pth_team_backup_2612;
revoke all on schema pth_team_backup_2612 from public,anon,authenticated,service_role;
create table pth_team_backup_2612.members as
 select id,parent_id,estado,activo from public.gestores where parent_id is not null;
create table pth_team_backup_2612.payments as
 select id,estado,pago_subgestor,comision_subgestor from public.pedidos where subgestor_nombre is not null;
revoke all on all tables in schema pth_team_backup_2612 from public,anon,authenticated,service_role;
create table public.pth_team_notes(
 owner_id uuid not null, member_id uuid not null, stage text not null, note text not null,
 goal int not null, steps int not null, updated_at timestamptz default now(), primary key(owner_id,member_id));
create table public.pth_team_receipts(
 id uuid primary key default gen_random_uuid(), owner_id uuid not null, member_id uuid not null,
 created_at timestamptz not null default now(), amount numeric not null, items jsonb not null, details jsonb not null);
create table public.pth_team_reversals(
 receipt uuid primary key references public.pth_team_receipts(id), actor uuid not null,
 reason text not null, created_at timestamptz not null default now());
alter table public.pth_team_reversals enable row level security;
revoke all on public.pth_team_reversals from public,anon,authenticated,service_role;
grant select,insert on public.pth_team_reversals to service_role;
create table public.pth_team_attachments(
 receipt uuid primary key references public.pth_team_receipts(id), jpeg text not null check(length(jpeg)<=110000));
alter table public.pth_team_attachments enable row level security;
revoke all on public.pth_team_attachments from public,anon,authenticated,service_role;
grant select,insert on public.pth_team_attachments to service_role;
create index on public.pth_team_receipts(owner_id,created_at desc);
create table public.pth_team_recovery(
 member_id uuid primary key, owner_id uuid not null, digest text unique not null, expires_at timestamptz not null,
 credential text not null);
create table public.pth_team_visits(owner_id uuid, channel text, day date, hits int not null, primary key(owner_id,channel,day));
alter table public.gestores add column team_source varchar(24);
alter table public.pth_team_notes enable row level security;
alter table public.pth_team_receipts enable row level security;
alter table public.pth_team_recovery enable row level security;
alter table public.pth_team_visits enable row level security;
revoke all on public.pth_team_notes,public.pth_team_receipts,public.pth_team_recovery,public.pth_team_visits from public,anon,authenticated,service_role;
grant select,insert,update on public.pth_team_notes,public.pth_team_visits to service_role;
grant select,insert on public.pth_team_receipts to service_role;
grant select,insert,update,delete on public.pth_team_recovery to service_role;
create index if not exists pth_team_children on public.gestores(parent_id,nombre,id) where parent_id is not null;
create index if not exists pth_team_history on public.pedidos(gestor,subgestor_nombre,fecha desc,id) where subgestor_nombre is not null;

-- Prefer the immutable approval snapshot. Legacy names must resolve to exactly one child.
create view public.pth_team_orders with (security_invoker=true) as
select p.id,p.gestor,p.fecha,p.estado,p.pago_subgestor,p.subgestor_nombre,p.comision_total,p.comision_parent,
 p.comision_subgestor,p.orden_dia,p.total,p.producto,p.cliente,p.municipio,a.id as owner_id,
 coalesce(e.snapshot->>'subgestor_id',legacy.member)::uuid as member_id
from public.pedidos p join (
 select id,nombre,count(*) over(partition by nombre) as same_name
 from public.gestores where parent_id is null
) a on a.nombre=p.gestor
left join public.pth_subgestor_review_events e on e.pedido_id=p.id and e.decision='approve'
left join (select parent_id,nombre,min(id::text) member from public.gestores where parent_id is not null
 group by parent_id,nombre having count(*)=1) legacy on legacy.parent_id=a.id and legacy.nombre=p.subgestor_nombre
where p.subgestor_nombre is not null and (e.parent_id=a.id or (e.id is null and a.same_name=1));
revoke all on public.pth_team_orders from public,anon,authenticated;
grant select on public.pth_team_orders to service_role;

create function public.pth_team(p_owner uuid,op text,b jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
 a public.gestores%rowtype; g public.gestores%rowtype; r public.pth_team_recovery%rowtype;
 m uuid:=(b->>'member')::uuid; result jsonb; items jsonb; amount_due numeric;
 affected int; n int; skip_rows int:=greatest(0,(b->>'offset')::int); since_date timestamptz;
begin
 if op='redeem' then
  if length(b->>'password')<8 or octet_length(b->>'password')>72 or btrim(b->>'password')<>b->>'password' or b->>'password' is null then raise exception 'invalid'; end if;
  delete from public.pth_team_recovery where digest=b->>'digest' and expires_at>now() returning * into r;
  if not found then raise exception 'expired'; end if;
  update public.gestores set password='pth:bcrypt:'||extensions.crypt(b->>'password',extensions.gen_salt('bf',11))
   where id=r.member_id and parent_id=r.owner_id and estado='activo' and activo is not false
    and encode(extensions.digest(password,'sha256'),'hex')=r.credential
    and exists(select 1 from public.gestores where id=r.owner_id and estado='activo' and activo is not false and parent_id is null);
  if not found then raise exception 'invalid'; end if;
  delete from public.pth_secure_sessions where gestor_id=r.member_id;
  return 'true';
 end if;
 select * into strict a from public.gestores where id=p_owner and parent_id is null and estado='activo' and activo is not false and coalesce(rol,'')<>'mensajero';
 if op='visit' then
  insert into public.pth_team_visits values(a.id,b->>'channel',current_date,1)
   on conflict(owner_id,channel,day) do update set hits=public.pth_team_visits.hits+1;
  return 'true';
 end if;
 if m is not null then
  select * into strict g from public.gestores where id=m and parent_id=a.id for share;
 end if;
 if op='recover' and lower(coalesce(g.rol,'gestor')) in ('gestor','subgestor') and g.estado='activo' and g.activo is not false then
  insert into public.pth_team_recovery values(m,a.id,b->>'digest',now()+interval '15 minutes',encode(extensions.digest(g.password,'sha256'),'hex'))
   on conflict(member_id) do update set digest=excluded.digest,owner_id=excluded.owner_id,expires_at=excluded.expires_at,credential=excluded.credential;
  return to_jsonb(g.telefono);
 elsif op='notes' then
  insert into public.pth_team_notes values(a.id,m,b->>'stage',left(b->>'note',800),(b->>'goal')::int,(b->>'steps')::int,now())
   on conflict(owner_id,member_id) do update set stage=excluded.stage,note=excluded.note,goal=excluded.goal,steps=excluded.steps,updated_at=now();
  return 'true';
 elsif op='summary' then
  with totals as (select member_id,count(*) orders,count(*) filter(where estado='Entregado') delivered,
   count(*) filter(where estado not in ('Entregado','Cancelado')) pending,
   min(fecha) filter(where estado='Entregado') first_sale,max(fecha) last_order,
   sum(total) filter(where estado='Entregado') volume,
   sum(coalesce(comision_parent,comision_total-comision_subgestor)) filter(where estado='Entregado') gain,
   sum(comision_subgestor) filter(where estado='Entregado') earned,
   sum(comision_subgestor) filter(where estado='Entregado' and pago_subgestor is distinct from 'Pagado') due
   from public.pth_team_orders where owner_id=a.id group by member_id)
  select jsonb_build_object('totals',coalesce(jsonb_agg(t),'[]'),'due',coalesce(sum(due),0),
    'members',case when b->>'roster'='true' then coalesce((select jsonb_agg(jsonb_build_object(
     'id',v.id,'nombre',v.nombre,'telefono',v.telefono,'estado',v.estado,'parent_id',v.parent_id,'created_at',v.created_at,'team_source',v.team_source)
      order by v.nombre,v.id) from public.gestores v where v.parent_id=a.id),'[]') end,
    'unassigned',coalesce(sum(due) filter(where member_id is null),0),
    'notes',coalesce((select jsonb_agg(to_jsonb(s)-'owner_id') from public.pth_team_notes s where owner_id=a.id and exists(select 1 from public.gestores v where v.id=s.member_id and v.parent_id=a.id)),'[]'),
    'visits',coalesce((select jsonb_object_agg(channel,hits) from (select channel,sum(hits) hits from public.pth_team_visits where owner_id=a.id group by channel) v),'{}'))
    into result from totals t;
  return result;
 elsif op='report' then
  since_date:=now()-make_interval(days=>(b->>'days')::int);
  with dataset as (select member_id,subgestor_nombre,fecha,estado,producto,total,comision_parent,comision_total,comision_subgestor,pago_subgestor,fecha>=since_date as recent from public.pth_team_orders where owner_id=a.id and fecha>=since_date-(now()-since_date)),
  groups as (select recent,member_id,subgestor_nombre,count(*) orders,count(*) filter(where estado='Cancelado') cancelled,
   count(*) filter(where estado='Entregado') delivered,sum(total) filter(where estado='Entregado') volume,
   sum(coalesce(comision_parent,comision_total-comision_subgestor)) filter(where estado='Entregado') gain,
   sum(comision_subgestor) filter(where estado='Entregado') earned,
   sum(comision_subgestor) filter(where estado='Entregado' and pago_subgestor='Pagado') paid
   from dataset group by recent,member_id,subgestor_nombre)
  , ranked as (select *,row_number() over(partition by recent order by delivered desc,member_id,subgestor_nombre) pos from groups),
  compact as (
   select recent,case when recent and pos<=10 then pos end as position,
    max(subgestor_nombre) filter(where recent and pos<=10) subgestor_nombre,
    sum(orders) orders,sum(cancelled) cancelled,sum(delivered) delivered,sum(volume) volume,
    sum(gain) gain,sum(earned) earned,sum(paid) paid from ranked group by 1,2)
  select jsonb_build_object('rows',coalesce(jsonb_agg(compact),'[]'),'products',(select jsonb_agg(top_products) from
   (select producto,count(*) qty from dataset where recent and estado='Entregado' group by producto order by qty desc limit 5) top_products),
   'days',(select jsonb_agg(d) from (select (fecha at time zone 'America/Havana')::date as day,sum(total) volume from dataset where recent and estado='Entregado' group by 1 order by 1) d)) into result from compact;
  return result;
 elsif op in ('history','payroll','due') then
  with filtered as (select t.*,count(*) over() as matches from public.pth_team_orders t where owner_id=a.id
    and (m is null or member_id=m) and (op='history' or estado='Entregado')
    and (op<>'due' or pago_subgestor is distinct from 'Pagado')
    and (coalesce(b->>'filter','')='' or (pago_subgestor is not distinct from 'Pagado')=(b->>'filter'='pagado'))
    and (coalesce(b->>'query','')='' or strpos(lower(concat_ws(' ',orden_dia,cliente,subgestor_nombre,producto,municipio)),lower(b->>'query'))>0)
    order by (pago_subgestor is not distinct from 'Pagado' and op='payroll'),fecha desc,id
    limit case op when 'payroll' then 15 when 'due' then 100 else 10 end offset skip_rows)
  select coalesce(jsonb_agg(to_jsonb(f)||case when op='payroll' then jsonb_build_object('telefono',p.telefono,'ci',p.ci,'direccion',p.direccion,'costo_mensajeria',p.costo_mensajeria) else '{}'::jsonb end
    order by (f.pago_subgestor is not distinct from 'Pagado' and op='payroll'),f.fecha desc,f.id),'[]') into result
    from filtered f join public.pedidos p on p.id=f.id;
  return result;
 elsif op='reverse' then
  if coalesce(length(trim(b->>'reason')),0) not between 4 and 300 then raise exception 'missing reason'; end if;
  select h.items,h.member_id into strict items,m from public.pth_team_receipts h
    where h.id=(b->>'receipt')::uuid and h.owner_id=a.id;
  insert into public.pth_team_reversals(receipt,actor,reason) values((b->>'receipt')::uuid,a.id,b->>'reason');
  update public.pedidos p set pago_subgestor='Pendiente'
   from jsonb_array_elements(items) i join public.pth_team_orders t on t.id=(i->>'id')::uuid
   where p.id=t.id and t.owner_id=a.id and t.member_id=m and p.estado='Entregado'
     and p.pago_subgestor='Pagado' and p.comision_subgestor=(i->>'cut')::numeric;
  get diagnostics affected = row_count;
  if affected<>jsonb_array_length(items) then raise exception 'stale'; end if;
  return 'true';
 elsif op='proof' then
  return (select to_jsonb(jpeg) from public.pth_team_attachments j join public.pth_team_receipts h on h.id=j.receipt
    where h.owner_id=a.id and h.id=(b->>'receipt')::uuid);
 elsif op='receipts' then
  return coalesce((select jsonb_agg(x) from (select h.*,v.reason as reversed from public.pth_team_receipts h left join public.pth_team_reversals v on v.receipt=h.id where h.owner_id=a.id order by h.created_at desc,h.id limit 20 offset skip_rows)x),'[]');
 elsif op='pay' and m is not null then
  n:=jsonb_array_length(b->'ids');
  if n not between 1 and 100 then raise exception 'size'; end if;
  perform 1 from public.pedidos where gestor=a.nombre and id in (select value::uuid from jsonb_array_elements_text(b->'ids')) order by id for update;
  select jsonb_agg(jsonb_build_object('id',id,'ref',orden_dia,'cut',comision_subgestor) order by id),sum(comision_subgestor)
   into items,amount_due from public.pth_team_orders where owner_id=a.id and member_id=m and estado='Entregado'
    and pago_subgestor is distinct from 'Pagado' and comision_subgestor>=0
    and id in (select value::uuid from jsonb_array_elements_text(b->'ids'));
  if jsonb_array_length(items) is distinct from n or amount_due is distinct from (b->>'amount')::numeric then raise exception 'stale'; end if;
  update public.pedidos set pago_subgestor='Pagado' where id in (select (value->>'id')::uuid from jsonb_array_elements(items));
  get diagnostics affected = row_count;
  if affected<>n then raise exception 'stale'; end if;
  insert into public.pth_team_receipts(owner_id,member_id,amount,items,details)
   values(a.id,m,amount_due,items,jsonb_build_object('seller',g.nombre,'owner',a.nombre,'method',b->>'method','reference',b->>'reference','note',b->>'note','date',b->>'date','proof',b?'proof'))
   returning to_jsonb(pth_team_receipts) into result;
  if b?'proof' then insert into public.pth_team_attachments values((result->>'id')::uuid,b->>'proof'); end if;
  return result;
 end if;
 raise exception 'unsupported';
end $$;
revoke all on function public.pth_team(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.pth_team(uuid,text,jsonb) to service_role;
commit;
