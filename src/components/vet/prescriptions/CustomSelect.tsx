'use client'

import React, { useState, useRef, useEffect } from 'react'
import { ChevronDown, Check } from 'lucide-react'
import { CustomSelectOption } from './types'

export default function CustomSelect({
  label,
  required,
  value,
  onChange,
  options,
  placeholder = 'Seleccionar...',
}: {
  label?: string
  required?: boolean
  value: string
  onChange: (val: string) => void
  options: CustomSelectOption[]
  placeholder?: string
}) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const selectedOption = options.find((o) => o.value === value)

  useEffect(() => {
    function outside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', outside)
    return () => document.removeEventListener('mousedown', outside)
  }, [])

  return (
    <div className="space-y-1.5 relative" ref={containerRef}>
      {label && (
        <label className="block text-xs font-bold text-slate-700 tracking-wide select-none">
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={`w-full h-11 px-3.5 py-2 bg-slate-50/70 hover:bg-slate-50 text-slate-800 border ${
          open
            ? 'border-rose-500 ring-4 ring-rose-500/10 bg-white'
            : 'border-slate-200/90 hover:border-rose-300'
        } rounded-xl text-xs font-bold shadow-2xs transition-all flex items-center justify-between gap-2 cursor-pointer outline-none text-left`}
      >
        <span className="truncate">
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          size={14}
          className={`text-slate-400 shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180 text-rose-500' : ''
          }`}
        />
      </button>
      {open && (
        <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-xl p-1.5 space-y-0.5 max-h-56 overflow-y-auto animate-in fade-in-0 zoom-in-95 duration-150">
          {options.map((opt) => {
            const isSelected = opt.value === value
            return (
              <div
                key={opt.value}
                onClick={() => {
                  onChange(opt.value)
                  setOpen(false)
                }}
                className={`px-3 py-2.5 sm:py-2 text-xs font-semibold rounded-lg flex items-center justify-between transition-colors cursor-pointer select-none ${
                  isSelected
                    ? 'bg-rose-50 text-rose-600 font-bold'
                    : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <div className="min-w-0 pr-2">
                  <p className="truncate m-0">{opt.label}</p>
                  {opt.hint && (
                    <p className="text-[10px] text-slate-400 font-normal m-0">{opt.hint}</p>
                  )}
                </div>
                {isSelected && <Check size={14} className="text-rose-500 shrink-0" />}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
