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
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s)
    })

    return () => subscription.unsubscribe()
  }, [])

  const isAdmin = session?.user?.app_metadata?.role === 'admin'

  return { session, isAdmin, loading, user: session?.user ?? null }
}
