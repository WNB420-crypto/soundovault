import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase.js'

/**
 * Returns the current artist record for the logged-in artist user.
 * Artists must have status='signed' — RLS enforces this at the DB level,
 * but we also gate the portal UI on the status field.
 */
export function useArtist() {
  const [artist, setArtist] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // If hash tokens are present, getUser() will return null before Supabase
    // processes the hash — skip the eager lookup and wait for onAuthStateChange.
    const hasHashTokens = window.location.hash.includes('access_token=')

    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) {
        if (!hasHashTokens) setLoading(false)
        return
      }

      const { data, error } = await supabase
        .from('artists')
        .select('*')
        .eq('id', user.id)
        .single()

      if (!error && data) {
        setArtist(data)
      }
      setLoading(false)
    })

    // Keep artist record fresh if it updates (e.g. status changes to 'signed')
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (!session) {
        setArtist(null)
        return
      }
      const { data } = await supabase
        .from('artists')
        .select('*')
        .eq('id', session.user.id)
        .single()
      setArtist(data ?? null)
      setLoading(false)
    })

    return () => subscription.unsubscribe()
  }, [])

  const isSigned = artist?.status === 'signed'

  return { artist, isSigned, loading }
}
