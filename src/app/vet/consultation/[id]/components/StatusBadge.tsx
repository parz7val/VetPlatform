'use client'

import React, { useState } from 'react'
import { AlertCircle } from 'lucide-react'
import type { StatusBadgeProps } from '../types'

export function StatusBadge({ callError, compact = false }: StatusBadgeProps) {
  const [showTooltip, setShowTooltip] = useState(false)

  if (callError) {
    return (
      <div
        style={{ position: 'relative' }}
        onMouseEnter={() => !compact && setShowTooltip(true)}
        onMouseLeave={() => !compact && setShowTooltip(false)}
      >
        <button
          onClick={() => setShowTooltip(!showTooltip)}
          style={{
            border: 'none',
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            background: '#fef2f2',
            color: '#ef4444',
            padding: compact ? '3px 8px' : '4px 12px',
            borderRadius: 16,
            fontSize: compact ? 11 : 13,
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          <AlertCircle size={compact ? 12 : 14} />
          {compact ? 'Error' : 'Error de conexión'}
        </button>
        {showTooltip && (
          <div
            style={{
              position: 'fixed',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%,-50%)',
              width: 280,
              background: '#1e293b',
              color: '#f8fafc',
              padding: '16px',
              borderRadius: '12px',
              fontSize: '13px',
              fontWeight: 500,
              lineHeight: '1.5',
              boxShadow: '0 20px 40px rgba(0,0,0,0.3)',
              zIndex: 200,
              textAlign: 'center',
            }}
          >
            <AlertCircle size={20} color="#ef4444" style={{ marginBottom: 8 }} />
            <p style={{ margin: 0 }}>{callError}</p>
            <button
              onClick={() => setShowTooltip(false)}
              style={{
                marginTop: 12,
                padding: '6px 16px',
                background: '#334155',
                border: 'none',
                borderRadius: 8,
                color: '#fff',
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              Cerrar
            </button>
          </div>
        )}
      </div>
    )
  }

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 5,
        background: '#f0fdf4',
        color: '#16a34a',
        padding: compact ? '3px 8px' : '4px 12px',
        borderRadius: 16,
        fontSize: compact ? 11 : 13,
        fontWeight: 600,
      }}
    >
      <div
        style={{
          width: compact ? 5 : 6,
          height: compact ? 5 : 6,
          borderRadius: '50%',
          background: '#16a34a',
        }}
      />
      En vivo
    </div>
  )
}
