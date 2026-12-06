import { useState, useEffect } from 'react'
import { supabase, ssoReady } from '../lib/supabase.js'

/**
 * Returns the current artist record for the logged-in artist user.
 * Artists must have status='signed' — RLS enforces this at the DB level,
 * but we also gate the portal UI on the status field.
 */
export function useArtist() {
  const [artist, setArtist] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let resolved = false

    async function loadArtist(userId) {
      const { data, error } = await supabase
        .from('artists')
        .select('*')
        .eq('id', userId)
        .single()
      if (!error && data) setArtist(data)
      else setArtist(null)
    }

    function resolve(session) {
      if (resolved) return
      resolved = true
      if (session?.user) {
        loadArtist(session.user.id).finally(() => setLoading(false))
      } else {
        setLoading(false)
      }
    }

    // Wait for SSO setSession() to complete, then resolve with the session.
    // For normal logins (no SSO tokens), ssoReady resolves immediately with null.
    ssoReady.then(ssoSession => {
      if (ssoSession) {
        resolve(ssoSession)
        return
      }
      supabase.auth.getSession().then(({ data: { session } }) => resolve(session))
    })

    // Also listen for auth state changes (normal login flow + session refresh)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (resolved) {
        // After initial resolve, keep artist record fresh on session changes
        if (!session) {
          setArtist(null)
        } else {
          await loadArtist(session.user.id)
        }
        return
      }
      resolve(session)
    })

    // Safety fallback: resolve after 4s so the app never hangs indefinitely
    const fallback = setTimeout(async () => {
      const { data: { session } } = await supabase.auth.getSession()
      resolve(session)
    }, 4000)

    return () => {
      subscription.unsubscribe()
      clearTimeout(fallback)
    }
  }, [])

  const isSigned = artist?.status === 'signed'

  return { artist, isSigned, loading }
}
