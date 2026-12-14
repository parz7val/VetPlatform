'use client'

import { useState, useMemo } from 'react'
import { CLINICAL_CATEGORIES } from '@/services/vet/services.utils'
import type {
  EnrichedMedicalService,
  SortByOption,
  FrequentlyBookedPack,
} from '../types'

export function useMarketplaceFilters(
  services: EnrichedMedicalService[],
  servicesMetrics: Record<string, { average: number; count: number }>
) {
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [selectedModalities, setSelectedModalities] = useState<string[]>([])
  const [minRating, setMinRating] = useState<number>(0)
  const [priceMin, setPriceMin] = useState<string>('')
  const [priceMax, setPriceMax] = useState<string>('')
  const [onlyImmediate, setOnlyImmediate] = useState(false)
  const [onlyBundles, setOnlyBundles] = useState(false)
  const [sortBy, setSortBy] = useState<SortByOption>('featured')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false)

  // Categorías con conteo dinámico
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: services.length }
    services.forEach((s) => {
      const cat = s.clinical_category || 'consulta'
      counts[cat] = (counts[cat] || 0) + 1
    })
    return counts
  }, [services])

  // Identificar el servicio "#1 Más Solicitado" (VetPlatform's Choice)
  const topChoiceServiceId = useMemo(() => {
    if (services.length === 0) return null
    const sorted = [...services].sort((a, b) => {
      const metricA = servicesMetrics[a.id]?.count || 0
      const metricB = servicesMetrics[b.id]?.count || 0
      return metricB - metricA
    })
    return sorted[0]?.id || services[0].id
  }, [services, servicesMetrics])

  // Pack Frecuentemente Agendado Juntos
  const frequentlyBookedPack = useMemo<FrequentlyBookedPack | null>(() => {
    if (services.length < 2) return null
    const consulta =
      services.find(
        (s) => s.clinical_category === 'consulta' || s.name.toLowerCase().includes('consulta')
      ) || services[0]
    const complementario =
      services.find(
        (s) =>
          s.id !== consulta.id &&
          (s.clinical_category === 'preventiva' ||
            s.name.toLowerCase().includes('vacun') ||
            s.name.toLowerCase().includes('desparasit'))
      ) || services.find((s) => s.id !== consulta.id)

    if (!consulta || !complementario) return null

    const totalRawPrice = consulta.price + complementario.price
    const discountRate = 0.15
    const packPrice = Math.round(totalRawPrice * (1 - discountRate))
    const savings = totalRawPrice - packPrice

    return {
      items: [consulta, complementario],
      totalRawPrice,
      packPrice,
      savings,
      discountPercent: 15,
    }
  }, [services])

  // Filtrado de servicios
  const filteredServices = useMemo(() => {
    return services
      .filter((service) => {
        // 1. Buscador
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase()
          const matchName = service.name.toLowerCase().includes(q)
          const matchDesc = service.description?.toLowerCase().includes(q) ?? false
          const catInfo = service.clinical_category
            ? CLINICAL_CATEGORIES[service.clinical_category]?.label.toLowerCase()
            : ''
          const matchCat = catInfo ? catInfo.includes(q) : false
          if (!matchName && !matchDesc && !matchCat) return false
        }

        // 2. Categoría clínica
        if (selectedCategory !== 'all') {
          const cat = service.clinical_category || 'consulta'
          if (cat !== selectedCategory) return false
        }

        // 3. Modalidad
        if (selectedModalities.length > 0) {
          const matchModality =
            selectedModalities.includes(service.modality) || service.modality === 'ambas'
          if (!matchModality) return false
        }

        // 4. Rating
        const serviceRating = servicesMetrics[service.id]?.average ?? 4.7
        if (minRating > 0 && serviceRating < minRating) return false

        // 5. Rango de precio
        const minP = priceMin !== '' ? Number(priceMin) : null
        const maxP = priceMax !== '' ? Number(priceMax) : null
        if (minP !== null && !isNaN(minP) && service.price < minP) return false
        if (maxP !== null && !isNaN(maxP) && service.price > maxP) return false

        // 6. Badges especiales
        if (onlyBundles && !service.is_bundleable) return false
        if (onlyImmediate) {
          if (!service.is_emergency && service.modality !== 'videollamada') return false
        }

        return true
      })
      .sort((a, b) => {
        if (sortBy === 'price_asc') return a.price - b.price
        if (sortBy === 'price_desc') return b.price - a.price
        if (sortBy === 'rating') {
          const rA = servicesMetrics[a.id]?.average ?? 4.7
          const rB = servicesMetrics[b.id]?.average ?? 4.7
          return rB - rA
        }
        if (sortBy === 'duration_asc') return a.duration_minutes - b.duration_minutes
        if (a.id === topChoiceServiceId) return -1
        if (b.id === topChoiceServiceId) return 1
        return 0
      })
  }, [
    services,
    searchQuery,
    selectedCategory,
    selectedModalities,
    minRating,
    priceMin,
    priceMax,
    onlyBundles,
    onlyImmediate,
    sortBy,
    servicesMetrics,
    topChoiceServiceId,
  ])

  const handleClearFilters = () => {
    setSearchQuery('')
    setSelectedCategory('all')
    setSelectedModalities([])
    setMinRating(0)
    setPriceMin('')
    setPriceMax('')
    setOnlyImmediate(false)
    setOnlyBundles(false)
    setSortBy('featured')
  }

  const activeFiltersCount = useMemo(() => {
    let count = 0
    if (selectedCategory !== 'all') count++
    if (selectedModalities.length > 0) count += selectedModalities.length
    if (minRating > 0) count++
    if (priceMin !== '' || priceMax !== '') count++
    if (onlyImmediate) count++
    if (onlyBundles) count++
    if (searchQuery.trim()) count++
    return count
  }, [
    selectedCategory,
    selectedModalities,
    minRating,
    priceMin,
    priceMax,
    onlyImmediate,
    onlyBundles,
    searchQuery,
  ])

  const toggleModality = (mod: string) => {
    setSelectedModalities((prev) =>
      prev.includes(mod) ? prev.filter((m) => m !== mod) : [...prev, mod]
    )
  }

  return {
    searchQuery,
    setSearchQuery,
    selectedCategory,
    setSelectedCategory,
    selectedModalities,
    toggleModality,
    minRating,
    setMinRating,
    priceMin,
    setPriceMin,
    priceMax,
    setPriceMax,
    onlyImmediate,
    setOnlyImmediate,
    onlyBundles,
    setOnlyBundles,
    sortBy,
    setSortBy,
    viewMode,
    setViewMode,
    mobileFilterOpen,
    setMobileFilterOpen,
    categoryCounts,
    frequentlyBookedPack,
    filteredServices,
    activeFiltersCount,
    handleClearFilters,
  }
}
