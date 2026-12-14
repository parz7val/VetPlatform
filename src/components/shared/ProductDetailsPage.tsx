'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import {
  ChevronRight,
  Share2,
  Check,
  Package,
  Plus,
  ShoppingBag,
  Zap,
} from 'lucide-react'
import type { Product, ProductReview } from '@/types'
import { incrementProductViewsAction } from '@/app/actions/store'
import { formatCurrency } from '@/lib/utils/currency'
import { useStoreCart } from '@/hooks/useStoreCart'
import { ProductGallery } from './store/ProductGallery'
import { ProductBuyBox } from './store/ProductBuyBox'
import { ProductSpecsTabs } from './store/ProductSpecsTabs'
import { ProductReviewsSection } from './store/ProductReviewsSection'
import { ProductDirectCheckoutModal } from './store/ProductDirectCheckoutModal'

interface ProductDetailsPageProps {
  product: Product
  initialReviews: ProductReview[]
  relatedProducts?: Product[]
  currentUserProfileId: string
  portal: 'owner' | 'vet'
}

export default function ProductDetailsPage({
  product,
  initialReviews,
  relatedProducts = [],
  currentUserProfileId,
  portal,
}: ProductDetailsPageProps) {
  const [copiedLink, setCopiedLink] = useState(false)
  const [showCheckoutModal, setShowCheckoutModal] = useState(false)
  const [checkoutQuantity, setCheckoutQuantity] = useState(1)

  const { addToCart } = useStoreCart()

  // Incrementar contador de vistas BFF
  useEffect(() => {
    incrementProductViewsAction(product.id)
  }, [product.id])

  const badgesList = product.badge
    ? product.badge.split(',').map(b => b.trim()).filter(Boolean)
    : []

  const averageRating = initialReviews.length > 0
    ? (initialReviews.reduce((sum, r) => sum + r.rating, 0) / initialReviews.length).toFixed(1)
    : '5.0'

  const handleShare = () => {
    if (typeof window !== 'undefined') {
      navigator.clipboard.writeText(window.location.href)
      setCopiedLink(true)
      setTimeout(() => setCopiedLink(false), 2000)
    }
  }

  const handleDirectCheckout = (qty: number) => {
    setCheckoutQuantity(qty)
    setShowCheckoutModal(true)
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-800 pb-36 md:pb-24">
      {/* 1. Breadcrumbs y Botón Compartir */}
      <div className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-xs">
        <div className="max-w-6xl mx-auto px-4 py-2.5 flex items-center justify-between">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-slate-500 overflow-x-auto whitespace-nowrap scrollbar-none py-0.5">
            <Link href={`/${portal}/dashboard`} className="hover:text-vp-coral font-medium transition-colors">
              Inicio
            </Link>
            <ChevronRight size={12} className="text-slate-400 shrink-0" />
            <Link href={`/${portal}/store`} className="hover:text-vp-coral font-medium transition-colors">
              Tienda
            </Link>
            <ChevronRight size={12} className="text-slate-400 shrink-0" />
            <span className="font-semibold text-slate-700 truncate max-w-[90px] sm:max-w-none">{product.category || 'General'}</span>
            <ChevronRight size={12} className="text-slate-400 shrink-0" />
            <span className="font-bold text-slate-900 truncate max-w-[130px] sm:max-w-xs">{product.name}</span>
          </nav>

          <button
            type="button"
            onClick={handleShare}
            className="flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-vp-coral bg-slate-100 hover:bg-slate-200 py-1 px-2.5 rounded-xl transition-all cursor-pointer shrink-0 ml-2 border-none"
            aria-label="Compartir enlace de producto"
          >
            {copiedLink ? <Check size={13} className="text-emerald-600" /> : <Share2 size={13} />}
            <span className="hidden sm:inline">{copiedLink ? 'Copiado' : 'Compartir'}</span>
          </button>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-3 sm:px-4 pt-4 sm:pt-6 space-y-6 sm:space-y-8">
        {/* 2. Galería & Buy Box */}
        <div className="bg-white rounded-3xl border border-slate-200/80 p-4 sm:p-8 shadow-xs">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8 lg:gap-12">
            <div className="md:col-span-5">
              <ProductGallery product={product} badgesList={badgesList} />
            </div>
            <div className="md:col-span-7">
              <ProductBuyBox
                product={product}
                reviewsCount={initialReviews.length}
                averageRating={averageRating}
                portal={portal}
                onDirectCheckout={handleDirectCheckout}
              />
            </div>
          </div>
        </div>

        {/* 3. Pestañas de Especificaciones & Reseñas */}
        <ProductSpecsTabs
          product={product}
          reviewsCount={initialReviews.length}
          childrenReviews={
            <ProductReviewsSection
              productId={product.id}
              initialReviews={initialReviews}
              currentUserProfileId={currentUserProfileId}
            />
          }
        />

        {/* 4. Productos Relacionados */}
        {relatedProducts.length > 0 && (
          <section className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                También te puede interesar
              </h3>
              <Link href={`/${portal}/store`} className="text-xs font-bold text-vp-coral hover:underline text-decoration-none">
                Ver todo
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-4">
              {relatedProducts.map(rel => (
                <div key={rel.id} className="bg-white rounded-2xl border border-slate-200/80 p-2.5 sm:p-3 flex flex-col justify-between shadow-xs hover:shadow-md transition-all group">
                  <Link href={`/${portal}/store/${rel.id}`} className="block aspect-square rounded-xl bg-slate-50 p-2 overflow-hidden mb-1.5 text-decoration-none">
                    {rel.image_url ? (
                      <img src={rel.image_url} alt={rel.name} className="w-full h-full object-contain group-hover:scale-105 transition-transform" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-300">
                        <Package size={28} />
                      </div>
                    )}
                  </Link>
                  <div className="space-y-0.5 flex-1">
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block truncate">{rel.category}</span>
                    <Link href={`/${portal}/store/${rel.id}`} className="text-xs font-bold text-slate-900 line-clamp-2 hover:text-vp-coral text-decoration-none leading-tight">
                      {rel.name}
                    </Link>
                  </div>
                  <div className="pt-2 border-t border-slate-100 mt-2 flex items-center justify-between">
                    <span className="text-xs font-black text-slate-900">{formatCurrency(rel.price)}</span>
                    <Link
                      href={`/${portal}/store/${rel.id}`}
                      className="py-1 px-2 rounded-lg bg-vp-coral text-white text-[10px] font-bold hover:bg-vp-coral-dark flex items-center gap-0.5 text-decoration-none"
                    >
                      <Plus size={11} />
                      <span>Ver</span>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* 5. Barra Flotante Fija en Móvil */}
      <div className="md:hidden fixed bottom-[calc(76px+max(env(safe-area-inset-bottom,0px),12px))] left-0 right-0 z-40 px-3 animate-in slide-in-from-bottom-5">
        <div className="bg-slate-900 text-white p-2.5 rounded-2xl shadow-2xl border border-slate-800 flex items-center justify-between gap-3">
          <div className="pl-1">
            <span className="text-[10px] text-slate-400 block leading-none">Precio final</span>
            <span className="text-sm font-black text-white">{formatCurrency(product.price * checkoutQuantity)}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => addToCart(product, 1)}
              className="py-2.5 px-3.5 rounded-xl bg-vp-coral hover:bg-vp-coral-dark text-white text-xs font-bold transition-all shadow-md flex items-center gap-1 cursor-pointer active:scale-95 border-none"
            >
              <ShoppingBag size={14} />
              <span>Agregar</span>
            </button>
            <button
              type="button"
              onClick={() => setShowCheckoutModal(true)}
              className="py-2.5 px-3 rounded-xl bg-white text-slate-900 hover:bg-slate-100 text-xs font-bold transition-all shadow-md flex items-center gap-1 cursor-pointer active:scale-95 border-none"
            >
              <Zap size={13} className="text-amber-500 fill-amber-500" />
              <span>Comprar</span>
            </button>
          </div>
        </div>
      </div>

      {/* 6. Modal de Checkout Directo */}
      <ProductDirectCheckoutModal
        isOpen={showCheckoutModal}
        product={product}
        quantity={checkoutQuantity}
        portal={portal}
        onClose={() => setShowCheckoutModal(false)}
        onSuccess={() => {}}
      />
    </div>
  )
}
