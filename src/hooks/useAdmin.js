import { useState, useEffect } from 'react'
import { supabase, hadHashTokens } from '../lib/supabase.js'

/**
 * Returns the current Supabase session and whether the user is Craig's admin.
 * Admin is determined by app_metadata.role === 'admin' set in Supabase Auth.
 */
export function useAdmin() {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // hadHashTokens is captured in supabase.js BEFORE createClient strips the hash.
    // window.location.hash is already empty by the time this hook runs.

    // Listen for auth state changes first — this fires when Supabase detects
    // tokens in the URL hash (SSO from VNC Radio) before getSession() resolves.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s)
      setLoading(false)
    })

    // Also call getSession in case the session is already established.
    // But if we have hash tokens, don't resolve loading here — wait for
    // onAuthStateChange to fire with the established session instead.
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!hadHashTokens) {
        setSession(session)
        setLoading(false)
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  const isAdmin = session?.user?.app_metadata?.role === 'admin'

  return { session, isAdmin, loading, user: session?.user ?? null }
}
