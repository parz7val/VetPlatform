'use client'

import React from 'react'

interface StepSidebarProps {
  currentStep: number
}

const STEPS = [
  { id: 1, label: 'Crea tu cuenta' },
  { id: 2, label: 'Perfil profesional' },
  { id: 3, label: 'Verificación de identidad' },
  { id: 4, label: 'Documentación profesional' },
  { id: 5, label: 'Resumen de registro' },
  { id: 6, label: 'Validación de información' },
  { id: 7, label: 'Completa tu perfil' },
  { id: 8, label: 'Firma digital' },
  { id: 9, label: '¡Bienvenido/a!' },
]

export default function StepSidebar({ currentStep }: StepSidebarProps) {
  return (
    <div className="w-full">
      <nav aria-label="Progress">
        <ol role="list" className="space-y-6 relative">
          {/* Línea vertical conectora */}
          <div className="absolute left-[11px] top-3 bottom-4 w-px bg-gray-100" />
          
          {STEPS.map((step) => {
            const isCompleted = currentStep > step.id
            const isCurrent = currentStep === step.id

            return (
              <li key={step.id} className="relative z-10">
                <div className="flex items-center group">
                  <span className="flex h-6 items-center">
                    <span
                      className={`relative z-10 flex h-6 w-6 items-center justify-center rounded-full transition-colors duration-200 text-xs font-semibold ${
                        isCompleted
                          ? 'bg-[var(--vp-coral-soft)] text-[var(--vp-coral)]'
                          : isCurrent
                          ? 'bg-[var(--vp-coral)] text-white shadow-sm'
                          : 'bg-white border border-gray-200 text-gray-400'
                      }`}
                    >
                      {isCompleted ? (
                        <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" />
                        </svg>
                      ) : (
                        <span>{step.id}</span>
                      )}
                    </span>
                  </span>
                  <span className="ml-4 flex min-w-0 flex-col">
                    <span
                      className={`text-[13px] transition-colors duration-200 ${
                        isCurrent 
                          ? 'text-[var(--vp-ink)] font-semibold' 
                          : isCompleted
                          ? 'text-[var(--vp-ink)] font-medium'
                          : 'text-gray-400 font-medium'
                      }`}
                    >
                      {step.label}
                    </span>
                  </span>
                </div>
              </li>
            )
          })}
        </ol>
      </nav>
    </div>
  )
}
