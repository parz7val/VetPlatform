'use client'

import React from 'react'
import {
  Trash2,
  Edit3,
  ArrowRight,
  Shield,
  Eye,
  MousePointer,
  MapPin,
} from 'lucide-react'
import type { PromoBanner } from '@/types'
import {
  DEFAULT_BANNER_GRADIENT,
  DEFAULT_BANNER_IMAGE,
  getPlacementCardLabel,
} from './constants'

interface PromoBannerCardProps {
  banner: PromoBanner
  index: number
  onEdit: (banner: PromoBanner) => void
  onToggleStatus: (banner: PromoBanner) => void
  onDelete: (id: string) => void
}

export function PromoBannerCard({
  banner,
  index,
  onEdit,
  onToggleStatus,
  onDelete,
}: PromoBannerCardProps) {
  const placementText = getPlacementCardLabel(banner.placementLocation)

  return (
    <div
      className={`rounded-3xl border transition-all duration-300 overflow-hidden ${
        banner.isActive
          ? 'bg-white border-slate-200 shadow-sm hover:shadow-md'
          : 'bg-slate-50/60 border-slate-200 opacity-60'
      }`}
    >
      {/* Card Meta Top Header (Placement Location & Status) */}
      <div className="bg-slate-100/80 px-6 py-2.5 border-b border-slate-200/60 flex items-center justify-between flex-wrap gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 font-black text-[10px] uppercase bg-slate-900 text-white px-2.5 py-0.5 rounded-full">
            <MapPin size={10} />
            <span>Diapositiva #{index + 1}</span>
          </span>
          <span className="text-[11px] font-extrabold text-[var(--vp-coral)] bg-red-50 px-2.5 py-0.5 rounded-full border border-red-100">
            Área: {placementText}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`w-2.5 h-2.5 rounded-full ${banner.isActive ? 'bg-emerald-500' : 'bg-slate-300'}`}
          />
          <span className="text-[11px] font-extrabold uppercase text-slate-600">
            {banner.isActive ? 'Activo en Vivo' : 'Pausado'}
          </span>
        </div>
      </div>

      {/* Card Body: REAL MINIATURE REPLICA OF THE OWNER DASHBOARD SLIDE */}
      <div className="p-5 sm:p-6">
        <div
          className={`w-full bg-gradient-to-r ${banner.bgGradient || DEFAULT_BANNER_GRADIENT} border border-red-100/80 rounded-3xl p-5 shadow-xs flex items-center justify-between gap-4 relative overflow-hidden`}
        >
          {/* Left Content Area */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-7 h-7 rounded-full bg-amber-100/70 text-amber-600 flex items-center justify-center shrink-0 border border-amber-200/60">
                <Shield size={14} />
              </div>
              <span className="bg-red-100/80 text-red-600 text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full tracking-wider">
                {banner.tag}
              </span>
            </div>

            <h4 className="m-0 text-base sm:text-lg font-black text-slate-900 leading-snug">
              {banner.title}
            </h4>

            <p className="m-0 text-xs text-slate-600 leading-relaxed font-medium mt-1 max-w-md line-clamp-2">
              {banner.subtitle}
            </p>

            <div className="mt-3 flex items-center gap-3 flex-wrap">
              <span className="inline-flex items-center gap-1.5 bg-[var(--vp-coral)] text-white font-bold text-xs px-4 py-2 rounded-full shadow-xs">
                <span>{banner.ctaText}</span>
                <ArrowRight size={13} />
              </span>
              <span className="text-[11px] font-bold text-slate-400">
                Destino:{' '}
                <code className="text-slate-600 font-mono bg-white/80 px-2 py-0.5 rounded-md border border-slate-200">
                  {banner.ctaUrl}
                </code>
              </span>
            </div>
          </div>

          {/* Right Pet Photo Replica */}
          <div className="shrink-0 hidden sm:flex items-center justify-center w-28 h-24 relative">
            <div className="absolute w-20 h-20 rounded-full bg-red-100/60 right-0 top-1/2 -translate-y-1/2 -z-0" />
            <img
              src={banner.imageUrl || DEFAULT_BANNER_IMAGE}
              alt={banner.title}
              className="w-20 h-20 rounded-full object-cover relative z-10 border-2 border-white shadow-sm"
            />
          </div>
        </div>

        {/* Footer Metrics & Real Action Buttons */}
        <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-4 text-xs text-slate-500 font-bold">
            <span className="inline-flex items-center gap-1 text-slate-600">
              <Eye size={14} className="text-slate-400" />
              <span>{banner.viewsCount ?? 0} Vistas</span>
            </span>
            <span>·</span>
            <span className="inline-flex items-center gap-1 text-slate-600">
              <MousePointer size={14} className="text-slate-400" />
              <span>{banner.clicksCount ?? 0} Clics</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onEdit(banner)}
              className="inline-flex items-center gap-1 py-1.5 px-3.5 rounded-xl font-extrabold text-xs bg-slate-100 text-slate-700 hover:bg-slate-200 border-none cursor-pointer transition-all"
            >
              <Edit3 size={13} />
              <span>Editar Banner</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleStatus(banner)}
              className={`py-1.5 px-3.5 rounded-xl font-extrabold text-xs cursor-pointer border-none transition-all ${
                banner.isActive
                  ? 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                  : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
              }`}
            >
              {banner.isActive ? 'Pausar' : 'Activar'}
            </button>

            <button
              type="button"
              onClick={() => onDelete(banner.id)}
              className="p-2 text-slate-400 hover:text-red-600 bg-slate-50 hover:bg-red-50 rounded-xl border border-slate-200 cursor-pointer transition-all"
              title="Eliminar banner"
            >
              <Trash2 size={15} />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
