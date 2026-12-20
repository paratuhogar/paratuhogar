-- Keep the tables backend-only, even if someone adds a permissive policy later.
create policy no_client_access on pth_seller_push.devices as restrictive for all to anon,authenticated using (false) with check (false);
create policy no_client_access on pth_seller_push.jobs as restrictive for all to anon,authenticated using (false) with check (false);
create policy no_client_access on pth_seller_push.seen as restrictive for all to anon,authenticated using (false) with check (false);

-- Separate from the administrative dispatch. Skip network calls on idle ticks.
do $$ begin
 if not exists(select from vault.secrets where name='pth_push_dispatch_secret') then
  raise exception 'Push dispatch credential is missing';
 end if;
end $$;
select cron.schedule('pth-seller-push-dispatch','* * * * *',$job$
 set local statement_timeout='15s';
 select pth_seller_push.collect();
 select net.http_post(
   url:='https://ljqwaovevfatkiigirhf.supabase.co/functions/v1/seller-push',
   headers:=jsonb_build_object('Content-Type','application/json','x-pth-push-secret',
     (select decrypted_secret from vault.decrypted_secrets where name='pth_push_dispatch_secret')),
   body:='{"op":"dispatch"}'::jsonb,timeout_milliseconds:=80000)
 where exists(select from pth_seller_push.jobs j join pth_seller_push.live d on d.id=j.device
   where j.state='pending' and j.ready_at<=now() and j.attempts<6 and j.expires_at>now() and d.awake);
$job$);
