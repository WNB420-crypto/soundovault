import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase.js'

/**
 * Returns the current Supabase session and whether the user is Craig's admin.
 * Admin is determined by app_metadata.role === 'admin' set in Supabase Auth.
 */
export function useAdmin() {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // If the URL hash contains auth tokens (SSO from VNC Radio via detectSessionInUrl),
    // getSession() will return null before Supabase processes the hash. We must wait
    // for onAuthStateChange to fire (SIGNED_IN) before we stop loading.
    const hasHashTokens = window.location.hash.includes('access_token=')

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
      if (!hasHashTokens) {
        setSession(session)
        setLoading(false)
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  const isAdmin = session?.user?.app_metadata?.role === 'admin'

  return { session, isAdmin, loading, user: session?.user ?? null }
}
