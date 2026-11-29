-- SoundoVault RLS Migration 002
-- Row Level Security policies for all tables

-- ── Enable RLS on all tables ───────────────────────────────────────────────────
alter table artists enable row level security;
alter table deals enable row level security;
alter table invoices enable row level security;
alter table messages enable row level security;
alter table rv_artist_sync enable row level security;

-- ── Artists policies ───────────────────────────────────────────────────────────

-- Admin can read and write all artists
create policy "admin_all_artists" on artists
  for all
  using (auth.jwt() ->> 'role' = 'admin')
  with check (auth.jwt() ->> 'role' = 'admin');

-- Artists can read their own row (only if signed — status gate)
create policy "artist_read_own" on artists
  for select
  using (
    auth.uid() = auth_id
    and status = 'signed'
  );

-- Allow service role (Edge Functions) full access
create policy "service_all_artists" on artists
  for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

-- ── Deals policies ─────────────────────────────────────────────────────────────

-- Admin can read and write all deals
create policy "admin_all_deals" on deals
  for all
  using (auth.jwt() ->> 'role' = 'admin')
  with check (auth.jwt() ->> 'role' = 'admin');

-- Artists can read their own deals (only if signed)
create policy "artist_read_own_deals" on deals
  for select
  using (
    exists (
      select 1 from artists a
      where a.id = deals.artist_id
      and a.auth_id = auth.uid()
      and a.status = 'signed'
    )
  );

-- Service role full access
create policy "service_all_deals" on deals
  for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

-- ── Invoices policies ──────────────────────────────────────────────────────────

create policy "admin_all_invoices" on invoices
  for all
  using (auth.jwt() ->> 'role' = 'admin')
  with check (auth.jwt() ->> 'role' = 'admin');

create policy "artist_read_own_invoices" on invoices
  for select
  using (
    exists (
      select 1 from artists a
      where a.id = invoices.artist_id
      and a.auth_id = auth.uid()
      and a.status = 'signed'
    )
  );

create policy "service_all_invoices" on invoices
  for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

-- ── Messages policies ──────────────────────────────────────────────────────────

create policy "admin_all_messages" on messages
  for all
  using (auth.jwt() ->> 'role' = 'admin')
  with check (auth.jwt() ->> 'role' = 'admin');

-- Artists can read and insert their own messages (only if signed)
create policy "artist_read_own_messages" on messages
  for select
  using (
    exists (
      select 1 from artists a
      where a.id = messages.artist_id
      and a.auth_id = auth.uid()
      and a.status = 'signed'
    )
  );

create policy "artist_insert_own_messages" on messages
  for insert
  with check (
    sender = 'artist'
    and exists (
      select 1 from artists a
      where a.id = messages.artist_id
      and a.auth_id = auth.uid()
      and a.status = 'signed'
    )
  );

create policy "service_all_messages" on messages
  for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

-- ── rv_artist_sync policies ────────────────────────────────────────────────────

-- Only service role and admin can touch the sync queue
create policy "service_all_sync" on rv_artist_sync
  for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

create policy "admin_read_sync" on rv_artist_sync
  for select
  using (auth.jwt() ->> 'role' = 'admin');
