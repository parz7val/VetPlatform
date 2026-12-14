'use client'

import React from 'react'
import Link from 'next/link'
import { Heart, Package, Scissors, Clock, Plus, Minus } from 'lucide-react'
import type { Product } from '@/types'
import { formatCurrency } from '@/lib/utils/currency'

interface StoreProductCardProps {
  item: Product
  inCartQty: number
  isWishlisted: boolean
  deliveryMode: 'delivery' | 'pickup'
  onToggleWishlist: (productId: string) => void
  onAddToCart: (product: Product) => void
  onRemoveFromCart: (productId: string) => void
}

export function StoreProductCard({
  item,
  inCartQty,
  isWishlisted,
  deliveryMode,
  onToggleWishlist,
  onAddToCart,
  onRemoveFromCart,
}: StoreProductCardProps) {
  const isService = item.item_type === 'service'
  const isPhysical = !isService
  const availableStock = item.stock_quantity ?? 99
  const isOutOfStock = isPhysical && availableStock <= 0
  const vetProfile = (item as any).profiles
  const hasDiscount = Boolean(item.original_price && item.original_price > item.price)

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-3 flex flex-col justify-between shadow-xs hover:shadow-md hover:border-slate-300 transition-all duration-200 group relative">
      {/* Badge Superior */}
      <div className="flex items-center justify-between gap-1 mb-2">
        {isOutOfStock ? (
          <span className="px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide bg-rose-100 text-rose-800 rounded-md">
            Agotado
          </span>
        ) : item.badge ? (
          <span className="px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide bg-amber-100 text-amber-800 rounded-md truncate max-w-[120px]">
            {item.badge}
          </span>
        ) : isService ? (
          <span className="px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide bg-teal-100 text-teal-800 rounded-md">
            Servicio
          </span>
        ) : (
          <span className="px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide bg-slate-100 text-slate-700 rounded-md truncate max-w-[120px]">
            {item.category || 'Tienda'}
          </span>
        )}

        {/* Botón Favorito */}
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault()
            onToggleWishlist(item.id)
          }}
          className="p-1 rounded-full text-slate-300 hover:text-vp-coral hover:bg-rose-50 transition-colors cursor-pointer bg-transparent border-none"
          aria-label="Favorito"
        >
          <Heart size={16} className={isWishlisted ? 'fill-vp-coral text-vp-coral' : ''} />
        </button>
      </div>

      {/* Imagen del Producto */}
      <Link
        href={`/owner/store/${item.id}`}
        className="block relative aspect-square rounded-xl bg-slate-50 overflow-hidden mb-2.5 p-2 flex items-center justify-center text-decoration-none"
      >
        {item.image_url ? (
          <img
            src={item.image_url}
            alt={item.name}
            className={`w-full h-full object-contain group-hover:scale-105 transition-transform duration-300 ${
              isOutOfStock ? 'opacity-50 grayscale' : ''
            }`}
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-slate-300">
            {isService ? <Scissors size={36} /> : <Package size={36} />}
          </div>
        )}
      </Link>

      {/* Información y Título */}
      <div className="space-y-1 flex-1 flex flex-col justify-start">
        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block truncate">
          {vetProfile ? vetProfile.full_name : item.category || 'VetPlatform'}
        </span>

        <Link href={`/owner/store/${item.id}`} className="text-decoration-none">
          <h4 className="text-xs font-bold text-slate-900 line-clamp-2 leading-tight hover:text-vp-coral transition-colors">
            {item.name}
          </h4>
        </Link>

        {/* Indicador de entrega */}
        <div className="flex items-center gap-1 text-[10px] text-emerald-600 font-semibold pt-0.5">
          <Clock size={11} />
          <span>{deliveryMode === 'delivery' ? 'Entrega hoy en 35m' : 'Disponible en clínica'}</span>
        </div>
      </div>

      {/* Precios y Botón de Agregar */}
      <div className="pt-3 border-t border-slate-100 mt-2 flex items-center justify-between gap-2">
        <div>
          {hasDiscount && (
            <span className="text-[10px] text-slate-400 line-through block leading-none">
              {formatCurrency(item.original_price!)}
            </span>
          )}
          <span className="text-sm font-black text-slate-900 leading-tight">
            {formatCurrency(item.price)}
          </span>
        </div>

        {/* Selector de Cantidad / Botón Agregar / Agotado */}
        {isOutOfStock ? (
          <span className="py-1 px-2 rounded-xl bg-slate-100 text-slate-400 text-[11px] font-bold">
            Sin stock
          </span>
        ) : inCartQty > 0 ? (
          <div className="flex items-center bg-slate-100 rounded-xl p-0.5 border border-slate-200">
            <button
              type="button"
              onClick={() => onRemoveFromCart(item.id)}
              className="w-6 h-6 rounded-lg bg-white text-slate-700 hover:bg-slate-200 flex items-center justify-center shadow-xs cursor-pointer active:scale-95 border-none"
              aria-label="Restar"
            >
              <Minus size={12} strokeWidth={3} />
            </button>
            <span className="w-6 text-center text-xs font-black text-slate-900">
              {inCartQty}
            </span>
            <button
              type="button"
              onClick={() => onAddToCart(item)}
              disabled={inCartQty >= availableStock}
              className="w-6 h-6 rounded-lg bg-vp-coral text-white hover:bg-vp-coral-dark flex items-center justify-center shadow-xs cursor-pointer active:scale-95 border-none disabled:opacity-40"
              aria-label="Sumar"
            >
              <Plus size={12} strokeWidth={3} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onAddToCart(item)}
            className="py-1.5 px-3 rounded-xl bg-vp-coral hover:bg-vp-coral-dark text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1 cursor-pointer active:scale-95 border-none"
          >
            <Plus size={13} strokeWidth={3} />
            <span>Agregar</span>
          </button>
        )}
      </div>
    </div>
  )
}
