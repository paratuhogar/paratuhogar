-- No direct Data API access, even if a broader grant is introduced later.
create policy investment_panel_block_direct_clients on public.pth_investment_revisions
as restrictive for all to anon, authenticated using (false) with check (false);
