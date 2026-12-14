'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { DashboardPet } from './PetSummaryWidget'
import { ChevronRight, ChevronDown, ChevronUp, PawPrint } from 'lucide-react'
import PetSpeciesSVG from '@/components/shared/PetSpeciesSVG'

const CakeIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8" />
    <path d="M4 16s.5-1 2-1 2.5 2 4 2 2.5-2 4-2 2.5 2 4 2 2-1 2-1" />
    <path d="M2 21h20" />
    <path d="M7 8v2" />
    <path d="M12 8v2" />
    <path d="M17 8v2" />
  </svg>
)

const WeightBagIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M8 4l2 4h4l2-4" />
    <path d="M6 8h12a2 2 0 0 1 2 2v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-8a2 2 0 0 1 2-2z" />
    <path d="M12 12v3" />
  </svg>
)

const GenderIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="9" cy="15" r="4" />
    <path d="M9 11V5" />
    <path d="M7 7h4" />
  </svg>
)

const SPECIES_TRANSLATIONS: Record<string, string> = {
  dog: 'Dog',
  cat: 'Cat',
  rabbit: 'Rabbit',
  bird: 'Bird',
  other: 'Otro',
}

export default function PetCardWidget({ pet }: { pet: DashboardPet }) {
  const router = useRouter()
  const [isExpanded, setIsExpanded] = useState(false)

  let birthDisplay = '—'
  if (pet.birth_date) {
    const d = new Date(pet.birth_date)
    birthDisplay = d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })
  }

  const handleCardClick = () => {
    router.push(`/owner/pets/${pet.id}`)
  }

  const speciesLabel = SPECIES_TRANSLATIONS[pet.species?.toLowerCase()] || pet.species

  return (
    <div className="w-full bg-white rounded-2xl border border-slate-100 p-3.5 shadow-xs hover:shadow-sm transition-all duration-200 flex flex-col">
      {/* Top Main Row */}
      <div className="flex items-center justify-between gap-3">
        {/* Left: Avatar + Name + Species Badge */}
        <div
          className="flex items-center gap-3 min-w-0 cursor-pointer flex-1"
          onClick={() => setIsExpanded(!isExpanded)}
        >
          {pet.photo_url ? (
            <img
              src={pet.photo_url}
              alt={pet.name}
              className="w-11 h-11 rounded-full object-cover shrink-0 border border-slate-100"
            />
          ) : (
            <div className="w-11 h-11 rounded-full bg-red-50 text-[var(--vp-coral)] flex items-center justify-center shrink-0">
              <PetSpeciesSVG species={pet.species} size={24} />
            </div>
          )}

          <div className="flex items-center gap-2 min-w-0">
            <h3 className="m-0 text-base font-extrabold text-slate-900 truncate">
              {pet.name}
            </h3>

            <span className="bg-red-50/80 text-[var(--vp-coral)] text-xs font-semibold px-2.5 py-0.5 rounded-full capitalize shrink-0">
              {speciesLabel}
            </span>
          </div>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleCardClick}
            className="w-8 h-8 rounded-full bg-slate-100/80 text-slate-700 hover:bg-slate-200 flex items-center justify-center transition-colors border-none cursor-pointer"
            title="Ver ficha completa"
          >
            <ChevronRight size={18} />
          </button>

          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="w-8 h-8 rounded-full bg-transparent text-slate-400 hover:text-slate-600 flex items-center justify-center transition-colors border-none cursor-pointer"
          >
            {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </button>
        </div>
      </div>

      {/* Expanded Pet Details */}
      {isExpanded && (
        <div className="grid grid-cols-4 gap-2 pt-3 mt-3 border-t border-slate-100/80 text-center">
          <div className="flex flex-col items-center">
            <div className="w-7 h-7 rounded-full bg-red-50 text-[var(--vp-coral)] flex items-center justify-center mb-1">
              <PawPrint size={13} />
            </div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Raza</span>
            <span className="text-xs font-semibold text-slate-800 truncate max-w-full">{pet.breed || '—'}</span>
          </div>

          <div className="flex flex-col items-center">
            <div className="w-7 h-7 rounded-full bg-red-50 text-[var(--vp-coral)] flex items-center justify-center mb-1">
              <CakeIcon />
            </div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Edad</span>
            <span className="text-xs font-semibold text-slate-800 capitalize truncate max-w-full">{birthDisplay}</span>
          </div>

          <div className="flex flex-col items-center">
            <div className="w-7 h-7 rounded-full bg-red-50 text-[var(--vp-coral)] flex items-center justify-center mb-1">
              <WeightBagIcon />
            </div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Peso</span>
            <span className="text-xs font-semibold text-slate-800">{pet.weight ? `${pet.weight} kg` : '—'}</span>
          </div>

          <div className="flex flex-col items-center">
            <div className="w-7 h-7 rounded-full bg-red-50 text-[var(--vp-coral)] flex items-center justify-center mb-1">
              <GenderIcon />
            </div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Género</span>
            <span className="text-xs font-semibold text-slate-800">
              {pet.gender === 'male' ? 'Macho' : pet.gender === 'female' ? 'Hembra' : '—'}
            </span>
          </div>
        </div>
      )}
    </div>
  )
}
