'use client'

import React from 'react'
import type { DashboardPet } from './PetSummaryWidget'

export interface HealthTipsPetFilterProps {
  pets: Pick<DashboardPet, 'id' | 'name' | 'photo_url' | 'species'>[]
  selectedPetId: string | 'all'
  onChange: (id: string | 'all') => void
}

const getSpeciesEmoji = (species?: string | null) => {
  const norm = species?.toLowerCase().trim()
  if (norm === 'dog' || norm === 'perro') return '🐶'
  if (norm === 'cat' || norm === 'gato') return '🐱'
  if (norm === 'bird' || norm === 'ave' || norm === 'pájaro') return '🦜'
  if (norm === 'rabbit' || norm === 'conejo') return '🐰'
  return '🐾'
}

export default function HealthTipsPetFilter({
  pets,
  selectedPetId,
  onChange,
}: HealthTipsPetFilterProps) {
  if (!pets || pets.length <= 1) return null

  return (
    <div
      role="tablist"
      aria-label="Filtrar recomendaciones por mascota"
      className="flex items-center gap-2.5 overflow-x-auto scrollbar-none py-1 mb-4 -mx-1 px-1"
    >
      {/* Pill "Todos" */}
      <button
        type="button"
        role="tab"
        aria-selected={selectedPetId === 'all'}
        onClick={() => onChange('all')}
        className={`shrink-0 inline-flex items-center justify-center px-4 py-1.5 rounded-full text-xs font-bold transition-all duration-200 cursor-pointer border ${
          selectedPetId === 'all'
            ? 'bg-red-50/80 text-[var(--vp-coral)] border-red-300 shadow-2xs'
            : 'bg-white text-slate-700 hover:bg-slate-50 border-slate-200'
        }`}
      >
        <span>Todos</span>
      </button>

      {/* Pills por cada mascota */}
      {pets.map((pet) => {
        const isSelected = selectedPetId === pet.id
        return (
          <button
            key={pet.id}
            type="button"
            role="tab"
            aria-selected={isSelected}
            onClick={() => onChange(pet.id)}
            className={`shrink-0 inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold transition-all duration-200 cursor-pointer border ${
              isSelected
                ? 'bg-red-50/80 text-[var(--vp-coral)] border-red-300 shadow-2xs'
                : 'bg-white text-slate-700 hover:bg-slate-50 border-slate-200'
            }`}
          >
            {pet.photo_url ? (
              <img
                src={pet.photo_url}
                alt={pet.name}
                className="w-5 h-5 rounded-full object-cover shrink-0 ring-1 ring-slate-200"
              />
            ) : (
              <span className="text-xs leading-none">{getSpeciesEmoji(pet.species)}</span>
            )}
            <span className="truncate max-w-[110px]">{pet.name}</span>
          </button>
        )
      })}
    </div>
  )
}

