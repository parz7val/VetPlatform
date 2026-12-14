'use client'

import React from 'react'
import type { Product } from '@/types'
import { StoreCheckoutModal } from '@/components/owner/store/StoreCheckoutModal'

export interface ProductDirectCheckoutModalProps {
  isOpen: boolean
  product: Product
  quantity: number
  portal: 'owner' | 'vet'
  onClose: () => void
  onSuccess: (orderId: string) => void
}

/**
 * Thin wrapper que delega en el modal de checkout unificado de VetPlatform.
 * Elimina la duplicación de lógica de pago y garantiza cero breaking changes en vistas existentes.
 */
export function ProductDirectCheckoutModal({
  isOpen,
  product,
  quantity,
  portal,
  onClose,
  onSuccess,
}: ProductDirectCheckoutModalProps) {
  return (
    <StoreCheckoutModal
      isOpen={isOpen}
      onClose={onClose}
      directProduct={product}
      directQuantity={quantity}
      portal={portal}
      onSuccess={onSuccess}
    />
  )
}
