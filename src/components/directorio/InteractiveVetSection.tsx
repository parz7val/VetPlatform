'use client'

import React from 'react'
import { type InteractiveVetSectionProps, EMPTY_SERVICES } from './types'
import { useInteractiveVetDirectory } from './hooks/useInteractiveVetDirectory'
import VetSearchControls from './filters/VetSearchControls'
import VetDirectoryMap from './map/VetDirectoryMap'
import VetDirectoryList from './list/VetDirectoryList'

export default function InteractiveVetSection({
  vets,
  services = EMPTY_SERVICES,
  primaryVetId,
  tutorLocation,
  isSelectionMode = false,
  bookingParams,
}: InteractiveVetSectionProps) {
  const {
    sortBy,
    setSortBy,
    userLocation,
    leafletReady,
    processedVets,
    processedServices,
    externalPlaces,
    loadingLocation,
    isDegraded,
    geoError,
    searchQuery,
    setSearchQuery,
    localRadius,
    setLocalRadius,
    setAppliedRadius,
    isFetchingVets,
    currentWizardVetId,
    filteredVets,
    handleGeolocate,
    handleVetSelect,
  } = useInteractiveVetDirectory({
    vets,
    services,
    primaryVetId,
    tutorLocation,
    isSelectionMode,
    bookingParams,
  })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <style>{`
        @keyframes pulse {
          0% { transform: scale(0.65); opacity: 1; }
          100% { transform: scale(1.2); opacity: 0; }
        }
        @keyframes live-pulse {
          0% { transform: scale(0.8); opacity: 0.5; }
          50% { transform: scale(1.2); opacity: 1; }
          100% { transform: scale(0.8); opacity: 0.5; }
        }
        .live-marker-pulse {
          position: absolute; top: -6px; left: -6px;
          width: 46px; height: 46px; border-radius: 50%;
          background: rgba(16,185,129,0.25); border: 2px solid #10b981;
          animation: live-pulse 1.8s infinite ease-in-out;
        }
        .radius-slider {
          -webkit-appearance: none;
          appearance: none;
          width: 100%;
          height: 6px;
          border-radius: 3px;
          background: var(--vp-border);
          outline: none;
          cursor: pointer;
        }
        .radius-slider::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 18px;
          height: 18px;
          border-radius: 50%;
          background: var(--vp-coral);
          cursor: pointer;
          border: 2px solid white;
          box-shadow: 0 1px 4px rgba(0,0,0,0.2);
        }
        .radius-slider::-moz-range-thumb {
          width: 18px;
          height: 18px;
          border-radius: 50%;
          background: var(--vp-coral);
          cursor: pointer;
          border: 2px solid white;
          box-shadow: 0 1px 4px rgba(0,0,0,0.2);
        }
        .custom-tutor-icon, [class*="vet-marker-"], [class*="external-marker-"], [class*="service-marker-"] {
          background: transparent !important;
          border: none !important;
          overflow: visible !important;
        }
        .vet-list-row {
          display: flex; align-items: center; justify-content: space-between;
          padding: 14px 4px; border-bottom: 0.5px solid var(--vp-border);
          cursor: pointer; transition: background 0.15s; user-select: none;
        }
        .vet-list-row:last-child { border-bottom: none; }
        .vet-list-row:hover { background: rgba(238,114,109,0.02); }
        .spinner-icon { animation: spin 1s linear infinite; }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>

      {/* Header */}
      <div>
        <h2
          id="vet-list-title"
          style={{
            fontSize: 18,
            fontWeight: 800,
            color: 'var(--vp-ink)',
            margin: '0 0 4px',
            fontFamily: 'var(--vp-font-display)',
          }}
        >
          {primaryVetId ? 'Otros VetPlatform vets' : 'Elige tu Veterinario de cabecera'}
        </h2>
        <p style={{ fontSize: 13, color: 'var(--vp-muted)', margin: 0 }}>
          Puedes elegir en función de la valoración o la cercanía.
        </p>
      </div>

      {geoError && (
        <div
          style={{
            padding: '10px 14px',
            background: 'var(--vp-coral-soft)',
            border: '1.5px solid var(--vp-border)',
            borderRadius: '12px',
            fontSize: '12.5px',
            color: 'var(--vp-coral-dark)',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <span>⚠️</span>
          <span>{geoError}</span>
        </div>
      )}

      {/* Sort, filter & radius controls */}
      <VetSearchControls
        sortBy={sortBy}
        onSortChange={setSortBy}
        isDegraded={isDegraded}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        localRadius={localRadius}
        onLocalRadiusChange={setLocalRadius}
        onApplyRadius={setAppliedRadius}
        isFetchingVets={isFetchingVets}
      />

      {/* Leaflet map */}
      <VetDirectoryMap
        userLocation={userLocation}
        leafletReady={leafletReady}
        loadingLocation={loadingLocation}
        vets={processedVets}
        services={processedServices}
        externalPlaces={externalPlaces}
        sortBy={sortBy}
        onSelectVet={handleVetSelect}
        onGeolocate={handleGeolocate}
      />

      {/* Vet list */}
      <VetDirectoryList
        vets={filteredVets}
        loadingLocation={loadingLocation}
        primaryVetId={primaryVetId}
        isSelectionMode={isSelectionMode}
        currentWizardVetId={currentWizardVetId}
        onSelectVet={handleVetSelect}
      />
    </div>
  )
}
