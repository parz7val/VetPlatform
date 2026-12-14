'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import type { Product } from '@/types'
import { FREE_SHIPPING_THRESHOLD, DEFAULT_SHIPPING_FEE } from '@/services/owner/checkout.service'

export interface CartItem {
  product: Product
  quantity: number
}

export const CART_STORAGE_KEY = 'pf_store_cart'
export const CART_UPDATED_EVENT = 'vp-cart-updated'

function getSavedCart(): CartItem[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(item => item && item.product && item.product.id && typeof item.quantity === 'number')
  } catch {
    return []
  }
}

function saveCartToStorage(cart: CartItem[]) {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart))
    window.dispatchEvent(new CustomEvent(CART_UPDATED_EVENT, { detail: cart }))
  } catch {
    // Ignorar fallo de almacenamiento
  }
}

export function useStoreCart() {
  const [cart, setCart] = useState<CartItem[]>([])
  const [isHydrated, setIsHydrated] = useState(false)

  // 1. Cargar desde localStorage tras montaje (Previene Hydration Mismatch en Next.js)
  useEffect(() => {
    setCart(getSavedCart())
    setIsHydrated(true)
  }, [])

  // 2. Sincronización multiventana (evento storage) y entre componentes (custom event)
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === CART_STORAGE_KEY) {
        setCart(getSavedCart())
      }
    }

    const handleCustom = (e: Event) => {
      const customEvent = e as CustomEvent<CartItem[]>
      if (customEvent.detail && Array.isArray(customEvent.detail)) {
        setCart(customEvent.detail)
      } else {
        setCart(getSavedCart())
      }
    }

    window.addEventListener('storage', handleStorage)
    window.addEventListener(CART_UPDATED_EVENT, handleCustom)

    return () => {
      window.removeEventListener('storage', handleStorage)
      window.removeEventListener(CART_UPDATED_EVENT, handleCustom)
    }
  }, [])

  // 3. Operaciones de Carrito
  const addToCart = useCallback((product: Product, quantityToAdd: number = 1) => {
    // Si es producto físico y no tiene stock disponible, ignorar
    const isPhysical = product.item_type === 'product' || !product.item_type
    const availableStock = product.stock_quantity ?? 99

    if (isPhysical && availableStock <= 0) {
      return false
    }

    setCart(prev => {
      const existing = prev.find(item => item.product.id === product.id)
      let next: CartItem[]

      if (existing) {
        const newQty = Math.min(availableStock, existing.quantity + quantityToAdd)
        next = prev.map(item =>
          item.product.id === product.id ? { ...item, quantity: newQty } : item
        )
      } else {
        const initialQty = Math.min(availableStock, Math.max(1, quantityToAdd))
        next = [...prev, { product, quantity: initialQty }]
      }

      saveCartToStorage(next)
      return next
    })

    return true
  }, [])

  const removeFromCart = useCallback((productId: string) => {
    setCart(prev => {
      const existing = prev.find(item => item.product.id === productId)
      let next: CartItem[]

      if (existing && existing.quantity > 1) {
        next = prev.map(item =>
          item.product.id === productId ? { ...item, quantity: item.quantity - 1 } : item
        )
      } else {
        next = prev.filter(item => item.product.id !== productId)
      }

      saveCartToStorage(next)
      return next
    })
  }, [])

  const deleteItem = useCallback((productId: string) => {
    setCart(prev => {
      const next = prev.filter(item => item.product.id !== productId)
      saveCartToStorage(next)
      return next
    })
  }, [])

  const clearCart = useCallback(() => {
    setCart([])
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem(CART_STORAGE_KEY)
        window.dispatchEvent(new CustomEvent(CART_UPDATED_EVENT, { detail: [] }))
      } catch {
        // Ignorar
      }
    }
  }, [])

  const getItemQuantity = useCallback((productId: string) => {
    const item = cart.find(i => i.product.id === productId)
    return item ? item.quantity : 0
  }, [cart])

  // 4. Métricas y Totales
  const totalCount = useMemo(() => {
    return cart.reduce((acc, item) => acc + item.quantity, 0)
  }, [cart])

  const totalCartPrice = useMemo(() => {
    return Number(cart.reduce((acc, item) => acc + (item.product.price * item.quantity), 0).toFixed(2))
  }, [cart])

  const hasPhysicalProducts = useMemo(() => {
    return cart.some(i => i.product.item_type !== 'service')
  }, [cart])

  const getShippingFee = useCallback((deliveryMode: 'delivery' | 'pickup' = 'delivery') => {
    if (deliveryMode === 'pickup' || !hasPhysicalProducts) return 0
    return totalCartPrice >= FREE_SHIPPING_THRESHOLD ? 0 : DEFAULT_SHIPPING_FEE
  }, [hasPhysicalProducts, totalCartPrice])

  const remainingForFreeShipping = useMemo(() => {
    return Math.max(0, Number((FREE_SHIPPING_THRESHOLD - totalCartPrice).toFixed(2)))
  }, [totalCartPrice])

  const freeShippingPercentage = useMemo(() => {
    return Math.min(100, Math.round((totalCartPrice / FREE_SHIPPING_THRESHOLD) * 100))
  }, [totalCartPrice])

  return {
    cart,
    isHydrated,
    addToCart,
    removeFromCart,
    deleteItem,
    clearCart,
    getItemQuantity,
    totalCount,
    totalCartPrice,
    hasPhysicalProducts,
    getShippingFee,
    remainingForFreeShipping,
    freeShippingPercentage,
    freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
  }
}
