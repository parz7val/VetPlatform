'use client'

import React from 'react'
import { Loader2 } from 'lucide-react'
import type { Veterinarian } from '../types'
import VetDirectoryItem from './VetDirectoryItem'

interface VetDirectoryListProps {
  vets: Veterinarian[]
  loadingLocation: boolean
  primaryVetId: string | null
  isSelectionMode: boolean
  currentWizardVetId: string | null
  onSelectVet: (vet: Veterinarian) => void
}

export default function VetDirectoryList({
  vets,
  loadingLocation,
  primaryVetId,
  isSelectionMode,
  currentWizardVetId,
  onSelectVet,
}: VetDirectoryListProps) {
  return (
    <div
      className="vp-card"
      style={{
        padding: '8px 16px',
        background: 'var(--vp-white)',
        borderRadius: 20,
        border: 'var(--vp-border-width) solid var(--vp-border)',
      }}
    >
      {loadingLocation ? (
        <div
          style={{
            padding: '36px 0',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
          }}
        >
          <Loader2 size={24} className="spinner-icon" color="var(--vp-coral)" />
          <span style={{ fontSize: 13, color: 'var(--vp-muted)', fontWeight: 500 }}>
            Buscando veterinarios cercanos...
          </span>
        </div>
      ) : vets.length === 0 ? (
        <div
          style={{
            padding: '24px 0',
            textAlign: 'center',
            color: 'var(--vp-muted)',
            fontSize: 13.5,
          }}
        >
          No se encontraron veterinarios activos.
        </div>
      ) : (
        vets.map((vet) => (
          <VetDirectoryItem
            key={vet.id}
            vet={vet}
            isCurrentPrimary={primaryVetId === vet.id}
            isSelectionMode={isSelectionMode}
            currentWizardVetId={currentWizardVetId}
            onSelect={onSelectVet}
          />
        ))
      )}
    </div>
  )
}
