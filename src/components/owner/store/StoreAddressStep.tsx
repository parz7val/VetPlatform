'use client'

import React from 'react'
import { Truck, Store, ArrowRight, Loader2, MapPin } from 'lucide-react'
import { formatCurrency } from '@/lib/utils/currency'

export interface StoreAddressStepProps {
  hasPhysicalProducts: boolean
  deliveryMode: 'delivery' | 'pickup'
  address: string
  onAddressChange: (address: string) => void
  onDeliveryModeChange: (mode: 'delivery' | 'pickup') => void
  subtotal: number
  shippingFee: number
  total: number
  onProceedToPayment: () => void
  loading?: boolean
  errorMessage?: string | null
}

export function StoreAddressStep({
  hasPhysicalProducts,
  deliveryMode,
  address,
  onAddressChange,
  onDeliveryModeChange,
  subtotal,
  shippingFee,
  total,
  onProceedToPayment,
  loading = false,
  errorMessage = null,
}: StoreAddressStepProps) {
  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    onProceedToPayment()
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 text-xs">
      {/* 1. Selección de Modalidad de Entrega */}
      {hasPhysicalProducts && (
        <div className="space-y-1.5">
          <label className="font-semibold text-slate-700 block">Modalidad de Recepción:</label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onDeliveryModeChange('delivery')}
              className={`p-2.5 rounded-xl border text-center font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                deliveryMode === 'delivery'
                  ? 'border-vp-coral bg-rose-50/50 text-vp-coral ring-1 ring-vp-coral/30'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Truck size={14} />
              <span>Envío Express</span>
            </button>
            <button
              type="button"
              onClick={() => onDeliveryModeChange('pickup')}
              className={`p-2.5 rounded-xl border text-center font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                deliveryMode === 'pickup'
                  ? 'border-vp-coral bg-rose-50/50 text-vp-coral ring-1 ring-vp-coral/30'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Store size={14} />
              <span>Recoger en Clínica</span>
            </button>
          </div>
        </div>
      )}

      {/* 2. Campo de Dirección Postal */}
      {hasPhysicalProducts && deliveryMode === 'delivery' && (
        <div className="space-y-1.5">
          <label htmlFor="shipping-address-input" className="font-semibold text-slate-700 flex items-center gap-1">
            <MapPin size={12} className="text-vp-coral" />
            <span>Dirección de Entrega:</span>
          </label>
          <input
            id="shipping-address-input"
            type="text"
            value={address}
            onChange={e => onAddressChange(e.target.value)}
            placeholder="Ej: Calle Mayor 24, 3ºB, Madrid"
            required
            className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 text-xs focus:bg-white focus:border-vp-coral focus:ring-1 focus:ring-vp-coral outline-none transition-all"
          />
          <p className="text-[10px] text-slate-400">
            Entrega garantizada en 35-45 minutos dentro de la zona metropolitana.
          </p>
        </div>
      )}

      {/* 3. Desglose de Precios */}
      <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100 space-y-1.5 text-slate-600">
        <div className="flex justify-between">
          <span>Subtotal productos:</span>
          <span className="font-bold text-slate-900">{formatCurrency(subtotal)}</span>
        </div>
        <div className="flex justify-between items-center">
          <span>Costes de Envío:</span>
          <span className={`font-bold ${shippingFee === 0 ? 'text-emerald-600' : 'text-slate-900'}`}>
            {shippingFee === 0 ? 'GRATIS' : formatCurrency(shippingFee)}
          </span>
        </div>
        <div className="border-t border-slate-200 pt-2 flex justify-between font-extrabold text-sm text-slate-900">
          <span>Total a Pagar:</span>
          <span className="text-vp-coral">{formatCurrency(total)}</span>
        </div>
      </div>

      {/* 4. Mensaje de Error */}
      {errorMessage && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 font-medium animate-in fade-in">
          {errorMessage}
        </div>
      )}

      {/* 5. Botón de Acción */}
      <button
        type="submit"
        disabled={loading || (hasPhysicalProducts && deliveryMode === 'delivery' && !address.trim())}
        className="w-full py-3 bg-vp-coral text-white font-bold rounded-xl shadow-md cursor-pointer border-none flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-50 transition-all text-xs"
      >
        {loading ? (
          <>
            <Loader2 size={14} className="animate-spin" />
            <span>Preparando sesión de pago...</span>
          </>
        ) : (
          <>
            <span>Continuar al Pago</span>
            <ArrowRight size={14} />
          </>
        )}
      </button>
    </form>
  )
}
