'use client'

import React from 'react'

export function SectionHeader({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode
  title: string
  description?: string
}) {
  return (
    <div className="flex items-center gap-2 mb-3">
      <div className="text-slate-500 shrink-0">{icon}</div>
      <div className="min-w-0">
        <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider m-0 truncate">
          {title}
        </h3>
        {description && <p className="text-[11px] text-slate-500 m-0 mt-0.5 truncate">{description}</p>}
      </div>
    </div>
  )
}

export function ToggleCard({
  icon,
  title,
  description,
  checked,
  onChange,
  disabled,
  accentColor,
  softColor,
}: {
  icon: React.ReactNode
  title: string
  description: string
  checked: boolean
  onChange: (v: boolean) => void
  disabled: boolean
  accentColor: string
  softColor: string
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      disabled={disabled}
      className={`flex items-start sm:items-center gap-2.5 p-3 sm:p-3.5 rounded-2xl text-left transition-all cursor-pointer border w-full min-h-[56px] ${
        checked ? 'shadow-xs' : 'bg-white hover:bg-slate-50 border-slate-200'
      }`}
      style={{
        borderColor: checked ? accentColor : undefined,
        backgroundColor: checked ? softColor : undefined,
      }}
    >
      <span
        className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors mt-0.5 sm:mt-0"
        style={{
          backgroundColor: checked ? accentColor : 'var(--vp-surface, #f8fafc)',
          color: checked ? '#fff' : 'var(--vp-muted, #64748b)',
        }}
      >
        {icon}
      </span>
      <div className="flex-1 min-w-0 pr-1">
        <p
          className="text-xs font-bold m-0 leading-tight"
          style={{ color: checked ? accentColor : 'var(--vp-ink, #0f172a)' }}
        >
          {title}
        </p>
        <p className="text-[11px] text-slate-500 m-0 mt-1 leading-snug">
          {description}
        </p>
      </div>
      <div
        className="w-9 h-5 rounded-full relative transition-colors shrink-0 mt-0.5 sm:mt-0"
        style={{ backgroundColor: checked ? accentColor : '#cbd5e1' }}
      >
        <span
          className="w-3.5 h-3.5 rounded-full bg-white shadow-sm absolute top-0.75 transition-all"
          style={{ left: checked ? '18px' : '3px' }}
        />
      </div>
    </button>
  )
}
