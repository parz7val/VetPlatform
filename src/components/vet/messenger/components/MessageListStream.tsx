'use client'

import React from 'react'
import { Loader2, MessageSquare } from 'lucide-react'
import type { MessageRow } from '@/app/actions/conversations'
import type { ConvItem } from '../types'
import { formatDate, groupByDay } from '../types'
import { MessageItem } from './MessageItem'

interface MessageListStreamProps {
  messages: MessageRow[]
  loading: boolean
  myProfileId: string
  conv: ConvItem
  bottomRef: React.RefObject<HTMLDivElement | null>
}

export function MessageListStream({
  messages,
  loading,
  myProfileId,
  conv,
  bottomRef,
}: MessageListStreamProps) {
  const days = groupByDay(messages)

  return (
    <div style={{ flex: 1, overflowY: 'auto', padding: '16px 16px 8px' }}>
      {loading && (
        <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 32 }}>
          <Loader2 size={20} className="animate-spin" style={{ color: 'var(--vp-muted)' }} />
        </div>
      )}

      {!loading && messages.length === 0 && (
        <div style={{ textAlign: 'center', paddingTop: 40 }}>
          <MessageSquare
            size={28}
            style={{ color: 'var(--vp-muted)', marginBottom: 8 }}
            strokeWidth={1.5}
          />
          <p style={{ fontSize: 13, color: 'var(--vp-muted)', margin: 0 }}>
            ¡Di hola! Sé el primero en escribir.
          </p>
        </div>
      )}

      {days.map((day) => (
        <div key={day.date}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              margin: '16px 0 12px',
            }}
          >
            <div style={{ flex: 1, height: 1, background: 'var(--vp-border)' }} />
            <span
              style={{
                fontSize: 10.5,
                color: 'var(--vp-muted)',
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '.05em',
                flexShrink: 0,
              }}
            >
              {formatDate(day.date)}
            </span>
            <div style={{ flex: 1, height: 1, background: 'var(--vp-border)' }} />
          </div>

          {day.messages.map((msg, idx) => {
            const isMine = msg.sender_profile_id === myProfileId
            const isTemp = msg.id.toString().startsWith('temp-')
            const senderName = msg.profiles?.full_name ?? conv.otherName
            const showName =
              !isMine &&
              (idx === 0 || day.messages[idx - 1]?.sender_profile_id !== msg.sender_profile_id)
            const showAvatar =
              idx === day.messages.length - 1 ||
              day.messages[idx + 1]?.sender_profile_id !== msg.sender_profile_id
            const showTimestamp =
              idx === day.messages.length - 1 ||
              day.messages[idx + 1]?.sender_profile_id !== msg.sender_profile_id

            return (
              <MessageItem
                key={msg.id}
                msg={msg}
                isMine={isMine}
                isTemp={isTemp}
                senderName={senderName}
                showName={showName}
                showAvatar={showAvatar}
                showTimestamp={showTimestamp}
                otherName={conv.otherName}
                otherAvatar={conv.otherAvatar}
              />
            )
          })}
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  )
}
