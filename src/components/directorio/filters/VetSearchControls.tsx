'use client'

import React from 'react'
import { MapPin, Star, Loader2 } from 'lucide-react'

interface VetSearchControlsProps {
  sortBy: 'distance' | 'rating'
  onSortChange: (sort: 'distance' | 'rating') => void
  isDegraded: boolean
  searchQuery: string
  onSearchChange: (q: string) => void
  localRadius: number
  onLocalRadiusChange: (r: number) => void
  onApplyRadius: (r: number) => void
  isFetchingVets: boolean
}

export default function VetSearchControls({
  sortBy,
  onSortChange,
  isDegraded,
  searchQuery,
  onSearchChange,
  localRadius,
  onLocalRadiusChange,
  onApplyRadius,
  isFetchingVets,
}: VetSearchControlsProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Sort tabs */}
      <div style={{ display: 'flex', gap: 12 }}>
        <button
          onClick={() => onSortChange('distance')}
          style={{
            flex: 1,
            padding: '12px 16px',
            borderRadius: '12px',
            border: sortBy === 'distance' ? '1.5px solid var(--vp-coral)' : '1.5px solid var(--vp-border)',
            background: sortBy === 'distance' ? 'var(--vp-coral-soft)' : '#ffffff',
            color: sortBy === 'distance' ? 'var(--vp-coral-dark)' : 'var(--vp-muted)',
            fontWeight: 700,
            fontSize: 13.5,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            transition: 'all 0.15s',
          }}
        >
          <MapPin size={15} />
          <span>Por cercanía</span>
        </button>
        <button
          onClick={() => onSortChange('rating')}
          style={{
            flex: 1,
            padding: '12px 16px',
            borderRadius: '12px',
            border: sortBy === 'rating' ? '1.5px solid var(--vp-coral)' : '1.5px solid var(--vp-border)',
            background: sortBy === 'rating' ? 'var(--vp-coral-soft)' : '#ffffff',
            color: sortBy === 'rating' ? 'var(--vp-coral-dark)' : 'var(--vp-muted)',
            fontWeight: 700,
            fontSize: 13.5,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            transition: 'all 0.15s',
          }}
        >
          <Star size={15} fill={sortBy === 'rating' ? 'var(--vp-coral-dark)' : 'none'} />
          <span>Mejor valorados</span>
        </button>
      </div>

      {/* Manual search (degraded mode only) */}
      {isDegraded && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <label style={{ fontSize: 13, fontWeight: 700, color: 'var(--vp-ink)' }}>
            Búsqueda manual (Ubicación no disponible)
          </label>
          <input
            type="text"
            placeholder="Buscar por nombre de veterinario..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            style={{
              padding: '10px 14px',
              borderRadius: '12px',
              border: '1.5px solid var(--vp-border)',
              background: '#ffffff',
              fontSize: '13px',
              outline: 'none',
              width: '100%',
              boxSizing: 'border-box',
            }}
          />
        </div>
      )}

      {/* Radius slider */}
      <div
        style={{
          display: sortBy !== 'rating' ? 'flex' : 'none',
          flexDirection: 'column',
          gap: 8,
          padding: '16px',
          background: 'var(--vp-white)',
          borderRadius: '20px',
          border: 'var(--vp-border-width) solid var(--vp-border)',
          boxShadow: 'var(--vp-shadow-sm)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--vp-ink)' }}>Radio de búsqueda</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {isFetchingVets && <Loader2 size={13} className="spinner-icon" color="var(--vp-coral)" />}
            <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--vp-coral-dark)' }}>{localRadius} km</span>
          </div>
        </div>
        <input
          type="range"
          min="1"
          max="500"
          value={localRadius}
          onChange={(e) => onLocalRadiusChange(Number(e.target.value))}
          onPointerUp={() => onApplyRadius(localRadius)}
          onTouchEnd={() => onApplyRadius(localRadius)}
          className="radius-slider"
        />
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--vp-muted)' }}>
          <span>1 km</span>
          <span>250 km</span>
          <span>500 km</span>
        </div>
      </div>
    </div>
  )
}
