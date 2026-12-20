-- One invitation per account. A dismissal is not a feedback submission.
begin;
create schema pth_sales_ideas;
revoke all on schema pth_sales_ideas from public,anon,authenticated;
grant usage on schema pth_sales_ideas to anon,authenticated;
create table pth_sales_ideas.shown (
  owner_id uuid primary key references public.gestores(id) on delete cascade,
  ticket uuid not null,
  report_id uuid not null unique default gen_random_uuid(),
  shown_at timestamptz not null default now()
);
alter table pth_sales_ideas.shown enable row level security;
revoke all on pth_sales_ideas.shown from public,anon,authenticated;

-- Use the same expiring, credential-bound seller session as the private agenda.
-- Only a seller with the winning ticket may post one reply to the existing inbox.
create function pth_sales_ideas.respond(p_id uuid,p_token text,p_ticket uuid,p_text text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  team uuid;
  report uuid;
  idea text;
begin
  select coalesce(g.parent_id,g.id) into team
    from public.gestores g join public.pth_secure_sessions s on s.gestor_id=g.id
   where g.id=p_id and lower(g.rol) in ('gestor','subgestor')
     and g.estado='activo' and g.activo is not false and s.expires_at>now()
     and s.token_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex')
     and s.credential_hash=encode(sha256(convert_to(g.password,'UTF8')),'hex');
  if team is null or p_ticket is null then raise exception 'invalid session'; end if;

  if p_text is null then
    insert into pth_sales_ideas.shown(owner_id,ticket) values (p_id,p_ticket)
      on conflict(owner_id) do nothing;
    return jsonb_build_object('show',exists(
      select from pth_sales_ideas.shown a
      where a.owner_id=p_id and a.ticket=p_ticket
        and not exists(select from public.pth_feedback f where f.id=a.report_id)
    ));
  end if;
  idea:=regexp_replace(p_text,'^[[:space:]]+|[[:space:]]+$','','g');
  if length(idea) not between 1 and 2000 then raise exception 'invalid idea'; end if;
  select report_id into report from pth_sales_ideas.shown
    where owner_id=p_id and ticket=p_ticket for update;
  if report is null then raise exception 'invalid invitation'; end if;

  -- A retry after a lost response returns the first receipt, never a second report.
  insert into public.pth_feedback(id,author_id,team_id,kind,title,need,workflow,benefit,page)
    values(report,p_id,team,'mejora','Idea para vender más',idea,
           'Pregunta breve del catálogo','Vender más','/')
    on conflict(id) do nothing;
  return jsonb_build_object('saved',exists(select from public.pth_feedback
    where id=report and author_id=p_id and need=idea));
end $$;
revoke all on function pth_sales_ideas.respond(uuid,text,uuid,text) from public,anon,authenticated;
grant execute on function pth_sales_ideas.respond(uuid,text,uuid,text) to anon,authenticated;

create function public.pth_seller_idea(p_id uuid,p_token text,p_ticket uuid,p_text text default null)
returns jsonb language sql security invoker set search_path='' as $$
  select pth_sales_ideas.respond(p_id,p_token,p_ticket,p_text);
$$;
revoke all on function public.pth_seller_idea(uuid,text,uuid,text) from public,anon,authenticated;
grant execute on function public.pth_seller_idea(uuid,text,uuid,text) to anon,authenticated;
commit;
