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
    let resolved = false

    function resolve(s) {
      if (resolved) return
      resolved = true
      setSession(s)
      setLoading(false)
    }

    // onAuthStateChange fires for both normal sessions and SSO hash tokens
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => {
      resolve(s)
    })

    // Also check for an already-established session (normal login flow)
    supabase.auth.getSession().then(({ data: { session } }) => {
      // If hash tokens were present, give onAuthStateChange time to process them first.
      // Otherwise resolve immediately.
      if (!hadHashTokens) {
        resolve(session)
      }
    })

    // Safety fallback: if onAuthStateChange never fires (e.g. tokens rejected/expired),
    // resolve with whatever getSession returns after 3s so the app doesn't hang.
    const fallback = setTimeout(async () => {
      const { data: { session } } = await supabase.auth.getSession()
      resolve(session)
    }, 3000)

    return () => {
      subscription.unsubscribe()
      clearTimeout(fallback)
    }
  }, [])

  const isAdmin = session?.user?.app_metadata?.role === 'admin'

  return { session, isAdmin, loading, user: session?.user ?? null }
}
