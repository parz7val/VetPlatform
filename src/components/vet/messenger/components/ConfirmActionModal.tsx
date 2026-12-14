'use client'

import React from 'react'
import type { ConfirmModalState } from '../types'

interface ConfirmActionModalProps {
  modalState: ConfirmModalState
}

export function ConfirmActionModal({ modalState }: ConfirmActionModalProps) {
  if (!modalState.isOpen) return null

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0, 0, 0, 0.4)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        padding: 16,
        animation: 'fadeIn 0.2s ease-out',
      }}
    >
      <div
        style={{
          background: '#fff',
          borderRadius: 16,
          padding: 24,
          maxWidth: 400,
          width: '100%',
          boxShadow:
            '0 20px 25px -5px rgba(0,0,0,0.1), 0 10px 10px -5px rgba(0,0,0,0.04)',
          transform: 'scale(1)',
          animation: 'scaleIn 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <h3
          style={{
            margin: '0 0 10px',
            fontSize: 16,
            fontWeight: 700,
            color: 'var(--vp-ink)',
            fontFamily: 'var(--vp-font-display)',
          }}
        >
          {modalState.title}
        </h3>

        <p
          style={{
            margin: '0 0 20px',
            fontSize: 13.5,
            lineHeight: 1.5,
            color: 'var(--vp-muted)',
            fontFamily: 'var(--vp-font-body)',
          }}
        >
          {modalState.message}
        </p>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button
            type="button"
            onClick={modalState.onCancel}
            style={{
              padding: '9px 16px',
              borderRadius: 10,
              border: '1px solid var(--vp-border)',
              background: '#fff',
              color: 'var(--vp-ink)',
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'background 0.15s',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--vp-surface)')}
            onMouseLeave={(e) => (e.currentTarget.style.background = '#fff')}
          >
            Cancelar
          </button>

          <button
            type="button"
            onClick={modalState.onConfirm}
            style={{
              padding: '9px 16px',
              borderRadius: 10,
              border: 'none',
              background: modalState.isDestructive ? 'var(--vp-coral)' : '#15803d',
              color: '#fff',
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'opacity 0.15s',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.opacity = '0.9')}
            onMouseLeave={(e) => (e.currentTarget.style.opacity = '1')}
          >
            {modalState.confirmText || 'Confirmar'}
          </button>
        </div>
      </div>

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes scaleIn {
          from { transform: scale(0.95); opacity: 0; }
          to { transform: scale(1); opacity: 1; }
        }
      `}</style>
    </div>
  )
}
