'use client'

import React, { useState, useEffect, useMemo } from 'react'
import { Shield, Check, Loader2, AlertCircle } from 'lucide-react'
import { useOwnerPets } from '@/components/owner/providers/OwnerDataContext'
import { approveAccessRequestAction, rejectAccessRequestAction } from '@/app/actions/consent'

interface PetOption {
  id: string
  name: string
  species: string
}

interface AccessRequest {
  id: string
  status: string
  profiles: {
    full_name: string
  } | null
}

interface ConsentModalProps {
  isOpen: boolean
  onClose: () => void
  request: AccessRequest | null
  onSuccess: () => void
}

export default function ConsentModal({ isOpen, onClose, request, onSuccess }: ConsentModalProps) {
  const { pets: contextPets, loading: loadingPets } = useOwnerPets()
  const [selectedPetIds, setSelectedPetIds] = useState<string[]>([])
  const [processing, setProcessing] = useState(false)
  const [error, setError] = useState('')

  const pets: PetOption[] = useMemo(() => contextPets.map(p => ({
    id: p.id,
    name: p.name,
    species: p.species,
  })), [contextPets])

  useEffect(() => {
    if (isOpen && request && pets.length > 0) {
      setSelectedPetIds(pets.map(p => p.id))
      setError('')
    }
  }, [isOpen, request, pets])

  const togglePet = (petId: string) => {
    setSelectedPetIds(prev =>
      prev.includes(petId) ? prev.filter(id => id !== petId) : [...prev, petId]
    )
  }

  const handleApprove = async () => {
    if (!request) return
    setProcessing(true)
    setError('')

    try {
      const res = await approveAccessRequestAction(request.id, selectedPetIds)
      if (!res.success) {
        throw new Error(res.error || 'Error al procesar la vinculación.')
      }

      onSuccess()
      onClose()
    } catch (err: any) {
      console.error('Error approving request:', err)
      setError(err.message || 'Error al procesar la vinculación. Inténtalo de nuevo.')
    } finally {
      setProcessing(false)
    }
  }

  const handleReject = async () => {
    if (!request) return
    setProcessing(true)
    setError('')

    try {
      const res = await rejectAccessRequestAction(request.id)
      if (!res.success) {
        throw new Error(res.error || 'Error al rechazar la solicitud.')
      }

      onSuccess()
      onClose()
    } catch (err: any) {
      console.error('Error rejecting request:', err)
      setError('Error al rechazar la solicitud. Inténtalo de nuevo.')
    } finally {
      setProcessing(false)
    }
  }

  if (!isOpen || !request) return null

  const clinicName = request.profiles?.full_name ? `Dr/a. ${request.profiles.full_name}` : 'el veterinario'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />

      {/* Modal Card */}
      <div className="relative bg-white w-full max-w-md rounded-2xl p-6 shadow-2xl border animate-in fade-in zoom-in-95 duration-150" style={{ borderColor: 'var(--vp-border)' }}>
        
        {/* Header */}
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-full flex items-center justify-center bg-vp-coral-soft text-vp-coral">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-gray-900 leading-tight">Solicitud de Acceso</h3>
            <p className="text-xs text-gray-500 mt-0.5">Control de consentimiento clínico</p>
          </div>
        </div>

        {/* Content */}
        <div className="space-y-4">
          <div className="text-sm text-gray-700">
            <p>
              <strong>{clinicName}</strong> está solicitando acceso a tu perfil para vincular y atender a tus mascotas.
            </p>
            <p className="text-xs text-gray-500 mt-2 italic bg-gray-50 p-2.5 rounded-xl border border-gray-100">
              🔒 Seguridad: Solo las mascotas que selecciones a continuación serán compartidas con la clínica. Ninguna otra mascota de tu perfil será visible para ellos.
            </p>
          </div>

          {/* Error Message */}
          {error && (
            <div className="text-xs p-3 rounded-xl flex items-center gap-2 bg-red-50 text-red-800 border border-red-100">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Pets Selection Checklist */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider">
              Selecciona las mascotas a vincular:
            </label>

            {loadingPets ? (
              <div className="flex items-center justify-center py-6 gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-vp-coral" />
                <span className="text-xs text-gray-500">Cargando tus mascotas...</span>
              </div>
            ) : pets.length === 0 ? (
              <div className="text-xs text-gray-500 py-3 text-center border border-dashed rounded-xl">
                No tienes mascotas registradas. Puedes continuar y registrar una después.
              </div>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {pets.map(pet => {
                  const selected = selectedPetIds.includes(pet.id)
                  return (
                    <button
                      key={pet.id}
                      type="button"
                      onClick={() => togglePet(pet.id)}
                      className="w-full flex items-center justify-between p-3 rounded-xl border text-left transition hover:bg-gray-50"
                      style={{
                        borderColor: selected ? 'var(--vp-coral)' : 'var(--vp-border)',
                        background: selected ? 'var(--vp-coral-soft)' : '#fff'
                      }}
                    >
                      <span className="text-sm font-medium text-gray-800 flex items-center gap-2">
                        {pet.species === 'dog' ? '🐶' : pet.species === 'cat' ? '🐱' : '🐾'}
                        {pet.name}
                      </span>
                      <div
                        className="w-5 h-5 rounded-md border flex items-center justify-center transition"
                        style={{
                          borderColor: selected ? 'var(--vp-coral)' : 'var(--vp-border)',
                          background: selected ? 'var(--vp-coral)' : '#fff'
                        }}
                      >
                        {selected && <Check className="w-3.5 h-3.5 text-white" strokeWidth={3} />}
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex gap-3 pt-6 mt-4 border-t border-gray-100">
          <button
            type="button"
            disabled={processing}
            onClick={handleReject}
            className="flex-1 py-2.5 rounded-xl border text-sm font-semibold hover:bg-gray-50 transition text-red-600 border-red-200"
          >
            {processing ? 'Procesando...' : 'Rechazar'}
          </button>
          <button
            type="button"
            disabled={processing || loadingPets}
            onClick={handleApprove}
            className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white bg-vp-coral hover:bg-vp-coral-dark transition flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {processing && <Loader2 className="w-4 h-4 animate-spin" />}
            Confirmar y Vincular
          </button>
        </div>
      </div>
    </div>
  )
}
