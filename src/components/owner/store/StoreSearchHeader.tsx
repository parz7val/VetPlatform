'use client'

import React from 'react'
import { Search, ShoppingCart, X, Package } from 'lucide-react'

export const QUICK_SEARCH_TAGS = [
  'Royal Canin', 'Pienso Natural', 'Snacks Dentales', 'Champú Suave', 'Juguetes Kong', 'Arnés Ergonómico', 'Rascador'
]

interface StoreSearchHeaderProps {
  searchTerm: string
  onSearchChange: (val: string) => void
  totalCartCount: number
  onOpenCart: () => void
  onOpenOrders?: () => void
}

export function StoreSearchHeader({
  searchTerm,
  onSearchChange,
  totalCartCount,
  onOpenCart,
  onOpenOrders,
}: StoreSearchHeaderProps) {
  return (
    <div className="sticky top-[55px] z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs">
      <div className="max-w-6xl mx-auto px-3 sm:px-4 py-2 flex items-center gap-2.5 sm:gap-3">
        {/* Buscador inteligente */}
        <div className="flex-1 relative">
          <div className="relative flex items-center">
            <Search size={16} className="absolute left-3.5 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="¿Qué alimento, accesorio o producto buscas para tu mascota?"
              className="w-full pl-9 pr-8 py-2 rounded-xl bg-slate-100/90 border border-slate-200 text-xs font-medium focus:bg-white focus:outline-none focus:border-vp-coral focus:ring-2 focus:ring-vp-coral/20 transition-all text-slate-800 placeholder:text-slate-400"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute right-2.5 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer bg-transparent border-none"
                aria-label="Limpiar búsqueda"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        {/* Botón Mis Pedidos */}
        {onOpenOrders && (
          <button
            type="button"
            onClick={onOpenOrders}
            className="p-2 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 transition-all flex items-center justify-center shadow-2xs cursor-pointer active:scale-95 border border-slate-200 shrink-0"
            aria-label="Ver mis pedidos"
            title="Mis Pedidos"
          >
            <Package size={17} />
          </button>
        )}

        {/* Botón Carrito Header */}
        <button
          type="button"
          onClick={onOpenCart}
          className="relative p-2 rounded-xl bg-slate-900 text-white hover:bg-slate-800 transition-all flex items-center justify-center shadow-xs cursor-pointer active:scale-95 border-none shrink-0"
          aria-label="Ver carrito"
        >
          <ShoppingCart size={17} />
          {totalCartCount > 0 && (
            <span className="absolute -top-1 -right-1 bg-vp-coral text-white text-[9px] font-extrabold w-4.5 h-4.5 rounded-full flex items-center justify-center shadow-md animate-in zoom-in">
              {totalCartCount}
            </span>
          )}
        </button>
      </div>

      {/* Tags de búsqueda rápida */}
      <div className="max-w-6xl mx-auto px-4 pb-2 flex items-center gap-1.5 overflow-x-auto scrollbar-none text-[11px]">
        <span className="text-slate-400 font-bold shrink-0 text-[10px]">Rápido:</span>
        {QUICK_SEARCH_TAGS.map(tag => (
          <button
            key={tag}
            type="button"
            onClick={() => onSearchChange(tag)}
            className="px-2.5 py-0.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 font-medium whitespace-nowrap transition-colors cursor-pointer border-none text-[10px]"
          >
            {tag}
          </button>
        ))}
      </div>
    </div>
  )
}
