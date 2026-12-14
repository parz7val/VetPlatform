'use client'

import React, { useState } from 'react'
import type { HealthTip } from '@/types'
import type { DashboardPet } from './PetSummaryWidget'
import { ArrowRight } from 'lucide-react'

export interface HealthTipCardProps {
  tip: HealthTip
  pet?: Pick<DashboardPet, 'id' | 'name' | 'photo_url' | 'species'> | null
  index?: number
}

const CATEGORY_MAP: Record<string, { label: string; badgeClass: string; image: string }> = {
  higiene: {
    label: 'HIGIENE',
    badgeClass: 'bg-red-50 text-red-500 border border-red-100',
    image: 'https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?auto=format&fit=crop&w=600&q=80',
  },
  juego: {
    label: 'JUEGO',
    badgeClass: 'bg-indigo-50 text-indigo-500 border border-indigo-100',
    image: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=600&q=80',
  },
  ejercicio: {
    label: 'EJERCICIO',
    badgeClass: 'bg-amber-50 text-amber-600 border border-amber-100',
    image: 'https://images.unsplash.com/photo-1530281700549-e82e7bf110d6?auto=format&fit=crop&w=600&q=80',
  },
  salud: {
    label: 'SALUD',
    badgeClass: 'bg-blue-50 text-blue-600 border border-blue-100',
    image: 'https://images.unsplash.com/photo-1537151608828-ea2b11777ee8?auto=format&fit=crop&w=600&q=80',
  },
  nutricion: {
    label: 'NUTRICIÓN',
    badgeClass: 'bg-emerald-50 text-emerald-600 border border-emerald-100',
    image: 'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?auto=format&fit=crop&w=600&q=80',
  },
  prevencion: {
    label: 'PREVENCIÓN',
    badgeClass: 'bg-purple-50 text-purple-600 border border-purple-100',
    image: 'https://images.unsplash.com/photo-1576201836106-db1758fd1c97?auto=format&fit=crop&w=600&q=80',
  },
}

function resolveCategory(tipId: string, title: string, index = 0) {
  const combined = `${tipId} ${title}`.toLowerCase()
  if (combined.includes('higien') || combined.includes('cepill') || combined.includes('pelaje') || combined.includes('baño') || combined.includes('groom')) {
    return CATEGORY_MAP.higiene
  }
  if (combined.includes('juego') || combined.includes('juguet') || combined.includes('diversi') || combined.includes('estimul')) {
    return CATEGORY_MAP.juego
  }
  if (combined.includes('ejercicio') || combined.includes('paseo') || combined.includes('caminar') || combined.includes('activid')) {
    return CATEGORY_MAP.ejercicio
  }
  if (combined.includes('nutri') || combined.includes('diet') || combined.includes('comid') || combined.includes('alimento') || combined.includes('peso')) {
    return CATEGORY_MAP.nutricion
  }
  if (combined.includes('prevenc') || combined.includes('vacun') || combined.includes('desparasit') || combined.includes('control') || combined.includes('veterinar')) {
    return CATEGORY_MAP.prevencion
  }
  if (combined.includes('salud') || combined.includes('dental') || combined.includes('oido') || combined.includes('ojo')) {
    return CATEGORY_MAP.salud
  }

  const defaultKeys = ['higiene', 'juego', 'ejercicio', 'nutricion']
  return CATEGORY_MAP[defaultKeys[index % defaultKeys.length]]
}

export default function HealthTipCard({ tip, pet, index = 0 }: HealthTipCardProps) {
  const [expanded, setExpanded] = useState(false)
  const categoryInfo = resolveCategory(tip.id, tip.title, index)

  // Use category stock image as default for tip illustration
  const displayImage = pet?.photo_url || categoryInfo.image

  return (
    <div className="bg-white rounded-3xl border border-slate-100 p-4 shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between h-full group">
      {/* Top Section: Square Proportioned Image + Category Badge + Title & Content */}
      <div className="flex flex-col">
        {/* Top: Square/Boxy Image with Category Badge */}
        <div className="relative w-full aspect-square rounded-2xl overflow-hidden mb-3.5 bg-slate-100 border border-slate-100 shrink-0">
          <img
            src={displayImage}
            alt={tip.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
          <div className="absolute top-2.5 left-2.5">
            <span
              className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider backdrop-blur-xs shadow-xs ${categoryInfo.badgeClass}`}
            >
              {categoryInfo.label}
            </span>
          </div>
        </div>

        {/* Details: Title & Description */}
        <div className="flex flex-col">
          <h4 className="m-0 text-slate-900 font-extrabold text-sm sm:text-[15px] leading-snug mb-1.5 line-clamp-2">
            {tip.title}
          </h4>

          <p
            className={`m-0 text-slate-500 text-xs sm:text-[13px] leading-relaxed font-medium transition-all duration-200 ${
              expanded ? 'line-clamp-none' : 'line-clamp-3'
            }`}
          >
            {tip.content}
          </p>
        </div>
      </div>

      {/* Bottom Footer: Pet Avatar & Name + CTA */}
      <div className="flex items-center justify-between pt-3 mt-3.5 border-t border-slate-100/80">
        {pet ? (
          <div className="flex items-center gap-1.5 min-w-0">
            {pet.photo_url ? (
              <img
                src={pet.photo_url}
                alt={pet.name}
                className="w-5 h-5 rounded-full object-cover shrink-0 ring-1 ring-slate-200"
              />
            ) : (
              <div className="w-5 h-5 rounded-full bg-red-100 text-[var(--vp-coral)] flex items-center justify-center text-[10px] shrink-0 font-bold">
                {pet.name.charAt(0)}
              </div>
            )}
            <span className="text-xs font-semibold text-slate-700 truncate max-w-[85px]">
              {pet.name}
            </span>
          </div>
        ) : (
          <span className="text-xs font-medium text-slate-400">VetPlatform</span>
        )}

        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          className="inline-flex items-center gap-1 text-xs font-bold text-[var(--vp-coral)] hover:text-red-600 transition-colors cursor-pointer bg-transparent border-none p-0 shrink-0 ml-auto"
        >
          <span>{expanded ? 'Ver menos' : 'Ver más'}</span>
          <ArrowRight size={13} className={expanded ? '-rotate-90 transition-transform' : 'transition-transform'} />
        </button>
      </div>
    </div>
  )
}

