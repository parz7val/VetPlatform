'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { Star, Truck, ShieldCheck, Minus, Plus, ShoppingBag, Zap, Check } from 'lucide-react'
import type { Product } from '@/types'
import { formatCurrency } from '@/lib/utils/currency'
import { useStoreCart } from '@/hooks/useStoreCart'
import { useToast } from '@/components/ui/toast'

interface ProductBuyBoxProps {
  product: Product
  reviewsCount: number
  averageRating: string
  portal: 'owner' | 'vet'
  onDirectCheckout: (quantity: number) => void
}

export function ProductBuyBox({
  product,
  reviewsCount,
  averageRating,
  portal,
  onDirectCheckout,
}: ProductBuyBoxProps) {
  const [quantity, setQuantity] = useState(1)
  const [addedToast, setAddedToast] = useState(false)

  const { addToCart } = useStoreCart()
  const { toast } = useToast()

  const isPhysicalProduct = product.item_type === 'product' || !product.item_type
  const currentStock = product.stock_quantity ?? 99
  const isOutOfStock = isPhysicalProduct && currentStock <= 0

  const hasRealDiscount = Boolean(product.original_price && product.original_price > product.price)
  const discountPercentage = hasRealDiscount
    ? Math.round(((product.original_price! - product.price) / product.original_price!) * 100)
    : 0

  const handleAddToCartClick = () => {
    const success = addToCart(product, quantity)
    if (success) {
      setAddedToast(true)
      toast('¡Añadido a tu bolsa con éxito!', 'success')
      setTimeout(() => setAddedToast(false), 2500)
    }
  }

  return (
    <div className="flex flex-col justify-between space-y-5">
      <div className="space-y-2.5 sm:space-y-3">
        {/* Veterinario / Laboratorio / Especie */}
        <div className="flex items-center gap-2 flex-wrap text-[11px] sm:text-xs">
          <span className="font-extrabold uppercase tracking-wider text-slate-400">
            {(product as any).profiles?.full_name ? `Dr. ${(product as any).profiles?.full_name}` : 'VetPlatform Store'}
          </span>
          <span className="text-slate-300">•</span>
          <span className="font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md capitalize">
            {product.species === 'cat' ? 'Gatos' : product.species === 'dog' ? 'Perros' : 'Todas las mascotas'}
          </span>
        </div>

        {/* Título Principal */}
        <h1 className="text-lg sm:text-2xl font-black text-slate-900 leading-tight">
          {product.name}
        </h1>

        {/* SKU & Reseñas */}
        <div className="flex items-center gap-3 text-xs pt-0.5">
          <div className="flex items-center gap-1 bg-amber-50 border border-amber-200/60 px-2 py-0.5 rounded-lg">
            <Star size={12} className="text-amber-500 fill-amber-500" />
            <span className="font-extrabold text-amber-900 text-xs">{averageRating}</span>
            <span className="text-amber-700 text-[10px]">({reviewsCount})</span>
          </div>
          <span className="text-slate-400 font-mono text-[10px]">Ref: #{product.id.slice(0, 8).toUpperCase()}</span>
        </div>

        {/* Bloque de Precios Honestos */}
        <div className="pt-2 pb-1 border-b border-slate-100 flex items-baseline gap-2.5">
          <span className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            {formatCurrency(product.price)}
          </span>
          {hasRealDiscount && (
            <>
              <span className="text-xs sm:text-sm text-slate-400 line-through font-medium">
                {formatCurrency(product.original_price!)}
              </span>
              <span className="px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider bg-rose-100 text-vp-coral rounded-md">
                -{discountPercentage}% DTO
              </span>
            </>
          )}
        </div>

        {/* Caja de Entrega y Disponibilidad */}
        <div className="bg-[#f8fafc] rounded-2xl p-3 sm:p-3.5 border border-slate-200/80 space-y-2 text-xs text-slate-700">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <Truck size={15} />
            </div>
            <div>
              <p className="font-bold text-slate-900 leading-tight text-[11px] sm:text-xs">Envío Express a Domicilio (35-45 min)</p>
              <p className="text-[10px] sm:text-[11px] text-slate-500">Gratis en pedidos superiores a 25 €</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 pt-2 border-t border-slate-200/60">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-rose-50 text-vp-coral flex items-center justify-center shrink-0">
              <ShieldCheck size={15} />
            </div>
            <div>
              <p className="font-bold text-slate-900 leading-tight text-[11px] sm:text-xs">Garantía Sanitaria Certificada</p>
              <p className="text-[10px] sm:text-[11px] text-slate-500">Supervisado por veterinarios colegiados</p>
            </div>
          </div>
        </div>
      </div>

      {/* Botonera de Compra y Selector de Cantidad */}
      <div className="pt-2 space-y-3">
        {isOutOfStock ? (
          <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-center text-xs font-bold text-rose-700">
            Producto temporalmente agotado.
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 items-stretch">
            {/* Stepper Cantidad */}
            <div className="flex items-center justify-between bg-slate-100 rounded-2xl p-1.5 border border-slate-200 min-w-[120px]">
              <button
                type="button"
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
                disabled={quantity <= 1}
                className="w-8 h-8 rounded-xl bg-white text-slate-700 hover:bg-slate-200 flex items-center justify-center shadow-xs cursor-pointer disabled:opacity-40 border-none"
                aria-label="Restar cantidad"
              >
                <Minus size={13} strokeWidth={2.5} />
              </button>
              <span className="font-black text-sm text-slate-900 px-3">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity(Math.min(currentStock, quantity + 1))}
                disabled={quantity >= currentStock}
                className="w-8 h-8 rounded-xl bg-vp-coral text-white hover:bg-vp-coral-dark flex items-center justify-center shadow-xs cursor-pointer disabled:opacity-40 border-none"
                aria-label="Sumar cantidad"
              >
                <Plus size={13} strokeWidth={2.5} />
              </button>
            </div>

            {/* Botón Agregar a la Bolsa (Sincronizado con useStoreCart) */}
            <button
              type="button"
              onClick={handleAddToCartClick}
              className="flex-1 py-3 px-4 rounded-2xl bg-vp-coral hover:bg-vp-coral-dark text-white text-xs font-bold transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer active:scale-98 border-none"
            >
              <ShoppingBag size={16} />
              <span>Agregar a la Bolsa ({formatCurrency(product.price * quantity)})</span>
            </button>

            {/* Botón Comprar en 1 Clic */}
            <button
              type="button"
              onClick={() => onDirectCheckout(quantity)}
              className="py-3 px-4 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-all shadow-md flex items-center justify-center gap-1.5 cursor-pointer active:scale-98 border-none"
            >
              <Zap size={14} />
              <span>Comprar Ahora</span>
            </button>
          </div>
        )}

        {/* Toast feedback al agregar */}
        {addedToast && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-between text-xs font-bold text-emerald-800 animate-in fade-in">
            <span className="flex items-center gap-1.5">
              <Check size={14} className="text-emerald-600" />
              ¡Añadido a tu bolsa con éxito!
            </span>
            <Link href={`/${portal}/store`} className="underline text-emerald-900 hover:text-emerald-700 font-extrabold">
              Ver bolsa
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}
