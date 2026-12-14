'use client'

import React from 'react'
import Link from 'next/link'
import { ChevronRight, MessageCircle } from 'lucide-react'
import type { CurrentUserProfile } from '../types'
import { getRoleLabel } from '../types'
import { TeamAvatar } from './TeamAvatar'

export interface CurrentUserCardProps {
  currentUser: CurrentUserProfile
  onNotesChat: () => void
}

export function CurrentUserCard({ currentUser, onNotesChat }: CurrentUserCardProps) {
  return (
    <div
      style={{
        background: 'rgba(238,114,109,0.02)',
        border: '1.5px solid var(--vp-border)',
        borderRadius: 20,
        padding: '16px 20px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 16,
        marginBottom: 24,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{ position: 'relative', flexShrink: 0 }}>
          <TeamAvatar
            name={currentUser.full_name ?? 'Vet'}
            avatarUrl={currentUser.avatar_url}
            size={56}
          />
          <div
            style={{
              position: 'absolute',
              bottom: 1,
              right: 1,
              width: 12,
              height: 12,
              borderRadius: '50%',
              background: '#10b981',
              border: '2px solid #fff',
            }}
          />
        </div>
        <div>
          <h3
            style={{
              margin: 0,
              fontSize: 15,
              fontWeight: 750,
              color: 'var(--vp-ink)',
              fontFamily: 'var(--vp-font-body)',
            }}
          >
            {currentUser.full_name ?? 'Veterinario'}
          </h3>
          <p
            style={{
              margin: '3px 0 0',
              fontSize: 12.5,
              fontWeight: 600,
              color: 'var(--vp-coral)',
            }}
          >
            {currentUser.specialty || getRoleLabel(currentUser.role, currentUser.gender)}
          </p>
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <Link
          href={`/directorio/vets/${currentUser.id}`}
          style={{
            padding: '8px 16px',
            borderRadius: 10,
            border: '1.5px solid var(--vp-border)',
            background: '#fff',
            color: 'var(--vp-coral)',
            fontWeight: 700,
            fontSize: 12,
            textDecoration: 'none',
            transition: 'all 0.2s',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
          }}
        >
          Ver mi perfil <ChevronRight size={13} />
        </Link>
        <button
          type="button"
          style={{
            width: 38,
            height: 38,
            borderRadius: '50%',
            border: '1.5px solid var(--vp-coral-mid)',
            background: 'transparent',
            color: 'var(--vp-coral)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
          onClick={onNotesChat}
        >
          <MessageCircle size={15} />
        </button>
      </div>
    </div>
  )
}
