'use client'

import React, { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { getProductReviewsAction } from '@/app/actions/store'
import { 
  ShoppingBag, 
  Edit2, 
  CheckCircle2, 
  XCircle, 
  Eye, 
  Star, 
  MessageSquare, 
  X, 
  Loader2, 
  Calendar,
  AlertCircle,
  Package,
  Tag,
  Dog,
  Cat,
  Bird,
  Rabbit,
  PawPrint,
  Stethoscope,
  Utensils,
  Gamepad2,
  Scissors,
  Sparkles,
  GraduationCap,
  Layers,
  Filter,
  ChevronDown,
  Check
} from 'lucide-react'
import type { Product, ProductReview } from '@/types'
import DeleteProductButton from './DeleteProductButton'
import { formatCurrency } from '@/lib/utils/currency'
import { SearchInput } from '@/components/ui/search-input'

interface AdminStoreClientProps {
  products: Product[]
  categoriesList: string[]
  q: string
  category: string
  species: string
  stats: {
    total: number
    active: number
    inactive: number
  }
}

export default function AdminStoreClient({
  products,
  categoriesList,
  q,
  category,
  species,
  stats
}: AdminStoreClientProps) {
  const router = useRouter()
  
  // Stats Drawer State
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [loadingReviews, setLoadingReviews] = useState(false)
  const [reviews, setReviews] = useState<ProductReview[]>([])
  const [reviewsError, setReviewsError] = useState('')

  // Form Filter State
  const [searchVal, setSearchVal] = useState(q)
  const [catVal, setCatVal] = useState(category)
  const [specVal, setSpecVal] = useState(species)

  // Fetch reviews on selected product change
  useEffect(() => {
    if (!selectedProduct) {
      setReviews([])
      return
    }

    const fetchReviews = async () => {
      setLoadingReviews(true)
      setReviewsError('')
      try {
        const res = await getProductReviewsAction(selectedProduct.id)
        if (!res.success) throw new Error(res.error || 'Error al cargar los comentarios')
        setReviews(res.data as ProductReview[])
      } catch (err) {
        setReviewsError(err instanceof Error ? err.message : 'Error al cargar los comentarios')
      } finally {
        setLoadingReviews(false)
      }
    }

    fetchReviews()
  }, [selectedProduct])

  const applyFilters = (newCat = catVal, newSpec = specVal, newSearch = searchVal) => {
    const params = new URLSearchParams()
    if (newSearch) params.set('q', newSearch)
    if (newCat !== 'all') params.set('category', newCat)
    if (newSpec !== 'all') params.set('species', newSpec)
    router.push(`/admin/store?${params.toString()}`)
  }

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    applyFilters()
  }

  const handleCategorySelect = (selectedCat: string) => {
    setCatVal(selectedCat)
    applyFilters(selectedCat, specVal, searchVal)
  }

  const handleSpeciesChange = (newSpecies: string) => {
    setSpecVal(newSpecies)
    applyFilters(catVal, newSpecies, searchVal)
  }

  const handleClearFilters = () => {
    setSearchVal('')
    setCatVal('all')
    setSpecVal('all')
    router.push('/admin/store')
  }

  const speciesOptions = [
    { value: 'all', label: 'Todas las especies', icon: PawPrint },
    { value: 'dog', label: 'Perros', icon: Dog },
    { value: 'cat', label: 'Gatos', icon: Cat },
    { value: 'bird', label: 'Aves', icon: Bird },
    { value: 'rabbit', label: 'Conejos', icon: Rabbit },
    { value: 'other', label: 'Otras especies', icon: PawPrint },
  ]

  // All categories pill list
  const defaultCategories = ['Salud', 'Comida', 'Juguetes', 'Higiene', 'Peluquería', 'Educación']
  const allCategories = Array.from(new Set([...categoriesList, ...defaultCategories])).filter(Boolean)

  const averageRating = reviews.length > 0
    ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
    : '0.0'

  return (
    <div className="space-y-6">
      
      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Productos</p>
            <h3 className="text-2xl font-bold mt-1 text-slate-900">{stats.total}</h3>
          </div>
          <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-rose-50 text-rose-600">
            <ShoppingBag size={20} />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Activos</p>
            <h3 className="text-2xl font-bold mt-1 text-slate-900">{stats.active}</h3>
          </div>
          <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-emerald-50 text-emerald-600">
            <CheckCircle2 size={20} />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Inactivos</p>
            <h3 className="text-2xl font-bold mt-1 text-slate-900">{stats.inactive}</h3>
          </div>
          <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-rose-50 text-rose-600">
            <XCircle size={20} />
          </div>
        </div>
      </div>

      {/* Filter Toolbar Card */}
      <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-4">
        <form onSubmit={handleFilterSubmit} className="flex flex-col md:flex-row gap-3">
          
          {/* Search Input */}
          <div className="flex-1 min-w-0">
            <SearchInput
              value={searchVal}
              onChange={e => setSearchVal(e.target.value)}
              onClear={() => {
                setSearchVal('')
                applyFilters(catVal, specVal, '')
              }}
              placeholder="Buscar por nombre de producto o descripción..."
            />
          </div>

          {/* Custom Species Dropdown (Elegant Popover) */}
          <CustomSpeciesDropdown
            value={specVal}
            options={speciesOptions}
            onChange={handleSpeciesChange}
          />

          <button 
            type="submit" 
            className="btn-vp px-5 py-2.5 text-xs font-semibold rounded-xl shrink-0 cursor-pointer flex items-center justify-center gap-1.5"
          >
            <Filter size={14} />
            <span>Filtrar</span>
          </button>

          {(q || category !== 'all' || species !== 'all') && (
            <button 
              type="button" 
              onClick={handleClearFilters}
              className="text-xs font-semibold text-rose-600 hover:text-rose-700 underline shrink-0 px-2 cursor-pointer border-none bg-transparent self-center"
            >
              Limpiar filtros
            </button>
          )}

        </form>

        {/* Category Pills Bar */}
        <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-2 items-center">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-1 flex items-center gap-1">
            <Layers size={13} />
            Categoría:
          </span>

          <button
            type="button"
            onClick={() => handleCategorySelect('all')}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
              catVal === 'all'
                ? 'border-rose-300 bg-rose-50 text-rose-700 shadow-xs'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            Todas
          </button>

          {allCategories.map(cat => {
            const active = catVal === cat
            return (
              <button
                key={cat}
                type="button"
                onClick={() => handleCategorySelect(cat)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer flex items-center gap-1.5 ${
                  active
                    ? 'border-rose-300 bg-rose-50 text-rose-700 shadow-xs'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {cat}
              </button>
            )
          })}
        </div>

      </div>

      {/* PRODUCTS DISPLAY - Clean Card Rows (No Black Lines) */}
      {products && products.length > 0 ? (
        <div className="space-y-3">
          {products.map((product) => (
            <div 
              key={product.id}
              onClick={() => setSelectedProduct(product)}
              className="bg-white hover:bg-slate-50/70 border border-slate-100 rounded-2xl p-4 shadow-sm hover:shadow-md transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer"
            >
              {/* Product Info & Thumbnail */}
              <div className="flex items-center gap-3.5 min-w-0 flex-1">
                <div className="w-14 h-14 rounded-2xl border border-slate-100 bg-slate-50 overflow-hidden flex items-center justify-center shrink-0 shadow-inner">
                  {product.image_url ? (
                    <img src={product.image_url} alt={product.name} className="w-full h-full object-cover" />
                  ) : (
                    <Package size={22} className="text-slate-400" />
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-sm text-slate-900 truncate hover:text-rose-600 transition-colors">
                      {product.name}
                    </h3>
                    {product.badge && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200/60 shrink-0">
                        {product.badge}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 truncate mt-0.5 max-w-md">
                    {product.description || 'Sin descripción'}
                  </p>
                </div>
              </div>

              {/* Badges & Meta Details */}
              <div className="flex items-center gap-3 flex-wrap sm:flex-nowrap justify-between md:justify-end">
                
                {/* Category Badge */}
                <CategoryBadge category={product.category} />

                {/* Species Badge */}
                <SpeciesBadge species={product.species} />

                {/* Price */}
                <span className="text-sm font-extrabold text-slate-900 shrink-0 min-w-[70px] text-right">
                  {formatCurrency(product.price)}
                </span>

                {/* Active Status */}
                {product.is_active ? (
                  <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60 flex items-center gap-1 shrink-0">
                    <CheckCircle2 size={12} />
                    Activo
                  </span>
                ) : (
                  <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200/60 flex items-center gap-1 shrink-0">
                    <XCircle size={12} />
                    Inactivo
                  </span>
                )}

                {/* Actions Buttons */}
                <div className="flex items-center gap-1.5 shrink-0" onClick={e => e.stopPropagation()}>
                  <button
                    onClick={() => setSelectedProduct(product)}
                    className="p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer border-none bg-transparent"
                    title="Ver estadísticas y opiniones"
                  >
                    <Eye size={16} />
                  </button>
                  <Link
                    href={`/admin/store/${product.id}/edit`}
                    className="p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors text-decoration-none"
                    title="Editar producto"
                  >
                    <Edit2 size={16} />
                  </Link>
                  <DeleteProductButton id={product.id} name={product.name} />
                </div>

              </div>

            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-100 p-12 text-center shadow-sm">
          <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
            <ShoppingBag size={24} strokeWidth={1.5} />
          </div>
          <p className="text-sm font-semibold text-slate-800">No se encontraron productos</p>
          <p className="text-xs text-slate-500 mt-1">Intenta cambiar los filtros o crea un artículo nuevo.</p>
          <Link href="/admin/store/new" className="text-xs font-semibold text-rose-600 hover:text-rose-700 mt-3 inline-block">
            Crear el primer producto →
          </Link>
        </div>
      )}

      {/* DRAWER PANEL (Product stats & reviews drawer) */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          {/* Overlay */}
          <div 
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity animate-in fade-in duration-200"
            onClick={() => setSelectedProduct(null)}
          />

          <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
            <div className="w-screen max-w-md bg-white shadow-2xl flex flex-col border-l border-slate-100 animate-in slide-in-from-right duration-300">
              
              {/* Header */}
              <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                <div>
                  <span className="text-[10px] font-bold text-rose-600 uppercase tracking-wider">Estadísticas de Producto</span>
                  <h3 className="font-bold text-base text-slate-900 truncate max-w-xs mt-0.5">
                    {selectedProduct.name}
                  </h3>
                </div>
                <button
                  onClick={() => setSelectedProduct(null)}
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-200/50 transition-colors cursor-pointer border-none bg-transparent"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Scrollable Body */}
              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                
                {/* Product summary card */}
                <div className="flex gap-4 p-4 rounded-2xl border border-slate-100 bg-slate-50/50">
                  <div className="w-16 h-16 rounded-xl border border-slate-100 overflow-hidden shrink-0 bg-white shadow-sm flex items-center justify-center">
                    {selectedProduct.image_url ? (
                      <img src={selectedProduct.image_url} alt={selectedProduct.name} className="w-full h-full object-cover" />
                    ) : (
                      <Package size={24} className="text-slate-400" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="font-bold text-slate-900 text-sm truncate">{selectedProduct.name}</h4>
                    <div className="flex items-center gap-2 mt-1">
                      <CategoryBadge category={selectedProduct.category} />
                      <SpeciesBadge species={selectedProduct.species} />
                    </div>
                    <p className="text-sm font-extrabold text-slate-900 mt-2">
                      {formatCurrency(selectedProduct.price)}
                    </p>
                  </div>
                </div>

                {/* Stats overview boxes */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                      <Eye size={18} />
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Vistas</span>
                      <span className="text-base font-bold text-slate-900">{selectedProduct.views_count ?? 0}</span>
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                      <Star size={18} className="fill-amber-500" />
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Rating</span>
                      <span className="text-base font-bold text-slate-900">{averageRating} / 5.0</span>
                    </div>
                  </div>
                </div>

                {/* Comments and reviews detail list */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                    <MessageSquare size={13} className="text-slate-400" />
                    Valoraciones y Opiniones ({reviews.length})
                  </h4>

                  {loadingReviews ? (
                    <div className="flex flex-col items-center justify-center py-12 text-slate-400">
                      <Loader2 className="animate-spin text-rose-600" size={24} />
                      <span className="text-xs mt-2">Cargando comentarios...</span>
                    </div>
                  ) : reviewsError ? (
                    <div className="text-xs p-3 rounded-xl bg-rose-50 text-rose-700 border border-rose-200/60 flex items-center gap-1.5">
                      <AlertCircle size={14} />
                      <span>{reviewsError}</span>
                    </div>
                  ) : reviews.length > 0 ? (
                    <div className="space-y-3">
                      {reviews.map((rev) => {
                        const dateStr = new Date(rev.created_at).toLocaleDateString('es-ES', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric'
                        })

                        return (
                          <div key={rev.id} className="bg-slate-50/50 border border-slate-100 rounded-2xl p-3.5 text-xs space-y-2">
                            <div className="flex justify-between items-center">
                              <span className="font-semibold text-slate-800">
                                {rev.profiles?.full_name ?? 'Usuario de VetPlatform'}
                              </span>
                              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                                <Calendar size={11} />
                                {dateStr}
                              </span>
                            </div>

                            <div className="flex gap-0.5">
                              {[1, 2, 3, 4, 5].map((s) => (
                                <Star 
                                  key={s} 
                                  size={11} 
                                  className={s <= rev.rating ? "text-amber-500 fill-amber-500" : "text-slate-200"} 
                                />
                              ))}
                            </div>

                            <p className="text-slate-700 leading-relaxed bg-white rounded-xl p-2.5 border border-slate-100 italic">
                              "{rev.comment || 'Calificó sin comentario escrito.'}"
                            </p>
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <div className="text-center py-10 border border-dashed border-slate-200 rounded-2xl bg-slate-50/40 p-4">
                      <MessageSquare className="mx-auto text-slate-300 mb-2" size={28} />
                      <p className="text-xs font-semibold text-slate-700">No hay opiniones disponibles</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">Ningún usuario ha calificado este producto aún.</p>
                    </div>
                  )}
                </div>

              </div>

              {/* Quick Actions Footer */}
              <div className="p-4 border-t border-slate-100 bg-slate-50/50 flex gap-3">
                <Link 
                  href={`/admin/store/${selectedProduct.id}/edit`}
                  className="w-full p-2.5 rounded-xl border border-slate-200 hover:border-slate-300 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 flex items-center justify-center gap-1.5 transition-colors text-decoration-none"
                >
                  <Edit2 size={13} /> Editar Producto
                </Link>
                <button 
                  onClick={() => setSelectedProduct(null)}
                  className="w-full p-2.5 rounded-xl text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white transition-colors cursor-pointer border-none"
                >
                  Cerrar
                </button>
              </div>

            </div>
          </div>
        </div>
      )}

    </div>
  )
}

/**
 * Custom Popover Dropdown for Species selection with icons and animated menu
 */
function CustomSpeciesDropdown({
  value,
  options,
  onChange,
}: {
  value: string
  options: { value: string; label: string; icon: React.ElementType }[]
  onChange: (val: string) => void
}) {
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  const selectedOption = options.find(o => o.value === value) || options[0]
  const SelectedIcon = selectedOption.icon

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  return (
    <div className="relative shrink-0 w-full md:w-52" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full rounded-xl border border-slate-200 pl-3.5 pr-3 py-2.5 text-xs font-semibold text-slate-800 bg-white hover:border-slate-300 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/10 transition-all cursor-pointer flex items-center justify-between gap-2 shadow-2xs"
      >
        <span className="flex items-center gap-2 truncate">
          <SelectedIcon size={15} className="text-slate-500 shrink-0" />
          <span className="truncate">{selectedOption.label}</span>
        </span>
        <ChevronDown size={14} className={`text-slate-400 shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180 text-rose-600' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full mt-1.5 w-full bg-white rounded-2xl shadow-xl border border-slate-100 p-1.5 z-50 animate-in fade-in zoom-in-95 duration-150 space-y-0.5">
          {options.map((option) => {
            const Icon = option.icon
            const isSelected = option.value === value
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  onChange(option.value)
                  setIsOpen(false)
                }}
                className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between transition-colors border-none cursor-pointer ${
                  isSelected
                    ? 'bg-rose-50 text-rose-700 font-bold'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon size={15} className={isSelected ? 'text-rose-600' : 'text-slate-400'} />
                  <span className="truncate">{option.label}</span>
                </span>
                {isSelected && <Check size={14} className="text-rose-600 shrink-0" />}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

function CategoryBadge({ category }: { category: string }) {
  const config: Record<string, { bg: string; icon: React.ElementType }> = {
    Salud: { bg: 'bg-sky-50 text-sky-700 border-sky-200/60', icon: Stethoscope },
    Comida: { bg: 'bg-amber-50 text-amber-700 border-amber-200/60', icon: Utensils },
    Juguetes: { bg: 'bg-purple-50 text-purple-700 border-purple-200/60', icon: Gamepad2 },
    Peluquería: { bg: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200/60', icon: Scissors },
    Higiene: { bg: 'bg-emerald-50 text-emerald-700 border-emerald-200/60', icon: Sparkles },
    Educación: { bg: 'bg-indigo-50 text-indigo-700 border-indigo-200/60', icon: GraduationCap },
  }
  const item = config[category] ?? { bg: 'bg-slate-100 text-slate-700 border-slate-200/60', icon: Tag }
  const IconComponent = item.icon

  return (
    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border flex items-center gap-1.5 w-fit shrink-0 ${item.bg}`}>
      <IconComponent size={12} />
      {category}
    </span>
  )
}

function SpeciesBadge({ species }: { species: string }) {
  const config: Record<string, { label: string; bg: string; icon: React.ElementType }> = {
    dog: { label: 'Perro', bg: 'bg-blue-50 text-blue-700 border-blue-200/60', icon: Dog },
    cat: { label: 'Gato', bg: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200/60', icon: Cat },
    bird: { label: 'Ave', bg: 'bg-teal-50 text-teal-700 border-teal-200/60', icon: Bird },
    rabbit: { label: 'Conejo', bg: 'bg-rose-50 text-rose-700 border-rose-200/60', icon: Rabbit },
    other: { label: 'Otro', bg: 'bg-slate-100 text-slate-700 border-slate-200/60', icon: PawPrint },
  }
  const item = config[species] ?? { label: 'Otro', bg: 'bg-slate-100 text-slate-700 border-slate-200/60', icon: PawPrint }
  const IconComponent = item.icon

  return (
    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border flex items-center gap-1.5 w-fit shrink-0 ${item.bg}`}>
      <IconComponent size={12} />
      {item.label}
    </span>
  )
}
