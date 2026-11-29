/**
 * docuseal-webhook Edge Function
 *
 * Receives completion events from DocuSeal when an artist signs the contract.
 * On successful completion → sets artist.status = 'signed' and creates their
 * Supabase Auth account so they can log in via magic link.
 *
 * Required environment secrets (set in Supabase dashboard → Edge Functions → Secrets):
 *   DOCUSEAL_WEBHOOK_SECRET – shared secret to verify webhook authenticity
 *   SUPABASE_URL            – auto-injected
 *   SUPABASE_SERVICE_ROLE_KEY – auto-injected; needed for auth.admin.createUser
 *
 * Configure in DocuSeal:
 *   Dashboard → Webhooks → Add Webhook
 *   URL: https://<your-supabase-project>.supabase.co/functions/v1/docuseal-webhook
 *   Events: submission.completed
 *   Secret: same value as DOCUSEAL_WEBHOOK_SECRET
 *
 * DocuSeal webhook payload (simplified):
 * {
 *   "event_type": "submission.completed",
 *   "data": {
 *     "id": 123,
 *     "submitters": [
 *       { "role": "Artist", "email": "artist@example.com", "completed_at": "..." }
 *     ]
 *   }
 * }
 */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-docuseal-signature',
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
    const body = await req.text()

    // ── Verify DocuSeal webhook signature ────────────────────────────────────
    const webhookSecret = Deno.env.get('DOCUSEAL_WEBHOOK_SECRET')
    if (webhookSecret) {
      const signature = req.headers.get('x-docuseal-signature')
      if (!signature) {
        console.warn('Webhook received without signature — rejecting')
        return new Response('Unauthorized', { status: 401 })
      }

      // DocuSeal signs with HMAC-SHA256
      const encoder = new TextEncoder()
      const key = await crypto.subtle.importKey(
        'raw',
        encoder.encode(webhookSecret),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign']
      )
      const mac = await crypto.subtle.sign('HMAC', key, encoder.encode(body))
      const expected = Array.from(new Uint8Array(mac))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('')

      if (signature !== expected) {
        console.warn('Webhook signature mismatch — rejecting')
        return new Response('Unauthorized', { status: 401 })
      }
    } else {
      console.warn('DOCUSEAL_WEBHOOK_SECRET not set — skipping signature verification')
    }

    // ── Parse payload ────────────────────────────────────────────────────────
    let payload: {
      event_type: string
      data: {
        id: number
        submitters?: Array<{ role: string; email: string; completed_at?: string }>
      }
    }

    try {
      payload = JSON.parse(body)
    } catch {
      return new Response('Invalid JSON', { status: 400 })
    }

    // Only handle submission.completed events
    if (payload.event_type !== 'submission.completed') {
      console.log(`Ignoring event type: ${payload.event_type}`)
      return new Response('OK', { status: 200 })
    }

    // Find the Artist submitter
    const artistSubmitter = payload.data.submitters?.find(
      (s) => s.role === 'Artist'
    )

    if (!artistSubmitter?.email) {
      console.error('No Artist submitter found in payload:', JSON.stringify(payload))
      return new Response('No artist submitter', { status: 400 })
    }

    const { email } = artistSubmitter
    const submissionId = String(payload.data.id)

    // ── Supabase admin client ────────────────────────────────────────────────
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    )

    // ── Find the artist by email ─────────────────────────────────────────────
    const { data: artist, error: artistErr } = await supabase
      .from('artists')
      .select('id, name, email, status, auth_id')
      .eq('email', email)
      .single()

    if (artistErr || !artist) {
      console.error('Artist not found for email:', email)
      return new Response('Artist not found', { status: 404 })
    }

    if (artist.status === 'signed') {
      console.log(`Artist ${email} already signed — idempotent OK`)
      return new Response('Already signed', { status: 200 })
    }

    // ── Create Supabase Auth user (if they don't have one yet) ───────────────
    let authId = artist.auth_id

    if (!authId) {
      // Create the auth user so they can log in via magic link
      const { data: authData, error: authErr } = await supabase.auth.admin.createUser({
        email,
        email_confirm: true, // auto-confirm since they just signed the contract
        user_metadata: {
          name: artist.name,
        },
      })

      if (authErr) {
        // If the user already exists in auth (race condition), look them up
        if (authErr.message?.includes('already registered')) {
          const { data: existing } = await supabase.auth.admin.listUsers()
          const existingUser = existing?.users?.find((u) => u.email === email)
          authId = existingUser?.id ?? null
        } else {
          console.error('Failed to create auth user:', authErr)
          return new Response('Failed to create auth account', { status: 500 })
        }
      } else {
        authId = authData.user?.id ?? null
      }
    }

    // ── Update artist: status=signed, auth_id, signed_at ─────────────────────
    const updatePayload: Record<string, unknown> = {
      status: 'signed',
      signed_at: new Date().toISOString(),
    }

    if (authId) {
      updatePayload.auth_id = authId
    }

    const { error: updateErr } = await supabase
      .from('artists')
      .update(updatePayload)
      .eq('id', artist.id)

    if (updateErr) {
      console.error('Failed to update artist after signing:', updateErr)
      return new Response('Failed to update artist', { status: 500 })
    }

    console.log(`✅ Artist ${email} signed contract (submission ${submissionId}). Auth ID: ${authId}`)

    return new Response(
      JSON.stringify({ success: true, artist_id: artist.id, auth_id: authId }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    )
  } catch (err) {
    console.error('docuseal-webhook error:', err)
    return new Response('Internal server error', { status: 500 })
  }
})
