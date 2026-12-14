'use client'

import React from 'react'
import { ShoppingCart, ShoppingBag, X, Check, Package, Plus, Minus, ShieldCheck } from 'lucide-react'
import type { CartItem } from '@/hooks/useStoreCart'
import { formatCurrency } from '@/lib/utils/currency'

interface StoreCartDrawerProps {
  isOpen: boolean
  cart: CartItem[]
  totalCount: number
  totalCartPrice: number
  hasPhysicalProducts: boolean
  remainingForFreeShipping: number
  freeShippingPercentage: number
  shippingFee: number
  finalTotal: number
  onClose: () => void
  onAddToCart: (product: CartItem['product']) => void
  onRemoveFromCart: (productId: string) => void
  onProceedToCheckout: () => void
}

export function StoreCartDrawer({
  isOpen,
  cart,
  totalCount,
  totalCartPrice,
  hasPhysicalProducts,
  remainingForFreeShipping,
  freeShippingPercentage,
  shippingFee,
  finalTotal,
  onClose,
  onAddToCart,
  onRemoveFromCart,
  onProceedToCheckout,
}: StoreCartDrawerProps) {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-[100] flex justify-end bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col justify-between animate-in slide-in-from-right duration-200">
        
        {/* Header Carrito */}
        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50 shrink-0">
          <div className="flex items-center gap-2">
            <ShoppingCart size={18} className="text-vp-coral" />
            <h3 className="text-sm font-extrabold text-slate-900">Tu Carrito ({totalCount})</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-200 transition-colors cursor-pointer bg-transparent border-none"
            aria-label="Cerrar carrito"
          >
            <X size={18} />
          </button>
        </div>

        {/* Banner de Envío Gratis */}
        {hasPhysicalProducts && (
          <div className="p-3 bg-rose-50/60 border-b border-rose-100 text-xs shrink-0">
            {remainingForFreeShipping > 0 ? (
              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px] font-bold text-slate-800">
                  <span>¡Agrega {formatCurrency(remainingForFreeShipping)} más para Envío Gratis!</span>
                  <span>{freeShippingPercentage}%</span>
                </div>
                <div className="w-full h-1.5 bg-rose-200 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-vp-coral rounded-full transition-all"
                    style={{ width: `${freeShippingPercentage}%` }}
                  />
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 font-bold text-emerald-700 text-xs">
                <Check size={14} className="text-emerald-600" />
                <span>Tienes Envío Express Gratis</span>
              </div>
            )}
          </div>
        )}

        {/* Lista de Items */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {cart.length > 0 ? (
            cart.map(item => (
              <div key={item.product.id} className="flex gap-3 p-3 rounded-2xl border border-slate-100 bg-white shadow-xs items-center">
                <div className="w-14 h-14 rounded-xl bg-slate-50 p-1 flex items-center justify-center shrink-0 border border-slate-100">
                  {item.product.image_url ? (
                    <img src={item.product.image_url} alt={item.product.name} className="w-full h-full object-contain" />
                  ) : (
                    <Package size={20} className="text-slate-400" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <h4 className="text-xs font-bold text-slate-800 truncate">{item.product.name}</h4>
                  <span className="text-xs font-black text-slate-900">{formatCurrency(item.product.price)}</span>
                </div>

                <div className="flex items-center bg-slate-100 rounded-xl p-0.5 border border-slate-200 shrink-0">
                  <button
                    type="button"
                    onClick={() => onRemoveFromCart(item.product.id)}
                    className="w-6 h-6 rounded-lg bg-white text-slate-700 hover:bg-slate-200 flex items-center justify-center shadow-xs cursor-pointer border-none"
                    aria-label="Restar cantidad"
                  >
                    <Minus size={11} />
                  </button>
                  <span className="w-6 text-center text-xs font-bold text-slate-900">{item.quantity}</span>
                  <button
                    type="button"
                    onClick={() => onAddToCart(item.product)}
                    disabled={item.quantity >= (item.product.stock_quantity ?? 99)}
                    className="w-6 h-6 rounded-lg bg-vp-coral text-white hover:bg-vp-coral-dark flex items-center justify-center shadow-xs cursor-pointer border-none disabled:opacity-40"
                    aria-label="Sumar cantidad"
                  >
                    <Plus size={11} />
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-16 text-slate-400 space-y-3">
              <ShoppingBag size={40} className="mx-auto text-slate-300" />
              <p className="text-xs font-medium">Tu carrito está vacío.</p>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl cursor-pointer border-none"
              >
                Continuar comprando
              </button>
            </div>
          )}
        </div>

        {/* Footer Checkout */}
        {cart.length > 0 && (
          <div className="p-4 border-t border-slate-200 bg-slate-50 space-y-3 shrink-0 pb-[max(1rem,env(safe-area-inset-bottom,0px))]">
            <div className="space-y-1.5 text-xs text-slate-600">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="font-bold text-slate-900">{formatCurrency(totalCartPrice)}</span>
              </div>
              <div className="flex justify-between">
                <span>Envío</span>
                <span className="font-bold text-emerald-600">
                  {shippingFee === 0 ? 'Gratis' : formatCurrency(shippingFee)}
                </span>
              </div>
              <div className="flex justify-between text-sm font-black text-slate-900 pt-2 border-t border-slate-200">
                <span>Total a Pagar</span>
                <span className="text-vp-coral">
                  {formatCurrency(finalTotal)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onProceedToCheckout}
              className="w-full py-3.5 px-4 bg-vp-coral hover:bg-vp-coral-dark text-white text-xs font-bold rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98 border-none"
            >
              <ShieldCheck size={16} />
              <span>Proceder al Pago Seguro</span>
            </button>
          </div>
        )}

      </div>
    </div>
  )
}
