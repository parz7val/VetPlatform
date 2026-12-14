'use client'

import React, { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { 
  Search, SlidersHorizontal, ArrowRight, ArrowLeft, ShoppingBag, 
  PawPrint, Scissors, GraduationCap, Home, Bone, Shirt, Tag, Utensils, X, Check
} from 'lucide-react'
import type { Product } from '@/types'
import { formatCurrency } from '@/lib/utils/currency'

interface CatalogClientProps {
  items: Product[]
  categories: string[]
  type: 'product' | 'service'
  portal: 'owner' | 'vet'
}

const serviceIcons: Record<string, any> = {
  'Higiene': Scissors,
  'Peluquería': Scissors,
  'Educación': GraduationCap,
  'Cuidado': Home,
}

const productIcons: Record<string, any> = {
  'Comida': Utensils,
  'Alimentación': Utensils,
  'Moda': Shirt,
  'Juguetes': Bone,
  'Accesorios': Tag,
}

// Normalización agnóstica de acentos y diacríticos (ej. Peluquería -> peluqueria, Baño -> bano)
const normalizeText = (text: string = '') =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()

type SortOption = 'default' | 'price-asc' | 'price-desc' | 'name-asc'

export default function CatalogClient({
  items,
  categories,
  type,
  portal
}: CatalogClientProps) {
  const router = useRouter()
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('Todos')
  const [sortBy, setSortBy] = useState<SortOption>('default')
  const [showFilters, setShowFilters] = useState(false)

  const iconMap = type === 'service' ? serviceIcons : productIcons
  const DefaultIcon = type === 'service' ? PawPrint : ShoppingBag

  // Búsqueda inteligente y filtrado por categoría
  const filteredItems = useMemo(() => {
    const searchWords = normalizeText(searchTerm).split(/\s+/).filter(Boolean)

    return items.filter(item => {
      // 1. Filtrado por categoría
      const matchesCategory = 
        selectedCategory === 'Todos' || item.category === selectedCategory

      if (!matchesCategory && searchWords.length === 0) return false

      // 2. Filtrado por término de búsqueda (coincidencia de todas las palabras en cualquier campo)
      if (searchWords.length === 0) return matchesCategory

      const itemText = normalizeText(
        `${item.name} ${item.description || ''} ${item.category || ''} ${item.badge || ''} ${(item as any).profiles?.full_name || ''}`
      )

      const matchesSearch = searchWords.every(word => itemText.includes(word))

      return matchesSearch && (selectedCategory === 'Todos' || matchesCategory || itemText.includes(normalizeText(selectedCategory)))
    }).sort((a, b) => {
      if (sortBy === 'price-asc') return a.price - b.price
      if (sortBy === 'price-desc') return b.price - a.price
      if (sortBy === 'name-asc') return a.name.localeCompare(b.name, 'es')
      return 0
    })
  }, [items, searchTerm, selectedCategory, sortBy])

  const title = type === 'product' ? 'Productos' : 'Servicios'
  const subtitle = type === 'product' 
    ? 'Todo lo que tu mascota necesita' 
    : 'Todo lo que tu mascota necesita, en un solo lugar'

  const sectionSubtitle = type === 'product' 
    ? `Todo tipo de ${selectedCategory.toLowerCase()} para tu mascota` 
    : `Encuentra el mejor profesional de ${selectedCategory.toLowerCase()}`

  return (
    <div style={{ padding: '24px 20px', paddingBottom: 100, maxWidth: 1000, margin: '0 auto' }}>
      
      {/* 1. Header (Con botón de retroceso) */}
      <div style={{ marginBottom: 24, display: 'flex', alignItems: 'flex-start', gap: 16 }}>
        <button 
          onClick={() => router.back()}
          style={{
            marginTop: 4,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            width: 36, height: 36, borderRadius: '50%', flexShrink: 0,
            background: 'var(--vp-white)', color: 'var(--vp-ink)',
            border: '1px solid var(--vp-border)', cursor: 'pointer',
            boxShadow: '0 2px 8px rgba(0,0,0,0.03)',
            transition: 'all 0.2s'
          }}
          className="hover:scale-[1.05] active:scale-[0.95]"
        >
          <ArrowLeft size={18} strokeWidth={2.5} />
        </button>
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 800, color: 'var(--vp-ink)', margin: '0 0 4px 0', fontFamily: 'var(--vp-font-display)' }}>
            {title}
          </h1>
          <p style={{ fontSize: 14, color: 'var(--vp-muted)', margin: 0 }}>
            {subtitle}
          </p>
        </div>
      </div>

      {/* 2. Barra de Búsqueda y Filtros */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 24, position: 'relative' }}>
        <div style={{ position: 'relative', flex: 1 }}>
          <Search size={18} style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', color: 'var(--vp-muted)' }} />
          <input
            type="text"
            placeholder={`Buscar ${type === 'product' ? 'productos' : 'servicios'}...`}
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            style={{ 
              width: '100%', padding: '12px 42px 12px 42px', borderRadius: 12,
              border: '1px solid var(--vp-border)', background: 'var(--vp-surface)',
              fontSize: 14, color: 'var(--vp-ink)', outline: 'none'
            }}
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              style={{
                position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                background: 'none', border: 'none', color: 'var(--vp-muted)', cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 4
              }}
            >
              <X size={16} />
            </button>
          )}
        </div>
        <button 
          onClick={() => setShowFilters(prev => !prev)}
          style={{ 
            display: 'flex', alignItems: 'center', gap: 8, padding: '0 16px',
            borderRadius: 12, border: `1px solid ${showFilters || sortBy !== 'default' ? 'var(--vp-coral)' : 'var(--vp-border)'}`, 
            background: showFilters || sortBy !== 'default' ? 'var(--vp-coral-soft)' : 'var(--vp-white)',
            fontSize: 14, fontWeight: 600, color: showFilters || sortBy !== 'default' ? 'var(--vp-coral-dark)' : 'var(--vp-ink)', cursor: 'pointer'
          }}
        >
          <SlidersHorizontal size={16} />
          Filtrar
        </button>

        {/* Panel Desplegable de Filtros y Orden */}
        {showFilters && (
          <div style={{
            position: 'absolute', top: '100%', right: 0, marginTop: 8, zIndex: 30,
            background: 'var(--vp-white)', border: '1px solid var(--vp-border)',
            borderRadius: 16, padding: 16, width: 260,
            boxShadow: '0 10px 25px rgba(0,0,0,0.1)', display: 'flex', flexDirection: 'column', gap: 12
          }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--vp-ink)' }}>Ordenar por:</div>
            
            {[
              { id: 'default', label: 'Relevancia / Destacados' },
              { id: 'price-asc', label: 'Precio: Menor a Mayor' },
              { id: 'price-desc', label: 'Precio: Mayor a Menor' },
              { id: 'name-asc', label: 'Nombre (A-Z)' },
            ].map(opt => (
              <button
                key={opt.id}
                onClick={() => {
                  setSortBy(opt.id as SortOption)
                  setShowFilters(false)
                }}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '8px 12px', borderRadius: 8, border: 'none',
                  background: sortBy === opt.id ? 'var(--vp-coral-soft)' : 'transparent',
                  color: sortBy === opt.id ? 'var(--vp-coral-dark)' : 'var(--vp-ink)',
                  fontSize: 13, fontWeight: sortBy === opt.id ? 700 : 500,
                  cursor: 'pointer', textAlign: 'left'
                }}
              >
                {opt.label}
                {sortBy === opt.id && <Check size={14} color="var(--vp-coral)" />}
              </button>
            ))}

            {sortBy !== 'default' && (
              <button
                onClick={() => setSortBy('default')}
                style={{
                  marginTop: 4, padding: '6px 12px', fontSize: 12, fontWeight: 600,
                  color: 'var(--vp-muted)', background: 'none', border: 'none',
                  cursor: 'pointer', textAlign: 'center'
                }}
              >
                Restablecer orden
              </button>
            )}
          </div>
        )}
      </div>

      {/* 3. Carrusel Horizontal de Categorías */}
      <div style={{ display: 'flex', overflowX: 'auto', gap: 12, paddingBottom: 16, marginBottom: 24, scrollbarWidth: 'none' }}>
        <CategoryPill 
          label="Todos" 
          isActive={selectedCategory === 'Todos'} 
          onClick={() => setSelectedCategory('Todos')} 
          Icon={DefaultIcon} 
        />
        {categories.map(cat => (
          <CategoryPill 
            key={cat} 
            label={cat} 
            isActive={selectedCategory === cat} 
            onClick={() => setSelectedCategory(cat)} 
            Icon={iconMap[cat] || DefaultIcon} 
          />
        ))}
      </div>

      {/* 4. Cabecera de Sección */}
      <div style={{ marginBottom: 20 }}>
        <h2 style={{ fontSize: 20, fontWeight: 800, color: 'var(--vp-ink)', margin: '0 0 4px 0' }}>
          {selectedCategory}
        </h2>
        <p style={{ fontSize: 13, color: 'var(--vp-muted)', margin: 0 }}>
          {selectedCategory === 'Todos' ? `Explora todos los ${type === 'product' ? 'productos' : 'servicios'}` : sectionSubtitle}
        </p>
      </div>

      {/* 5. Cuadrícula de Productos / Servicios */}
      {filteredItems.length > 0 ? (
        <div style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', 
          gap: 16 
        }}>
          {filteredItems.map(item => (
            <ItemCard key={item.id} item={item} portal={portal} />
          ))}
        </div>
      ) : (
        <div style={{ padding: '48px 0', textAlign: 'center' }}>
          <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'var(--vp-coral-soft)', color: 'var(--vp-coral)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
            <Search size={32} />
          </div>
          <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--vp-ink)', margin: '0 0 8px' }}>No hay resultados</h3>
          <p style={{ fontSize: 14, color: 'var(--vp-muted)', margin: '0 0 16px' }}>
            {searchTerm 
              ? `No encontramos ${type === 'product' ? 'productos' : 'servicios'} que coincidan con "${searchTerm}".`
              : 'Intenta ajustando tu búsqueda o filtros.'}
          </p>
          {(searchTerm || selectedCategory !== 'Todos') && (
            <button
              onClick={() => {
                setSearchTerm('')
                setSelectedCategory('Todos')
                setSortBy('default')
              }}
              style={{
                padding: '8px 20px', borderRadius: 12, background: 'var(--vp-coral)',
                color: 'white', border: 'none', fontWeight: 700, fontSize: 13, cursor: 'pointer'
              }}
            >
              Ver todos los {type === 'product' ? 'productos' : 'servicios'}
            </button>
          )}
        </div>
      )}

    </div>
  )
}

