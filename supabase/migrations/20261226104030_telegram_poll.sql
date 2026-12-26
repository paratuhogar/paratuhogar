-- One immutable answer per seller, independent of the registration questionnaire.
create schema pth_telegram_poll;
revoke all on schema pth_telegram_poll from public, anon, authenticated;
grant usage on schema pth_telegram_poll to anon, authenticated;
create table pth_telegram_poll.answers (
  gestor_id uuid primary key references public.gestores(id) on delete cascade,
  answer text not null check (answer in ('ventas','personal','instalaria','sin_interes')),
  answered_at timestamptz not null default now()
);
alter table pth_telegram_poll.answers enable row level security;
revoke all on pth_telegram_poll.answers from public, anon, authenticated;

-- A null answer only checks completion. Never return another seller's data or choice.
create function pth_telegram_poll.respond(p_id uuid, p_token text, p_answer text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.pth_secure_sessions s
    join public.gestores g on s.gestor_id=g.id
    where g.id=p_id and lower(g.rol) in ('gestor','subgestor')
      and g.estado='activo' and g.activo is not false
      and s.expires_at>now()
      and s.token_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex')
      and s.credential_hash=encode(sha256(convert_to(g.password,'UTF8')),'hex')
      and (g.parent_id is null or exists (
        select 1 from public.gestores parent where parent.id=g.parent_id
          and parent.parent_id is null and parent.estado='activo' and parent.activo is not false
      ))
  ) then raise exception 'invalid session' using errcode='42501'; end if;

  if p_answer is null then
    return exists(select 1 from pth_telegram_poll.answers where gestor_id=p_id);
  end if;
  insert into pth_telegram_poll.answers(gestor_id,answer) values (p_id,p_answer)
    on conflict(gestor_id) do nothing;
  return true;
end $$;
revoke all on function pth_telegram_poll.respond(uuid,text,text) from public, anon, authenticated;
grant execute on function pth_telegram_poll.respond(uuid,text,text) to anon, authenticated;

create function public.pth_telegram_poll(p_id uuid, p_token text, p_answer text)
returns boolean language sql security invoker set search_path = '' as $$
  select pth_telegram_poll.respond(p_id,p_token,p_answer);
$$;
revoke all on function public.pth_telegram_poll(uuid,text,text) from public, anon, authenticated;
grant execute on function public.pth_telegram_poll(uuid,text,text) to anon, authenticated;
