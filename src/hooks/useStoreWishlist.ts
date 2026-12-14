'use client'

import { useState, useEffect, useCallback } from 'react'

export const WISHLIST_STORAGE_KEY = 'pf_store_wishlist'
export const WISHLIST_UPDATED_EVENT = 'vp-wishlist-updated'

function getSavedWishlist(): Record<string, boolean> {
  if (typeof window === 'undefined') return {}
  try {
    const raw = localStorage.getItem(WISHLIST_STORAGE_KEY)
    if (!raw) return {}
    return JSON.parse(raw) || {}
  } catch {
    return {}
  }
}

export function useStoreWishlist() {
  const [wishlist, setWishlist] = useState<Record<string, boolean>>({})

  useEffect(() => {
    setWishlist(getSavedWishlist())
  }, [])

  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === WISHLIST_STORAGE_KEY) {
        setWishlist(getSavedWishlist())
      }
    }

    const handleCustom = (e: Event) => {
      const customEvent = e as CustomEvent<Record<string, boolean>>
      if (customEvent.detail) {
        setWishlist(customEvent.detail)
      } else {
        setWishlist(getSavedWishlist())
      }
    }

    window.addEventListener('storage', handleStorage)
    window.addEventListener(WISHLIST_UPDATED_EVENT, handleCustom)

    return () => {
      window.removeEventListener('storage', handleStorage)
      window.removeEventListener(WISHLIST_UPDATED_EVENT, handleCustom)
    }
  }, [])

  const toggleWishlist = useCallback((productId: string) => {
    if (!productId) return
    setWishlist(prev => {
      const next = { ...prev, [productId]: !prev[productId] }
      if (!next[productId]) {
        delete next[productId]
      }
      try {
        localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(next))
        window.dispatchEvent(new CustomEvent(WISHLIST_UPDATED_EVENT, { detail: next }))
      } catch {
        // Ignorar
      }
      return next
    })
  }, [])

  const isWishlisted = useCallback((productId: string) => {
    return Boolean(wishlist[productId])
  }, [wishlist])

  return {
    wishlist,
    toggleWishlist,
    isWishlisted,
  }
}
