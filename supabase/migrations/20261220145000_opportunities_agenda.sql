-- The existing card writer and sales metrics stay authoritative. Only ids and
-- per-account changes are indexed here. Repeated updates coalesce into one row.
begin;
create schema if not exists private;
create table private.op_agenda_changes (
 owner_id uuid not null references public.gestores(id) on delete cascade,
 card_id uuid not null, seq bigint generated always as identity,
 primary key(owner_id,card_id)
);
alter table private.op_agenda_changes enable row level security;
revoke all on private.op_agenda_changes from public,anon,authenticated;
create unique index op_agenda_cursor on private.op_agenda_changes(owner_id,seq);

create function private.index_agenda_card() returns trigger
language plpgsql security definer set search_path='' as $$
declare
 account uuid:=case when tg_op='DELETE' then old.owner_id else new.owner_id end;
 card uuid:=case when tg_op='DELETE' then old.id else new.id end;
begin
 if tg_op='UPDATE' and new.owner_id<>old.owner_id then
  raise exception 'cannot transfer opportunity';
 end if;
 -- Serialize publication for this owner so a cursor can never skip a late commit.
 perform pg_advisory_xact_lock(hashtext(account::text));
 if exists(select from public.gestores where id=account) then
  insert into private.op_agenda_changes(owner_id,card_id) values(account,card)
  on conflict(owner_id,card_id) do update set seq=default;
 end if;
 return null;
end$$;
revoke all on function private.index_agenda_card() from public,anon,authenticated;
create trigger pth_index_agenda after insert or update or delete on public.pth_op_cards
 for each row execute function private.index_agenda_card();
insert into private.op_agenda_changes(owner_id,card_id) select owner_id,id from public.pth_op_cards;

-- Keep the daily assistant and agenda on one, dismissible reminder per quote.
create function private.queue_quote_followup() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 insert into private.shop_follow(offer,due)
 values(new.id,(new.created at time zone 'America/Havana')::date+1)
 on conflict(offer) do nothing;
 return new;
end$$;
revoke all on function private.queue_quote_followup() from public,anon,authenticated;
create trigger pth_auto_quote after insert on private.shop_sets for each row
 when(new.kind='quote') execute function private.queue_quote_followup();

create function public.pth_op_delta(p_id uuid,p_token text,p_cursor bigint default 0,p_more boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 base jsonb; page jsonb; quotes jsonb;
begin
 if p_id is null or p_cursor is null or p_cursor<0 then raise exception 'invalid cursor'; end if;
 -- Take the same lock order as the batch writer before post-sale updates.
 if not p_more then
  perform public.pth_opportunities(p_id,p_token,null,'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid,false);
  perform pg_advisory_xact_lock(hashtext(p_id::text));
 end if;
 -- Reuse the same expiring account/session and automatic post-sale scheduling.
 -- Subsequent pages validate the session without refreshing metrics.
 base:=public.pth_opportunities(p_id,p_token,null,
  case when p_more then 'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid else null end,false);
 if not p_more then
  select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'title',s.title,'due',f.due,
          'product',s.items->0->>'id','count',jsonb_array_length(s.items)) order by f.due,s.id),'[]')
    into quotes from private.shop_follow f join private.shop_sets s on s.id=f.offer
    where s.owner=p_id and s.kind='quote';
 end if;
 select jsonb_build_object(
   'cursor',coalesce(max(d.seq),p_cursor)::text,
   'more',count(*)=200,
   'rows',coalesce(jsonb_agg(c.payload||jsonb_build_object('rev',c.rev) order by d.seq)
       filter(where c.id is not null),'[]'),
   'removed',coalesce(jsonb_agg(d.card_id) filter(where c.id is null),'[]'))
 into page from (
    select card_id,seq from private.op_agenda_changes
    where owner_id=p_id and seq>p_cursor order by seq limit 200
 ) d left join public.pth_op_cards c on c.owner_id=p_id and c.id=d.card_id;
 return page||jsonb_build_object('summary',base->'summary','quotes',quotes);
end$$;
revoke all on function public.pth_op_delta(uuid,text,bigint,boolean) from public;
grant execute on function public.pth_op_delta(uuid,text,bigint,boolean) to anon,authenticated;
commit;
