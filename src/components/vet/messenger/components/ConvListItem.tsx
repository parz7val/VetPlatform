'use client'

import React from 'react'
import { Pin } from 'lucide-react'
import { timeAgo } from '@/lib/utils/date'
import type { ConvItem } from '../types'
import { MessengerAvatar } from './MessengerAvatar'

interface ConvListItemProps {
  conv: ConvItem
  active: boolean
  onClick: () => void
  isPinned: boolean
}

export function ConvListItem({ conv, active, onClick, isPinned }: ConvListItemProps) {
  const preview = conv.lastMessage
    ? (conv.lastMessage.isMine ? `Tú: ${conv.lastMessage.body}` : conv.lastMessage.body)
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 60)
    : conv.subject

  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        width: '100%',
        textAlign: 'left',
        border: 'none',
        background: active ? 'var(--vp-coral-soft)' : 'transparent',
        cursor: 'pointer',
        padding: '10px 12px',
        borderRadius: 12,
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        transition: 'background .12s',
        fontFamily: 'var(--vp-font-body)',
      }}
      onMouseEnter={(e) => {
        if (!active) (e.currentTarget as HTMLButtonElement).style.background = 'var(--vp-surface)'
      }}
      onMouseLeave={(e) => {
        if (!active) (e.currentTarget as HTMLButtonElement).style.background = 'transparent'
      }}
    >
      <MessengerAvatar name={conv.otherName} avatarUrl={conv.otherAvatar} size={44} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 2,
          }}
        >
          <span
            style={{
              fontSize: 13.5,
              fontWeight: conv.unread > 0 ? 700 : 600,
              color: active ? 'var(--vp-coral)' : 'var(--vp-ink)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              maxWidth: 120,
            }}
          >
            {conv.otherName}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: 'auto' }}>
            {isPinned && (
              <span title="Fijado" style={{ display: 'inline-flex' }}>
                <Pin size={11} style={{ transform: 'rotate(45deg)', color: 'var(--vp-muted)' }} />
              </span>
            )}
            {(conv.lastMessage?.created_at || conv.last_message_at) && (
              <span
                style={{
                  fontSize: 10.5,
                  color: active ? 'var(--vp-coral)' : 'var(--vp-muted)',
                  flexShrink: 0,
                  fontWeight: 500,
                }}
              >
                {timeAgo(conv.lastMessage?.created_at || conv.last_message_at)}
              </span>
            )}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <span
            style={{
              fontSize: 12,
              color: conv.unread > 0 ? 'var(--vp-ink)' : 'var(--vp-muted)',
              fontWeight: conv.unread > 0 ? 600 : 400,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              flex: 1,
            }}
          >
            {preview}
          </span>
          {conv.unread > 0 && (
            <span
              style={{
                minWidth: 18,
                height: 18,
                borderRadius: 9,
                padding: '0 5px',
                background: 'var(--vp-coral)',
                color: '#fff',
                fontSize: 10,
                fontWeight: 700,
                flexShrink: 0,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {conv.unread > 9 ? '9+' : conv.unread}
            </span>
          )}
        </div>
      </div>
    </button>
  )
}
