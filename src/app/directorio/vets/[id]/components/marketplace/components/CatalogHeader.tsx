'use client'

import React from 'react'
import { Grid, List } from 'lucide-react'
import { VpSelect } from '@/components/shared/VpSelect'
import type { SortByOption } from '../types'

interface CatalogHeaderProps {
  filteredCount: number
  totalCount: number
  sortBy: SortByOption
  onSortByChange: (sort: SortByOption) => void
  viewMode: 'grid' | 'list'
  onViewModeChange: (mode: 'grid' | 'list') => void
}

const SORT_OPTIONS = [
  { value: 'featured', label: 'Destacados / Recomendados' },
  { value: 'price_asc', label: 'Precio: de menor a mayor' },
  { value: 'price_desc', label: 'Precio: de mayor a menor' },
  { value: 'rating', label: 'Mejor valorados' },
  { value: 'duration_asc', label: 'Duración: menor a mayor' },
]

export function CatalogHeader({
  filteredCount,
  totalCount,
  sortBy,
  onSortByChange,
  viewMode,
  onViewModeChange,
}: CatalogHeaderProps) {
  return (
    <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3 text-xs">
      <div className="text-slate-600 font-semibold">
        <span>
          Mostrando <strong className="text-slate-900">{filteredCount}</strong> de {totalCount}{' '}
          servicios disponibles
        </span>
      </div>

      <div className="flex items-center gap-3">
        {/* Selector de Ordenamiento con VpSelect */}
        <div className="flex items-center gap-1.5 min-w-[210px]">
          <span className="text-slate-400 font-medium hidden sm:inline shrink-0">Ordenar:</span>
          <div className="flex-1">
            <VpSelect
              value={sortBy}
              onChange={(val) => onSortByChange(val as SortByOption)}
              options={SORT_OPTIONS}
              size="sm"
            />
          </div>
        </div>

        {/* Toggle de Vista Grid / Lista */}
        <div className="flex items-center border border-slate-200 rounded-lg p-0.5 bg-slate-50">
          <button
            type="button"
            onClick={() => onViewModeChange('grid')}
            className={`p-1 rounded cursor-pointer ${
              viewMode === 'grid'
                ? 'bg-white shadow-2xs text-vp-coral'
                : 'text-slate-400 hover:text-slate-600'
            }`}
            title="Vista Cuadrícula"
            aria-label="Vista Cuadrícula"
          >
            <Grid size={14} />
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange('list')}
            className={`p-1 rounded cursor-pointer ${
              viewMode === 'list'
                ? 'bg-white shadow-2xs text-vp-coral'
                : 'text-slate-400 hover:text-slate-600'
            }`}
            title="Vista Lista Detallada"
            aria-label="Vista Lista Detallada"
          >
            <List size={14} />
          </button>
        </div>
      </div>
    </div>
  )
}
