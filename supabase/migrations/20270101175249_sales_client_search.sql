begin;
-- Keep the existing function, ownership, permissions and account filters.
do $migration$
declare
  body text := pg_get_functiondef('public.pth_sales_desk(uuid,jsonb)'::regprocedure);
  original constant text := 'strpos(lower(name),q)';
  folded constant text := $filter$strpos(
    translate(normalize(lower(name), NFC), 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunaeiouun'),
    translate(normalize(q, NFC), 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunaeiouun'))$filter$;
begin
  if array_length(string_to_array(body,original),1) is distinct from 2 then
    raise exception 'Unexpected sales desk search definition';
  end if;
  execute replace(body,original,folded);
end
$migration$;
commit;
