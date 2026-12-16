'use client'

import React from 'react'
import type { LucideIcon } from 'lucide-react'

export const recInputClass = 'w-full px-3 py-2.5 rounded-xl border outline-none transition'
export const recInputStyle = {
  borderColor: 'var(--vp-border)',
  color: 'var(--vp-ink)',
  background: '#fff',
  fontSize: 16 as const,
}

export const recFocusHandlers = {
  onFocus: (e: React.FocusEvent<HTMLElement>) => { e.currentTarget.style.borderColor = 'var(--vp-coral)' },
  onBlur:  (e: React.FocusEvent<HTMLElement>) => { e.currentTarget.style.borderColor = 'var(--vp-border)' },
}

export function Section({
  title,
  Icon,
  children,
  overflowVisible = false,
}: {
  title: string
  Icon: LucideIcon
  children: React.ReactNode
  overflowVisible?: boolean
}) {
  return (
    <div className={`bg-white rounded-2xl border ${overflowVisible ? '' : 'overflow-hidden'}`} style={{ borderColor: 'var(--vp-border)' }}>
      <div className={`px-5 py-3 border-b flex items-center gap-2 ${overflowVisible ? 'rounded-t-[15px]' : ''}`} style={{ borderColor: 'var(--vp-border)', background: 'var(--vp-bg)' }}>
        <Icon size={14} strokeWidth={2} style={{ color: 'var(--vp-muted)', flexShrink: 0 }} />
        <h2 className="font-semibold text-sm" style={{ color: 'var(--vp-ink)' }}>{title}</h2>
      </div>
      <div className="p-5">{children}</div>
    </div>
  )
}

export function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--vp-muted)' }}>
        {label}{required && <span style={{ color: 'var(--vp-coral)' }}> *</span>}
      </label>
      {children}
    </div>
  )
}
