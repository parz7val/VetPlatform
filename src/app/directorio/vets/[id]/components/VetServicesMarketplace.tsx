'use client'

import React from 'react'
import { useRouter } from 'next/navigation'
import type { VetServicesMarketplaceProps } from './marketplace/types'
import { useMarketplaceFilters } from './marketplace/hooks/useMarketplaceFilters'
import { MarketplaceSearchBar } from './marketplace/components/MarketplaceSearchBar'
import { FrequentlyBookedComboBanner } from './marketplace/components/FrequentlyBookedComboBanner'
import { MarketplaceFilterSidebar } from './marketplace/components/MarketplaceFilterSidebar'
import { CatalogHeader } from './marketplace/components/CatalogHeader'
import { ServiceGridCard } from './marketplace/components/ServiceGridCard'
import { ServiceListCard } from './marketplace/components/ServiceListCard'
import { EmptyCatalogState } from './marketplace/components/EmptyCatalogState'
import { MobileFilterDrawer } from './marketplace/components/MobileFilterDrawer'

export type { EnrichedMedicalService } from './marketplace/types'

export default function VetServicesMarketplace({
  vetId,
  vetName,
  services,
  servicesMetrics,
  onSelectService,
}: VetServicesMarketplaceProps) {
  const router = useRouter()

  const {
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
  } = useMarketplaceFilters(services, servicesMetrics)

  const handleBookService = (serviceId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation()
    router.push(`/owner/appointments/book?vet=${vetId}&service=${serviceId}`)
  }

  return (
    <div className="space-y-6">
      {/* Barra superior: Búsqueda y Tags rápidos */}
      <MarketplaceSearchBar
        vetName={vetName}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onClearSearch={() => setSearchQuery('')}
        activeFiltersCount={activeFiltersCount}
        onOpenMobileFilters={() => setMobileFilterOpen(true)}
      />

      {/* Pack Recomendado / Combinado */}
      <FrequentlyBookedComboBanner
        pack={frequentlyBookedPack}
        isVisible={!searchQuery && selectedCategory === 'all'}
        onSelectService={onSelectService}
        onBookService={handleBookService}
      />

      {/* Cuerpo principal con sidebar facetado y catálogo */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
        <MarketplaceFilterSidebar
          activeFiltersCount={activeFiltersCount}
          onClearFilters={handleClearFilters}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
          categoryCounts={categoryCounts}
          selectedModalities={selectedModalities}
          onToggleModality={toggleModality}
          minRating={minRating}
          onToggleMinRating={(stars) => setMinRating(minRating === stars ? 0 : stars)}
          priceMin={priceMin}
          onPriceMinChange={setPriceMin}
          priceMax={priceMax}
          onPriceMaxChange={setPriceMax}
          onlyImmediate={onlyImmediate}
          onToggleImmediate={setOnlyImmediate}
          onlyBundles={onlyBundles}
          onToggleBundles={setOnlyBundles}
        />

        <main className="lg:col-span-3 space-y-4">
          <CatalogHeader
            filteredCount={filteredServices.length}
            totalCount={services.length}
            sortBy={sortBy}
            onSortByChange={setSortBy}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
          />

          {filteredServices.length === 0 ? (
            <EmptyCatalogState onClearFilters={handleClearFilters} />
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredServices.map((service) => (
                <ServiceGridCard
                  key={service.id}
                  service={service}
                  metrics={servicesMetrics[service.id] || { average: 4.8, count: 12 }}
                  onSelectService={onSelectService}
                  onBookService={handleBookService}
                />
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredServices.map((service) => (
                <ServiceListCard
                  key={service.id}
                  service={service}
                  metrics={servicesMetrics[service.id] || { average: 4.8, count: 12 }}
                  onSelectService={onSelectService}
                  onBookService={handleBookService}
                />
              ))}
            </div>
          )}
        </main>
      </div>

      {/* Modal de filtros para móvil */}
      <MobileFilterDrawer
        isOpen={mobileFilterOpen}
        onClose={() => setMobileFilterOpen(false)}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        categoryCounts={categoryCounts}
        selectedModalities={selectedModalities}
        onToggleModality={toggleModality}
        priceMin={priceMin}
        onPriceMinChange={setPriceMin}
        priceMax={priceMax}
        onPriceMaxChange={setPriceMax}
        onClearFilters={handleClearFilters}
        filteredCount={filteredServices.length}
      />
    </div>
  )
}
