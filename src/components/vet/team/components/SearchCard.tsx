'use client'

import React from 'react'
import { UserCheck, Loader2, UserPlus, MessageCircle, ChevronRight } from 'lucide-react'
import type { ColleagueProfile } from '../types'
import { getRoleLabel } from '../types'
import { TeamAvatar } from './TeamAvatar'

export interface SearchCardProps {
  vet: ColleagueProfile
  onViewProfile: (v: ColleagueProfile) => void
  onConnect: (id: string) => void
  onChat: (id: string) => void
  connectingId: string | null
  chattingId: string | null
}

export function SearchCard({
  vet,
  onViewProfile,
  onConnect,
  onChat,
  connectingId,
  chattingId,
}: SearchCardProps) {
  const isConnecting = connectingId === vet.id
  const isChatting = chattingId === vet.id

  return (
    <div
      className="vp-card-responsive"
      onMouseEnter={(e) => {
        ;(e.currentTarget as HTMLDivElement).style.boxShadow = '0 4px 20px rgba(0,0,0,0.08)'
        ;(e.currentTarget as HTMLDivElement).style.borderColor =
          'color-mix(in srgb, var(--vp-coral) 30%, transparent)'
      }}
      onMouseLeave={(e) => {
        ;(e.currentTarget as HTMLDivElement).style.boxShadow = 'none'
        ;(e.currentTarget as HTMLDivElement).style.borderColor = 'var(--vp-border)'
      }}
    >
      <div className="vp-card-avatar-wrapper">
        <TeamAvatar name={vet.full_name} avatarUrl={vet.avatar_url} size={52} />
      </div>

      <div className="vp-card-text-wrapper" style={{ flex: 1, minWidth: 0 }}>
        <div
          className="vp-card-title-row"
          style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}
        >
          <p
            style={{
              margin: 0,
              fontSize: 14,
              fontWeight: 700,
              color: 'var(--vp-ink)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {vet.full_name}
          </p>
          {vet.isColleague && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 3,
                fontSize: 10,
                fontWeight: 700,
                padding: '2px 7px',
                borderRadius: 999,
                background: '#dcfce7',
                color: '#15803d',
                flexShrink: 0,
              }}
            >
              <UserCheck size={9} /> Colega
            </span>
          )}
        </div>
        <p
          style={{
            margin: '2px 0 0',
            fontSize: 12,
            color: 'var(--vp-muted)',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {vet.specialty ? `${vet.specialty} · ` : ''}
          {getRoleLabel(vet.role, vet.gender)}
        </p>
      </div>

      {/* Actions */}
      <div
        className="vp-card-actions-wrapper"
        style={{ display: 'flex', gap: 6, flexShrink: 0 }}
      >
        {!vet.isColleague && (
          <button
            type="button"
            onClick={() => onConnect(vet.id)}
            disabled={isConnecting}
            title="Conectar"
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              border: 'none',
              background: 'var(--vp-coral)',
              color: '#fff',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              opacity: isConnecting ? 0.6 : 1,
              flexShrink: 0,
            }}
          >
            {isConnecting ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <UserPlus size={14} />
            )}
          </button>
        )}
        <button
          type="button"
          onClick={() => onChat(vet.id)}
          disabled={isChatting}
          title="Enviar mensaje"
          style={{
            width: 34,
            height: 34,
            borderRadius: 10,
            border: '1.5px solid var(--vp-border)',
            background: '#fff',
            color: 'var(--vp-ink)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: isChatting ? 0.6 : 1,
            flexShrink: 0,
          }}
        >
          {isChatting ? (
            <Loader2 size={14} className="animate-spin" />
          ) : (
            <MessageCircle size={14} />
          )}
        </button>
        <button
          type="button"
          onClick={() => onViewProfile(vet)}
          title="Ver perfil"
          style={{
            width: 34,
            height: 34,
            borderRadius: 10,
            border: '1.5px solid var(--vp-border)',
            background: 'var(--vp-surface)',
            color: 'var(--vp-muted)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  )
}
