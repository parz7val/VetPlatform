'use client'

import React from 'react'
import {
  Stethoscope,
  AlertTriangle,
  MapPin,
  AlertCircle,
  Edit2,
  Trash2,
  Clock,
  Coffee,
  Calendar,
  Video,
  Monitor,
  CheckCircle2
} from 'lucide-react'
import { parseDescriptionAndColor, type MedicalService, CLINICAL_CATEGORIES, type ClinicalCategory } from '@/services/vet/services.utils'
import { formatCurrency } from '@/lib/utils/currency'

export type GridSize = 'sm' | 'md' | 'lg'

interface ServicesGridProps {
  services: MedicalService[]
  gridSize: GridSize
  togglingId: string | null
  onEditClick: (service: MedicalService) => void
  onToggleActive: (service: MedicalService) => Promise<void>
  onDeleteService: (service: MedicalService) => Promise<void>
}

function ClinicalCategoryBadge({ category, compact = false }: { category?: string | null; compact?: boolean }) {
  if (!category || !CLINICAL_CATEGORIES[category as ClinicalCategory]) {
    return (
      <span className={`inline-flex items-center gap-1 font-semibold rounded-full border bg-amber-50 text-amber-800 border-amber-200 ${compact ? 'text-[9.5px] px-1.5 py-0.5' : 'text-[10.5px] px-2 py-0.5'}`}>
        <AlertTriangle size={compact ? 9 : 10} className="shrink-0" />
        <span>Sin Categoría</span>
      </span>
    )
  }
  const info = CLINICAL_CATEGORIES[category as ClinicalCategory]
  return (
    <span
      className={`inline-flex items-center gap-1 font-semibold rounded-full border ${compact ? 'text-[9.5px] px-1.5 py-0.5' : 'text-[10.5px] px-2.5 py-0.5'}`}
      style={{
        backgroundColor: info.bgColor,
        color: info.color,
        borderColor: info.borderColor
      }}
    >
      <span>{info.icon}</span>
      <span>{info.label}</span>
    </span>
  )
}

function ModalityBadge({ modality, compact = false }: { modality: string; compact?: boolean }) {
  const cfg = {
    presencial:   { label: 'Presencial',   bg: 'bg-slate-100', text: 'text-slate-700', border: 'border-slate-200', Icon: Calendar },
    videollamada: { label: 'Videollamada', bg: 'bg-indigo-50/80', text: 'text-indigo-700', border: 'border-indigo-200/60', Icon: Video },
    ambas:        { label: 'Presencial + Video', bg: 'bg-emerald-50/80', text: 'text-emerald-800', border: 'border-emerald-200/60', Icon: Monitor },
  }[modality] ?? { label: modality, bg: 'bg-slate-100', text: 'text-slate-700', border: 'border-slate-200', Icon: Calendar }

  const IconComp = cfg.Icon

  return (
    <span className={`inline-flex items-center gap-1.5 font-semibold rounded-full border ${cfg.bg} ${cfg.text} ${cfg.border} ${compact ? 'text-[10px] px-2 py-0.5' : 'text-xs px-2.5 py-1'}`}>
      <IconComp size={compact ? 10 : 12} className="shrink-0" />
      <span>{cfg.label}</span>
    </span>
  )
}

function CancellationBadge({ policy, compact = false }: { policy?: string; compact?: boolean }) {
  if (!policy) return null
  const labels: Record<string, { label: string; text: string; bg: string; border: string }> = {
    '2h':    { label: 'Cancelación 2h', text: 'text-slate-600', bg: 'bg-slate-100', border: 'border-slate-200' },
    '8h':    { label: 'Cancelación 8h', text: 'text-slate-600', bg: 'bg-slate-100', border: 'border-slate-200' },
    '24h':   { label: 'Cancelación 24h', text: 'text-slate-600', bg: 'bg-slate-100', border: 'border-slate-200' },
    'never': { label: 'Sin cancelación', text: 'text-amber-800', bg: 'bg-amber-50', border: 'border-amber-200/60' },
  }
  const cfg = labels[policy] ?? { label: policy, text: 'text-slate-600', bg: 'bg-slate-100', border: 'border-slate-200' }
  return (
    <span className={`inline-flex items-center gap-1 font-medium rounded-full border ${cfg.bg} ${cfg.text} ${cfg.border} ${compact ? 'text-[10px] px-2 py-0.5' : 'text-xs px-2.5 py-1'}`}>
      <AlertCircle size={compact ? 10 : 11} className="shrink-0" />
      <span>{cfg.label}</span>
    </span>
  )
}

