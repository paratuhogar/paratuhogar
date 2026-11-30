-- Preserve every legacy account; enforce phone uniqueness for new identities
-- and phone changes, including simultaneous inserts with older snapshots.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
alter table public.gestores
 add column telefono_canonico text generated always as (pth_customers.registration_phone(telefono)) stored,
 add column telefono_verificado_unico boolean not null default false;
alter table public.gestores alter column telefono_verificado_unico set default true;
create index gestores_telefono_canonico_lookup on public.gestores(telefono_canonico);
create unique index gestores_telefono_nuevo_unico on public.gestores(telefono_canonico)
 where telefono_verificado_unico;

create function pth_customers.guard_unique_commercial_phone()
returns trigger language plpgsql volatile security invoker set search_path=pg_catalog,pg_temp as $$
declare phone text; previous_phone text; previous_unique boolean; existing_id boolean:=false;
begin
 phone:=pth_customers.registration_phone(new.telefono);
 if tg_op='UPDATE' then
  previous_phone:=pth_customers.registration_phone(old.telefono);
  previous_unique:=old.telefono_verificado_unico;existing_id:=true;
 else
  -- Preserve same-ID administrative upserts without creating a new identity.
  select telefono_canonico,telefono_verificado_unico into previous_phone,previous_unique
   from public.gestores where id=new.id;
  existing_id:=found;
 end if;
 if existing_id and phone is not distinct from previous_phone then
  new.telefono_verificado_unico:=previous_unique;
  return new;
 end if;
 if phone is null or length(phone) not between 8 and 15
 then raise sqlstate 'PVP02' using message='Escribe un número de teléfono válido para la cuenta.';end if;
 -- Clients cannot opt out of the unique index or demote an existing new row.
 new.telefono_verificado_unico:=true;
 perform pg_advisory_xact_lock(hashtextextended('customer-binding:'||phone,0));
 if exists(select 1 from public.gestores where telefono_canonico=phone and id is distinct from new.id)
 then raise sqlstate 'PVP01' using message='Este teléfono ya tiene una cuenta. Usa ENTRAR o contacta con administración.';end if;
 return new;
end;$$;
revoke all on function pth_customers.guard_unique_commercial_phone() from public,anon,authenticated;
grant execute on function pth_customers.guard_unique_commercial_phone() to service_role;
create trigger pth_unique_commercial_phone before insert or update of telefono,telefono_verificado_unico
 on public.gestores for each row execute function pth_customers.guard_unique_commercial_phone();
notify pgrst, 'reload schema';
commit;
