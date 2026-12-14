'use client'

import React, { useEffect, useState } from 'react'
import { Sparkles, Search, Loader2, X } from 'lucide-react'
import PetAvatar from '@/components/shared/PetAvatar'
import { formatDateTime } from '@/lib/utils/date'

export type Pet = { id: string; name: string; species: string; breed?: string; photo_url?: string | null }

import { useVetPets } from '@/components/vet/providers/VetDataContext'

export default function RxAIModal({ onClose }: { isOpen?: boolean; onClose: () => void }) {
  const { pets: contextPets, loading: loadingPets } = useVetPets()
  const [pets, setPets] = useState<Pet[]>([])
  const [selectedPet, setSelectedPet] = useState<Pet | null>(null)
  const [generating, setGenerating] = useState(false)
  const [result, setResult] = useState<string | null>(null)
  const [isFromCache, setIsFromCache] = useState(false)
  const [cacheTime, setCacheTime] = useState<string | null>(null)
  const [search, setSearch] = useState('')

  useEffect(() => {
    if (contextPets) {
      setPets(contextPets as any)
    }
  }, [contextPets])

  async function generate() {
    if (!selectedPet || generating) return
    setGenerating(true)
    setResult(null)
    setIsFromCache(false)
    setCacheTime(null)
    try {
      const res = await fetch('/api/vet/ai-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pet_id: selectedPet.id,
          message: `Basándote en el historial de ${selectedPet.name} (${selectedPet.species}${selectedPet.breed ? `, ${selectedPet.breed}` : ''}), elabora una propuesta detallada de receta médica. Indica medicamentos propuestos, dosis, periodicidad e instrucciones adicionales de manejo o nutrición.`,
          history: [],
        }),
      })
      if (!res.ok) {
        throw new Error('API request failed')
      }
      const data = await res.json()
      if (data.reply) {
        setResult(data.reply)
        try {
          localStorage.setItem(`vetplatform_ai_rx_${selectedPet.id}`, JSON.stringify({
            reply: data.reply,
            timestamp: Date.now()
          }))
        } catch (e) {
          console.error('Error saving AI response to cache:', e)
        }
      } else {
        throw new Error('Empty reply from assistant')
      }
    } catch (err) {
      console.warn('AI assistant fetch failed, checking local cache...', err)
      try {
        const cached = localStorage.getItem(`vetplatform_ai_rx_${selectedPet.id}`)
        if (cached) {
          const parsed = JSON.parse(cached)
          if (parsed.reply) {
            setResult(parsed.reply)
            setIsFromCache(true)
            if (parsed.timestamp) {
              setCacheTime(formatDateTime(parsed.timestamp) || null)
            }
            return
          }
        }
      } catch (e) {
        console.error('Error reading AI cache:', e)
      }
      setResult('Error al comunicar con el asistente clínico IA. No hay propuestas anteriores en memoria para este paciente.')
    } finally {
      setGenerating(false)
    }
  }

  const filtered = pets.filter(p => p.name.toLowerCase().includes(search.toLowerCase()))

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      style={{ background: 'rgba(15,15,25,0.45)', backdropFilter: 'blur(4px)' }}
      onClick={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <div
        className="relative w-full sm:max-w-md flex flex-col rounded-t-3xl sm:rounded-3xl overflow-hidden"
        style={{ height: '80dvh', background: '#fff', boxShadow: '0 24px 80px rgba(0,0,0,0.18)' }}
      >
        {/* Header */}
        <div
          className="flex items-center gap-3 px-5 py-4 shrink-0"
          style={{ background: 'linear-gradient(135deg, var(--vp-coral) 0%, #ff8787 100%)' }}
        >
          <div className="p-2 rounded-xl bg-white/20">
            <Sparkles size={16} className="text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-white">Receta Inteligente IA</p>
            <p className="text-[10px] text-red-100">Selecciona un paciente activo</p>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl hover:bg-white/20 text-white transition-colors border-none bg-transparent cursor-pointer">
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain p-4 flex flex-col gap-4">
          {!result && (
            <>
              <div className="relative">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Buscar paciente..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-2.5 rounded-xl border border-slate-200 text-xs outline-none focus:border-vp-coral focus:ring-2 focus:ring-vp-coral-soft transition-all bg-slate-50 focus:bg-white font-medium"
                />
              </div>

              {loadingPets ? (
                <div className="flex justify-center py-8">
                  <Loader2 size={20} className="animate-spin text-vp-coral" />
                </div>
              ) : (
                <div className="space-y-2">
                  {filtered.map(pet => (
                    <button
                      key={pet.id}
                      onClick={() => setSelectedPet(prev => prev?.id === pet.id ? null : pet)}
                      className="w-full flex items-center gap-3 p-3 rounded-2xl border text-left transition-all duration-200 cursor-pointer"
                      style={
                        selectedPet?.id === pet.id
                          ? { borderColor: 'var(--vp-coral)', background: 'var(--vp-coral-soft)' }
                          : { borderColor: '#f1f5f9', background: '#fff' }
                      }
                    >
                      <div className="shrink-0">
                        {pet.photo_url ? (
                          <img src={pet.photo_url} alt={pet.name} className="w-9 h-9 rounded-xl object-cover border border-slate-100" />
                        ) : (
                          <PetAvatar species={pet.species} size={36} />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[13px] font-bold text-slate-700">{pet.name}</p>
                        <p className="text-[11px] text-slate-400 capitalize">{pet.breed ?? pet.species}</p>
                      </div>
                      {selectedPet?.id === pet.id && (
                        <span className="ml-auto w-4 h-4 rounded-full bg-vp-coral flex items-center justify-center shrink-0">
                          <span className="w-1.5 h-1.5 rounded-full bg-white" />
                        </span>
                      )}
                    </button>
                  ))}
                  {filtered.length === 0 && (
                    <p className="text-xs text-slate-400 text-center py-6">No se encontraron pacientes.</p>
                  )}
                </div>
              )}
            </>
          )}

          {result && (
            <div className="flex flex-col gap-3">
              {isFromCache ? (
                <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-medium leading-normal">
                  <span className="text-amber-500 text-sm flex-shrink-0 mt-0.5">⚠️</span>
                  <div>
                    <span className="font-bold text-amber-900 block mb-0.5">Modo sin conexión / Error de red</span>
                    Mostrando propuesta anterior guardada en memoria local ({cacheTime || 'reciente'}).
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                    <span className="text-[10px] font-bold">✓</span>
                  </span>
                  <p className="text-xs font-bold text-slate-700">Propuesta de receta para {selectedPet?.name}</p>
                </div>
              )}
              <div className="p-4 rounded-2xl border border-indigo-200 bg-indigo-50/10 text-[12px] text-slate-700 leading-relaxed whitespace-pre-wrap font-medium">
                {result}
              </div>
              <button
                onClick={() => { setResult(null); setSelectedPet(null); setIsFromCache(false); setCacheTime(null); }}
                className="text-xs font-bold text-slate-500 hover:text-slate-700 transition-colors text-center mt-2 border-none bg-transparent cursor-pointer"
              >
                ← Cambiar paciente / Generar otra
              </button>
            </div>
          )}
        </div>

        {/* CTA */}
        {!result && (
          <div className="shrink-0 px-4 pb-4 pt-2 border-t border-slate-100 bg-white">
            <button
              onClick={generate}
              disabled={!selectedPet || generating}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl text-sm font-bold text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-95 active:scale-[0.98] border-none cursor-pointer"
              style={{ background: 'linear-gradient(135deg, var(--vp-coral) 0%, #ff8787 100%)' }}
            >
              {generating
                ? <><Loader2 size={15} className="animate-spin" /> Procesando con IA...</>
                : <><Sparkles size={15} /> Generar borrador {selectedPet ? ` para ${selectedPet.name}` : ''}</>
              }
            </button>
            <p className="text-[9px] text-slate-400 text-center mt-2 font-medium">
              Analizará el último informe disponible del paciente para formular la propuesta.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
