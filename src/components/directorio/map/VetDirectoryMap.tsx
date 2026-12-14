'use client'

import React, { useEffect, useRef, useState } from 'react'
import { Loader2, Navigation } from 'lucide-react'
import type { Veterinarian, ServiceWithLocation, ExternalPlace } from '../types'
import { createVetMarker, createExternalPlaceMarker, createServiceMarker } from './vet-map-markers'

interface VetDirectoryMapProps {
  userLocation: { lat: number; lng: number } | null
  leafletReady: boolean
  loadingLocation: boolean
  vets: Veterinarian[]
  services: ServiceWithLocation[]
  externalPlaces: ExternalPlace[]
  sortBy: 'distance' | 'rating'
  onSelectVet: (vet: Veterinarian) => void
  onGeolocate: () => void
}

export default function VetDirectoryMap({
  userLocation,
  leafletReady,
  loadingLocation,
  vets,
  services,
  externalPlaces,
  sortBy,
  onSelectVet,
  onGeolocate,
}: VetDirectoryMapProps) {
  const mapRef = useRef<HTMLDivElement>(null)
  const mapInstance = useRef<any>(null)
  const activeMarkersRef = useRef<any[]>([])
  const [mapInitialized, setMapInitialized] = useState(false)

  // 1. Initialize Leaflet map instance ONCE
  useEffect(() => {
    const container = mapRef.current
    if (!container || !leafletReady || !userLocation) return
    if (mapInstance.current) return // Avoid re-initialization error

    const L = typeof window !== 'undefined' ? (window as any).L : null
    if (!L) return

    const map = L.map(container, {
      center: [userLocation.lat, userLocation.lng],
      zoom: 13,
      minZoom: 5,
      maxZoom: 19,
      zoomControl: false,
      zoomAnimation: false,
      fadeAnimation: false,
      markerZoomAnimation: false,
    })

    mapInstance.current = map

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map)

    // Tutor location marker
    const tutorIcon = L.divIcon({
      html: `
        <div style="position:relative;">
          <div style="
            position:absolute;top:-24px;left:-24px;
            width:60px;height:60px;border-radius:50%;
            background:rgba(238,114,109,0.18);
            border:1.5px solid var(--vp-coral-mid);
            animation:pulse 2.2s infinite ease-in-out;
          "></div>
          <div style="
            width:14px;height:14px;
            background:var(--vp-coral-dark);
            border:2.5px solid white;border-radius:50%;
            box-shadow:0 0 8px rgba(0,0,0,0.3);
          "></div>
        </div>
      `,
      className: 'custom-tutor-icon',
      iconSize: [14, 14],
      iconAnchor: [7, 7],
    })
    L.marker([userLocation.lat, userLocation.lng], { icon: tutorIcon }).addTo(map)

    // Invalidate size to fix grey tiles
    setTimeout(() => { try { map.invalidateSize() } catch {} }, 100)
    setTimeout(() => { try { map.invalidateSize() } catch {} }, 400)

    setMapInitialized(true)

    return () => {
      setMapInitialized(false)
      if (mapInstance.current) {
        try {
          mapInstance.current.off()
          mapInstance.current.remove()
        } catch {}
        mapInstance.current = null
      }
    }
  }, [leafletReady, userLocation])

  // 2. Fix grey tiles when switching back from 'Mejor valorados' tab
  useEffect(() => {
    if (sortBy !== 'rating' && mapInstance.current) {
      setTimeout(() => { try { mapInstance.current?.invalidateSize() } catch {} }, 50)
      setTimeout(() => { try { mapInstance.current?.invalidateSize() } catch {} }, 200)
    }
  }, [sortBy])

  // 3. Update markers whenever data changes without destroying the map
  useEffect(() => {
    const map = mapInstance.current
    if (!map || !mapInitialized) return

    const L = (window as any).L
    if (!L) return

    // Clear old markers
    activeMarkersRef.current.forEach((m) => {
      try { m.remove() } catch {}
    })
    activeMarkersRef.current = []

    // Vet markers
    vets.forEach((vet) => {
      if (vet.lat == null || vet.lng == null) return
      const marker = createVetMarker(L, vet, onSelectVet).addTo(map)
      activeMarkersRef.current.push(marker)
    })

    // External places (OSM)
    externalPlaces.forEach((place) => {
      if (place.coordinate?.lat == null || place.coordinate?.lng == null) return
      const marker = createExternalPlaceMarker(L, place).addTo(map)
      activeMarkersRef.current.push(marker)
    })

    // Service markers
    services.forEach((srv) => {
      if (srv.location?.lat == null || srv.location?.lng == null) return
      const marker = createServiceMarker(L, srv).addTo(map)
      activeMarkersRef.current.push(marker)
    })
  }, [vets, services, externalPlaces, mapInitialized, onSelectVet])

  // 4. Re-center map when user location changes
  useEffect(() => {
    if (!mapInstance.current || !userLocation || !mapInitialized) return
    try {
      const currentZoom = typeof mapInstance.current.getZoom === 'function' ? mapInstance.current.getZoom() : 13
      mapInstance.current.setView([userLocation.lat, userLocation.lng], currentZoom, { animate: false })
    } catch {}
  }, [userLocation, mapInitialized])

  return (
    <div
      style={{
        display: sortBy !== 'rating' ? 'block' : 'none',
        position: 'relative',
        height: 260,
        borderRadius: 20,
        overflow: 'hidden',
        border: 'var(--vp-border-width) solid var(--vp-border)',
        boxShadow: 'var(--vp-shadow-sm)',
      }}
    >
      <div ref={mapRef} style={{ width: '100%', height: '100%', zIndex: 1 }} />

      {/* Loading overlay */}
      {(!leafletReady || loadingLocation) && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            background: '#f9fafb',
            zIndex: 10,
            borderRadius: 20,
          }}
        >
          <Loader2 size={24} className="spinner-icon" color="var(--vp-coral)" />
          <span style={{ fontSize: 12, color: 'var(--vp-muted)', fontWeight: 500 }}>
            {!leafletReady ? 'Cargando mapa...' : 'Obteniendo tu ubicación actual...'}
          </span>
        </div>
      )}

      {/* Re-center button */}
      <button
        onClick={onGeolocate}
        style={{
          position: 'absolute',
          bottom: 12,
          right: 12,
          zIndex: 100,
          width: 38,
          height: 38,
          borderRadius: '50%',
          background: '#ffffff',
          border: '1px solid var(--vp-border-md)',
          boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          color: 'var(--vp-coral)',
          transition: 'all 0.2s',
        }}
        title="Mi ubicación"
        onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--vp-coral-soft)')}
        onMouseLeave={(e) => (e.currentTarget.style.background = '#ffffff')}
      >
        <Navigation size={16} fill="var(--vp-coral)" />
      </button>
    </div>
  )
}
