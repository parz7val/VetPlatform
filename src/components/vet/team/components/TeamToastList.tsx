'use client'

import React from 'react'
import { X } from 'lucide-react'
import type { ToastMessage } from '../types'

export interface TeamToastListProps {
  toasts: ToastMessage[]
  onRemoveToast: (id: string) => void
}

export function TeamToastList({ toasts, onRemoveToast }: TeamToastListProps) {
  if (toasts.length === 0) return null

  return (
    <div
      style={{
        position: 'fixed',
        top: 16,
        right: 16,
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        maxWidth: 320,
        width: '100%',
        pointerEvents: 'none',
      }}
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          style={{
            pointerEvents: 'auto',
            padding: '12px 16px',
            borderRadius: 14,
            background: t.type === 'success' ? '#f0fdf4' : '#fef2f2',
            border: `1px solid ${t.type === 'success' ? '#bbf7d0' : '#fecaca'}`,
            color: t.type === 'success' ? '#15803d' : '#b91c1c',
            fontSize: 13,
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            boxShadow: '0 4px 20px rgba(0,0,0,0.10)',
            animation: 'vp-slide-up 0.22s ease',
          }}
        >
          <span>{t.message}</span>
          <button
            type="button"
            onClick={() => onRemoveToast(t.id)}
            style={{
              border: 'none',
              background: 'transparent',
              cursor: 'pointer',
              color: 'inherit',
              opacity: 0.65,
              padding: 0,
              display: 'flex',
            }}
          >
            <X size={15} />
          </button>
        </div>
      ))}
    </div>
  )
}
