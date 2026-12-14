'use client'

import React from 'react'
import { Search, X, Filter } from 'lucide-react'

interface MarketplaceSearchBarProps {
  vetName: string
  searchQuery: string
  onSearchChange: (query: string) => void
  onClearSearch: () => void
  activeFiltersCount: number
  onOpenMobileFilters: () => void
}

const QUICK_TAGS = [
  'Consulta General',
  'Vacunación',
  'Ecografía',
  'Limpieza Dental',
  'Control Pediátrico',
]

export function MarketplaceSearchBar({
  vetName,
  searchQuery,
  onSearchChange,
  onClearSearch,
  activeFiltersCount,
  onOpenMobileFilters,
}: MarketplaceSearchBarProps) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 space-y-3">
      <div className="flex flex-col sm:flex-row gap-3 items-center">
        {/* Input de Búsqueda */}
        <div className="relative flex-1 w-full">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={`Buscar en los servicios de ${vetName}...`}
            className="w-full pl-9 pr-9 py-2.5 bg-slate-50 hover:bg-slate-100/70 focus:bg-white border border-slate-200 focus:border-vp-coral rounded-xl text-xs sm:text-sm text-slate-800 placeholder-slate-400 outline-none transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={onClearSearch}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded-full cursor-pointer"
              aria-label="Limpiar búsqueda"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Botón Filtros Móvil */}
        <button
          type="button"
          onClick={onOpenMobileFilters}
          className="sm:hidden w-full py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl flex items-center justify-center gap-2 cursor-pointer"
        >
          <Filter size={15} />
          <span>Filtros {activeFiltersCount > 0 && `(${activeFiltersCount})`}</span>
        </button>
      </div>

      {/* Quick Suggestion Tags */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[11px] text-slate-500 font-medium no-scrollbar">
        <span className="shrink-0 text-slate-400 font-bold text-[10px] uppercase tracking-wider">
          Sugerencias:
        </span>
        {QUICK_TAGS.map((tag) => (
          <button
            key={tag}
            type="button"
            onClick={() => onSearchChange(tag)}
            className="shrink-0 px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors border border-slate-200/60 cursor-pointer"
          >
            {tag}
          </button>
        ))}
      </div>
    </div>
  )
}
