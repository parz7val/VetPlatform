import { useState, useEffect } from 'react'
import { createClient, getCleanChannel } from '@/lib/supabase/client'

export function useGlobalPresence(): Set<string> {
  const [onlineProfileIds, setOnlineProfileIds] = useState<Set<string>>(new Set())

  useEffect(() => {
    const supabase = createClient()
    const channel = getCleanChannel(supabase, 'global:presence')

    channel.on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState<{ profileId: string }>()
      const onlineIds = new Set<string>()

      Object.values(state).forEach((presences) => {
        presences.forEach((p) => {
          if (p.profileId) onlineIds.add(p.profileId)
        })
      })

      setOnlineProfileIds(onlineIds)
    })

    channel.subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  return onlineProfileIds
}

export function useTrackPresence(profileId: string, role: string) {
  useEffect(() => {
    if (!profileId) return

    const supabase = createClient()
    const channel = getCleanChannel(supabase, 'global:presence')

    channel.on('presence', { event: 'sync' }, () => {})

    channel.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        const payload = {
          profileId,
          role,
          onlineAt: new Date().toISOString(),
        }
        await channel.track(payload)
      }
    })

    return () => {
      channel.untrack()
      supabase.removeChannel(channel)
    }
  }, [profileId, role])
}

