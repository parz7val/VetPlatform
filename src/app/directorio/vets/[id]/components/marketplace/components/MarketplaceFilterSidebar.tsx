'use client'

import React from 'react'
import { Filter, Star, Zap, Tag, Stethoscope } from 'lucide-react'
import { CLINICAL_CATEGORIES } from '@/services/vet/services.utils'
import { CATEGORY_ICONS, MODALITY_CONFIG } from '../types'

interface MarketplaceFilterSidebarProps {
  activeFiltersCount: number
  onClearFilters: () => void
  selectedCategory: string
  onSelectCategory: (cat: string) => void
  categoryCounts: Record<string, number>
  selectedModalities: string[]
  onToggleModality: (mod: string) => void
  minRating: number
  onToggleMinRating: (rating: number) => void
  priceMin: string
  onPriceMinChange: (val: string) => void
  priceMax: string
  onPriceMaxChange: (val: string) => void
  onlyImmediate: boolean
  onToggleImmediate: (val: boolean) => void
  onlyBundles: boolean
  onToggleBundles: (val: boolean) => void
}

export function MarketplaceFilterSidebar({
  activeFiltersCount,
  onClearFilters,
  selectedCategory,
  onSelectCategory,
  categoryCounts,
  selectedModalities,
  onToggleModality,
  minRating,
  onToggleMinRating,
  priceMin,
  onPriceMinChange,
  priceMax,
  onPriceMaxChange,
  onlyImmediate,
  onToggleImmediate,
  onlyBundles,
  onToggleBundles,
}: MarketplaceFilterSidebarProps) {
  return (
    <aside className="hidden lg:block bg-white rounded-2xl border border-slate-200 p-5 space-y-6 shadow-2xs sticky top-24">
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <h4 className="font-extrabold text-xs uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
          <Filter size={14} className="text-vp-coral" /> Filtros
        </h4>
        {activeFiltersCount > 0 && (
          <button
            type="button"
            onClick={onClearFilters}
            className="text-[11px] font-bold text-vp-coral hover:underline cursor-pointer"
          >
            Limpiar ({activeFiltersCount})
          </button>
        )}
      </div>

      {/* 1. Categoría Clínica */}
      <div className="space-y-2.5">
        <span className="text-xs font-extrabold text-slate-800 block">Categoría</span>
        <div className="space-y-1 text-xs">
          <button
            type="button"
            onClick={() => onSelectCategory('all')}
            className={`w-full text-left px-2.5 py-1.5 rounded-lg flex items-center justify-between font-semibold transition-colors cursor-pointer ${
              selectedCategory === 'all'
                ? 'bg-vp-coral-soft text-vp-coral font-bold'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <span>Todos los servicios</span>
            <span className="text-[10px] text-slate-400">({categoryCounts.all || 0})</span>
          </button>

          {Object.entries(CLINICAL_CATEGORIES).map(([key, cat]) => {
            const count = categoryCounts[key] || 0
            if (count === 0) return null
            const isSelected = selectedCategory === key
            const CatIcon = CATEGORY_ICONS[key] || Stethoscope
            return (
              <button
                key={key}
                type="button"
                onClick={() => onSelectCategory(key)}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg flex items-center justify-between font-medium transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-vp-coral-soft text-vp-coral font-bold'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-2 truncate">
                  <CatIcon size={13} className={isSelected ? 'text-vp-coral' : 'text-slate-400'} />
                  <span className="truncate">{cat.label}</span>
                </span>
                <span className="text-[10px] text-slate-400 shrink-0">({count})</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* 2. Modalidad de Atención */}
      <div className="space-y-2.5 pt-3 border-t border-slate-100">
        <span className="text-xs font-extrabold text-slate-800 block">Modalidad</span>
        <div className="space-y-1.5 text-xs">
          {Object.entries(MODALITY_CONFIG).map(([key, cfg]) => {
            const checked = selectedModalities.includes(key)
            const Icon = cfg.icon
            return (
              <label
                key={key}
                className="flex items-center gap-2 cursor-pointer text-slate-700 hover:text-slate-900 py-1"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleModality(key)}
                  className="rounded border-slate-300 text-vp-coral focus:ring-vp-coral"
                />
                <Icon size={13} className="text-slate-400" />
                <span className="text-xs">{cfg.label}</span>
              </label>
            )
          })}
        </div>
      </div>

      {/* 3. Valoración */}
      <div className="space-y-2.5 pt-3 border-t border-slate-100">
        <span className="text-xs font-extrabold text-slate-800 block">Valoración</span>
        <div className="space-y-1 text-xs">
          {[5, 4, 3].map((stars) => (
            <button
              key={stars}
              type="button"
              onClick={() => onToggleMinRating(stars)}
              className={`w-full text-left px-2 py-1 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer ${
                minRating === stars
                  ? 'bg-vp-coral-soft font-bold text-vp-coral'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-0.5 text-vp-coral">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    size={11}
                    className={
                      i < stars
                        ? 'text-vp-coral fill-vp-coral'
                        : 'text-slate-200 fill-slate-200'
                    }
                  />
                ))}
              </div>
              <span className="text-[11px] text-slate-600">
                {stars === 5 ? '5 estrellas' : 'o más'}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* 4. Rango de Precio */}
      <div className="space-y-2.5 pt-3 border-t border-slate-100">
        <span className="text-xs font-extrabold text-slate-800 block">Rango de Precio</span>
        <div className="flex items-center gap-2">
          <input
            type="number"
            placeholder="Mín $"
            value={priceMin}
            onChange={(e) => onPriceMinChange(e.target.value)}
            className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs outline-none"
          />
          <span className="text-slate-400 text-xs">-</span>
          <input
            type="number"
            placeholder="Máx $"
            value={priceMax}
            onChange={(e) => onPriceMaxChange(e.target.value)}
            className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs outline-none"
          />
        </div>
      </div>

      {/* 5. Ventajas */}
      <div className="space-y-2.5 pt-3 border-t border-slate-100">
        <span className="text-xs font-extrabold text-slate-800 block">Beneficios</span>
        <div className="space-y-2 text-xs">
          <label className="flex items-center gap-2 cursor-pointer text-slate-700 hover:text-slate-900">
            <input
              type="checkbox"
              checked={onlyImmediate}
              onChange={(e) => onToggleImmediate(e.target.checked)}
              className="rounded border-slate-300 text-vp-coral focus:ring-vp-coral"
            />
            <span className="flex items-center gap-1 font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded text-[10px]">
              <Zap size={10} className="text-vp-coral" /> Cupo Inmediato
            </span>
          </label>

          <label className="flex items-center gap-2 cursor-pointer text-slate-700 hover:text-slate-900">
            <input
              type="checkbox"
              checked={onlyBundles}
              onChange={(e) => onToggleBundles(e.target.checked)}
              className="rounded border-slate-300 text-vp-coral focus:ring-vp-coral"
            />
            <span className="flex items-center gap-1 font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded text-[10px]">
              <Tag size={10} className="text-vp-coral" /> Packs de Ahorro
            </span>
          </label>
        </div>
      </div>
    </aside>
  )
}
