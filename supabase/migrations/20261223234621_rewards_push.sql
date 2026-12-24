-- Only opted-in devices. The existing dispatcher owns retries, quiet hours,
-- session validation and the device lock screen. No personal data in jobs.
begin;
set local lock_timeout='4s';
alter table pth_seller_push.devices drop constraint devices_topics_check,
 add constraint devices_topics_check check(cardinality(topics)>0 and topics <@ array[
 'referral','delivered','commission','available','paid','new','back','empty','drop','raise','interest','points']);
create function pth_points.queue_push() returns trigger language plpgsql security invoker set search_path=pg_catalog as $$
begin
 -- One generic prompt for simultaneous updates, for example a sale and its goal.
 insert into pth_seller_push.jobs(device,items,expires_at)
 select d.id,'[{"kind":"points"}]'::jsonb,clock_timestamp()+interval '24 hours'
 from pth_seller_push.devices d where d.owner_id=new.owner and 'points'=any(d.topics) and d.since<new.created_at
 and not exists(select 1 from pth_seller_push.jobs j where j.device=d.id and j.items @> '[{"kind":"points"}]'::jsonb
  and j.state='pending' and j.expires_at>clock_timestamp() and j.attempts=0);
 return new;
exception when foreign_key_violation then return new; -- subscription just removed
end;$$;
revoke all on function pth_points.queue_push() from public,anon,authenticated;
grant execute on function pth_points.queue_push() to service_role;
create trigger push_reward after insert on pth_points.notices for each row execute function pth_points.queue_push();
commit;
