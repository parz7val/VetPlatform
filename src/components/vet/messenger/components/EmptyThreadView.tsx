'use client'

import React from 'react'
import Link from 'next/link'
import { MessageSquare } from 'lucide-react'

export function EmptyThreadView() {
  return (
    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 14,
        background: 'linear-gradient(160deg, #fff 60%, var(--vp-coral-soft) 100%)',
      }}
    >
      <div
        style={{
          width: 70,
          height: 70,
          borderRadius: '50%',
          background: 'var(--vp-coral-soft)',
          color: 'var(--vp-coral)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 8px 32px rgba(var(--vp-coral-rgb, 239,86,74), 0.15)',
        }}
      >
        <MessageSquare size={30} strokeWidth={1.5} />
      </div>
      <div style={{ textAlign: 'center' }}>
        <h3
          style={{
            margin: '0 0 6px',
            fontSize: 18,
            fontWeight: 800,
            color: 'var(--vp-ink)',
            fontFamily: 'var(--vp-font-display)',
          }}
        >
          Tus mensajes
        </h3>
        <p
          style={{
            margin: 0,
            fontSize: 13,
            color: 'var(--vp-muted)',
            maxWidth: 280,
            lineHeight: 1.5,
          }}
        >
          Selecciona una conversación o conecta con otro veterinario en{' '}
          <Link
            href="/vet/equipo"
            style={{ color: 'var(--vp-coral)', textDecoration: 'none', fontWeight: 600 }}
          >
            Mi Equipo
          </Link>
          .
        </p>
      </div>
    </div>
  )
}
