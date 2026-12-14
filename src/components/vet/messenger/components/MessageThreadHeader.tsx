'use client'

import React, { useState, useRef, useEffect } from 'react'
import Link from 'next/link'
import { ArrowLeft, MoreVertical } from 'lucide-react'
import type { ConvItem } from '../types'
import { MessengerAvatar } from './MessengerAvatar'

interface MessageThreadHeaderProps {
  conv: ConvItem
  isClosed: boolean
  isPinned: boolean
  onBack: () => void
  onPinToggle: (id: string) => void
  onClear: () => void
  onDelete: (id: string) => void
}

export function MessageThreadHeader({
  conv,
  isClosed,
  isPinned,
  onBack,
  onPinToggle,
  onClear,
  onDelete,
}: MessageThreadHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const otherRoleText =
    conv.otherRole === 'veterinarian'
      ? `${conv.otherGender === 'male' ? 'Veterinario' : conv.otherGender === 'female' ? 'Veterinaria' : 'Veterinario/a'} · VetPlatform`
      : 'Tutor · VetPlatform'

  const profileHref =
    conv.otherRole === 'veterinarian'
      ? `/directorio/vets/${conv.otherId}?returnTo=/vet/messages?id=${conv.id}`
      : `/vet/patients?id=${conv.otherId}&returnTo=/vet/messages?id=${conv.id}`

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        padding: '12px 16px',
        borderBottom: '1px solid var(--vp-border)',
        background: '#fff',
        flexShrink: 0,
      }}
    >
      <button
        type="button"
        onClick={onBack}
        style={{
          display: 'none',
          border: 'none',
          background: 'transparent',
          cursor: 'pointer',
          padding: 4,
          color: 'var(--vp-muted)',
        }}
        className="msg-back-btn"
        aria-label="Volver"
      >
        <ArrowLeft size={18} />
      </button>

      <MessengerAvatar name={conv.otherName} avatarUrl={conv.otherAvatar} size={40} />

      <div style={{ flex: 1, minWidth: 0 }}>
        {conv.otherId ? (
          <Link
            href={profileHref}
            style={{
              textDecoration: 'none',
              color: 'inherit',
              display: 'inline-block',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--vp-coral)')}
            onMouseLeave={(e) => (e.currentTarget.style.color = 'inherit')}
          >
            <p style={{ margin: 0, fontSize: 14, fontWeight: 700, color: 'inherit' }}>
              {conv.otherName}
            </p>
          </Link>
        ) : (
          <p style={{ margin: 0, fontSize: 14, fontWeight: 700, color: 'var(--vp-ink)' }}>
            {conv.otherName}
          </p>
        )}
        <p style={{ margin: 0, fontSize: 11.5, color: 'var(--vp-muted)' }}>
          {isClosed ? 'Conversación cerrada' : otherRoleText}
        </p>
      </div>

      <div style={{ display: 'flex', gap: 4, position: 'relative' }} ref={menuRef}>
        <button
          type="button"
          onClick={() => setMenuOpen(!menuOpen)}
          style={{
            width: 34,
            height: 34,
            borderRadius: 10,
            border: '1px solid var(--vp-border)',
            background: 'transparent',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--vp-muted)',
            cursor: 'pointer',
          }}
          title="Opciones de chat"
        >
          <MoreVertical size={15} />
        </button>

        {menuOpen && (
          <div
            style={{
              position: 'absolute',
              top: 40,
              right: 0,
              background: '#fff',
              border: '1px solid var(--vp-border)',
              borderRadius: 12,
              padding: '6px',
              width: 170,
              boxShadow: 'var(--vp-shadow-md)',
              zIndex: 10,
              display: 'flex',
              flexDirection: 'column',
              gap: 2,
            }}
          >
            <button
              type="button"
              onClick={() => {
                onPinToggle(conv.id)
                setMenuOpen(false)
              }}
              style={{
                border: 'none',
                background: 'transparent',
                width: '100%',
                textAlign: 'left',
                padding: '8px 10px',
                fontSize: 12.5,
                borderRadius: 8,
                cursor: 'pointer',
                color: 'var(--vp-ink)',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontWeight: 500,
                transition: 'background 0.1s',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--vp-bg)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
            >
              {isPinned ? 'Desfijar chat' : 'Fijar chat'}
            </button>
            <button
              type="button"
              onClick={() => {
                onClear()
                setMenuOpen(false)
              }}
              style={{
                border: 'none',
                background: 'transparent',
                width: '100%',
                textAlign: 'left',
                padding: '8px 10px',
                fontSize: 12.5,
                borderRadius: 8,
                cursor: 'pointer',
                color: 'var(--vp-ink)',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontWeight: 500,
                transition: 'background 0.1s',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--vp-bg)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
            >
              Vaciar conversación
            </button>
            <div style={{ height: 1, background: 'var(--vp-border)', margin: '4px 0' }} />
            <button
              type="button"
              onClick={() => {
                onDelete(conv.id)
                setMenuOpen(false)
              }}
              style={{
                border: 'none',
                background: 'transparent',
                width: '100%',
                textAlign: 'left',
                padding: '8px 10px',
                fontSize: 12.5,
                borderRadius: 8,
                cursor: 'pointer',
                color: '#dc2626',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontWeight: 600,
                transition: 'background 0.1s',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = '#fef2f2')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
            >
              Eliminar chat
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
