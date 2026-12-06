import { useState, useEffect } from 'react'
import { supabase, hadHashTokens } from '../lib/supabase.js'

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

    // onAuthStateChange fires for both normal sessions and SSO hash tokens.
    // This is the primary path — it fires when Supabase processes the hash.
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

    // For already-established sessions (normal login flow, not SSO hash)
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!hadHashTokens) resolve(session)
    })

    // Safety fallback: if onAuthStateChange never fires (tokens rejected/expired),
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

  const isSigned = artist?.status === 'signed'

  return { artist, isSigned, loading }
}
