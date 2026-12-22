'use client'

import React, { useState, useRef, useEffect } from 'react'
import { Check, ChevronDown } from 'lucide-react'

export interface CustomSelectOption<T extends string = string> {
  value: T
  label: string
  icon?: React.ReactNode
  description?: string
}

export function ServiceSelectField<T extends string = string>({
  label,
  value,
  options,
  onChange,
  placeholder = 'Seleccionar...',
  disabled = false,
  required = false,
  icon,
}: {
  label?: string
  value: T
  options: CustomSelectOption<T>[]
  onChange: (val: T) => void
  placeholder?: string
  disabled?: boolean
  required?: boolean
  icon?: React.ReactNode
}) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const selectedOpt = options.find((o) => o.value === value)

  return (
    <div className="relative w-full" ref={containerRef}>
      {label && (
        <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            {icon}
            <span>{label}</span>
            {required && <span className="text-rose-500">*</span>}
          </span>
        </label>
      )}

      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(!open)}
        className={`w-full flex items-center justify-between px-3.5 py-2.5 bg-white border rounded-xl text-sm font-medium text-slate-800 outline-none transition-all cursor-pointer min-h-[44px] ${
          open
            ? 'border-rose-400 ring-2 ring-rose-400/10 shadow-xs'
            : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/50'
        } ${disabled ? 'opacity-60 cursor-not-allowed' : ''}`}
      >
        {selectedOpt ? (
          <div className="flex items-center gap-2 truncate">
            {selectedOpt.icon}
            <span className="font-semibold text-slate-800 truncate">{selectedOpt.label}</span>
          </div>
        ) : (
          <span className="text-slate-400 font-normal">{placeholder}</span>
        )}
        <ChevronDown
          size={16}
          className={`text-slate-400 shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180 text-rose-500' : ''
          }`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-150 rounded-2xl shadow-xl z-50 overflow-hidden max-h-60 overflow-y-auto divide-y divide-slate-50 animate-in fade-in zoom-in-95 duration-100 p-1">
          {options.map((opt) => {
            const isSelected = opt.value === value
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value)
                  setOpen(false)
                }}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left text-xs font-semibold transition-all cursor-pointer border-none ${
                  isSelected
                    ? 'bg-rose-50 text-[var(--vp-coral)] font-bold'
                    : 'bg-transparent text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {opt.icon && <span className="shrink-0">{opt.icon}</span>}
                  <div className="min-w-0">
                    <div className="truncate">{opt.label}</div>
                    {opt.description && (
                      <div className="text-[10px] text-slate-400 font-normal truncate mt-0.5">
                        {opt.description}
                      </div>
                    )}
                  </div>
                </div>
                {isSelected && <Check size={14} className="text-rose-500 shrink-0 ml-2" />}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
