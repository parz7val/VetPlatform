import { useEffect } from 'react'
import { createClient, getCleanChannel } from '@/lib/supabase/client'
import { getConversationMessageAction, type MessageRow } from '@/app/actions/conversations'

interface UseConversationRealtimeProps {
  conversationId: string
  myProfileId: string
  isClosed: boolean
  onNewMessage: (message: MessageRow) => void
}

export function useConversationRealtime({
  conversationId,
  myProfileId,
  isClosed,
  onNewMessage,
}: UseConversationRealtimeProps) {
  useEffect(() => {
    if (isClosed || !conversationId) return

    const supabase = createClient()
    const channel = getCleanChannel(supabase, `conversation_${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'conversation_messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        async (payload) => {
          const raw = payload.new as { id?: string }
          if (!raw?.id) return

          try {
            const res = await getConversationMessageAction(raw.id)
            if (res.success && res.message) {
              const data = res.message
              if (data.sender_profile_id !== myProfileId && !data.read_by_recipient) {
                fetch(`/api/conversations/${conversationId}/read`, { method: 'POST' }).catch(() => {})
              }
              onNewMessage(data)
            }
          } catch (err) {
            console.error('[useConversationRealtime] Error loading new message:', err)
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [conversationId, myProfileId, isClosed, onNewMessage])
}
