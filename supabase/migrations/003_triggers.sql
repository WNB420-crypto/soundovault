-- SoundoVault Triggers Migration 003
-- Auto-calculates Craig's 20% cut and processes VNC Radio sync

-- ── Deal: auto-set Craig's 20% cut ───────────────────────────────────────────
create or replace function set_deal_cuts()
returns trigger language plpgsql as $$
begin
  new.craig_cut := new.total_value * 0.20;
  new.artist_cut := new.total_value * 0.80;
  return new;
end;
$$;

create trigger deal_cuts_trigger
  before insert or update of total_value on deals
  for each row execute function set_deal_cuts();

-- ── Invoice: auto-set Craig's 20% cut ────────────────────────────────────────
create or replace function set_invoice_cut()
returns trigger language plpgsql as $$
begin
  new.craig_cut := new.amount * 0.20;
  return new;
end;
$$;

create trigger invoice_cut_trigger
  before insert or update of amount on invoices
  for each row execute function set_invoice_cut();

-- ── rv_artist_sync → artists: auto-create Prospect ───────────────────────────
-- When a row arrives in rv_artist_sync, insert into artists as 'prospect'
-- Uses ON CONFLICT DO NOTHING to handle duplicate VNC Radio signups safely
create or replace function process_rv_sync()
returns trigger language plpgsql as $$
begin
  insert into artists (name, email, apple_music_id, apple_music_url, genres, monthly_listeners, profile_image_url, source, status)
  values (
    new.name,
    new.email,
    new.apple_music_id,
    null,
    new.genres,
    new.monthly_listeners,
    new.profile_image_url,
    'vnc_radio',
    'prospect'
  )
  on conflict (email) do nothing;

  update rv_artist_sync set processed = true where id = new.id;
  return new;
end;
$$;

create trigger rv_sync_trigger
  after insert on rv_artist_sync
  for each row execute function process_rv_sync();

-- ── Helper: get admin user role for JWT ───────────────────────────────────────
-- After creating Craig's admin user in Supabase Auth, run this to set role:
-- update auth.users set raw_app_meta_data = raw_app_meta_data || '{"role":"admin"}'
-- where email = 'craig@soundovault.com';
-- (or whatever email Craig uses)
