'use client'

import React from 'react'
import Link from 'next/link'
import { MessageSquare, Search, Users, X } from 'lucide-react'
import type { ConvItem } from '../types'
import { MessengerAvatar } from './MessengerAvatar'
import { ConvListItem } from './ConvListItem'

interface ConversationSidebarProps {
  search: string
  setSearch: (s: string) => void
  totalUnread: number
  conversations: ConvItem[]
  activeId: string | null | undefined
  pinnedIds: string[]
  onSelectConv: (conv: ConvItem) => void
  myName: string
  myAvatar: string | null
}

export function ConversationSidebar({
  search,
  setSearch,
  totalUnread,
  conversations,
  activeId,
  pinnedIds,
  onSelectConv,
  myName,
  myAvatar,
}: ConversationSidebarProps) {
  return (
    <div
      className="msg-panel-left"
      style={{
        width: 300,
        minWidth: 260,
        flexShrink: 0,
        display: 'flex',
        flexDirection: 'column',
        borderRight: '1px solid var(--vp-border)',
        background: '#fafafa',
      }}
    >
      {/* Header */}
      <div style={{ padding: '16px 14px 10px', borderBottom: '1px solid var(--vp-border)' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 12,
          }}
        >
          <h2
            style={{
              margin: 0,
              fontSize: 17,
              fontWeight: 800,
              color: 'var(--vp-ink)',
              fontFamily: 'var(--vp-font-display)',
            }}
          >
            Mensajes
            {totalUnread > 0 && (
              <span
                style={{
                  marginLeft: 8,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  minWidth: 20,
                  height: 20,
                  borderRadius: 10,
                  padding: '0 6px',
                  background: 'var(--vp-coral)',
                  color: '#fff',
                  fontSize: 11,
                  fontWeight: 700,
                }}
              >
                {totalUnread > 9 ? '9+' : totalUnread}
              </span>
            )}
          </h2>
          <Link
            href="/vet/equipo"
            title="Buscar veterinarios"
            style={{
              width: 32,
              height: 32,
              borderRadius: 10,
              border: '1px solid var(--vp-border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--vp-muted)',
              textDecoration: 'none',
              background: '#fff',
            }}
          >
            <Users size={15} />
          </Link>
        </div>

        {/* Search */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 7,
            background: '#fff',
            borderRadius: 12,
            border: '1px solid var(--vp-border)',
            padding: '7px 10px',
          }}
        >
          <Search size={13} style={{ color: 'var(--vp-muted)', flexShrink: 0 }} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar conversación…"
            style={{
              flex: 1,
              border: 'none',
              outline: 'none',
              background: 'transparent',
              fontSize: 12.5,
              color: 'var(--vp-ink)',
              fontFamily: 'var(--vp-font-body)',
            }}
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              style={{
                border: 'none',
                background: 'transparent',
                cursor: 'pointer',
                color: 'var(--vp-muted)',
                padding: 0,
                display: 'flex',
              }}
              aria-label="Limpiar búsqueda"
            >
              <X size={12} />
            </button>
          )}
        </div>
      </div>

      {/* Conversation list */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '8px 8px' }}>
        {conversations.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '32px 16px' }}>
            <MessageSquare
              size={24}
              style={{ color: 'var(--vp-muted)', marginBottom: 8 }}
              strokeWidth={1.5}
            />
            <p style={{ fontSize: 12, color: 'var(--vp-muted)', margin: 0 }}>
              {search ? 'Sin resultados' : 'Sin mensajes aún'}
            </p>
            {!search && (
              <Link
                href="/vet/equipo"
                style={{
                  fontSize: 12,
                  color: 'var(--vp-coral)',
                  display: 'block',
                  marginTop: 8,
                  textDecoration: 'none',
                  fontWeight: 600,
                }}
              >
                Buscar colegas →
              </Link>
            )}
          </div>
        ) : (
          conversations.map((conv) => (
            <ConvListItem
              key={conv.id}
              conv={conv}
              active={activeId === conv.id}
              onClick={() => onSelectConv(conv)}
              isPinned={pinnedIds.includes(conv.id)}
            />
          ))
        )}
      </div>

      {/* My profile mini */}
      <div
        style={{
          padding: '10px 14px',
          borderTop: '1px solid var(--vp-border)',
          display: 'flex',
          alignItems: 'center',
          gap: 9,
          background: '#fff',
        }}
      >
        <MessengerAvatar name={myName} avatarUrl={myAvatar} size={30} />
        <span
          style={{
            fontSize: 12,
            fontWeight: 600,
            color: 'var(--vp-ink)',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            flex: 1,
          }}
        >
          {myName}
        </span>
        <span
          style={{
            fontSize: 10,
            fontWeight: 600,
            padding: '2px 7px',
            borderRadius: 999,
            background: '#dcfce7',
            color: '#15803d',
          }}
        >
          Activo
        </span>
      </div>
    </div>
  )
}
