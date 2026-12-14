'use client'

import React, { useState } from 'react'
import { ChevronDown, HelpCircle } from 'lucide-react'

const FAQ_ITEMS = [
  {
    question: '¿Puedo cambiar o cancelar mi plan en cualquier momento?',
    answer:
      'Sí, en VetPlatform no hay permanencia. Puedes actualizar tu plan o volver al plan básico gratuito en cualquier momento desde esta misma pantalla.',
  },
  {
    question: '¿Cómo funcionan las videoconsultas veterinarias incluidas?',
    answer:
      'Cada mes se recarga tu cupo de videoconsultas según tu plan. Puedes solicitarlas directamente desde la sección de Citas seleccionando la modalidad Telemedicina con veterinarios colegiados.',
  },
  {
    question: '¿Cómo se aplica el descuento en la tienda de productos?',
    answer:
      'El descuento asociado a tu plan (5% o 15%) se aplica automáticamente en tu carrito de compras antes de pagar, sin necesidad de introducir códigos de descuento.',
  },
  {
    question: '¿Qué ocurre si tengo más mascotas registradas de las que permite el plan?',
    answer:
      'Tus mascotas registradas seguirán existiendo en tu cuenta con su historial clínico intacto. Sin embargo, no podrás registrar mascotas adicionales ni utilizar los cupos de videoconsultas para las mascotas que superen el límite del plan.',
  },
  {
    question: '¿Las videoconsultas no utilizadas se acumulan para el mes siguiente?',
    answer:
      'Las videoconsultas se renuevan al inicio de cada ciclo de facturación mensual y no son acumulables de un periodo al siguiente.',
  },
]

export function PlansFAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(null)

  const toggleAccordion = (idx: number) => {
    setOpenIndex(prev => (prev === idx ? null : idx))
  }

  return (
    <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-2xl bg-amber-100/70 text-amber-600 flex items-center justify-center shrink-0">
          <HelpCircle className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-lg sm:text-xl font-black text-slate-900 m-0">
            Preguntas Frecuentes
          </h3>
          <p className="text-xs text-slate-500 m-0">
            Todo lo que necesitas saber sobre los planes de salud y coberturas.
          </p>
        </div>
      </div>

      <div className="divide-y divide-slate-100">
        {FAQ_ITEMS.map((item, idx) => {
          const isOpen = openIndex === idx
          return (
            <div key={idx} className="py-4">
              <button
                type="button"
                onClick={() => toggleAccordion(idx)}
                className="w-full flex items-center justify-between gap-4 text-left border-none bg-transparent cursor-pointer p-0 group"
              >
                <span className="text-xs sm:text-sm font-bold text-slate-800 group-hover:text-[var(--vp-coral)] transition-colors">
                  {item.question}
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                    isOpen ? 'rotate-180 text-[var(--vp-coral)]' : ''
                  }`}
                />
              </button>
              {isOpen && (
                <p className="text-xs text-slate-600 font-normal leading-relaxed mt-2.5 m-0 animate-in fade-in">
                  {item.answer}
                </p>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
