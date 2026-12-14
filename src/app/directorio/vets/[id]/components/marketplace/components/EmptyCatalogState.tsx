'use client'

import React from 'react'
import { Search } from 'lucide-react'

interface EmptyCatalogStateProps {
  onClearFilters: () => void
}

export function EmptyCatalogState({ onClearFilters }: EmptyCatalogStateProps) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-4">
      <div className="w-12 h-12 bg-slate-50 rounded-full flex items-center justify-center mx-auto text-slate-400 border border-slate-100">
        <Search size={20} />
      </div>
      <div>
        <h4 className="font-extrabold text-sm text-slate-800">
          No encontramos servicios con esos filtros
        </h4>
        <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
          Prueba cambiando los criterios de búsqueda, ajustando el rango de precio o eliminando los
          filtros activos.
        </p>
      </div>
      <button
        type="button"
        onClick={onClearFilters}
        className="px-4 py-2 bg-vp-coral text-white font-bold text-xs rounded-xl hover:bg-vp-coral-dark transition-all cursor-pointer border-none"
      >
        Restablecer todos los filtros
      </button>
    </div>
  )
}
