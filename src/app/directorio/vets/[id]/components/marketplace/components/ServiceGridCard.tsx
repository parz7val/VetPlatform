'use client'

import React from 'react'
import {
  Star,
  Clock,
  TrendingUp,
  FileText,
  UtensilsCrossed,
  Calendar,
  Stethoscope,
} from 'lucide-react'
import { formatCurrency } from '@/lib/utils/currency'
import { CLINICAL_CATEGORIES } from '@/services/vet/services.utils'
import type { EnrichedMedicalService } from '../types'
import { CATEGORY_ICONS, MODALITY_CONFIG, checkRequiresFasting } from '../types'

interface ServiceGridCardProps {
  service: EnrichedMedicalService
  metrics: { average: number; count: number }
  onSelectService: (service: EnrichedMedicalService) => void
  onBookService: (serviceId: string, e?: React.MouseEvent) => void
}

export function ServiceGridCard({
  service,
  metrics,
  onSelectService,
  onBookService,
}: ServiceGridCardProps) {
  const mod = MODALITY_CONFIG[service.modality] || MODALITY_CONFIG.presencial
  const ModIcon = mod.icon
  const cat = service.clinical_category ? CLINICAL_CATEGORIES[service.clinical_category] : null
  const CatIcon =
    service.clinical_category && CATEGORY_ICONS[service.clinical_category]
      ? CATEGORY_ICONS[service.clinical_category]
      : Stethoscope
  const requiresFasting = checkRequiresFasting(service)

  return (
    <div
      onClick={() => onSelectService(service)}
      className="bg-white rounded-2xl border border-slate-200 hover:border-slate-300 hover:shadow-sm transition-all cursor-pointer flex flex-col justify-between overflow-hidden group relative"
    >
      {/* Card Body */}
      <div className="p-4 space-y-3 flex-1">
        {/* Header de Card: Categoría + Nombre */}
        <div>
          {cat && (
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full mb-1.5 bg-slate-100 text-slate-700">
              <CatIcon size={11} className="text-vp-coral" />
              <span>{cat.label}</span>
            </span>
          )}
          <h3 className="font-extrabold text-sm text-slate-900 group-hover:text-vp-coral transition-colors line-clamp-2 leading-snug">
            {service.name}
          </h3>
        </div>

        {/* Reseñas y Estrellas */}
        <div className="flex items-center gap-1.5 text-xs">
          <div className="flex items-center gap-0.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Star
                key={i}
                size={11}
                className={
                  i < Math.round(metrics.average)
                    ? 'text-vp-coral fill-vp-coral'
                    : 'text-slate-200 fill-slate-200'
                }
              />
            ))}
          </div>
          <span className="font-extrabold text-slate-800 text-xs">
            {metrics.average.toFixed(1)}
          </span>
          <span className="text-slate-400 text-[11px]">({metrics.count})</span>
        </div>

        {/* Social Proof */}
        <p className="text-[11px] text-slate-500 font-medium flex items-center gap-1">
          <TrendingUp size={12} className="text-slate-400 shrink-0" />
          <span>+{metrics.count * 3 + 8} citas realizadas</span>
        </p>

        {/* Descripción */}
        {service.description && (
          <p className="text-[11px] text-slate-600 line-clamp-2 leading-relaxed">
            {service.description}
          </p>
        )}

        {/* Chips Enriquecidos */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
            <Clock size={10} className="text-slate-400" />
            <span>{service.duration_minutes} min</span>
          </span>

          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
            <ModIcon size={10} className="text-slate-400" />
            <span>{mod.label}</span>
          </span>

          {requiresFasting && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md">
              <UtensilsCrossed size={10} className="text-slate-400" />
              <span>Requiere ayuno previo</span>
            </span>
          )}

          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
            <FileText size={10} className="text-slate-400" />
            <span>Informe digital</span>
          </span>
        </div>
      </div>

      {/* Footer de Card: Precio + Botones */}
      <div className="p-4 pt-3 bg-slate-50/70 border-t border-slate-100 space-y-2.5">
        <div className="flex items-baseline justify-between">
          <div>
            <span className="text-[10px] font-semibold text-slate-400 block uppercase">
              Tarifa:
            </span>
            <span className="text-base font-extrabold text-slate-900">
              {formatCurrency(service.price)}
            </span>
          </div>
          {service.is_bundleable && (
            <span className="text-[10px] font-bold text-slate-700 bg-slate-200/70 px-2 py-0.5 rounded-full">
              Pack Ahorro
            </span>
          )}
        </div>

        {/* Botones de acción */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onSelectService(service)
            }}
            className="w-full py-2 px-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl font-bold text-xs transition-colors flex items-center justify-center gap-1 cursor-pointer"
          >
            <span>Detalles</span>
          </button>

          <button
            type="button"
            onClick={(e) => onBookService(service.id, e)}
            className="w-full py-2 px-3 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 bg-vp-coral hover:bg-vp-coral-dark text-white shadow-xs transition-colors cursor-pointer border-none"
          >
            <Calendar size={13} />
            <span>Agendar</span>
          </button>
        </div>
      </div>
    </div>
  )
}
