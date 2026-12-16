'use client'

import React from 'react'
import type { LucideIcon } from 'lucide-react'

export const CLINICAL_FORM_CSS = `
  .rec-hdr { display:flex; align-items:center; justify-content:space-between; margin-bottom:24px; }
  .rec-id-grid { display:grid; grid-template-columns:1.4fr 1fr 0.9fr 1fr; gap:16px; margin-bottom:16px; }
  .rec-vitals-grid { display:grid; grid-template-columns:repeat(4,1fr); gap:12px; margin-bottom:16px; }
  .rec-state-grid { display:grid; grid-template-columns:repeat(3,1fr); gap:12px; margin-bottom:16px; }
  .rec-systems-grid { display:grid; grid-template-columns:repeat(2,1fr); gap:12px; }
  .rec-obs-span { grid-column: span 2; }
  .rec-diag-grid { display:grid; grid-template-columns:repeat(2,1fr); gap:12px; }
  .rec-form-row-card { border: 1px solid var(--vp-border); border-radius: 16px; padding: 14px 16px; margin-bottom: 12px; background: #fff; position: relative; }
  .rec-form-row-header { display: flex; gap: 8px; margin-bottom: 10px; }
  .rec-form-row-body { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 10px; }
  @media (max-width:767px) {
    .rec-hdr { flex-direction:column; align-items:flex-start; gap:12px; }
    .rec-hdr button[type="submit"] { width:100%; }
    .rec-id-grid { grid-template-columns:1fr; }
    .rec-vitals-grid { grid-template-columns:repeat(2,1fr); }
    .rec-state-grid { grid-template-columns:1fr; }
    .rec-systems-grid { grid-template-columns:1fr; }
    .rec-obs-span { grid-column: span 1; }
    .rec-diag-grid { grid-template-columns:1fr; }
  }
  @media (max-width: 480px) {
    .rec-form-row-body { grid-template-columns: 1fr; }
  }
`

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
