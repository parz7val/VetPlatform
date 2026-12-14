'use client'

import React from 'react'
import {
  Star,
  Clock,
  FileText,
  UtensilsCrossed,
  Calendar,
  Stethoscope,
} from 'lucide-react'
import { formatCurrency } from '@/lib/utils/currency'
import { CLINICAL_CATEGORIES } from '@/services/vet/services.utils'
import type { EnrichedMedicalService } from '../types'
import { CATEGORY_ICONS, MODALITY_CONFIG, checkRequiresFasting } from '../types'

interface ServiceListCardProps {
  service: EnrichedMedicalService
  metrics: { average: number; count: number }
  onSelectService: (service: EnrichedMedicalService) => void
  onBookService: (serviceId: string, e?: React.MouseEvent) => void
}

export function ServiceListCard({
  service,
  metrics,
  onSelectService,
  onBookService,
}: ServiceListCardProps) {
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
      className="bg-white rounded-2xl border border-slate-200 hover:border-slate-300 hover:shadow-sm transition-all cursor-pointer p-4 sm:p-5 flex flex-col sm:flex-row justify-between gap-4 relative overflow-hidden group"
    >
      {/* Info Principal */}
      <div className="space-y-2 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          {cat && (
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
              <CatIcon size={11} className="text-vp-coral" />
              <span>{cat.label}</span>
            </span>
          )}
          <h3 className="font-extrabold text-sm sm:text-base text-slate-900 group-hover:text-vp-coral transition-colors">
            {service.name}
          </h3>
        </div>

        {/* Reseñas */}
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
          <span className="font-extrabold text-slate-800">{metrics.average.toFixed(1)}</span>
          <span className="text-slate-400">({metrics.count} opiniones)</span>
        </div>

        {service.description && (
          <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
            {service.description}
          </p>
        )}

        {/* Chips */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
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

      {/* Precio y Botones */}
      <div className="sm:border-l sm:border-slate-100 sm:pl-5 flex flex-col justify-between sm:items-end gap-3 shrink-0">
        <div className="sm:text-right">
          <span className="text-[11px] text-slate-400 block font-medium">Tarifa</span>
          <span className="text-lg font-extrabold text-slate-900">
            {formatCurrency(service.price)}
          </span>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onSelectService(service)
            }}
            className="py-2 px-3 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl font-bold text-xs transition-colors cursor-pointer"
          >
            Detalles
          </button>
          <button
            type="button"
            onClick={(e) => onBookService(service.id, e)}
            className="py-2 px-5 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 bg-vp-coral hover:bg-vp-coral-dark text-white shadow-xs transition-colors cursor-pointer border-none"
          >
            <Calendar size={13} />
            <span>Agendar Cita</span>
          </button>
        </div>
      </div>
    </div>
  )
}
