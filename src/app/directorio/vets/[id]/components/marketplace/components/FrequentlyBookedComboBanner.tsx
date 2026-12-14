'use client'

import React from 'react'
import { Tag, ShoppingBag, Stethoscope } from 'lucide-react'
import { formatCurrency } from '@/lib/utils/currency'
import type { FrequentlyBookedPack, EnrichedMedicalService } from '../types'
import { CATEGORY_ICONS } from '../types'

interface FrequentlyBookedComboBannerProps {
  pack: FrequentlyBookedPack | null
  isVisible: boolean
  onSelectService: (service: EnrichedMedicalService) => void
  onBookService: (serviceId: string) => void
}

export function FrequentlyBookedComboBanner({
  pack,
  isVisible,
  onSelectService,
  onBookService,
}: FrequentlyBookedComboBannerProps) {
  if (!pack || !isVisible) return null

  return (
    <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-2xs relative overflow-hidden">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        {/* Contenido del Combo */}
        <div className="space-y-3 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md">
              Frecuentemente Agendados Juntos
            </span>
            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 flex items-center gap-1">
              <Tag size={11} /> Ahorra {pack.discountPercent}%
            </span>
          </div>

          <h3 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
            Pack Preventivo: {pack.items.map((i) => i.name).join(' + ')}
          </h3>

          {/* Items visuales conectados con "+" */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            {pack.items.map((item, idx) => {
              const CatIcon =
                item.clinical_category && CATEGORY_ICONS[item.clinical_category]
                  ? CATEGORY_ICONS[item.clinical_category]
                  : Stethoscope
              return (
                <React.Fragment key={item.id}>
                  <div
                    onClick={() => onSelectService(item)}
                    className="bg-slate-50 px-3.5 py-2 rounded-xl border border-slate-200 shadow-2xs cursor-pointer hover:border-slate-300 transition-all flex items-center gap-2.5"
                  >
                    <div className="w-8 h-8 rounded-lg bg-white text-slate-700 flex items-center justify-center border border-slate-200">
                      <CatIcon size={15} className="text-vp-coral" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-800 line-clamp-1">{item.name}</p>
                      <p className="text-[11px] text-slate-500 font-semibold">
                        {formatCurrency(item.price)}
                      </p>
                    </div>
                  </div>
                  {idx < pack.items.length - 1 && (
                    <span className="text-slate-400 font-bold text-base">+</span>
                  )}
                </React.Fragment>
              )
            })}
          </div>
        </div>

        {/* Precio del Pack y CTA VetPlatform */}
        <div className="lg:border-l lg:border-slate-100 lg:pl-6 flex flex-col justify-center shrink-0 space-y-2 bg-slate-50 p-4 rounded-2xl border border-slate-200/80">
          <div className="text-left sm:text-right">
            <span className="text-[11px] text-slate-400 line-through block">
              Precio regular: {formatCurrency(pack.totalRawPrice)}
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-extrabold text-slate-900">
                {formatCurrency(pack.packPrice)}
              </span>
              <span className="text-xs font-bold text-emerald-600">
                (Ahorras {formatCurrency(pack.savings)})
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onBookService(pack.items[0].id)}
            className="w-full py-2.5 px-4 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 bg-vp-coral hover:bg-vp-coral-dark text-white shadow-xs transition-colors cursor-pointer border-none"
          >
            <ShoppingBag size={14} />
            <span>Agendar Pack Combinado</span>
          </button>
        </div>
      </div>
    </div>
  )
}