// Sub-componente: Píldora de Categoría
function CategoryPill({ label, isActive, onClick, Icon }: { label: string, isActive: boolean, onClick: () => void, Icon: any }) {
  return (
    <button
      onClick={onClick}
      style={{
        display: 'flex', alignItems: 'center', gap: 8, padding: '8px 16px',
        borderRadius: 16, border: `1.5px solid ${isActive ? 'var(--vp-coral)' : 'var(--vp-border)'}`,
        background: 'var(--vp-white)', cursor: 'pointer', whiteSpace: 'nowrap',
        boxShadow: isActive ? '0 2px 8px rgba(238,114,109,0.1)' : 'none',
        transition: 'all 0.2s ease'
      }}
    >
      <div style={{ 
        width: 24, height: 24, borderRadius: '50%', 
        background: isActive ? 'var(--vp-coral-soft)' : 'var(--vp-surface)', 
        color: isActive ? 'var(--vp-coral)' : 'var(--vp-muted)',
        display: 'flex', alignItems: 'center', justifyContent: 'center' 
      }}>
        <Icon size={14} />
      </div>
      <span style={{ fontSize: 14, fontWeight: 700, color: isActive ? 'var(--vp-ink)' : 'var(--vp-muted)' }}>
        {label}
      </span>
    </button>
  )
}

