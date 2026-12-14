'use client'

import React from 'react'
import { UserPlus, Loader2, Check, Copy } from 'lucide-react'

export interface InviteColleagueCardProps {
  generating: boolean
  copied: boolean
  onCopyLink: () => void
}

export function InviteColleagueCard({
  generating,
  copied,
  onCopyLink,
}: InviteColleagueCardProps) {
  return (
    <div
      style={{
        background: '#fff',
        borderRadius: 20,
        border: '1.5px solid var(--vp-border)',
        padding: '20px 24px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 16,
        marginBottom: 28,
        boxShadow: 'var(--vp-shadow-xs)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <div
          style={{
            width: 48,
            height: 48,
            borderRadius: '50%',
            background: 'rgba(238,114,109,0.1)',
            color: 'var(--vp-coral)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <UserPlus size={20} />
        </div>
        <div>
          <h3 style={{ margin: 0, fontSize: 14.5, fontWeight: 700, color: 'var(--vp-ink)' }}>
            Invitar compañero
          </h3>
          <p
            style={{
              margin: '3px 0 0',
              fontSize: 12,
              color: 'var(--vp-muted)',
              lineHeight: 1.45,
            }}
          >
            Los veterinarios que abran este enlace se asociarán a tu red de colegas automáticamente.
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={onCopyLink}
        disabled={generating}
        style={{
          padding: '10px 20px',
          borderRadius: 12,
          border: 'none',
          background: 'var(--vp-coral)',
          color: '#fff',
          fontWeight: 700,
          fontSize: 13,
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          boxShadow: '0 2px 8px rgba(238,114,109,0.25)',
          transition: 'background 0.2s',
          fontFamily: 'var(--vp-font-body)',
          flexShrink: 0,
        }}
      >
        {generating ? (
          <>
            <Loader2 size={14} className="animate-spin" /> Generando…
          </>
        ) : copied ? (
          <>
            <Check size={14} /> ¡Copiado!
          </>
        ) : (
          <>
            <Copy size={14} /> Copiar enlace
          </>
        )}
      </button>
    </div>
  )
}
