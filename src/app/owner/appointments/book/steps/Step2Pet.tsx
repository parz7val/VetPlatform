import React from 'react'
import { Plus } from 'lucide-react'
import type { PetOption } from '@/types/appointment-flow'

interface Step2PetProps {
  ownerPets: PetOption[]
  selectedPetId: string | null
  initialVetId: string | null
  onSelectPet: (petId: string, assignedVetId?: string | null) => void
  onOpenAddPetModal?: () => void
}

export function Step2Pet({ ownerPets, selectedPetId, initialVetId, onSelectPet, onOpenAddPetModal }: Step2PetProps) {
  return (
    <div className="space-y-4 animate-in fade-in">
      <div>
        <h2 className="text-sm font-bold text-slate-800">¿Para quién es la cita médica?</h2>
        <p className="text-xs text-slate-500 mt-0.5">Selecciona la mascota que asistirá a la consulta.</p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {ownerPets.map(pet => {
          const isSelected = selectedPetId === pet.id
          return (
            <button
              key={pet.id}
              type="button"
              onClick={() => {
                const targetVetId = initialVetId || pet.assigned_vet_id || null
                onSelectPet(pet.id, targetVetId)
              }}
              className={`flex items-center gap-3 p-4 rounded-2xl border-2 text-left cursor-pointer transition-all ${
                isSelected
                  ? 'border-vp-coral bg-vp-coral-soft/20 shadow-xs'
                  : 'border-slate-100 hover:bg-slate-50 bg-white'
              }`}
            >
              <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center shrink-0 overflow-hidden relative">
                {pet.photo_url ? (
                  <img src={pet.photo_url} alt={pet.name} className="w-10 h-10 object-cover" />
                ) : (
                  <span className="text-lg font-bold text-slate-400">{pet.name[0]}</span>
                )}
              </div>
              <div className="min-w-0">
                <span className="font-bold text-xs text-slate-800 block truncate">{pet.name}</span>
                <span className="text-[10px] text-slate-500 uppercase tracking-wider block mt-0.5">
                  {pet.species === 'dog' ? 'Perro' : pet.species === 'cat' ? 'Gato' : pet.species === 'bird' ? 'Ave' : pet.species === 'rabbit' ? 'Conejo' : 'Mascota'}
                </span>
              </div>
            </button>
          )
        })}

        {/* Card/Button para agregar nueva mascota */}
        {onOpenAddPetModal && (
          <button
            type="button"
            onClick={onOpenAddPetModal}
            className="flex items-center gap-3 p-4 rounded-2xl border-2 border-dashed border-slate-200 hover:border-vp-coral hover:bg-vp-coral-soft/10 text-left cursor-pointer transition-all bg-white group"
          >
            <div className="w-10 h-10 rounded-xl bg-slate-100 group-hover:bg-vp-coral-soft group-hover:text-vp-coral text-slate-400 flex items-center justify-center shrink-0 transition-colors">
              <Plus size={20} strokeWidth={2.5} />
            </div>
            <div className="min-w-0">
              <span className="font-bold text-xs text-slate-700 group-hover:text-vp-coral block transition-colors">
                Agregar mascota
              </span>
              <span className="text-[10px] text-slate-400 block mt-0.5">
                Registrar nueva
              </span>
            </div>
          </button>
        )}
      </div>

      {ownerPets.length === 0 && !onOpenAddPetModal && (
        <div className="text-center py-8 bg-slate-50 rounded-2xl">
          <p className="text-xs text-slate-500">No tienes mascotas registradas o activas.</p>
        </div>
      )}
    </div>
  )
}
