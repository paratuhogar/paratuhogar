-- Apply once after seguimientos-clientes.sql, coordinated with the new client.
begin;
create table public.pth_op_archive_20261214 as table public.seguimientos_clientes;
alter table public.pth_op_archive_20261214 enable row level security;
revoke all on public.pth_op_archive_20261214 from public,anon,authenticated;
create table if not exists public.pth_op_cards(
 id uuid primary key, owner_id uuid not null references public.gestores(id),
 payload jsonb not null, rev bigint not null default 1
);
create index if not exists op_owner on public.pth_op_cards(owner_id,id);
create table if not exists public.pth_op_events(
 owner_id uuid not null, card uuid, phone text, kind text not null, at_time timestamptz not null default now()
);
create index if not exists op_event_date on public.pth_op_events(owner_id,at_time);
alter table public.pth_op_cards enable row level security;
alter table public.pth_op_events enable row level security;
revoke all on public.pth_op_cards,public.pth_op_events,public.seguimientos_clientes from public,anon,authenticated;
-- Preserve original rows for audit. Do not guess ownership for shared names.
insert into public.pth_op_cards(id,owner_id,payload)
select s.id,g.id,to_jsonb(s) from public.seguimientos_clientes s
join public.gestores g on g.nombre=s.gestor
where not exists(select 1 from public.gestores h where h.nombre=g.nombre and h.id<>g.id)
on conflict do nothing;

create or replace function public.pth_op_phone(t text) returns text language sql immutable
set search_path='' as $$
select case when length(n)=8 then '53'||n else n end from (select regexp_replace(t,'[^0-9]','','g') n) f
$$;

create or replace view public.pth_op_metrics with (security_invoker=true) as
with orders as (
 select g.id owner_id,p.id,p.fecha,p.comision_total amount,public.pth_op_phone(p.telefono) phone
 from public.pedidos p join public.gestores g on g.nombre=p.gestor
 where p.estado='Entregado' and coalesce(p.subgestor_nombre,'')=''
 and not exists(select 1 from public.gestores h where h.nombre=g.nombre and h.id<>g.id)
 union all
 select g.id,p.id,p.fecha,p.comision_subgestor,public.pth_op_phone(p.telefono)
 from public.pedidos p join public.gestores g on g.nombre=p.subgestor_nombre
 where p.estado='Entregado' and not exists(select 1 from public.gestores h where h.nombre=g.nombre and h.id<>g.id)
), linked as (
 select distinct o.* from orders o join public.pth_op_cards c
 on c.owner_id=o.owner_id and c.payload->>'sale'=o.id::text and o.phone=public.pth_op_phone(c.payload->>'telefono')
 where o.fecha>=now()-interval '30 days' and exists(
 select 1 from public.pth_op_events e where e.owner_id=c.owner_id and e.card=c.id and e.phone=o.phone
 and e.kind in ('enviado','interesado','cita','pago','satisfecho') and e.at_time between o.fecha-interval '14 days' and o.fecha)
), totals as (
 select l.owner_id,count(*) sales,sum(amount) commission,
 count(*) filter(where exists(select 1 from orders b where b.owner_id=l.owner_id and b.phone=l.phone and b.fecha<l.fecha)) repeat
 from linked l group by 1
), activity as (
 select owner_id,max(at_time) last_activity,count(*) filter(where kind='open') opens,
 count(distinct phone) contacts,
 count(distinct phone) filter(where at_time>=now()-interval '7 days') week_now,
 count(distinct phone) filter(where at_time>=now()-interval '14 days' and at_time<now()-interval '7 days') week_prev,
 count(distinct phone) filter(where kind in ('interesado','pago','satisfecho','cita','no','excluir')) responses from public.pth_op_events where at_time>=now()-interval '30 days' group by 1
), due as (
 select owner_id,count(*) pending from public.pth_op_cards where payload->>'estado' in ('nuevo','interesado','esperando_pago')
 and (payload->>'proximo_contacto')::timestamptz<=now() group by 1
)
select g.id,g.nombre,g.jefe_id,coalesce(a.opens,0) opens,coalesce(a.contacts,0) contacts,a.last_activity,
coalesce(a.week_now,0) week_now,coalesce(a.week_prev,0) week_prev,coalesce(a.responses,0) responses,
coalesce(d.pending,0) pending,coalesce(t.sales,0) sales,coalesce(t.commission,0) commission,
coalesce(t.repeat,0) repeat,coalesce(t.repeat,0)*10+case when t.sales>0 then 20 else 0 end points
from public.gestores g left join totals t on t.owner_id=g.id left join activity a on a.owner_id=g.id
left join due d on d.owner_id=g.id where g.estado='activo';
revoke all on public.pth_op_metrics from public,anon,authenticated;

