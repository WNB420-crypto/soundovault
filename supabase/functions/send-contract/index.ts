/**
 * send-contract Edge Function
 *
 * Triggered by: admin marking a prospect as "contacted" (or manually)
 * Action: Creates a DocuSeal submission for the artist and sends the signing link.
 *
 * Required environment secrets (set in Supabase dashboard → Edge Functions → Secrets):
 *   DOCUSEAL_API_URL   – e.g. https://docuseal.yourapp.up.railway.app
 *   DOCUSEAL_API_TOKEN – DocuSeal API key (admin token from your self-hosted instance)
 *   SUPABASE_URL       – auto-injected by Supabase runtime
 *   SUPABASE_SERVICE_ROLE_KEY – auto-injected; used to bypass RLS for admin writes
 *
 * Request body (JSON):
 *   { artist_id: string }
 *
 * Response:
 *   { submission_id: string, signing_url: string }  on success
 *   { error: string }                               on failure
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

  try {
    // ── Parse request ────────────────────────────────────────────────────────
    const { artist_id } = await req.json()
    if (!artist_id) {
      return jsonError('artist_id is required', 400)
    }

    // ── Supabase admin client (service role, bypasses RLS) ───────────────────
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    )

    // ── Fetch artist record ──────────────────────────────────────────────────
    const { data: artist, error: artistErr } = await supabase
      .from('artists')
      .select('id, name, email, status')
      .eq('id', artist_id)
      .single()

    if (artistErr || !artist) {
      return jsonError('Artist not found', 404)
    }

    if (artist.status === 'signed') {
      return jsonError('Artist has already signed', 400)
    }

    // ── DocuSeal config ──────────────────────────────────────────────────────
    const docusealUrl = Deno.env.get('DOCUSEAL_API_URL')
    const docusealToken = Deno.env.get('DOCUSEAL_API_TOKEN')

    if (!docusealUrl || !docusealToken) {
      return jsonError('DocuSeal not configured — set DOCUSEAL_API_URL and DOCUSEAL_API_TOKEN', 500)
    }

    // ── Fetch the first available template from DocuSeal ────────────────────
    // The SoundoVault contract template must be uploaded to DocuSeal first.
    const templatesRes = await fetch(`${docusealUrl}/api/templates`, {
      headers: {
        'X-Auth-Token': docusealToken,
        'Content-Type': 'application/json',
      },
    })

    if (!templatesRes.ok) {
      const err = await templatesRes.text()
      console.error('DocuSeal templates fetch failed:', err)
      return jsonError('Failed to fetch DocuSeal templates', 502)
    }

    const templatesData = await templatesRes.json()
    const templates = templatesData.data ?? templatesData

    if (!Array.isArray(templates) || templates.length === 0) {
      return jsonError('No contract template found in DocuSeal — upload the SoundoVault contract template first', 500)
    }

    // Use the first template (the SoundoVault exclusive agreement)
    const template = templates[0]

    // ── Create DocuSeal submission ───────────────────────────────────────────
    const submissionPayload = {
      template_id: template.id,
      send_email: true,
      submitters: [
        {
          role: 'Artist',
          name: artist.name,
          email: artist.email,
        },
      ],
    }

    const submissionRes = await fetch(`${docusealUrl}/api/submissions`, {
      method: 'POST',
      headers: {
        'X-Auth-Token': docusealToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(submissionPayload),
    })

    if (!submissionRes.ok) {
      const err = await submissionRes.text()
      console.error('DocuSeal submission creation failed:', err)
      return jsonError('Failed to create DocuSeal submission', 502)
    }

    const submission = await submissionRes.json()

    // The submitters array holds the signing slug for each role
    const artistSubmitter = submission.submitters?.find(
      (s: { role: string }) => s.role === 'Artist'
    )
    const signingUrl = artistSubmitter?.embed_src ?? artistSubmitter?.slug
      ? `${docusealUrl}/s/${artistSubmitter.slug}`
      : null

    // ── Update artist status to 'contacted' and store submission ID ──────────
    const { error: updateErr } = await supabase
      .from('artists')
      .update({
        status: 'contacted',
        docuseal_submission_id: String(submission.id),
      })
      .eq('id', artist_id)

    if (updateErr) {
      // Non-fatal: contract was sent, but we couldn't update status
      console.error('Failed to update artist status after sending contract:', updateErr)
    }

    return new Response(
      JSON.stringify({
        submission_id: submission.id,
        signing_url: signingUrl,
        artist: { id: artist.id, name: artist.name, email: artist.email },
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    )
  } catch (err) {
    console.error('send-contract error:', err)
    return jsonError('Internal server error', 500)
  }
})

function jsonError(message: string, status: number): Response {
  return new Response(JSON.stringify({ error: message }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    status,
  })
}
