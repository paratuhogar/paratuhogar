-- Allow estimates before launch. Only expose saved rates to the existing
-- authorized accounts. Do not touch draft rules, order gates or payments.
do $migration$
declare
  original text := pg_get_functiondef('public.pth_services(uuid,text,jsonb)'::regprocedure);
  previous text := $source$'rates',case when cfg.published_rules='{}' then '{}'::jsonb else cfg.rates end$source$;
begin
  if strpos(original,previous)=0 then
    raise exception 'Unexpected definition of the service portal';
  end if;
  execute replace(original,previous,$source$'rates',cfg.rates$source$);
end
$migration$;
