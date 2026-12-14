'use client'

import React from 'react'
import {
  PawPrint,
  Dog,
  Cat,
  Store,
  Utensils,
  Tag,
  Bone,
  Sparkles,
  Scissors,
  Percent,
} from 'lucide-react'

export const STORE_CATEGORY_ITEMS = [
  { id: 'todos', label: 'Todos', icon: Store, bg: 'bg-slate-100 text-slate-700' },
  { id: 'Alimentación', label: 'Alimentación', icon: Utensils, bg: 'bg-amber-50 text-amber-600' },
  { id: 'Accesorios', label: 'Accesorios', icon: Tag, bg: 'bg-purple-50 text-purple-600' },
  { id: 'Juguetes', label: 'Snacks & Juguetes', icon: Bone, bg: 'bg-orange-50 text-orange-600' },
  { id: 'Higiene', label: 'Higiene & Belleza', icon: Sparkles, bg: 'bg-sky-50 text-sky-600' },
  { id: 'Servicios', label: 'Servicios', icon: Scissors, bg: 'bg-teal-50 text-teal-600' },
  { id: 'Ofertas', label: 'Ofertas Flash', icon: Percent, bg: 'bg-red-50 text-red-600' }
]

interface StoreCategoryNavProps {
  selectedCategory: string
  onSelectCategory: (cat: string) => void
  speciesFilter: 'all' | 'dog' | 'cat'
  onSelectSpecies: (species: 'all' | 'dog' | 'cat') => void
}

export function StoreCategoryNav({
  selectedCategory,
  onSelectCategory,
  speciesFilter,
  onSelectSpecies,
}: StoreCategoryNavProps) {
  return (
    <section className="max-w-6xl mx-auto px-4 pt-6">
      <div className="flex items-center justify-between pb-3">
        <h3 className="text-sm font-extrabold text-slate-900 tracking-tight">
          Categorías
        </h3>

        {/* Filtro de Especie con Iconos */}
        <div className="flex bg-slate-200/80 p-0.5 rounded-xl text-xs">
          <button
            type="button"
            onClick={() => onSelectSpecies('all')}
            className={`px-2.5 py-1 rounded-lg font-bold transition-all flex items-center gap-1 cursor-pointer border-none ${
              speciesFilter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 bg-transparent'
            }`}
          >
            <PawPrint size={12} />
            <span>Todos</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectSpecies('dog')}
            className={`px-2.5 py-1 rounded-lg font-bold transition-all flex items-center gap-1 cursor-pointer border-none ${
              speciesFilter === 'dog' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 bg-transparent'
            }`}
          >
            <Dog size={12} />
            <span>Perros</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectSpecies('cat')}
            className={`px-2.5 py-1 rounded-lg font-bold transition-all flex items-center gap-1 cursor-pointer border-none ${
              speciesFilter === 'cat' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 bg-transparent'
            }`}
          >
            <Cat size={12} />
            <span>Gatos</span>
          </button>
        </div>
      </div>

      {/* Carrusel de Píldoras de Categoría */}
      <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-none">
        {STORE_CATEGORY_ITEMS.map(cat => {
          const Icon = cat.icon
          const isSelected = selectedCategory === cat.id

          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className={`flex flex-col items-center gap-2 min-w-[76px] sm:min-w-[88px] p-2.5 rounded-2xl border transition-all cursor-pointer group ${
                isSelected 
                  ? 'bg-white border-vp-coral shadow-md ring-2 ring-vp-coral/20' 
                  : 'bg-white border-slate-200/80 hover:border-slate-300 shadow-xs'
              }`}
            >
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-105 ${
                isSelected ? 'bg-vp-coral text-white' : cat.bg
              }`}>
                <Icon size={22} />
              </div>
              <span className={`text-[11px] text-center font-bold leading-tight ${
                isSelected ? 'text-vp-coral font-extrabold' : 'text-slate-600'
              }`}>
                {cat.label}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
