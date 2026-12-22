'use client'

import React, { useEffect } from 'react'
import { AlertTriangle, X } from 'lucide-react'

export interface ConfirmDialogProps {
  open: boolean
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  variant?: 'default' | 'danger'
  loading?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  variant = 'default',
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) {
        onCancel()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, loading, onCancel])

  if (!open) return null

  const isDanger = variant === 'danger'

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[2px]"
      onClick={() => {
        if (!loading) onCancel()
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="vp-confirm-title"
        aria-describedby="vp-confirm-desc"
        className="w-full max-w-md rounded-2xl p-6 shadow-xl"
        style={{
          background: 'var(--vp-white)',
          border: '1px solid var(--vp-border)',
          fontFamily: 'var(--vp-font-body)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
              style={{
                background: isDanger ? 'var(--vp-danger)' : 'var(--vp-brand-soft)',
                color: isDanger ? 'var(--vp-danger-fg)' : 'var(--vp-brand)',
              }}
            >
              <AlertTriangle size={18} aria-hidden="true" />
            </div>
            <div>
              <h2
                id="vp-confirm-title"
                className="m-0 text-base font-bold"
                style={{ color: 'var(--vp-ink)', fontFamily: 'var(--vp-font-display)' }}
              >
                {title}
              </h2>
              <p
                id="vp-confirm-desc"
                className="mt-1.5 mb-0 text-xs leading-relaxed"
                style={{ color: 'var(--vp-muted)' }}
              >
                {description}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            aria-label="Cerrar diálogo"
            className="rounded-lg p-1 transition-colors hover:bg-slate-100 border-none bg-transparent cursor-pointer disabled:opacity-50"
            style={{ color: 'var(--vp-muted)' }}
          >
            <X size={16} />
          </button>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="vp-btn vp-btn-secondary vp-btn-sm"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="vp-btn vp-btn-sm"
            style={{
              background: isDanger ? 'var(--vp-danger-fg)' : 'var(--vp-brand)',
              color: '#ffffff',
            }}
          >
            {loading ? 'Procesando…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
