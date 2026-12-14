'use client'

import { useEffect } from 'react'
import { saveAccount } from '@/lib/accounts'
import { getCurrentUserSessionAction } from '@/app/actions/auth'
import { useTrackPresence } from '@/hooks/useGlobalPresence'

export default function GlobalPresenceTracker({ profileId, role }: { profileId: string, role: string }) {
  useTrackPresence(profileId, role)

  useEffect(() => {
    if (!profileId) return

    // Sync account info to localStorage ('pf_accounts') for account picker
    const syncAccountInfo = async () => {
      try {
        const session = await getCurrentUserSessionAction()
        if (!session.authenticated || !session.user || !session.user.email) return

        saveAccount({
          email: session.user.email,
          name: session.user.name,
          role: session.user.role || role,
          avatar_url: session.user.avatar_url || '',
        })
      } catch (e) {
        console.error('[GlobalPresenceTracker] Error syncing account info:', e)
      }
    }
    syncAccountInfo()
  }, [profileId, role])

  return null
}
