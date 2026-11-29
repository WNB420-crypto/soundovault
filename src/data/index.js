// SoundoVault Data Layer — Supabase backend
// All reads/writes go through Supabase. SEED_* constants kept for
// test/demo compatibility only — not used in production queries.

export { supabase } from '../lib/supabase.js'
import { supabase } from '../lib/supabase.js'

// ── Legacy key constants (kept for any residual sget/sset references) ─────────
export const KEYS = {
  artists: 'sv_artists',
  deals: 'sv_deals',
  prospects: 'sv_prospects',
  messages: 'sv_messages',
  invoices: 'sv_invoices',
  notifications: 'sv_notifications',
  contracts: 'sv_contracts',
  applications: 'sv_applications',
}

// ── Artists ───────────────────────────────────────────────────────────────────
export const getArtists = () =>
  supabase.from('artists').select('*').order('created_at', { ascending: false })

export const getProspects = () =>
  supabase.from('artists').select('*').eq('status', 'prospect').order('created_at', { ascending: false })

export const getRoster = () =>
  supabase.from('artists').select('*').eq('status', 'signed').order('signed_at', { ascending: false })

export const getArtistById = (id) =>
  supabase.from('artists').select('*').eq('id', id).single()

export const updateArtistStatus = (id, status) =>
  supabase.from('artists').update({ status }).eq('id', id)

export const addArtist = (artist) =>
  supabase.from('artists').insert(artist).select().single()

export const updateArtist = (id, fields) =>
  supabase.from('artists').update(fields).eq('id', id).select().single()

// ── Deals ─────────────────────────────────────────────────────────────────────
// craig_cut and artist_cut are auto-calculated by DB trigger (20%/80%)
export const getDeals = () =>
  supabase.from('deals').select('*, artists(name, email)').order('created_at', { ascending: false })

export const getArtistDeals = (artistId) =>
  supabase.from('deals').select('*').eq('artist_id', artistId).order('created_at', { ascending: false })

export const addDeal = (deal) =>
  supabase.from('deals').insert(deal).select().single()

export const updateDeal = (id, fields) =>
  supabase.from('deals').update(fields).eq('id', id).select().single()

// ── Invoices ──────────────────────────────────────────────────────────────────
// craig_cut auto-calculated by DB trigger (20%)
export const getInvoices = () =>
  supabase.from('invoices').select('*, artists(name, email)').order('created_at', { ascending: false })

export const getArtistInvoices = (artistId) =>
  supabase.from('invoices').select('*').eq('artist_id', artistId).order('created_at', { ascending: false })

export const addInvoice = (invoice) =>
  supabase.from('invoices').insert(invoice).select().single()

export const updateInvoice = (id, fields) =>
  supabase.from('invoices').update(fields).eq('id', id).select().single()

// ── Messages ──────────────────────────────────────────────────────────────────
export const getMessages = (artistId) =>
  supabase.from('messages').select('*').eq('artist_id', artistId).order('created_at')

export const sendMessage = (artistId, sender, body) =>
  supabase.from('messages').insert({ artist_id: artistId, sender, body })

// ── Splash stats ──────────────────────────────────────────────────────────────
export const getSplashStats = async () => {
  const [{ count: signedCount }, { data: deals }] = await Promise.all([
    supabase.from('artists').select('*', { count: 'exact', head: true }).eq('status', 'signed'),
    supabase.from('deals').select('total_value').eq('status', 'completed'),
  ])
  const dealValue = deals?.reduce((sum, d) => sum + Number(d.total_value), 0) ?? 0
  return { signedArtists: signedCount ?? 0, dealValue }
}

// ── Admin overview aggregates ─────────────────────────────────────────────────
export const getAdminStats = async () => {
  const [
    { count: totalArtists },
    { count: prospects },
    { count: signedArtists },
    { data: deals },
    { data: invoices },
  ] = await Promise.all([
    supabase.from('artists').select('*', { count: 'exact', head: true }),
    supabase.from('artists').select('*', { count: 'exact', head: true }).eq('status', 'prospect'),
    supabase.from('artists').select('*', { count: 'exact', head: true }).eq('status', 'signed'),
    supabase.from('deals').select('total_value, craig_cut, status'),
    supabase.from('invoices').select('amount, craig_cut, status'),
  ])

  const totalDealValue = deals?.reduce((s, d) => s + Number(d.total_value), 0) ?? 0
  const totalCraigCut = deals?.reduce((s, d) => s + Number(d.craig_cut ?? 0), 0) ?? 0
  const paidInvoices = invoices?.filter(i => i.status === 'paid') ?? []
  const totalCollected = paidInvoices.reduce((s, i) => s + Number(i.craig_cut ?? 0), 0)

  return {
    totalArtists: totalArtists ?? 0,
    prospects: prospects ?? 0,
    signedArtists: signedArtists ?? 0,
    totalDealValue,
    totalCraigCut,
    totalCollected,
  }
}

// ── Real-time subscriptions ───────────────────────────────────────────────────
export const subscribeToProspects = (callback) =>
  supabase
    .channel('prospects-channel')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'artists', filter: 'status=eq.prospect' }, callback)
    .subscribe()

export const subscribeToMessages = (artistId, callback) =>
  supabase
    .channel(`messages-${artistId}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `artist_id=eq.${artistId}` }, callback)
    .subscribe()

// ── Seed/demo data (kept for reference, not loaded into Supabase) ─────────────
// New artists come from VNC Radio via the sync-artist Edge Function.
// No localStorage seed data is loaded into the new backend.
export const SEED_ARTISTS = []
export const SEED_DEALS = []
export const SEED_PROSPECTS = []
export const SEED_MESSAGES = []
export const SEED_INVOICES = []
export const SEED_NOTIFICATIONS = []
export const SEED_CONTRACTS = []

// ── Legacy sget/sset stubs (no-op — data is in Supabase now) ─────────────────
export async function sget(_key) { return null }
export async function sset(_key, _val) { }
