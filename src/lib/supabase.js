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

// ssoReady: a promise the hooks await before checking for a session.
// If SSO tokens are present, resolves after setSession() completes.
// If no SSO tokens, resolves immediately with null.
export const ssoReady = hadSSOTokens
  ? (() => {
      // Strip tokens from URL immediately so they don't sit in browser history
      window.history.replaceState({}, '', window.location.pathname)
      return supabase.auth.setSession({
        access_token: _accessToken,
        refresh_token: _refreshToken,
      }).then(({ data, error }) => {
        const session = data?.session ?? null
        alert('[SoundoVault] setSession result:\nerror=' + (error?.message || 'none') + '\nsession user=' + (session?.user?.email || 'null'))
        return session
      })
    })()
  : (() => {
      alert('[SoundoVault] No SSO tokens in URL\nURL was: ' + window.location.href.slice(0, 120))
      return Promise.resolve(null)
    })()
