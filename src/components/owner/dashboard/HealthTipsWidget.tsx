'use client'

import React, { useState, useEffect } from 'react'
import { Lightbulb, RefreshCw, ArrowRight } from 'lucide-react'
import type { HealthTip } from '@/types'
import type { DashboardPet } from './PetSummaryWidget'
import HealthTipsPetFilter from './HealthTipsPetFilter'
import HealthTipCard from './HealthTipCard'
import Link from 'next/link'

export interface HealthTipsWidgetProps {
  pets: DashboardPet[]
}

export default function HealthTipsWidget({ pets }: HealthTipsWidgetProps) {
  const [selectedPetId, setSelectedPetId] = useState<string | 'all'>('all')
  const [tips, setTips] = useState<HealthTip[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // Determine active pet for API queries
  const activePetId = selectedPetId === 'all' ? pets[0]?.id : selectedPetId
  const selectedPet = pets.find(p => p.id === activePetId) || pets[0]

  const fetchTips = async (petId: string, forceRefresh = false, signal?: AbortSignal) => {
    if (!petId) return

    const cacheKey = `pf_health_tips_${petId}`
    if (!forceRefresh) {
      const cachedStr = localStorage.getItem(cacheKey)
      if (cachedStr) {
        try {
          const cached = JSON.parse(cachedStr)
          const now = Date.now()
          const ttl = 7 * 24 * 60 * 60 * 1000 // 7 days TTL
          if (cached.timestamp && now - cached.timestamp < ttl && cached.data) {
            setTips(cached.data)
            return
          }
        } catch {
          // ignore cache parsing error and proceed with network fetch
        }
      }
    }

    setLoading(true)
    setError('')
    try {
      const res = await fetch(`/api/owner/pet-tips?pet_id=${petId}`, { signal })
      const data = await res.json()
      if (res.ok && data.tips) {
        setTips(data.tips)
        localStorage.setItem(
          cacheKey,
          JSON.stringify({
            data: data.tips,
            timestamp: Date.now(),
          })
        )
      } else {
        setError(data.error || 'No se pudieron cargar los tips en este momento.')
      }
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        console.error('[HealthTipsWidget] Error fetching tips:', err?.message || err)
        setError('Error de conexión al cargar las recomendaciones.')
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false)
      }
    }
  }

  // Load tips when the target pet changes
  useEffect(() => {
    const controller = new AbortController()
    if (activePetId) {
      fetchTips(activePetId, false, controller.signal)
    }
    return () => {
      controller.abort()
    }
  }, [activePetId])

  if (!pets || pets.length === 0) return null

  return (
    <section className="w-full" aria-label="Tips de salud y bienestar">
      {/* Widget Header */}
      <div className="flex justify-between items-center mb-3 flex-wrap gap-2">
        <h3 className="m-0 text-base sm:text-lg font-bold text-vp-ink flex items-center gap-2">
          <Lightbulb size={20} className="text-[var(--vp-coral)]" />
          Tips de salud
        </h3>

        <Link
          href={`/owner/pets/${selectedPet?.id || ''}`}
          className="inline-flex items-center gap-1 text-xs font-bold text-[var(--vp-coral)] hover:text-red-600 transition-colors no-underline"
        >
          <span>Ver todos</span>
          <ArrowRight size={13} />
        </Link>
      </div>

      {/* Pet Selection Pills */}
      <HealthTipsPetFilter
        pets={pets}
        selectedPetId={selectedPetId}
        onChange={setSelectedPetId}
      />

      {/* Main Content Area */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-14 bg-white border border-slate-100 rounded-2xl gap-3 shadow-sm">
          <RefreshCw size={24} className="text-[var(--vp-coral)] animate-spin" />
          <span className="text-xs sm:text-sm font-medium text-slate-500">
            Cargando recomendaciones para {selectedPet?.name || 'tus mascotas'}...
          </span>
        </div>
      ) : error ? (
        <div className="text-center py-10 bg-white border border-slate-150 rounded-2xl text-slate-500 p-4">
          <p className="m-0 mb-3 text-xs sm:text-sm">{error}</p>
          <button
            type="button"
            onClick={() => fetchTips(activePetId, true)}
            className="bg-slate-100 border border-slate-200 px-3.5 py-1.5 rounded-xl cursor-pointer text-xs font-bold text-slate-700 hover:bg-slate-200 transition-colors"
          >
            Reintentar
          </button>
        </div>
      ) : tips.length > 0 ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {tips.map((tip, i) => {
            // When "all" is selected and there are multiple pets, distribute tips across pets
            const assignedPet =
              selectedPetId === 'all' && pets.length > 1
                ? pets[i % pets.length]
                : selectedPet

            return (
              <HealthTipCard
                key={tip.id || i}
                tip={tip}
                pet={assignedPet}
                index={i}
              />
            )
          })}
        </div>
      ) : (
        <div className="text-center py-10 bg-white border border-slate-100 rounded-2xl text-slate-400 shadow-sm p-4">
          <p className="m-0 text-xs sm:text-sm">Aún no hay recomendaciones disponibles.</p>
        </div>
      )}
    </section>
  )
}
