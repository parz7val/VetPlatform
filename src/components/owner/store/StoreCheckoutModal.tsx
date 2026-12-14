'use client'

import React, { useState, useEffect, useMemo, useRef } from 'react'
import { ShoppingBag, X } from 'lucide-react'
import type { CartItem } from '@/hooks/useStoreCart'
import type { Product } from '@/types'
import { FREE_SHIPPING_THRESHOLD, DEFAULT_SHIPPING_FEE } from '@/services/owner/checkout.service'
import { StoreAddressStep } from './StoreAddressStep'
import { StorePaymentStep } from './StorePaymentStep'
import { StoreOrderSuccess } from './StoreOrderSuccess'

export interface StoreCheckoutModalProps {
  isOpen: boolean
  onClose: () => void
  cart?: CartItem[]
  directProduct?: Product
  directQuantity?: number
  totalCartPrice?: number
  hasPhysicalProducts?: boolean
  shippingFee?: number
  finalTotal?: number
  initialAddress?: string
  deliveryMode?: 'delivery' | 'pickup'
  onDeliveryModeChange?: (mode: 'delivery' | 'pickup') => void
  onOrderSuccess?: (order: { orderId: string; total: number }) => void
  onSuccess?: (orderId: string) => void
  portal?: 'owner' | 'vet'
}

type CheckoutStep = 'address' | 'payment' | 'success'

