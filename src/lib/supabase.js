import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// Capture BEFORE createClient runs — detectSessionInUrl strips the hash immediately on import.
// Hooks that need to know if SSO tokens were present must import this flag, not read window.location.hash themselves.
export const hadHashTokens = window.location.hash.includes('access_token=')
// DEBUG alert — remove after SSO is confirmed working
alert('[SoundoVault] Hash at load: ' + (window.location.hash.slice(0, 80) || '(empty)') + '\nhadHashTokens: ' + hadHashTokens)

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
      // Explicitly enable hash-based session detection (SSO from VNC Radio uses this)
      detectSessionInUrl: true,
      persistSession: true,
      autoRefreshToken: true,
    },
  }
)
