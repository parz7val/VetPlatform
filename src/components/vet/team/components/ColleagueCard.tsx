'use client'

import React from 'react'
import { Loader2, MessageCircle } from 'lucide-react'
import type { ColleagueProfile } from '../types'
import { getRoleLabel } from '../types'
import { TeamAvatar } from './TeamAvatar'

export interface ColleagueCardProps {
  colleague: ColleagueProfile
  isOnline: boolean
  unreadCount?: number
  isChatting: boolean
  onChat: (id: string) => void
}

export function ColleagueCard({
  colleague,
  isOnline,
  unreadCount = 0,
  isChatting,
  onChat,
}: ColleagueCardProps) {
  return (
    <div
      style={{
        background: '#fff',
        border: '1.5px solid var(--vp-border)',
        borderRadius: 18,
        padding: '14px 16px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        transition: 'box-shadow 0.2s, border-color 0.2s',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.boxShadow = 'var(--vp-shadow-xs)'
        e.currentTarget.style.borderColor = 'color-mix(in srgb, var(--vp-coral) 20%, transparent)'
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.boxShadow = 'none'
        e.currentTarget.style.borderColor = 'var(--vp-border)'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
        <div style={{ position: 'relative', flexShrink: 0 }}>
          <TeamAvatar
            name={colleague.full_name}
            avatarUrl={colleague.avatar_url}
            size={46}
          />
          {isOnline && (
            <div
              style={{
                position: 'absolute',
                bottom: 0,
                right: 0,
                width: 10,
                height: 10,
                borderRadius: '50%',
                background: '#10b981',
                border: '1.5px solid #fff',
              }}
            />
          )}
        </div>
        <div style={{ minWidth: 0 }}>
          <p
            style={{
              margin: 0,
              fontSize: 13.5,
              fontWeight: 700,
              color: 'var(--vp-ink)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {colleague.full_name}
          </p>
          <p
            style={{
              margin: '2px 0 0',
              fontSize: 11.5,
              color: 'var(--vp-muted)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {colleague.specialty || getRoleLabel(colleague.role, colleague.gender)}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => onChat(colleague.id)}
        disabled={isChatting}
        style={{
          position: 'relative',
          width: 34,
          height: 34,
          borderRadius: '50%',
          border: '1.5px solid var(--vp-border)',
          background: 'transparent',
          color: 'var(--vp-ink)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          flexShrink: 0,
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.borderColor = 'var(--vp-coral)'
          e.currentTarget.style.color = 'var(--vp-coral)'
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.borderColor = 'var(--vp-border)'
          e.currentTarget.style.color = 'var(--vp-ink)'
        }}
      >
        {isChatting ? (
          <Loader2 size={13} className="animate-spin" />
        ) : (
          <MessageCircle size={13} />
        )}
        {unreadCount > 0 && (
          <div
            style={{
              position: 'absolute',
              top: -4,
              right: -4,
              background: 'var(--vp-coral)',
              color: '#fff',
              fontSize: 9,
              fontWeight: 800,
              height: 16,
              minWidth: 16,
              padding: '0 4px',
              borderRadius: 10,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '1.5px solid #fff',
              boxSizing: 'border-box',
            }}
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </div>
        )}
      </button>
    </div>
  )
}
