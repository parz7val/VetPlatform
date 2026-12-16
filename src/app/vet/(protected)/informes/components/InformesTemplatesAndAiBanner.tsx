'use client'

import React from 'react'
import Link from 'next/link'
import { Sparkles, Pill, ArrowRight } from 'lucide-react'
import { INFORMES_TEMPLATES } from './informesConfig'

interface InformesTemplatesAndAiBannerProps {
  onOpenAi: () => void
  onOpenRxAi: () => void
}

export function InformesTemplatesAndAiBanner({
  onOpenAi,
  onOpenRxAi,
}: InformesTemplatesAndAiBannerProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
        <div>
          <h3 className="text-sm font-bold text-slate-800 display-font">Borradores Rápidos & Plantillas</h3>
          <p className="text-xs text-slate-400">Selecciona una plantilla para iniciar un nuevo documento clínico</p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {INFORMES_TEMPLATES.map(t => {
            const Icon = t.icon
            return (
              <Link
                key={t.label}
                href={`/vet/informes/new?type=${t.type}`}
                className="p-3.5 rounded-2xl border border-slate-100 bg-slate-50/40 hover:bg-slate-50 hover:border-slate-200 transition-all text-left flex flex-col justify-between group cursor-pointer"
              >
                <div className="p-2 rounded-xl bg-white border border-slate-100 text-slate-700 w-fit group-hover:text-[var(--vp-coral)] group-hover:border-rose-100 transition-colors shadow-2xs">
                  <Icon size={16} />
                </div>
                <div className="mt-3">
                  <p className="text-xs font-bold text-slate-700 group-hover:text-slate-900 leading-tight">{t.label}</p>
                  <p className="text-[10px] text-slate-400 line-clamp-2 mt-1 leading-normal font-medium">{t.desc}</p>
                </div>
              </Link>
            )
          })}
        </div>
      </div>

      <div className="relative p-6 rounded-3xl bg-gradient-to-br from-indigo-50 via-purple-50/50 to-white border border-indigo-100 shadow-sm flex flex-col justify-between overflow-hidden">
        <div className="absolute top-0 right-0 p-4 opacity-10">
          <Sparkles size={64} className="text-indigo-600" />
        </div>
        <div className="relative z-10 space-y-3">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-xl bg-indigo-600 text-white shrink-0">
              <Sparkles size={14} />
            </div>
            <h3 className="text-xs font-bold text-indigo-900 display-font">Asistente Clínico IA</h3>
          </div>
          <p className="text-[11px] text-indigo-950/70 leading-relaxed font-medium">
            Optimiza tu flujo documental clínico redactando con IA. Genera informes a partir de notas sueltas o diseña propuestas de tratamiento automáticas.
          </p>

          <div className="space-y-1.5 pt-1">
            <button
              onClick={onOpenAi}
              className="w-full flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-bold text-white transition-all hover:opacity-95 active:scale-[0.98] shadow-sm border-none cursor-pointer"
              style={{ background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)' }}
            >
              <span className="flex items-center gap-1.5">
                <Sparkles size={13} />
                <span>Generar Informe IA</span>
              </span>
              <ArrowRight size={12} />
            </button>

            <button
              onClick={onOpenRxAi}
              className="w-full flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-bold text-indigo-700 bg-white border border-indigo-100 hover:bg-slate-50 transition-all active:scale-[0.98] shadow-sm cursor-pointer"
            >
              <span className="flex items-center gap-1.5">
                <Pill size={12} />
                <span>Proponer Receta IA</span>
              </span>
              <ArrowRight size={12} />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
