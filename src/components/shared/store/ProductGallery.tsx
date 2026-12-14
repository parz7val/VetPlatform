'use client'

import React, { useState } from 'react'
import { Heart, Package } from 'lucide-react'
import type { Product } from '@/types'
import { useStoreWishlist } from '@/hooks/useStoreWishlist'

interface ProductGalleryProps {
  product: Product
  badgesList: string[]
}

export function ProductGallery({ product, badgesList }: ProductGalleryProps) {
  const allImages = product.images && product.images.length > 0
    ? product.images
    : (product.image_url ? [product.image_url] : [])

  const hasMultipleImages = allImages.length > 1
  const [activeImage, setActiveImage] = useState<string | null>(allImages[0] || null)

  const { isWishlisted, toggleWishlist } = useStoreWishlist()
  const wishlisted = isWishlisted(product.id)

  return (
    <div className="flex flex-col gap-3">
      <div className="relative aspect-square w-full rounded-2xl bg-[#f8fafc] border border-slate-200/80 flex items-center justify-center p-4 sm:p-6 overflow-hidden group">
        {/* Badges superiores */}
        <div className="absolute top-2.5 left-2.5 flex flex-col gap-1 z-10">
          {badgesList.length > 0 ? (
            badgesList.map((badge, i) => (
              <span key={i} className="px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide bg-amber-100 text-amber-800 rounded-md shadow-xs">
                {badge}
              </span>
            ))
          ) : (
            <span className="px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide bg-rose-50 text-vp-coral rounded-md border border-rose-100">
              {product.category || 'General'}
            </span>
          )}
        </div>

        {/* Botón Wishlist persistente */}
        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white/90 backdrop-blur-xs border border-slate-200 flex items-center justify-center text-slate-400 hover:text-vp-coral shadow-xs transition-transform active:scale-90 cursor-pointer z-10"
          aria-label="Guardar en favoritos"
        >
          <Heart size={16} className={wishlisted ? 'fill-vp-coral text-vp-coral' : ''} />
        </button>

        {/* Foto Principal */}
        {activeImage ? (
          <img 
            src={activeImage} 
            alt={product.name} 
            className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="flex flex-col items-center justify-center text-slate-300">
            <Package size={54} strokeWidth={1.5} />
            <span className="text-[11px] font-semibold mt-1 text-slate-400">Sin imagen</span>
          </div>
        )}
      </div>

      {/* Tira de Miniaturas */}
      {hasMultipleImages && (
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
          {allImages.map((img, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setActiveImage(img)}
              className={`w-14 h-14 rounded-xl overflow-hidden border-2 p-1 bg-slate-50 transition-all cursor-pointer shrink-0 ${
                activeImage === img ? 'border-vp-coral shadow-xs' : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <img src={img} alt={`thumb-${idx}`} className="w-full h-full object-contain" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
