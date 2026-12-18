'use client'

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react'

export type ToastVariant = 'success' | 'error' | 'warning' | 'info'

export interface ToastInput {
  message: string
  variant?: ToastVariant
  durationMs?: number
}

interface ToastEntry {
  id: string
  message: string
  variant: ToastVariant
}

interface ToastContextValue {
  toast: (messageOrInput: string | ToastInput, variant?: ToastVariant) => string
  dismiss: (id: string) => void
}

const DEFAULT_DURATION_MS = 4000

const VARIANT_STYLES: Record<
  ToastVariant,
  { bg: string; color: string; border: string; Icon: React.ElementType }
> = {
  success: {
    bg: 'var(--vp-success)',
    color: 'var(--vp-success-fg)',
    border: 'color-mix(in srgb, var(--vp-success-fg) 28%, transparent)',
    Icon: CheckCircle2,
  },
  error: {
    bg: 'var(--vp-danger)',
    color: 'var(--vp-danger-fg)',
    border: 'color-mix(in srgb, var(--vp-danger-fg) 28%, transparent)',
    Icon: XCircle,
  },
  warning: {
    bg: 'var(--vp-warning)',
    color: 'var(--vp-warning-fg)',
    border: 'color-mix(in srgb, var(--vp-warning-fg) 28%, transparent)',
    Icon: AlertTriangle,
  },
  info: {
    bg: 'var(--vp-info)',
    color: 'var(--vp-info-fg)',
    border: 'color-mix(in srgb, var(--vp-info-fg) 28%, transparent)',
    Icon: Info,
  },
}

const noopToastContext: ToastContextValue = {
  toast: () => '',
  dismiss: () => {},
}

const ToastContext = createContext<ToastContextValue>(noopToastContext)

export function useToast(): ToastContextValue {
  return useContext(ToastContext)
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastEntry[]>([])
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())
  const counterRef = useRef(0)

  const dismiss = useCallback((id: string) => {
    const timer = timersRef.current.get(id)
    if (timer) {
      clearTimeout(timer)
      timersRef.current.delete(id)
    }
    setToasts((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const toast = useCallback(
    (messageOrInput: string | ToastInput, variantArg: ToastVariant = 'info') => {
      const payload =
        typeof messageOrInput === 'string'
          ? { message: messageOrInput, variant: variantArg }
          : messageOrInput

      const id = `vp-toast-${++counterRef.current}`
      const variant = payload.variant ?? variantArg
      const durationMs = payload.durationMs ?? DEFAULT_DURATION_MS

      setToasts((prev) => [...prev.slice(-4), { id, message: payload.message, variant }])

      if (durationMs > 0) {
        const timer = setTimeout(() => {
          timersRef.current.delete(id)
          setToasts((prev) => prev.filter((item) => item.id !== id))
        }, durationMs)
        timersRef.current.set(id, timer)
      }

      return id
    },
    [],
  )

  useEffect(() => {
    const timers = timersRef.current
    return () => {
      for (const timer of timers.values()) {
        clearTimeout(timer)
      }
      timers.clear()
    }
  }, [])

  return (
    <ToastContext.Provider value={{ toast, dismiss }}>
      {children}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          aria-label="Notificaciones del sistema"
          className="fixed right-4 z-[9999] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2 pointer-events-none"
          style={{ top: 'max(16px, env(safe-area-inset-top, 0px))' }}
        >
          {toasts.map((item) => {
            const { bg, color, border, Icon } = VARIANT_STYLES[item.variant]
            return (
              <div
                key={item.id}
                role={item.variant === 'error' ? 'alert' : 'status'}
                className="pointer-events-auto flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-xs font-semibold shadow-lg"
                style={{
                  background: bg,
                  color,
                  border: `1px solid ${border}`,
                  animation: 'vp-slide-up 0.2s ease',
                  fontFamily: 'var(--vp-font-body)',
                }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon size={16} className="shrink-0" aria-hidden="true" />
                  <span className="leading-snug">{item.message}</span>
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(item.id)}
                  aria-label="Cerrar notificación"
                  className="shrink-0 rounded-md p-0.5 opacity-70 transition-opacity hover:opacity-100 cursor-pointer border-none bg-transparent"
                  style={{ color }}
                >
                  <X size={14} />
                </button>
              </div>
            )
          })}
        </div>
      )}
    </ToastContext.Provider>
  )
}
