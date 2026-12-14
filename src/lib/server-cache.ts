import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import { ensureProfile } from '@/lib/ensure-profile'
import type { Profile } from '@/types'

export const getUserAndProfile = cache(async () => {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { user: null, profile: null }

    const profile = await ensureProfile(user)
    if (!profile) return { user, profile: null }

    return {
      user,
      profile: {
        ...profile,
        is_tester: profile.is_tester ?? false
      } as Profile
    }
  } catch (err) {
    console.error('[getUserAndProfile] Unexpected error in session helper:', err)
    return { user: null, profile: null }
  }
})

/** Simplified vet session — retrieves or creates vet profile on demand */
export const getVetSessionData = cache(async () => {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { user: null, profile: null }

    const profile = await ensureProfile(user)
    if (!profile) return { user, profile: null }

    return {
      user,
      profile: {
        ...profile,
        is_tester: profile.is_tester ?? false
      } as Profile
    }
  } catch (err) {
    console.error('[getVetSessionData] Unexpected error in session helper:', err)
    return { user: null, profile: null }
  }
})