// Sub-componente: Tarjeta de Producto/Servicio
function ItemCard({ item, portal }: { item: Product, portal: 'owner' | 'vet' }) {
  const router = useRouter()
  const IconComponent = item.item_type === 'service' 
    ? (serviceIcons[item.category] || PawPrint)
    : (productIcons[item.category] || ShoppingBag)

  return (
    <div 
      onClick={() => router.push(`/${portal}/store/${item.id}`)}
      style={{ 
        background: 'var(--vp-white)', borderRadius: 20, padding: 12,
        border: '1px solid var(--vp-border)', boxShadow: '0 2px 8px rgba(0,0,0,0.03)',
        display: 'flex', flexDirection: 'column', position: 'relative',
        cursor: 'pointer'
      }}
      className="transition hover:scale-[1.02] active:scale-[0.99] duration-150"
    >
      <div style={{ position: 'relative', marginBottom: 12 }}>
        <div style={{ 
          width: '100%', height: 120, borderRadius: 12, background: 'var(--vp-surface)', 
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          overflow: 'hidden'
        }}>
          {item.image_url ? (
            <img src={item.image_url} alt={item.name} style={{ width: '80%', height: '80%', objectFit: 'contain' }} />
          ) : (
            <ShoppingBag size={40} color="var(--vp-muted)" opacity={0.3} />
          )}
        </div>
        {/* Ícono flotante de categoría */}
        <div style={{ 
          position: 'absolute', bottom: -12, left: 12, width: 32, height: 32, 
          borderRadius: '50%', background: 'var(--vp-white)', display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
        }}>
          <IconComponent size={16} color="var(--vp-coral)" />
        </div>
      </div>
      
      <h3 style={{ fontSize: 13, fontWeight: 700, color: 'var(--vp-ink)', margin: '0 0 8px 0', lineHeight: 1.3, height: 34, overflow: 'hidden' }}>
        {item.name}
      </h3>
      
      <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--vp-ink)', marginBottom: 8 }}>
        {formatCurrency(item.price)}
      </div>
      
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 'auto' }}>
        {/* Botón Flotante para ir a detalles (Coral) */}
        <div style={{ 
          width: 32, height: 32, borderRadius: '50%', background: 'var(--vp-coral)', 
          display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white',
          boxShadow: '0 2px 6px rgba(238,114,109,0.3)', marginLeft: 'auto' 
        }}>
          <ArrowRight size={16} strokeWidth={3} />
        </div>
      </div>
    </div>
  )
}
