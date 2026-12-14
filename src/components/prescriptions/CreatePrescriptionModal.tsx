'use client'

import React, { useState } from 'react'
import { X, Plus, Trash2, Pill, Loader2, FileText } from 'lucide-react'

export interface MedicationInput {
  name: string
  dose: string
  frequency: string
  duration: string
}

interface CreatePrescriptionModalProps {
  isOpen: boolean
  onClose: () => void
  petId: string
  appointmentId: string
  onSuccess: () => void
}

export default function CreatePrescriptionModal({
  isOpen,
  onClose,
  petId,
  appointmentId,
  onSuccess
}: CreatePrescriptionModalProps) {
  const [medications, setMedications] = useState<MedicationInput[]>([
    { name: '', dose: '', frequency: '', duration: '' }
  ])
  const [generalNotes, setGeneralNotes] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!isOpen) return null

  const handleAddMedication = () => {
    setMedications([...medications, { name: '', dose: '', frequency: '', duration: '' }])
  }

  const handleRemoveMedication = (index: number) => {
    setMedications(medications.filter((_, i) => i !== index))
  }

  const handleChange = (index: number, field: keyof MedicationInput, value: string) => {
    const newMeds = [...medications]
    newMeds[index][field] = value
    setMedications(newMeds)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    // Validar que los medicamentos tengan al menos nombre
    const validMeds = medications.filter(m => m.name.trim() !== '')
    if (validMeds.length === 0) {
      setError('Añade al menos un medicamento válido.')
      return
    }

    setIsSubmitting(true)
    try {
      const res = await fetch('/api/vet/prescriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pet_id: petId,
          appointment_id: appointmentId,
          medications: validMeds,
          general_notes: generalNotes || null
        })
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Error al guardar la receta')

      // Reset y éxito
      setMedications([{ name: '', dose: '', frequency: '', duration: '' }])
      setGeneralNotes('')
      onSuccess()
      onClose()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 9999,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(4px)'
    }}>
      <div style={{
        background: '#fff', borderRadius: 16, width: '100%', maxWidth: 600,
        maxHeight: '90vh', display: 'flex', flexDirection: 'column',
        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)'
      }}>
        
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '20px 24px', borderBottom: '1px solid #e2e8f0' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 40, height: 40, borderRadius: 10, background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--vp-brand)' }}>
              <FileText size={20} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: 'var(--vp-ink)' }}>Nueva Receta Electrónica</h2>
              <p style={{ margin: 0, fontSize: 13, color: '#64748b', marginTop: 2 }}>Añade medicamentos para el tratamiento actual.</p>
            </div>
          </div>
          <button onClick={onClose} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: 4 }}>
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div style={{ padding: 24, overflowY: 'auto', flex: 1 }}>
          <form id="prescription-form" onSubmit={handleSubmit}>
            
            {error && (
              <div style={{ padding: 12, background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, color: '#dc2626', fontSize: 13, marginBottom: 20 }}>
                {error}
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              {medications.map((med, index) => (
                <div key={index} style={{ padding: 16, border: '1px solid #e2e8f0', borderRadius: 12, background: '#f8fafc', position: 'relative' }}>
                  
                  {medications.length > 1 && (
                    <button 
                      type="button"
                      onClick={() => handleRemoveMedication(index)}
                      style={{ position: 'absolute', top: 12, right: 12, background: 'transparent', border: 'none', color: '#f87171', cursor: 'pointer' }}
                    >
                      <Trash2 size={16} />
                    </button>
                  )}

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                    <Pill size={16} color="var(--vp-brand)" />
                    <span style={{ fontSize: 14, fontWeight: 600, color: '#334155' }}>Medicamento {index + 1}</span>
                  </div>
                  
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                    <div style={{ gridColumn: '1 / span 2' }}>
                      <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#475569', marginBottom: 4 }}>Nombre del Medicamento *</label>
                      <input 
                        type="text" 
                        required
                        value={med.name}
                        onChange={e => handleChange(index, 'name', e.target.value)}
                        placeholder="Ej. Meloxicam 1.5mg/ml"
                        style={{ width: '100%', padding: '10px 12px', border: '1px solid #cbd5e1', borderRadius: 8, fontSize: 13, outline: 'none' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#475569', marginBottom: 4 }}>Dosis</label>
                      <input 
                        type="text" 
                        value={med.dose}
                        onChange={e => handleChange(index, 'dose', e.target.value)}
                        placeholder="Ej. 1 tableta"
                        style={{ width: '100%', padding: '10px 12px', border: '1px solid #cbd5e1', borderRadius: 8, fontSize: 13, outline: 'none' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#475569', marginBottom: 4 }}>Frecuencia</label>
                      <input 
                        type="text" 
                        value={med.frequency}
                        onChange={e => handleChange(index, 'frequency', e.target.value)}
                        placeholder="Ej. Cada 12 horas"
                        style={{ width: '100%', padding: '10px 12px', border: '1px solid #cbd5e1', borderRadius: 8, fontSize: 13, outline: 'none' }}
                      />
                    </div>
                    <div style={{ gridColumn: '1 / span 2' }}>
                      <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#475569', marginBottom: 4 }}>Duración</label>
                      <input 
                        type="text" 
                        value={med.duration}
                        onChange={e => handleChange(index, 'duration', e.target.value)}
                        placeholder="Ej. Por 5 días"
                        style={{ width: '100%', padding: '10px 12px', border: '1px solid #cbd5e1', borderRadius: 8, fontSize: 13, outline: 'none' }}
                      />
                    </div>
                  </div>
                </div>
              ))}

              <button 
                type="button"
                onClick={handleAddMedication}
                style={{ width: 'fit-content', background: 'transparent', border: 'none', color: 'var(--vp-brand)', fontSize: 13, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', padding: '4px 0' }}
              >
                <Plus size={14} /> Añadir otro medicamento
              </button>

              <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: 20 }}>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#475569', marginBottom: 8 }}>Notas o Indicaciones Generales</label>
                <textarea 
                  value={generalNotes}
                  onChange={e => setGeneralNotes(e.target.value)}
                  placeholder="Instrucciones de administración, advertencias, etc."
                  style={{ width: '100%', padding: 12, border: '1px solid #cbd5e1', borderRadius: 8, fontSize: 13, minHeight: 80, outline: 'none', resize: 'vertical' }}
                />
              </div>

            </div>
          </form>
        </div>

        {/* Footer */}
        <div style={{ padding: '16px 24px', borderTop: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', justifyContent: 'flex-end', gap: 12, borderBottomLeftRadius: 16, borderBottomRightRadius: 16 }}>
          <button 
            type="button"
            onClick={onClose}
            style={{ padding: '10px 16px', background: 'transparent', border: '1px solid #cbd5e1', borderRadius: 8, fontSize: 14, fontWeight: 600, color: '#475569', cursor: 'pointer' }}
          >
            Cancelar
          </button>
          <button 
            type="submit"
            form="prescription-form"
            disabled={isSubmitting}
            style={{ padding: '10px 24px', background: 'var(--vp-brand)', border: 'none', borderRadius: 8, fontSize: 14, fontWeight: 600, color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, opacity: isSubmitting ? 0.7 : 1 }}
          >
            {isSubmitting && <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} />}
            {isSubmitting ? 'Guardando...' : 'Generar Receta'}
          </button>
        </div>

      </div>
    </div>
  )
}