export default function ServicesGrid({
  services,
  gridSize,
  togglingId,
  onEditClick,
  onToggleActive,
  onDeleteService,
}: ServicesGridProps) {
  // Grid layout class based on size option
  const gridLayoutClass = {
    sm: 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3.5',
    md: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4.5',
    lg: 'grid-cols-1 md:grid-cols-2 gap-6',
  }[gridSize]

  return (
    <div className={`grid ${gridLayoutClass}`}>
      {services.map(service => {
        const { color, cleanDesc } = parseDescriptionAndColor(service.description)
        const savedImagesJson = typeof window !== 'undefined' ? localStorage.getItem(`service_images_${service.id}`) : null
        let imagePreview: string | null = null
        if (savedImagesJson) {
          try {
            const arr = JSON.parse(savedImagesJson)
            if (Array.isArray(arr) && arr.length > 0) imagePreview = arr[0]
          } catch { imagePreview = null }
        }

        // ================= COMPACT SIZE (sm) =================
        if (gridSize === 'sm') {
          return (
            <div
              key={service.id}
              className={`bg-white rounded-xl border border-slate-200/80 p-3.5 flex flex-col justify-between shadow-xs hover:shadow-md transition-all relative overflow-hidden ${!service.is_active ? 'opacity-65 bg-slate-50/50' : ''}`}
            >
              {/* Color accent bar top */}
              <div className="absolute top-0 left-0 right-0 h-1" style={{ backgroundColor: color || '#64748b' }} />

              <div className="space-y-2 mt-1">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="font-semibold text-slate-900 text-xs leading-snug line-clamp-2" title={service.name}>
                    {service.name}
                  </h4>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={service.is_active}
                    disabled={togglingId === service.id}
                    onClick={() => onToggleActive(service)}
                    className="relative shrink-0 w-8 h-4.5 rounded-full transition-colors focus:outline-none cursor-pointer border-none"
                    style={{ backgroundColor: service.is_active ? 'var(--vp-coral)' : '#cbd5e1' }}
                  >
                    <span
                      className="absolute top-0.5 w-3.5 h-3.5 rounded-full bg-white transition-all shadow-xs"
                      style={{ left: service.is_active ? 15 : 2 }}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between text-slate-500 text-[11px]">
                  <span className="flex items-center gap-1 font-medium">
                    <Clock size={11} className="text-slate-400" />
                    {service.duration_minutes} min
                  </span>
                  <span className="font-bold text-slate-900 text-sm">
                    {formatCurrency(service.price)}
                  </span>
                </div>

                <div className="flex items-center gap-1 flex-wrap pt-0.5">
                  <ClinicalCategoryBadge category={service.clinical_category} compact />
                  <ModalityBadge modality={service.modality ?? 'presencial'} compact />
                  {service.is_emergency && (
                    <span className="text-[9.5px] font-bold text-red-700 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded-full inline-flex items-center gap-0.5">
                      <AlertTriangle size={9} /> 24/7
                    </span>
                  )}
                  {!!(service.location_address?.trim() || (service.location_lat != null && service.location_lng != null)) && (
                    <span className="text-[9.5px] font-semibold text-rose-700 bg-rose-50 border border-rose-200/80 px-1.5 py-0.5 rounded-full inline-flex items-center gap-0.5" title={service.location_address ?? 'Ubicación física configurada en mapa'}>
                      <MapPin size={9} className="text-rose-500 shrink-0" />
                      <span>{service.location_address ? service.location_address : 'En mapa'}</span>
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 mt-3">
                <span className="text-[10px] font-medium text-slate-400">
                  {service.is_home_service ? '🏠 Domicilio' : '🏥 Local'}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => onEditClick(service)}
                    className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors border-none bg-transparent cursor-pointer"
                    title="Editar"
                  >
                    <Edit2 size={13} />
                  </button>
                  <button
                    onClick={() => onDeleteService(service)}
                    className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors border-none bg-transparent cursor-pointer"
                    title="Eliminar"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            </div>
          )
        }

        // ================= MEDIUM SIZE (md) =================
        if (gridSize === 'md') {
          return (
            <div
              key={service.id}
              className={`bg-white rounded-2xl border border-slate-200/80 p-4.5 flex flex-col justify-between shadow-xs hover:shadow-md transition-all relative overflow-hidden ${!service.is_active ? 'opacity-65 bg-slate-50/50' : ''}`}
            >
              {/* Header with color indicator pill */}
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color || '#64748b' }} />
                    <h4 className="font-bold text-slate-900 text-sm leading-snug line-clamp-1">
                      {service.name}
                    </h4>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={service.is_active}
                    disabled={togglingId === service.id}
                    onClick={() => onToggleActive(service)}
                    className="relative shrink-0 w-9 h-5 rounded-full transition-colors focus:outline-none cursor-pointer border-none"
                    style={{ backgroundColor: service.is_active ? 'var(--vp-coral)' : '#cbd5e1' }}
                  >
                    <span
                      className="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all shadow-xs"
                      style={{ left: service.is_active ? 17 : 2 }}
                    />
                  </button>
                </div>

                {cleanDesc && (
                  <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                    {cleanDesc}
                  </p>
                )}

                {/* Price & Specs */}
                <div className="bg-slate-50/80 rounded-xl p-3 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] uppercase font-semibold tracking-wider text-slate-400 block">Precio</span>
                    <span className="font-extrabold text-slate-900 text-base">
                      {formatCurrency(service.price)}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] uppercase font-semibold tracking-wider text-slate-400 block">Duración</span>
                    <span className="font-semibold text-slate-700 text-xs flex items-center gap-1 justify-end">
                      <Clock size={12} className="text-slate-400" />
                      {service.duration_minutes} min
                    </span>
                  </div>
                </div>

                {/* Badges */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <ModalityBadge modality={service.modality ?? 'presencial'} compact />
                  <CancellationBadge policy={service.cancellation_policy} compact />
                  {service.is_emergency && (
                    <span className="text-[10px] font-bold text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                      <AlertTriangle size={10} /> Urgencia 24/7
                    </span>
                  )}
                  {!!(service.location_address?.trim() || (service.location_lat != null && service.location_lng != null)) && (
                    <span className="text-[10px] font-semibold text-rose-700 bg-rose-50 border border-rose-200/80 px-2 py-0.5 rounded-full inline-flex items-center gap-1" title={service.location_address ?? 'Ubicación física configurada en mapa'}>
                      <MapPin size={10} className="text-rose-500 shrink-0" />
                      <span>{service.location_address ? service.location_address : 'Ubicación en mapa'}</span>
                    </span>
                  )}
                  {service.is_home_service && (
                    <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                      <MapPin size={10} /> A domicilio
                    </span>
                  )}
                  {!!service.rest_minutes && (
                    <span className="text-[10px] font-medium text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                      <Coffee size={10} /> {service.rest_minutes}m descanso
                    </span>
                  )}
                </div>
              </div>

              {/* Actions Footer */}
              <div className="flex items-center justify-between border-t border-slate-100 pt-3 mt-4">
                <span className={`text-[11px] font-semibold ${service.is_active ? 'text-emerald-700' : 'text-slate-400'}`}>
                  {service.is_active ? '● Activo en agenda' : '○ Inactivo'}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => onEditClick(service)}
                    className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors border-none bg-transparent cursor-pointer flex items-center gap-1.5"
                  >
                    <Edit2 size={13} />
                    <span>Editar</span>
                  </button>
                  <button
                    onClick={() => onDeleteService(service)}
                    className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors border-none bg-transparent cursor-pointer"
                    title="Eliminar"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </div>
          )
        }

        // ================= LARGE SIZE (lg) =================
        return (
          <div
            key={service.id}
            className={`bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col justify-between shadow-xs hover:shadow-md transition-all relative overflow-hidden ${!service.is_active ? 'opacity-65 bg-slate-50/50' : ''}`}
          >
            <div className="space-y-4">
              {/* Header with image preview thumbnail option */}
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  {imagePreview ? (
                    <img
                      src={imagePreview}
                      alt={service.name}
                      className="w-14 h-14 rounded-xl object-cover border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div
                      className="w-12 h-12 rounded-xl flex items-center justify-center text-white shrink-0 shadow-xs"
                      style={{ backgroundColor: color || 'var(--vp-coral)' }}
                    >
                      <Stethoscope size={22} strokeWidth={2} />
                    </div>
                  )}
                  <div>
                    <h4 className="font-bold text-slate-900 text-base leading-tight">
                      {service.name}
                    </h4>
                    <span className="text-xs text-slate-400 font-medium">
                      {service.duration_minutes} minutos
                    </span>
                  </div>
                </div>

                <div className="text-right flex flex-col items-end gap-1">
                  <span className="font-black text-slate-900 text-xl block">
                    {formatCurrency(service.price)}
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={service.is_active}
                    disabled={togglingId === service.id}
                    onClick={() => onToggleActive(service)}
                    className="relative shrink-0 w-10 h-5.5 rounded-full transition-colors focus:outline-none cursor-pointer border-none mt-1.5"
                    style={{ backgroundColor: service.is_active ? 'var(--vp-coral)' : '#cbd5e1' }}
                  >
                    <span
                      className="absolute top-0.5 w-4.5 h-4.5 rounded-full bg-white transition-all shadow-xs"
                      style={{ left: service.is_active ? 20 : 2 }}
                    />
                  </button>
                </div>
              </div>

              {/* Description */}
              {cleanDesc ? (
                <p className="text-xs text-slate-600 leading-relaxed bg-slate-50/60 p-3 rounded-xl border border-slate-100">
                  {cleanDesc}
                </p>
              ) : (
                <p className="text-xs text-slate-400 italic">Sin descripción adicional.</p>
              )}

              {/* Badges Grid */}
              <div className="flex items-center gap-2 flex-wrap pt-1">
                <ModalityBadge modality={service.modality ?? 'presencial'} />
                <CancellationBadge policy={service.cancellation_policy} />
                {service.is_emergency && (
                  <span className="text-xs font-bold text-red-700 bg-red-50 border border-red-200 px-2.5 py-1 rounded-full inline-flex items-center gap-1">
                    <AlertTriangle size={12} /> Urgencia 24/7
                  </span>
                )}
                {!!(service.location_address?.trim() || (service.location_lat != null && service.location_lng != null)) && (
                  <span className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200/80 px-2.5 py-1 rounded-full inline-flex items-center gap-1" title={service.location_address ?? 'Ubicación física configurada en mapa'}>
                    <MapPin size={12} className="text-rose-500 shrink-0" />
                    <span>{service.location_address ? service.location_address : 'Ubicación en mapa'}</span>
                  </span>
                )}
                {service.is_home_service && (
                  <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full inline-flex items-center gap-1">
                    <MapPin size={12} /> Atendido a domicilio
                  </span>
                )}
                {service.is_bundleable && (
                  <span className="text-xs font-medium text-slate-600 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-full inline-flex items-center gap-1">
                    <CheckCircle2 size={12} className="text-slate-500" /> Facturación combinable
                  </span>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between border-t border-slate-100 pt-3.5 mt-5">
              <div className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${service.is_active ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                <span className="text-xs font-medium text-slate-500">
                  {service.is_active ? 'Disponible para pacientes' : 'Oculto en catálogo'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => onEditClick(service)}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 rounded-xl transition-all border-none cursor-pointer flex items-center gap-1.5"
                >
                  <Edit2 size={13} />
                  <span>Editar servicio</span>
                </button>
                <button
                  onClick={() => onDeleteService(service)}
                  className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors border-none bg-transparent cursor-pointer"
                  title="Eliminar servicio"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
