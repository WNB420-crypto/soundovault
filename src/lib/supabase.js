import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    '[SoundoVault] Supabase env vars not set. ' +
    'Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in Railway Variables.'
  )
}

export const supabase = createClient(
  supabaseUrl ?? 'https://placeholder.supabase.co',
  supabaseAnonKey ?? 'placeholder-key',
  {
    auth: {
      detectSessionInUrl: false, // We handle SSO manually via query params
      persistSession: true,
      autoRefreshToken: true,
    },
  }
)

// SSO from VNC Radio: tokens arrive as ?sso_access_token=...&sso_refresh_token=...
// Brave/iOS strips URL hashes before page load, so we use query params instead.
// Read them NOW (before React mounts) and call setSession so hooks see the session.
const _params = new URLSearchParams(window.location.search)
const _accessToken = _params.get('sso_access_token')
const _refreshToken = _params.get('sso_refresh_token')

export const hadSSOTokens = !!(_accessToken && _refreshToken)

if (hadSSOTokens) {
  // Strip tokens from URL immediately (don't leave credentials in browser history)
  const cleanUrl = window.location.pathname
  window.history.replaceState({}, '', cleanUrl)
  // Establish the session — this resolves before hooks run via the promise
  supabase.auth.setSession({
    access_token: _accessToken,
    refresh_token: _refreshToken,
  }).catch(err => console.warn('[SoundoVault] setSession failed:', err))
}
