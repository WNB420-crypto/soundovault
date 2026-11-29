/**
 * sync-artist Edge Function
 *
 * Called by VNC Radio whenever a new artist signs up.
 * Inserts the artist as a Prospect in SoundoVault.
 * Idempotent — duplicate emails are silently ignored (ON CONFLICT DO NOTHING in DB trigger).
 *
 * Required secrets (Supabase dashboard → Edge Functions → Secrets):
 *   SOUNDOVAULT_SYNC_SECRET – shared secret; VNC Radio must send this in
 *                              the Authorization header as: Bearer <secret>
 *   SUPABASE_URL            – auto-injected
 *   SUPABASE_SERVICE_ROLE_KEY – auto-injected
 *
 * Request: POST with JSON body:
 * {
 *   "name":              "Artist Name",           // required
 *   "email":             "artist@example.com",    // required
 *   "genres":            ["Hip-Hop", "R&B"],      // optional
 *   "monthly_listeners": 50000,                   // optional
 *   "source_id":         "vnc-radio-user-123",    // optional (VNC Radio's internal ID)
 *   "social_links": {                             // optional
 *     "instagram": "https://instagram.com/...",
 *     "spotify":   "https://open.spotify.com/..."
 *   }
 * }
 *
 * Response:
 *   { success: true, artist_id: string, created: boolean }   on success
 *   { error: string }                                        on failure
 *
 * VNC Radio integration:
 *   After successful user registration/signup, fire-and-forget:
 *
 *   fetch('https://<project>.supabase.co/functions/v1/sync-artist', {
 *     method: 'POST',
 *     headers: {
 *       'Content-Type': 'application/json',
 *       'Authorization': `Bearer ${process.env.SOUNDOVAULT_SYNC_SECRET}`
 *     },
 *     body: JSON.stringify({ name, email, genres, monthly_listeners })
 *   }).catch(console.error) // fire-and-forget
 */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 })
  }

  try {
    // ── Verify shared secret ─────────────────────────────────────────────────
    const syncSecret = Deno.env.get('SOUNDOVAULT_SYNC_SECRET')
    if (!syncSecret) {
      console.error('SOUNDOVAULT_SYNC_SECRET is not set')
      return jsonError('Sync not configured', 500)
    }

    const authHeader = req.headers.get('authorization') ?? ''
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : ''

    if (!timingSafeEqual(token, syncSecret)) {
      console.warn('sync-artist: invalid authorization token')
      return jsonError('Unauthorized', 401)
    }

    // ── Parse body ───────────────────────────────────────────────────────────
    let body: {
      name?: string
      email?: string
      genres?: string[]
      monthly_listeners?: number
      source_id?: string
      social_links?: Record<string, string>
    }

    try {
      body = await req.json()
    } catch {
      return jsonError('Invalid JSON body', 400)
    }

    const { name, email, genres, monthly_listeners, source_id, social_links } = body

    if (!name || typeof name !== 'string' || !name.trim()) {
      return jsonError('name is required', 400)
    }
    if (!email || typeof email !== 'string' || !email.includes('@')) {
      return jsonError('valid email is required', 400)
    }

    // ── Supabase admin client ────────────────────────────────────────────────
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    )

    // ── Insert into rv_artist_sync (DB trigger auto-creates the artist row) ──
    // The DB trigger (003_triggers.sql) handles ON CONFLICT (email) DO NOTHING,
    // so this is safe to call multiple times for the same artist.
    const { data: syncRow, error: syncErr } = await supabase
      .from('rv_artist_sync')
      .insert({
        name: name.trim(),
        email: email.toLowerCase().trim(),
        genres: Array.isArray(genres) ? genres : [],
        monthly_listeners: typeof monthly_listeners === 'number' ? monthly_listeners : 0,
        source_id: source_id ?? null,
        social_links: social_links ?? {},
        raw_payload: body,
      })
      .select('id')
      .single()

    if (syncErr) {
      // If it's a unique-constraint violation on rv_artist_sync itself, that's fine —
      // artist already exists, we just return success
      if (syncErr.code === '23505') {
        // Find the existing artist
        const { data: existing } = await supabase
          .from('artists')
          .select('id')
          .eq('email', email.toLowerCase().trim())
          .single()

        return jsonSuccess({ artist_id: existing?.id ?? null, created: false })
      }

      console.error('sync-artist: rv_artist_sync insert failed:', syncErr)
      return jsonError('Failed to sync artist: ' + syncErr.message, 500)
    }

    // ── Fetch the resulting artist record ────────────────────────────────────
    // The DB trigger may have already created the artist row
    const { data: artist } = await supabase
      .from('artists')
      .select('id, status')
      .eq('email', email.toLowerCase().trim())
      .single()

    console.log(`✅ sync-artist: synced ${email} → artist ${artist?.id} (${artist?.status})`)

    return jsonSuccess({ artist_id: artist?.id ?? null, created: true })
  } catch (err) {
    console.error('sync-artist: unexpected error:', err)
    return jsonError('Internal server error', 500)
  }
})

// ── Helpers ───────────────────────────────────────────────────────────────────

function jsonError(message: string, status: number): Response {
  return new Response(JSON.stringify({ error: message }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    status,
  })
}

function jsonSuccess(data: Record<string, unknown>): Response {
  return new Response(JSON.stringify({ success: true, ...data }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    status: 200,
  })
}

/**
 * Timing-safe string comparison to prevent timing attacks on the shared secret.
 */
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  const encoder = new TextEncoder()
  const aBytes = encoder.encode(a)
  const bBytes = encoder.encode(b)
  let result = 0
  for (let i = 0; i < aBytes.length; i++) {
    result |= aBytes[i] ^ bBytes[i]
  }
  return result === 0
}
