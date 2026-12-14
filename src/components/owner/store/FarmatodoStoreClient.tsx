'use client'

import React, { useState, useMemo } from 'react'
import { ShoppingCart, ChevronRight, Search } from 'lucide-react'
import type { Product } from '@/types'
import { formatCurrency } from '@/lib/utils/currency'
import { useStoreCart } from '@/hooks/useStoreCart'
import { useStoreWishlist } from '@/hooks/useStoreWishlist'
import PromoBannersWidget from '@/components/owner/dashboard/PromoBannersWidget'
import { StoreSearchHeader } from './StoreSearchHeader'
import { StoreCategoryNav } from './StoreCategoryNav'
import { StoreProductCard } from './StoreProductCard'
import { StoreCartDrawer } from './StoreCartDrawer'
import { StoreCheckoutModal } from './StoreCheckoutModal'
import { StoreOrdersModal } from './StoreOrdersModal'

interface FarmatodoStoreClientProps {
  initialProducts: Product[]
  initialServices: Product[]
  userAddress?: string | null
}

const normalizeText = (text: string = '') =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()

export default function FarmatodoStoreClient({
  initialProducts,
  initialServices,
  userAddress = 'Calle Mayor 24, Madrid',
}: FarmatodoStoreClientProps) {
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('todos')
  const [speciesFilter, setSpeciesFilter] = useState<'all' | 'dog' | 'cat'>('all')
  const [deliveryMode, setDeliveryMode] = useState<'delivery' | 'pickup'>('delivery')
  const [isCartOpen, setIsCartOpen] = useState(false)
  const [showCheckoutModal, setShowCheckoutModal] = useState(false)
  const [isOrdersOpen, setIsOrdersOpen] = useState(false)

  const {
    cart,
    addToCart,
    removeFromCart,
    clearCart,
    getItemQuantity,
    totalCount,
    totalCartPrice,
    hasPhysicalProducts,
    getShippingFee,
    remainingForFreeShipping,
    freeShippingPercentage,
  } = useStoreCart()

  const { wishlist, toggleWishlist } = useStoreWishlist()

  // Unificar catálogo completo
  const allCatalogItems = useMemo(() => {
    const prods = initialProducts.map(p => ({ ...p, item_type: 'product' as const }))
    const servs = initialServices.map(s => ({ ...s, item_type: 'service' as const }))
    return [...prods, ...servs]
  }, [initialProducts, initialServices])

  // Filtrado reactivo en tiempo real
  const filteredItems = useMemo(() => {
    const searchWords = normalizeText(searchTerm).split(/\s+/).filter(Boolean)

    return allCatalogItems.filter(item => {
      // 1. Filtro por Especie
      if (speciesFilter !== 'all') {
        const itemSpecies = normalizeText(item.species || '')
        const itemText = normalizeText(`${item.name} ${item.description || ''}`)

        if (itemSpecies && itemSpecies !== 'all' && itemSpecies !== 'both' && itemSpecies !== 'other') {
          if (speciesFilter === 'dog' && !(itemSpecies.includes('dog') || itemSpecies.includes('perro') || itemSpecies.includes('canin'))) {
            return false
          }
          if (speciesFilter === 'cat' && !(itemSpecies.includes('cat') || itemSpecies.includes('gato') || itemSpecies.includes('felin'))) {
            return false
          }
        } else if (!itemSpecies) {
          if (speciesFilter === 'dog' && (itemText.includes('gato') || itemText.includes('felin')) && !itemText.includes('perro') && !itemText.includes('canin')) {
            return false
          }
          if (speciesFilter === 'cat' && (itemText.includes('perro') || itemText.includes('canin')) && !itemText.includes('gato') && !itemText.includes('felin')) {
            return false
          }
        }
      }

      // 2. Filtro por Categoría
      if (selectedCategory === 'Ofertas') {
        const hasBadge = Boolean(item.badge && item.badge.trim())
        const hasDiscount = Boolean(item.original_price && item.original_price > item.price)
        if (!hasBadge && !hasDiscount) return false
      } else if (selectedCategory === 'Servicios') {
        if (item.item_type !== 'service') return false
      } else if (selectedCategory !== 'todos') {
        const itemCat = normalizeText(item.category || '')
        const filterCat = normalizeText(selectedCategory)

        const isFood = (filterCat.includes('aliment') || filterCat.includes('comid') || filterCat.includes('nutric')) &&
                       (itemCat.includes('aliment') || itemCat.includes('comid') || itemCat.includes('nutric') || itemCat.includes('pienso') || itemCat.includes('dieta'))
        const isHygiene = (filterCat.includes('higien') || filterCat.includes('piel') || filterCat.includes('belleza')) &&
                          (itemCat.includes('higien') || itemCat.includes('piel') || itemCat.includes('champu') || itemCat.includes('bano'))
        const isToy = (filterCat.includes('juguet') || filterCat.includes('snack')) &&
                      (itemCat.includes('juguet') || itemCat.includes('snack') || itemCat.includes('premio') || itemCat.includes('hueso'))
        const isAccessory = (filterCat.includes('accesori') || filterCat.includes('moda') || filterCat.includes('ropa') || filterCat.includes('confort')) &&
                            (itemCat.includes('accesori') || itemCat.includes('moda') || itemCat.includes('arnes') || itemCat.includes('collar') || itemCat.includes('cama') || itemCat.includes('rascador'))

        const match = isFood || isHygiene || isToy || isAccessory || itemCat.includes(filterCat) || filterCat.includes(itemCat)
        if (!match) return false
      }

      // 3. Búsqueda por texto
      if (searchWords.length > 0) {
        const itemText = normalizeText(
          `${item.name} ${item.description || ''} ${item.category || ''} ${item.badge || ''} ${(item as any).profiles?.full_name || ''}`
        )
        const matchesAll = searchWords.every(word => itemText.includes(word))
        if (!matchesAll) return false
      }

      return true
    })
  }, [allCatalogItems, searchTerm, selectedCategory, speciesFilter])

  const shippingFee = getShippingFee(deliveryMode)
  const finalTotal = Number((totalCartPrice + shippingFee).toFixed(2))

  return (
    <div className="min-h-screen bg-[#f8fafc] pb-44 sm:pb-32 text-slate-800">
      {/* 1. Header con buscador corporativo */}
      <StoreSearchHeader
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        totalCartCount={totalCount}
        onOpenCart={() => setIsCartOpen(true)}
        onOpenOrders={() => setIsOrdersOpen(true)}
      />

      {/* 2. Banner Promocional */}
      <section className="max-w-6xl mx-auto px-4 pt-4">
        <PromoBannersWidget placementLocation="store_header" />
      </section>

      {/* 3. Navegación por Categorías y Filtro de Especie */}
      <StoreCategoryNav
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        speciesFilter={speciesFilter}
        onSelectSpecies={setSpeciesFilter}
      />

      {/* 4. Grilla de Productos */}
      <main className="max-w-6xl mx-auto px-4 pt-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              {selectedCategory === 'todos' ? 'Todos los Productos & Servicios' : selectedCategory}
            </h2>
            <p className="text-xs text-slate-500">
              {filteredItems.length} resultado{filteredItems.length === 1 ? '' : 's'} disponible{filteredItems.length === 1 ? '' : 's'}
            </p>
          </div>

          {(searchTerm || selectedCategory !== 'todos' || speciesFilter !== 'all') && (
            <button
              type="button"
              onClick={() => { setSearchTerm(''); setSelectedCategory('todos'); setSpeciesFilter('all') }}
              className="text-xs font-bold text-vp-coral hover:underline cursor-pointer bg-transparent border-none"
            >
              Limpiar filtros
            </button>
          )}
        </div>

        {filteredItems.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
            {filteredItems.map(item => (
              <StoreProductCard
                key={item.id}
                item={item}
                inCartQty={getItemQuantity(item.id)}
                isWishlisted={Boolean(wishlist[item.id])}
                deliveryMode={deliveryMode}
                onToggleWishlist={toggleWishlist}
                onAddToCart={addToCart}
                onRemoveFromCart={removeFromCart}
              />
            ))}
          </div>
        ) : (
          <div className="text-center py-16 bg-white rounded-3xl border border-slate-200 p-8 space-y-3">
            <div className="w-14 h-14 bg-slate-100 rounded-full flex items-center justify-center mx-auto text-slate-400">
              <Search size={28} />
            </div>
            <h3 className="text-base font-extrabold text-slate-800">No encontramos resultados</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              No hay productos ni servicios que coincidan con &quot;{searchTerm}&quot; en la categoría seleccionada.
            </p>
            <button
              type="button"
              onClick={() => { setSearchTerm(''); setSelectedCategory('todos') }}
              className="px-4 py-2 bg-vp-coral text-white text-xs font-bold rounded-xl shadow-sm cursor-pointer border-none"
            >
              Ver todo el catálogo
            </button>
          </div>
        )}
      </main>

      {/* 5. Barra Flotante Inferior de Carrito */}
      {totalCount > 0 && !isCartOpen && (
        <div className="fixed bottom-[calc(76px+env(safe-area-inset-bottom,0px))] sm:bottom-6 left-0 right-0 z-40 px-4 max-w-md mx-auto animate-in slide-in-from-bottom-5">
          <div className="bg-slate-900 text-white p-3 rounded-2xl shadow-xl border border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-vp-coral text-white flex items-center justify-center font-bold text-xs relative shadow-inner">
                <ShoppingCart size={18} />
                <span className="absolute -top-1.5 -right-1.5 bg-slate-900 text-white border border-white/20 text-[10px] font-black w-5 h-5 rounded-full flex items-center justify-center">
                  {totalCount}
                </span>
              </div>
              <div>
                <span className="text-xs font-bold text-slate-300 block leading-tight">Total del pedido</span>
                <span className="text-sm font-black text-white">{formatCurrency(totalCartPrice)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="py-2.5 px-4 rounded-xl bg-vp-coral hover:bg-vp-coral-dark text-white text-xs font-bold shadow-md transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 border-none"
            >
              <span>Ver Carrito</span>
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* 6. Drawer de Carrito */}
      <StoreCartDrawer
        isOpen={isCartOpen}
        cart={cart}
        totalCount={totalCount}
        totalCartPrice={totalCartPrice}
        hasPhysicalProducts={hasPhysicalProducts}
        remainingForFreeShipping={remainingForFreeShipping}
        freeShippingPercentage={freeShippingPercentage}
        shippingFee={shippingFee}
        finalTotal={finalTotal}
        onClose={() => setIsCartOpen(false)}
        onAddToCart={addToCart}
        onRemoveFromCart={removeFromCart}
        onProceedToCheckout={() => {
          setIsCartOpen(false)
          setShowCheckoutModal(true)
        }}
      />

      {/* 7. Modal de Checkout */}
      <StoreCheckoutModal
        isOpen={showCheckoutModal}
        cart={cart}
        totalCartPrice={totalCartPrice}
        hasPhysicalProducts={hasPhysicalProducts}
        shippingFee={shippingFee}
        finalTotal={finalTotal}
        initialAddress={userAddress || 'Calle Mayor 24, Madrid'}
        deliveryMode={deliveryMode}
        onDeliveryModeChange={setDeliveryMode}
        onClose={() => setShowCheckoutModal(false)}
        onOrderSuccess={() => {
          clearCart()
        }}
      />

      {/* 8. Modal de Historial de Pedidos */}
      <StoreOrdersModal
        isOpen={isOrdersOpen}
        onClose={() => setIsOrdersOpen(false)}
      />
    </div>
  )
}
