import React from 'react'
import { useRouter } from 'next/navigation'
import { Check, ChevronRight } from 'lucide-react'
import type { VetProfile } from '../hooks/useVetData'
import type { PetOption } from '@/types/appointment-flow'

interface Step5VetProps {
  vetId: string | null
  vetProfile: VetProfile | null
  vetNetwork: VetProfile[]
  loadingVet: boolean
  showNetworkVets: boolean
  selectedPet: PetOption | undefined
  appointmentType: 'programada' | 'inmediata'
  reason: string
  onSelectVet: (vetId: string | null, profile?: VetProfile) => void
  onToggleShowNetwork: (show: boolean) => void
}

const getVetPrefix = (gender?: string | null): string => {
  if (gender === 'male') return 'Dr.'
  if (gender === 'female') return 'Dra.'
  return 'Dr/a.'
}

const getVetNoun = (gender?: string | null): string => {
  if (gender === 'female') return 'Veterinaria'
  return 'Veterinario'
}

export function Step5Vet({
  vetId,
  vetProfile,
  vetNetwork,
  loadingVet,
  showNetworkVets,
  selectedPet,
  appointmentType,
  reason,
  onSelectVet,
  onToggleShowNetwork,
}: Step5VetProps) {
  const router = useRouter()

  return (
    <div className="space-y-4 animate-in fade-in">
      <div>
        <h2 className="text-sm font-bold text-slate-800">Selecciona el Veterinario</h2>
        <p className="text-xs text-slate-500 mt-0.5">Elige el profesional de salud que atenderá la cita.</p>
      </div>

      {vetId && !showNetworkVets ? (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl border-2 border-vp-coral bg-vp-coral-soft/10 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-slate-100 overflow-hidden flex items-center justify-center shrink-0 border border-slate-200">
                {vetProfile?.avatar_url ? (
                  <img src={vetProfile.avatar_url} alt={vetProfile.full_name || getVetNoun(vetProfile.gender)} className="w-full h-full object-cover" />
                ) : (
                  <span className="text-lg font-bold text-slate-400">{vetProfile?.full_name?.[0] || 'V'}</span>
                )}
              </div>
              <div>
                <span className="font-bold text-xs text-slate-800 block">{getVetPrefix(vetProfile?.gender)} {vetProfile?.full_name || 'Cargando...'}</span>
                {selectedPet?.assigned_vet_id === vetId ? (
                  <span className="text-[10px] text-emerald-600 font-semibold block mt-0.5">{getVetNoun(vetProfile?.gender)} de Cabecera {vetProfile?.gender === 'female' ? 'asignada' : 'asignado'}</span>
                ) : (
                  <span className="text-[10px] text-vp-coral font-semibold block mt-0.5">{getVetNoun(vetProfile?.gender)} de la Red {vetProfile?.gender === 'female' ? 'seleccionada' : 'seleccionado'}</span>
                )}
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  onSelectVet(null)
                  onToggleShowNetwork(true)
                }}
                className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[10px] font-bold text-slate-600 transition-colors cursor-pointer"
              >
                Ver otros de mi red
              </button>
              <button
                type="button"
                onClick={() => {
                  const backToPath = `/owner/appointments/book?step=6&pet=${selectedPet?.id || ''}&type=${appointmentType}&reason=${encodeURIComponent(reason)}`
                  router.push(`/directorio?back_to=${encodeURIComponent(backToPath)}`)
                }}
                className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[10px] font-bold text-slate-600 transition-colors cursor-pointer"
              >
                Buscar más
              </button>
            </div>
          </div>
          <p className="text-[10px] text-slate-400 leading-normal mt-2">
            * El botón <strong>"Ver otros de mi red"</strong> es para seleccionar veterinarios con los que ya has contactado previamente; el botón <strong>"Buscar más"</strong> sirve para explorar a todos los veterinarios de la plataforma.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600">Profesionales disponibles de la red</span>
            {selectedPet?.assigned_vet_id && (
              <button
                type="button"
                onClick={() => {
                  onSelectVet(selectedPet.assigned_vet_id!)
                  onToggleShowNetwork(false)
                }}
                className="text-[10px] font-bold text-vp-coral hover:underline cursor-pointer"
              >
                Volver al asignado
              </button>
            )}
          </div>

          {loadingVet ? (
            <div className="text-center py-8 text-xs text-slate-400">Cargando veterinarios...</div>
          ) : (() => {
            const approvedVets = vetNetwork.filter(v => !v.review_status || v.review_status === 'approved')
            if (approvedVets.length === 0) {
              return (
                <div className="text-center py-8 text-xs text-slate-400 bg-slate-50 rounded-2xl">
                  No posees veterinarios verificados en tu red.
                </div>
              )
            }
            return (
              <div className="grid grid-cols-1 gap-2.5 max-h-[300px] overflow-y-auto pr-1">
                {approvedVets.map(vet => {
                  const isSel = vetId === vet.id
                  return (
                    <button
                      key={vet.id}
                      type="button"
                      onClick={() => {
                        onSelectVet(vet.id, vet)
                        onToggleShowNetwork(false)
                      }}
                      className={`w-full flex items-center justify-between p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                        isSel
                          ? 'border-vp-coral bg-vp-coral-soft/15'
                          : 'border-slate-100 hover:bg-slate-50/50 bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-slate-100 overflow-hidden flex items-center justify-center shrink-0 border border-slate-200">
                          {vet.avatar_url ? (
                            <img src={vet.avatar_url} alt={vet.full_name || getVetNoun(vet.gender)} className="w-full h-full object-cover" />
                          ) : (
                            <span className="text-sm font-bold text-slate-400">{vet.full_name?.[0] || 'V'}</span>
                          )}
                        </div>
                        <div>
                          <span className="font-bold text-xs text-slate-800 block">{vet.full_name || getVetNoun(vet.gender)}</span>
                          <span className="text-[10px] text-slate-400 font-semibold block mt-0.5">Clínica {getVetNoun(vet.gender)} de Red</span>
                        </div>
                      </div>
                      {isSel ? (
                        <div className="w-5 h-5 bg-vp-coral rounded-full flex items-center justify-center text-white shrink-0">
                          <Check size={12} strokeWidth={3} />
                        </div>
                      ) : (
                        <ChevronRight size={14} className="text-slate-400" />
                      )}
                    </button>
                  )
                })}
              </div>
            )
          })()}
        </div>
      )}
    </div>
  )
}
