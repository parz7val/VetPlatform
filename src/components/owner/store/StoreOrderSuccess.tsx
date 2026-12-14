'use client'

import React from 'react'
import { useRouter } from 'next/navigation'
import { CheckCircle2 } from 'lucide-react'
import { formatCurrency } from '@/lib/utils/currency'

export interface StoreOrderSuccessProps {
  orderId: string
  total: number
  deliveryMode: 'delivery' | 'pickup'
  address?: string
  onClose: () => void
  portal?: 'owner' | 'vet'
}

export function StoreOrderSuccess({
  orderId,
  total,
  deliveryMode,
  address = '',
  onClose,
  portal = 'owner',
}: StoreOrderSuccessProps) {
  const router = useRouter()

  function handleFinish() {
    onClose()
    if (portal === 'vet') {
      router.push('/vet/store')
    }
  }

  return (
    <div className="text-center py-6 space-y-3 animate-in zoom-in-95">
      <div className="w-14 h-14 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
        <CheckCircle2 size={32} />
      </div>
      <h3 className="text-base font-extrabold text-slate-900">¡Pedido Realizado con Éxito!</h3>
      <p className="text-xs text-slate-500">
        Referencia: <span className="font-mono font-bold text-slate-800">#{orderId.slice(0, 8)}</span>
      </p>
      <p className="text-xs text-slate-600 leading-relaxed max-w-xs mx-auto">
        Total abonado: <strong>{formatCurrency(total)}</strong>.<br />
        {deliveryMode === 'delivery'
          ? `Tu pedido llegará ${address ? `a ${address}` : 'a tu domicilio'} en 35-45 minutos.`
          : 'Tu pedido está listo para ser retirado en la clínica asociada.'}
      </p>
      <button
        type="button"
        onClick={handleFinish}
        className="w-full py-3 bg-vp-coral text-white text-xs font-bold rounded-xl shadow-md cursor-pointer border-none hover:opacity-95 transition-opacity"
      >
        {portal === 'vet' ? 'Volver a la Tienda' : 'Seguir Comprando'}
      </button>
    </div>
  )
}
