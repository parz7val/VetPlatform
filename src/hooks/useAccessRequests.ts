import { useState, useEffect, useCallback } from 'react'
import { createClient, getCleanChannel } from '@/lib/supabase/client'
import { getPendingAccessRequestsAction } from '@/app/actions/consent'

export interface AccessRequest {
  id: string
  status: string
  profiles: {
    full_name: string
  } | null
}

export function useAccessRequests(profileId: string | null) {
  const [requests, setRequests] = useState<AccessRequest[]>([])
  const [loading, setLoading] = useState(false)

  const fetchRequests = useCallback(async () => {
    if (!profileId) return
    setLoading(true)
    try {
      const res = await getPendingAccessRequestsAction(profileId)
      if (res.success && res.data) {
        setRequests(res.data)
      }
    } catch (err) {
      console.error('[useAccessRequests] Error fetching requests:', err)
    } finally {
      setLoading(false)
    }
  }, [profileId])

  useEffect(() => {
    if (!profileId) return

    fetchRequests()

    const supabase = createClient()
    const instanceId = Math.random().toString(36).substring(2, 8)
    const channel = getCleanChannel(supabase, `realtime_bell_access_requests:${profileId}:${instanceId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'access_requests',
          filter: `tutor_id=eq.${profileId}`,
        },
        () => {
          fetchRequests()
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [profileId, fetchRequests])

  return { requests, setRequests, loading, fetchRequests }
}
