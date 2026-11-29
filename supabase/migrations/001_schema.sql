-- SoundoVault Schema Migration 001
-- Creates all core tables for the SoundoVault platform

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- ── Enum Types ─────────────────────────────────────────────────────────────────
create type artist_status as enum ('prospect','pending_signature','signed','inactive');
create type deal_status as enum ('active','pending','completed','cancelled');
create type invoice_status as enum ('draft','sent','paid');
create type message_sender as enum ('admin','artist');
create type artist_source as enum ('vnc_radio','manual');

-- ── Artists ────────────────────────────────────────────────────────────────────
create table artists (
  id uuid primary key default uuid_generate_v4(),
  auth_id uuid references auth.users on delete set null,
  name text not null,
  email text unique not null,
  apple_music_id text,
  apple_music_url text,
  genres text[],
  monthly_listeners integer,
  profile_image_url text,
  status artist_status not null default 'prospect',
  signed_at timestamptz,
  contract_id text,
  contract_signed_url text,
  contract_effective_date date,
  source artist_source not null default 'vnc_radio',
  created_at timestamptz default now()
);

-- ── Deals ──────────────────────────────────────────────────────────────────────
create table deals (
  id uuid primary key default uuid_generate_v4(),
  artist_id uuid not null references artists(id) on delete cascade,
  title text not null,
  total_value numeric(12,2) not null,
  craig_cut numeric(12,2),
  artist_cut numeric(12,2),
  status deal_status not null default 'pending',
  deal_date date,
  notes text,
  created_at timestamptz default now()
);

-- ── Invoices ───────────────────────────────────────────────────────────────────
create table invoices (
  id uuid primary key default uuid_generate_v4(),
  artist_id uuid not null references artists(id) on delete cascade,
  deal_id uuid references deals(id),
  amount numeric(12,2) not null,
  craig_cut numeric(12,2),
  status invoice_status not null default 'draft',
  due_date date,
  created_at timestamptz default now()
);

-- ── Messages ───────────────────────────────────────────────────────────────────
create table messages (
  id uuid primary key default uuid_generate_v4(),
  artist_id uuid not null references artists(id) on delete cascade,
  sender message_sender not null,
  body text not null,
  created_at timestamptz default now()
);

-- ── VNC Radio → SoundoVault Sync Queue ────────────────────────────────────────
create table rv_artist_sync (
  id uuid primary key default uuid_generate_v4(),
  vnc_radio_user_id text not null,
  apple_music_id text,
  name text not null,
  email text not null,
  genres text[],
  monthly_listeners integer,
  profile_image_url text,
  synced_at timestamptz default now(),
  processed boolean default false
);

-- ── Sync Failure Log (lives in VNC Radio's Supabase, schema here for reference) ──
-- This table is created in VNC Radio's Supabase, not here.
-- Listed for documentation:
-- create table sync_failures (
--   id uuid primary key default uuid_generate_v4(),
--   vnc_radio_user_id text,
--   email text,
--   error text,
--   payload jsonb,
--   created_at timestamptz default now()
-- );