export function StoreCheckoutModal({
  isOpen,
  onClose,
  cart,
  directProduct,
  directQuantity = 1,
  totalCartPrice,
  hasPhysicalProducts: initialHasPhysical,
  shippingFee: initialShippingFee,
  finalTotal: initialFinalTotal,
  initialAddress = 'Calle Mayor 24, Madrid',
  deliveryMode: controlledDeliveryMode,
  onDeliveryModeChange,
  onOrderSuccess,
  onSuccess,
  portal = 'owner',
}: StoreCheckoutModalProps) {
  const [step, setStep] = useState<CheckoutStep>('address')
  const [internalDeliveryMode, setInternalDeliveryMode] = useState<'delivery' | 'pickup'>('delivery')
  const [address, setAddress] = useState(initialAddress)
  const [clientSecret, setClientSecret] = useState<string | null>(null)
  const [activePaymentIntentId, setActivePaymentIntentId] = useState<string | null>(null)
  const [loadingIntent, setLoadingIntent] = useState(false)
  const [confirmingPayment, setConfirmingPayment] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [confirmedOrder, setConfirmedOrder] = useState<{ orderId: string; total: number } | null>(null)
  const [lockedOrderPayload, setLockedOrderPayload] = useState<{
    items: { productId: string; quantity: number }[]
    deliveryMode: 'delivery' | 'pickup'
    shippingAddress: string | null
    total: number
  } | null>(null)

  const activeDeliveryMode = controlledDeliveryMode ?? internalDeliveryMode
  const abortControllerRef = useRef<AbortController | null>(null)

  // react-closure-guard: Sincronizar callbacks y estado mutado para handlers asíncronos
  const stateRef = useRef({
    activePaymentIntentId,
    lockedOrderPayload,
    onOrderSuccess,
    onSuccess
  })

  useEffect(() => {
    stateRef.current = { activePaymentIntentId, lockedOrderPayload, onOrderSuccess, onSuccess }
  }, [activePaymentIntentId, lockedOrderPayload, onOrderSuccess, onSuccess])

  // Reset del modal al abrir/cerrar
  useEffect(() => {
    if (isOpen) {
      setStep('address')
      setErrorMessage(null)
      setClientSecret(null)
      setActivePaymentIntentId(null)
      setConfirmedOrder(null)
      setLockedOrderPayload(null)
    } else {
      abortControllerRef.current?.abort()
    }
    return () => {
      abortControllerRef.current?.abort()
    }
  }, [isOpen])

  // Consolidar ítems de compra (soporta carrito o producto directo)
  const itemsToPurchase = useMemo(() => {
    if (directProduct) {
      return [{ productId: directProduct.id, quantity: directQuantity }]
    }
    if (cart && cart.length > 0) {
      return cart.map(item => ({
        productId: item.product.id,
        quantity: item.quantity,
      }))
    }
    return []
  }, [cart, directProduct, directQuantity])

  // Calcular propiedades físicas y financieras preliminares
  const isPhysical = useMemo(() => {
    if (initialHasPhysical !== undefined) return initialHasPhysical
    if (directProduct) {
      return directProduct.item_type === 'product' || !directProduct.item_type
    }
    return (cart || []).some(i => i.product.item_type === 'product' || !i.product.item_type)
  }, [cart, directProduct, initialHasPhysical])

  const calculatedSubtotal = useMemo(() => {
    if (totalCartPrice !== undefined) return totalCartPrice
    if (directProduct) {
      return Number((directProduct.price * directQuantity).toFixed(2))
    }
    return (cart || []).reduce((sum, item) => sum + item.product.price * item.quantity, 0)
  }, [cart, directProduct, directQuantity, totalCartPrice])

  const calculatedShippingFee = useMemo(() => {
    if (initialShippingFee !== undefined) return initialShippingFee
    if (activeDeliveryMode === 'pickup' || !isPhysical) return 0
    return calculatedSubtotal >= FREE_SHIPPING_THRESHOLD ? 0 : DEFAULT_SHIPPING_FEE
  }, [activeDeliveryMode, calculatedSubtotal, initialShippingFee, isPhysical])

  const calculatedTotal = useMemo(() => {
    if (initialFinalTotal !== undefined) return initialFinalTotal
    return Number((calculatedSubtotal + calculatedShippingFee).toFixed(2))
  }, [calculatedSubtotal, calculatedShippingFee, initialFinalTotal])

  function handleModeChange(mode: 'delivery' | 'pickup') {
    if (onDeliveryModeChange) {
      onDeliveryModeChange(mode)
    } else {
      setInternalDeliveryMode(mode)
    }
  }

  // Paso 1 -> 2: Crear sesión de pago en Stripe (Intent)
  async function handleProceedToPayment() {
    if (isPhysical && activeDeliveryMode === 'delivery' && !address.trim()) {
      setErrorMessage('La dirección de entrega es obligatoria para envíos a domicilio.')
      return
    }

    setLoadingIntent(true)
    setErrorMessage(null)
    abortControllerRef.current?.abort()
    const controller = new AbortController()
    abortControllerRef.current = controller

    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          action: 'intent',
          items: itemsToPurchase,
          deliveryMode: activeDeliveryMode,
          shippingAddress: isPhysical && activeDeliveryMode === 'delivery' ? address.trim() : null,
        }),
      })

      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Error al preparar la pasarela de pago')
      }

      setClientSecret(data.clientSecret)
      setActivePaymentIntentId(data.paymentIntentId)
      setLockedOrderPayload({
        items: itemsToPurchase,
        deliveryMode: activeDeliveryMode,
        shippingAddress: isPhysical && activeDeliveryMode === 'delivery' ? address.trim() : null,
        total: calculatedTotal,
      })
      setStep('payment')
    } catch (err: unknown) {
      if ((err as Error).name === 'AbortError') return
      const msg = err instanceof Error ? err.message : 'Error al conectar con la pasarela'
      setErrorMessage(msg)
    } finally {
      setLoadingIntent(false)
    }
  }

  // Paso 2 -> 3: Confirmar orden atómica en PostgreSQL tras cobro verificado
  async function handlePaymentSuccess(confirmedIntentId?: string) {
    const { activePaymentIntentId: currentIntentId, lockedOrderPayload: currentPayload, onOrderSuccess: currentOnOrderSuccess, onSuccess: currentOnSuccess } = stateRef.current
    const finalIntentId = confirmedIntentId || currentIntentId
    if (!finalIntentId || !currentPayload) {
      setErrorMessage('Identificador de pago o datos del pedido no encontrados.')
      return
    }

    setConfirmingPayment(true)
    setErrorMessage(null)
    abortControllerRef.current?.abort()
    const controller = new AbortController()
    abortControllerRef.current = controller

    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          action: 'confirm',
          paymentIntentId: finalIntentId,
          items: currentPayload.items,
          deliveryMode: currentPayload.deliveryMode,
          shippingAddress: currentPayload.shippingAddress,
        }),
      })

      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Error al registrar el pedido pagado')
      }

      const orderData = { orderId: data.orderId, total: data.total }
      setConfirmedOrder(orderData)
      currentOnOrderSuccess?.(orderData)
      currentOnSuccess?.(data.orderId)
      setStep('success')
    } catch (err: unknown) {
      if ((err as Error).name === 'AbortError') return
      const msg = err instanceof Error ? err.message : 'Error al confirmar el pedido'
      setErrorMessage(msg)
    } finally {
      setConfirmingPayment(false)
    }
  }

  if (!isOpen) return null

  const returnUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/${portal}/store?payment=success`
    : ''

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4 animate-in fade-in">
      <div className="bg-white rounded-3xl p-5 sm:p-6 max-w-md w-full shadow-2xl border border-slate-100 space-y-4 animate-in zoom-in-95 max-h-[90vh] overflow-y-auto">
        {/* Cabecera del modal */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-slate-900 font-extrabold text-sm">
            <ShoppingBag size={16} className="text-vp-coral" />
            <span>Confirmar Pedido VetPlatform</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1 bg-transparent border-none cursor-pointer"
            aria-label="Cerrar modal"
          >
            <X size={16} />
          </button>
        </div>

        {/* Paso 1: Dirección y Envío */}
        {step === 'address' && (
          <StoreAddressStep
            hasPhysicalProducts={isPhysical}
            deliveryMode={activeDeliveryMode}
            address={address}
            onAddressChange={setAddress}
            onDeliveryModeChange={handleModeChange}
            subtotal={calculatedSubtotal}
            shippingFee={calculatedShippingFee}
            total={calculatedTotal}
            onProceedToPayment={handleProceedToPayment}
            loading={loadingIntent}
            errorMessage={errorMessage}
          />
        )}

        {/* Paso 2: Pasarela Stripe */}
        {step === 'payment' && clientSecret && (
          <StorePaymentStep
            clientSecret={clientSecret}
            total={lockedOrderPayload?.total ?? calculatedTotal}
            returnUrl={returnUrl}
            onPaymentSuccess={handlePaymentSuccess}
            onBack={() => setStep('address')}
            isProcessing={confirmingPayment}
            errorMessage={errorMessage}
          />
        )}

        {/* Paso 3: Confirmación Exitosa */}
        {step === 'success' && confirmedOrder && (
          <StoreOrderSuccess
            orderId={confirmedOrder.orderId}
            total={confirmedOrder.total}
            deliveryMode={lockedOrderPayload?.deliveryMode ?? activeDeliveryMode}
            address={lockedOrderPayload?.shippingAddress ?? address}
            onClose={onClose}
            portal={portal}
          />
        )}
      </div>
    </div>
  )
}
