'use client'

import React from 'react'
import { Video, Loader2 } from 'lucide-react'

interface VideoEntryButtonProps {
  role: 'vet' | 'owner'
  variant: 'default' | 'compact' | 'fullWidthPrimary'
  isCallOpen: boolean
  isLoading: boolean
  isButtonActive: boolean
  onAction: () => void
}

export function VideoEntryButton({
  role,
  variant,
  isCallOpen,
  isLoading,
  isButtonActive,
  onAction,
}: VideoEntryButtonProps) {
  const isCompact = variant === 'compact'

  if (role === 'owner') {
    return (
      <button
        type="button"
        onClick={onAction}
        disabled={isLoading}
        style={{
          width: isCompact ? 'auto' : '100%',
          padding: isCompact ? '7px 12px' : '13px 16px',
          marginBottom: isCompact ? 0 : 8,
          fontSize: isCompact ? 12 : 14,
          borderRadius: isCompact ? 10 : 14,
          border: 'none',
          background: isCallOpen
            ? 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)'
            : (isButtonActive
              ? 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)'
              : 'linear-gradient(135deg, #6366f1 0%, #818cf8 100%)'),
          color: '#fff', fontFamily: 'inherit', fontWeight: 700, cursor: 'pointer',
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          gap: isCompact ? 5 : 8,
          animation: (isButtonActive && !isCallOpen) ? 'pulse-green-btn 2s infinite' : 'none',
          transition: 'background .3s',
          opacity: isLoading ? 0.7 : 1,
        }}
      >
        {isLoading ? (
          <Loader2 size={isCompact ? 12 : 16} style={{ animation: 'spin 1.5s linear infinite' }} />
        ) : (
          <Video size={isCompact ? 12 : 16} strokeWidth={2.5} />
        )}
        {isCallOpen
          ? 'Salir'
          : (isCompact
            ? (isButtonActive ? 'Entrar (Vet en sala)' : 'Unirse')
            : (isButtonActive ? 'Entrar (Veterinario en sala)' : 'Unirse a videollamada'))}
      </button>
    )
  }

  return (
    <button
      type="button"
      onClick={onAction}
      disabled={isLoading}
      style={variant === 'fullWidthPrimary' ? {
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
        width: '100%', padding: '14px 16px', borderRadius: 12, border: 'none',
        background: isCallOpen ? '#ef4444' : (isButtonActive ? '#10b981' : '#4f46e5'),
        color: '#fff', fontSize: 15, fontWeight: 600, cursor: 'pointer', transition: 'background .2s',
        animation: (isButtonActive && !isCallOpen) ? 'pulse-green-btn 2s infinite' : 'none',
        boxShadow: '0 4px 12px rgba(79, 70, 229, 0.25)',
      } : {
        display: 'inline-flex', alignItems: 'center', gap: 5, padding: '6px 12px', borderRadius: 8, border: 'none',
        background: isCallOpen
          ? 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)'
          : (isButtonActive
            ? 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)'
            : 'linear-gradient(135deg, #6366f1, #818cf8)'),
        color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer',
        animation: (isButtonActive && !isCallOpen) ? 'pulse-green-btn 2s infinite' : 'none',
        transition: 'opacity .2s', opacity: isLoading ? 0.7 : 1,
      }}
    >
      {isLoading ? (
        <Loader2 size={variant === 'fullWidthPrimary' ? 16 : 14} style={{ animation: 'spin 1.5s linear infinite' }} />
      ) : (
        <Video size={variant === 'fullWidthPrimary' ? 16 : 14} strokeWidth={2} />
      )}
      {isCallOpen
        ? 'Cerrar Videollamada'
        : (variant === 'fullWidthPrimary'
          ? (isButtonActive ? 'Unirse a la Videollamada' : 'Iniciar Consulta')
          : (isButtonActive ? 'Tutor en sala' : 'Videollamada'))}
    </button>
  )
}
