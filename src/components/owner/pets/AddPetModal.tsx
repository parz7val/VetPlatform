'use client'

import React, { useState, useEffect } from 'react'
import { PawPrint, X } from 'lucide-react'

export const PET_SPECIES_OPTIONS = [
  { value: 'dog',    label: 'Perro',   emoji: '🐕' },
  { value: 'cat',    label: 'Gato',    emoji: '🐈' },
  { value: 'bird',   label: 'Ave',     emoji: '🦜' },
  { value: 'rabbit', label: 'Conejo',  emoji: '🐇' },
  { value: 'other',  label: 'Otro',    emoji: '🐾' },
]

export interface CreatedPet {
  id: string
  name: string
  species: string
}

interface AddPetModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: (pet: CreatedPet) => void
}

export function AddPetForm({ onSuccess, onCancel }: { onSuccess: (pet: CreatedPet) => void; onCancel?: () => void }) {
  const [name, setName] = useState('')
  const [species, setSpecies] = useState('dog')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const canSave = name.trim() !== '' && species !== ''

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSave || loading) return
    setLoading(true)
    setError('')

    try {
      const res = await fetch('/api/owner/pets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), species }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error ?? 'Error al crear la mascota')
        setLoading(false)
        return
      }

      onSuccess({
        id: data.pet_id,
        name: name.trim(),
        species,
      })
      setName('')
      setSpecies('dog')
    } catch {
      setError('Error de red al intentar registrar la mascota.')
    } finally {
      setLoading(false)
    }
  }

  const inpClass = 'w-full px-4 py-3 rounded-xl border outline-none transition text-sm'

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
          Nombre de la mascota
        </label>
        <input
          type="text"
          value={name}
          onChange={e => setName(e.target.value)}
          required
          placeholder="Ej. Luna, Max, Coco..."
          className={inpClass}
          style={{ borderColor: 'var(--vp-border)', color: 'var(--vp-ink)' }}
          onFocus={e => e.target.style.borderColor = 'var(--vp-coral)'}
          onBlur={e => e.target.style.borderColor = 'var(--vp-border)'}
        />
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
          Especie
        </label>
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
          {PET_SPECIES_OPTIONS.map(s => {
            const isSelected = species === s.value
            return (
              <button
                key={s.value}
                type="button"
                onClick={() => setSpecies(s.value)}
                className={`flex flex-col items-center justify-center gap-1 py-2.5 rounded-xl text-xs font-semibold border-2 transition cursor-pointer ${
                  isSelected
                    ? 'border-vp-coral bg-vp-coral-soft/40 text-vp-coral shadow-xs'
                    : 'border-slate-100 bg-slate-50/50 hover:bg-slate-100 text-slate-600'
                }`}
              >
                <span className="text-lg">{s.emoji}</span>
                <span>{s.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {error && (
        <div className="text-xs p-3 rounded-xl bg-rose-50 text-rose-700 font-medium">
          {error}
        </div>
      )}

      <div className="flex items-center gap-3 pt-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="w-1/3 py-3 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-50 transition cursor-pointer"
          >
            Cancelar
          </button>
        )}
        <button
          type="submit"
          disabled={loading || !canSave}
          className={`py-3 px-5 rounded-xl text-xs font-bold text-white bg-vp-coral hover:opacity-90 active:scale-[0.98] transition cursor-pointer shadow-xs ${
            onCancel ? 'w-2/3' : 'w-full'
          } ${loading || !canSave ? 'opacity-50 cursor-not-allowed' : ''}`}
        >
          {loading ? 'Guardando...' : 'Guardar Mascota'}
        </button>
      </div>
    </form>
  )
}

export default function AddPetModal({ isOpen, onClose, onSuccess }: AddPetModalProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150"
      onClick={e => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl border border-slate-100 p-6 space-y-5 relative animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-vp-coral-soft flex items-center justify-center text-vp-coral shrink-0">
              <PawPrint size={18} strokeWidth={2} />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-800" style={{ fontFamily: 'var(--vp-font-display)' }}>
                Agregar Nueva Mascota
              </h2>
              <p className="text-xs text-slate-500">Registra a tu compañero para su consulta</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 transition flex items-center justify-center border-none cursor-pointer"
            aria-label="Cerrar modal"
          >
            <X size={16} />
          </button>
        </div>

        {/* Form Body */}
        <AddPetForm
          onSuccess={pet => {
            onSuccess(pet)
            onClose()
          }}
          onCancel={onClose}
        />
      </div>
    </div>
  )
}
