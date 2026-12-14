'use client'

import React from 'react'
import { Check } from 'lucide-react'

const STEPS = [
  { label: 'Seleccionar tratamiento' },
  { label: 'Generar recetas' },
  { label: 'Revisar y firmar borrador' },
  { label: 'Publicar recetas' },
]

export default function StepperHeader({ current }: { current: number }) {
  return (
    <div className="flex items-center gap-0 w-full overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden py-1">
      {STEPS.map((step, idx) => {
        const num = idx + 1
        const isActive = num === current
        const isDone = num < current
        return (
          <React.Fragment key={num}>
            <div className="flex items-center gap-2 shrink-0">
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black border-2 transition-all ${
                  isDone || isActive
                    ? 'text-white border-transparent'
                    : 'bg-white border-slate-200 text-slate-400'
                }`}
                style={isDone || isActive ? { background: 'var(--vp-coral)', borderColor: 'var(--vp-coral)' } : {}}
              >
                {isDone ? <Check size={13} strokeWidth={3} /> : num}
              </div>
              <span
                className={`text-xs font-bold whitespace-nowrap ${
                  isActive ? 'text-slate-900' : 'text-slate-400'
                }`}
                style={isDone ? { color: 'var(--vp-coral)' } : {}}
              >
                {step.label}
              </span>
            </div>
            {idx < STEPS.length - 1 && (
              <div
                className={`h-px flex-1 mx-3 min-w-[20px] ${
                  num < current ? '' : 'bg-slate-200'
                }`}
                style={num < current ? { background: 'var(--vp-coral)' } : {}}
              />
            )}
          </React.Fragment>
        )
      })}
    </div>
  )
}