create or replace function public.pth_opportunities(p_id uuid,p_token text,p_rows jsonb default null,p_after uuid default null,p_open boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 agent text; x jsonb; oldrow jsonb; newrev bigint; k text; result jsonb:='[]'; stats jsonb;
begin
 select nombre into agent from public.gestores g join public.pth_secure_sessions s on s.gestor_id=g.id
 where g.id=p_id and s.expires_at>now() and g.estado='activo' and g.activo is not false
 and s.token_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex')
 and s.credential_hash=encode(sha256(convert_to(g.password,'UTF8')),'hex');
 if agent is null then raise exception 'invalid session'; end if;
 if p_open then
  insert into public.pth_op_events(owner_id,kind) values(p_id,'open');
  return '{}';
 end if;
 if p_rows is not null then
  if jsonb_array_length(p_rows)>50 then raise exception 'batch too large'; end if;
  perform pg_advisory_xact_lock(hashtext(p_id::text));
  for x in select value from jsonb_array_elements(p_rows) loop
   if x ? 'history' and jsonb_typeof(x->'history')<>'array' then raise exception 'invalid history'; end if;
   if coalesce(x->>'estado','') not in ('nuevo','interesado','esperando_pago','vendido','no_interesado','cerrado')
   or nullif(public.pth_op_phone(x->>'telefono'),'') is null or (x->>'proximo_contacto')::timestamptz is null
   then raise exception 'invalid card'; end if;
   x:=(x-'rev'-'_pending')||jsonb_build_object('gestor',agent,'rev',coalesce((x->>'rev')::bigint,0));
   select payload,rev into oldrow,newrev from public.pth_op_cards where id=(x->>'id')::uuid and owner_id=p_id for update;
   if oldrow is not null and oldrow->>'sale' is not null and (oldrow->>'sale' is distinct from x->>'sale' or oldrow->>'telefono' is distinct from x->>'telefono') then raise exception 'linked sale'; end if;
   if oldrow is distinct from (x-'rev') then
    if coalesce(newrev,0)<>(x->>'rev')::bigint then raise exception 'revision conflict'; end if;
    if coalesce((oldrow->>'optout')::boolean,false) and oldrow is distinct from (x-'rev') then raise exception 'optout'; end if;
    if x->>'estado' in ('nuevo','interesado','esperando_pago') and exists(
      select 1 from public.pth_op_cards c where owner_id=p_id and c.id<>(x->>'id')::uuid
      and public.pth_op_phone(c.payload->>'telefono')=public.pth_op_phone(x->>'telefono')
      and (c.payload->>'optout'='true' or (oldrow is null and c.payload->>'estado' in ('nuevo','interesado','esperando_pago')))
    ) then raise exception 'phone conflict'; end if;
    if oldrow is null then
     insert into public.pth_op_cards values((x->>'id')::uuid,p_id,x-'rev',1) returning rev into newrev;
    else
     update public.pth_op_cards set payload=x-'rev',rev=rev+1 where owner_id=p_id and id=(x->>'id')::uuid returning rev into newrev;
    end if;
    for k in select h->>'key' from jsonb_array_elements(x->'history') with ordinality a(h,n)
     where n>coalesce(jsonb_array_length(oldrow->'history'),0) loop
     if k in ('enviado','interesado','cita','pago','satisfecho','silencio','vendido','no','excluir') then
      insert into public.pth_op_events(owner_id,card,phone,kind) values(p_id,(x->>'id')::uuid,public.pth_op_phone(x->>'telefono'),k);
     end if;
    end loop;
   end if;
   result:=result||jsonb_build_object('id',x->>'id','rev',newrev,'updated_at',x->>'updated_at');
  end loop;
  return jsonb_build_object('saved',result);
 end if;
 if p_after is null then
  -- Schedule once after delivery. Preserve explicit promises and user edits.
  update public.pth_op_cards c set rev=rev+1,
   payload=c.payload||jsonb_build_object('stage','posventa','delivery',p.id,
    'proximo_contacto',p.fecha_entrega+interval '2 days','nota_corta','Posventa: comprobar satisfacción tras la entrega.')
   from public.pedidos p where c.owner_id=p_id and coalesce(nullif(p.subgestor_nombre,''),p.gestor)=agent and p.estado='Entregado'
   and p.fecha_entrega is not null and p.fecha_entrega>=now()-interval '30 days'
   and p.id::text=split_part(c.payload->>'pedido_id',',',1)
   and c.payload->>'delivery' is null and c.payload->>'ultimo_contacto' is null
   and c.payload->>'estado' in ('nuevo','interesado') and coalesce(c.payload->>'stage','posventa')='posventa'
   and (c.payload->>'nota_corta' like 'Posventa:%' or c.payload->>'nota_corta' like 'Cliente protegido importado%')
   and not exists(select 1 from public.gestores h where h.nombre=agent and h.id<>p_id);
  select to_jsonb(m)||jsonb_build_object('unique_name',not exists(select 1 from public.gestores h where h.nombre=agent and h.id<>p_id)) into stats from public.pth_op_metrics m where m.id=p_id;
 end if;
 select jsonb_agg(z.item order by z.id) into result from (
 select id,payload||jsonb_build_object('rev',rev) item from public.pth_op_cards
 where owner_id=p_id and (p_after is null or id>p_after) order by id limit 200) z;
 return jsonb_build_object('summary',stats,'rows',coalesce(result,'[]'));
end $$;
create or replace function public.pth_op_admin(p_admin_id uuid,p_token text)
returns setof public.pth_op_metrics language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.gestores g join public.pth_secure_sessions s on s.gestor_id=g.id
 where g.id=p_admin_id and s.expires_at>now() and g.estado='activo' and g.activo is not false
 and s.token_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex')
 and s.credential_hash=encode(sha256(convert_to(g.password,'UTF8')),'hex') and public.es_admin_boveda(g.id,g.password) is true) then raise exception 'unauthorized'; end if;
 return query select * from public.pth_op_metrics order by pending desc;
end $$;
revoke all on function public.pth_op_admin(uuid,text),public.pth_opportunities(uuid,text,jsonb,uuid,boolean) from public;
grant execute on function public.pth_op_admin(uuid,text),public.pth_opportunities(uuid,text,jsonb,uuid,boolean) to anon,authenticated;
commit;
