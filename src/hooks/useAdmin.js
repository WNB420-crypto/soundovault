import { useState, useEffect } from 'react'
import { supabase, ssoReady } from '../lib/supabase.js'

/**
 * Returns the current Supabase session and whether the user is Craig's admin.
 * Admin is determined by app_metadata.role === 'admin' set in Supabase Auth.
 */
export function useAdmin() {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let resolved = false

    function resolve(s) {
      if (resolved) return
      resolved = true
      setSession(s)
      setLoading(false)
    }

    // Wait for SSO setSession() to complete (instant if no SSO tokens),
    // then check the session. onAuthStateChange fires when setSession resolves.
    ssoReady.then(ssoSession => {
      if (ssoSession) {
        // setSession succeeded — use that session directly
        resolve(ssoSession)
        return
      }
      // No SSO or setSession returned nothing — check for existing session
      supabase.auth.getSession().then(({ data: { session } }) => resolve(session))
    })

    // Also listen for auth state changes (handles normal login flow + session refresh)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => {
      resolve(s)
    })

    // Safety fallback: resolve with whatever getSession returns after 4s
    const fallback = setTimeout(async () => {
      const { data: { session } } = await supabase.auth.getSession()
      resolve(session)
    }, 4000)

    return () => {
      subscription.unsubscribe()
      clearTimeout(fallback)
    }
  }, [])

  const isAdmin = session?.user?.app_metadata?.role === 'admin'

  return { session, isAdmin, loading, user: session?.user ?? null }
}
