-- Public contact details are fetched individually, never with lists of accounts.
begin;
create table public.pth_seller_profiles (
    gestor_id uuid primary key references public.gestores(id) on delete cascade,
    greeting text not null default '' check (char_length(greeting) <= 110),
    hours text not null default '' check (char_length(hours) <= 60),
    away boolean not null default false,
    photo text check (char_length(photo) <= 90000 and photo like '/9j/%')
);
alter table public.pth_seller_profiles enable row level security;
revoke all on public.pth_seller_profiles from public, anon, authenticated;
grant select,insert,update on public.pth_seller_profiles to service_role;

create function public.pth_save_seller_profile(p_id uuid,p_name text,p_greeting text,p_hours text,p_away boolean,p_photo text)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
    update public.gestores set nombre_publico=p_name where id=p_id and estado='activo' and activo is not false;
    if not found then return false; end if;
    insert into public.pth_seller_profiles(gestor_id,greeting,hours,away,photo)
    values(p_id,p_greeting,p_hours,p_away,p_photo)
    on conflict(gestor_id) do update set greeting=excluded.greeting,hours=excluded.hours,
        away=excluded.away,photo=excluded.photo;
    return true;
end $$;

-- Only the gateway can invoke these helpers. Existing credentials continue to
-- work until changed. A stored verifier is never accepted as a supplied secret.
create function public.pth_profile_password_matches(stored text,supplied text)
returns boolean language sql strict security invoker set search_path='' as $$
    select case
        when starts_with(stored,'pth:bcrypt:') then
            case when octet_length(supplied)<=72 and stored ~ '^pth:bcrypt:\$2a\$11\$[./A-Za-z0-9]{53}$'
                 then extensions.crypt(supplied,substr(stored,12))=substr(stored,12)
                 else false end
        else stored=supplied end
$$;

-- Preserve the gateway's name/phone disambiguation. Narrow the candidates
-- before doing any expensive password checks. The gateway rechecks identity.
create function public.pth_profile_login(p_identity text,p_phone text,p_password text)
returns setof public.gestores language sql stable security invoker set search_path='' as $$
    with candidates as materialized (
        select g.* from public.gestores g
        where g.id::text=p_identity
           or (length(p_phone)=8 and regexp_replace(regexp_replace(g.telefono,'[^0-9]','','g'),'^53(?=[0-9]{8}$)','')=p_phone)
           or lower(btrim(regexp_replace(pg_catalog.normalize(g.email,'NFD'),U&'[\0300-\036f]','','g')))=p_identity
           or starts_with(lower(btrim(regexp_replace(pg_catalog.normalize(g.nombre,'NFD'),U&'[\0300-\036f]','','g')))||' ',p_identity||' ')
    )
    select c.* from candidates c where public.pth_profile_password_matches(c.password,p_password)
    limit 1000
$$;

create function public.pth_change_seller_password(p_id uuid,p_session_hash text,p_current text,p_new text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare previous_password text; verifier text;
begin
    if p_current is null or p_new is null or p_current=p_new or char_length(p_new)<8
       or octet_length(p_new)>72 or p_new<>btrim(p_new) then return false; end if;
    select password into previous_password from public.gestores
        where id=p_id and estado='activo' and activo is not false for update;
    if not found or public.pth_profile_password_matches(previous_password,p_current) is not true then return false; end if;
    perform 1 from public.pth_secure_sessions
        where token_hash=p_session_hash and gestor_id=p_id and expires_at>now()
          and credential_hash=encode(extensions.digest(previous_password,'sha256'),'hex') for update;
    if not found then return false; end if;
    verifier:='pth:bcrypt:'||extensions.crypt(p_new,extensions.gen_salt('bf',11));
    update public.gestores set password=verifier where id=p_id;
    delete from public.pth_secure_sessions where gestor_id=p_id and token_hash<>p_session_hash;
    update public.pth_secure_sessions set credential_hash=encode(extensions.digest(verifier,'sha256'),'hex')
      where token_hash=p_session_hash and gestor_id=p_id;
    return true;
end $$;

revoke all on function public.pth_save_seller_profile(uuid,text,text,text,boolean,text),
 public.pth_profile_password_matches(text,text),public.pth_profile_login(text,text,text),
 public.pth_change_seller_password(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.pth_save_seller_profile(uuid,text,text,text,boolean,text),
 public.pth_profile_password_matches(text,text),public.pth_profile_login(text,text,text),
 public.pth_change_seller_password(uuid,text,text,text) to service_role;
commit;
