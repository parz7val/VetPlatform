// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useStoreCart, CART_STORAGE_KEY } from '../useStoreCart'
import type { Product } from '@/types'

const mockProduct: Product = {
  id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
  name: 'Pienso para Perros',
  description: 'Delicioso pienso',
  price: 20.0,
  original_price: null,
  image_url: null,
  images: [],
  category: 'Alimentación',
  species: 'dog',
  badge: null,
  is_active: true,
  stock_quantity: 5,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
}

describe('useStoreCart Hook — Unit Tests', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('inicializa vacío y se hidrata desde localStorage', () => {
    const { result } = renderHook(() => useStoreCart())
    expect(result.current.cart).toEqual([])
    expect(result.current.isHydrated).toBe(true)
  })

  it('agrega un producto físico al carrito y actualiza los totales', () => {
    const { result } = renderHook(() => useStoreCart())

    act(() => {
      const added = result.current.addToCart(mockProduct, 1)
      expect(added).toBe(true)
    })

    expect(result.current.totalCount).toBe(1)
    expect(result.current.totalCartPrice).toBe(20.0)
    expect(result.current.getShippingFee('delivery')).toBe(2.99)
    expect(result.current.getShippingFee('pickup')).toBe(0)
    expect(localStorage.getItem(CART_STORAGE_KEY)).toBeTruthy()
  })

  it('restringe la cantidad al stock_quantity disponible', () => {
    const { result } = renderHook(() => useStoreCart())

    act(() => {
      result.current.addToCart(mockProduct, 10) // Solicita 10 pero stock es 5
    })

    expect(result.current.totalCount).toBe(5)
    expect(result.current.getItemQuantity(mockProduct.id)).toBe(5)
  })

  it('elimina o resta productos del carrito', () => {
    const { result } = renderHook(() => useStoreCart())

    act(() => {
      result.current.addToCart(mockProduct, 2)
    })
    expect(result.current.totalCount).toBe(2)

    act(() => {
      result.current.removeFromCart(mockProduct.id)
    })
    expect(result.current.totalCount).toBe(1)

    act(() => {
      result.current.removeFromCart(mockProduct.id)
    })
    expect(result.current.totalCount).toBe(0)
  })

  it('aplica envío gratuito cuando el subtotal es >= 25€', () => {
    const { result } = renderHook(() => useStoreCart())

    act(() => {
      result.current.addToCart(mockProduct, 2) // 40€
    })

    expect(result.current.totalCartPrice).toBe(40.0)
    expect(result.current.getShippingFee('delivery')).toBe(0)
  })
})
