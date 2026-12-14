'use client'

import React from 'react'
import { Filter, X } from 'lucide-react'
import { VpSelect } from '@/components/shared/VpSelect'
import { CLINICAL_CATEGORIES } from '@/services/vet/services.utils'
import { MODALITY_CONFIG } from '../types'

interface MobileFilterDrawerProps {
  isOpen: boolean
  onClose: () => void
  selectedCategory: string
  onSelectCategory: (cat: string) => void
  categoryCounts: Record<string, number>
  selectedModalities: string[]
  onToggleModality: (mod: string) => void
  priceMin: string
  onPriceMinChange: (val: string) => void
  priceMax: string
  onPriceMaxChange: (val: string) => void
  onClearFilters: () => void
  filteredCount: number
}

export function MobileFilterDrawer({
  isOpen,
  onClose,
  selectedCategory,
  onSelectCategory,
  categoryCounts,
  selectedModalities,
  onToggleModality,
  priceMin,
  onPriceMinChange,
  priceMax,
  onPriceMaxChange,
  onClearFilters,
  filteredCount,
}: MobileFilterDrawerProps) {
  if (!isOpen) return null

  const categoryOptions = [
    { value: 'all', label: `Todos los servicios (${categoryCounts.all || 0})` },
    ...Object.entries(CLINICAL_CATEGORIES).map(([key, cat]) => ({
      value: key,
      label: `${cat.label} (${categoryCounts[key] || 0})`,
    })),
  ]

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex justify-end lg:hidden animate-fade-in">
      <div className="w-full max-w-xs bg-white h-full p-6 space-y-6 overflow-y-auto shadow-2xl flex flex-col justify-between">
        <div className="space-y-6">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
              <Filter size={16} className="text-vp-coral" /> Filtros
            </h3>
            <button
              type="button"
              onClick={onClose}
              className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              aria-label="Cerrar filtros"
            >
              <X size={18} />
            </button>
          </div>

          {/* Categorías con VpSelect */}
          <div className="space-y-2">
            <span className="text-xs font-bold text-slate-800 block">Categoría</span>
            <VpSelect
              value={selectedCategory}
              onChange={onSelectCategory}
              options={categoryOptions}
              size="sm"
            />
          </div>

          {/* Modalidad */}
          <div className="space-y-2">
            <span className="text-xs font-bold text-slate-800 block">Modalidad</span>
            <div className="space-y-1.5">
              {Object.entries(MODALITY_CONFIG).map(([key, cfg]) => (
                <label key={key} className="flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={selectedModalities.includes(key)}
                    onChange={() => onToggleModality(key)}
                    className="rounded border-slate-300 text-vp-coral"
                  />
                  <span>{cfg.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Rango de Precio */}
          <div className="space-y-2">
            <span className="text-xs font-bold text-slate-800 block">Precio</span>
            <div className="flex gap-2">
              <input
                type="number"
                placeholder="Mín $"
                value={priceMin}
                onChange={(e) => onPriceMinChange(e.target.value)}
                className="w-1/2 p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
              />
              <input
                type="number"
                placeholder="Máx $"
                value={priceMax}
                onChange={(e) => onPriceMaxChange(e.target.value)}
                className="w-1/2 p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
              />
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 flex gap-2">
          <button
            type="button"
            onClick={onClearFilters}
            className="w-1/2 py-2.5 bg-slate-100 text-slate-700 font-bold text-xs rounded-xl cursor-pointer border-none"
          >
            Limpiar
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-1/2 py-2.5 bg-vp-coral text-white font-bold text-xs rounded-xl cursor-pointer border-none"
          >
            Ver ({filteredCount})
          </button>
        </div>
      </div>
    </div>
  )
}
