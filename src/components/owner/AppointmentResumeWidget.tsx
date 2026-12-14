'use client'

import { X, Calendar, Video, MapPin } from 'lucide-react'

type Props = {
  conversationId:  string
  appointmentType: 'inmediata' | 'programada'
  modality:        'presencial' | 'videollamada'
  vetId:           string
  petId:           string
  onDismiss:       () => void
}

export default function AppointmentResumeWidget({
  modality,
  vetId, petId, onDismiss,
}: Props) {

  function handleSchedule() {
    window.dispatchEvent(new CustomEvent('openAppointmentModal', {
      detail: {
        selectedVet: { id: vetId },
        selectedPetId: petId,
        modality,
        appointmentType: 'programada',
        step: 5,
      }
    }))
  }

  async function handleImmediate() {
    if (modality === 'videollamada') {
      const res = await fetch('/api/appointments/immediate', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vet_id: vetId, pet_id: petId, modality: 'videollamada' }),
      })
      if (res.ok) {
        const data = await res.json() as { appointment: { id: string } }
        window.location.href = `/owner/appointments/${data.appointment.id}`
      }
    } else {
      window.dispatchEvent(new CustomEvent('openAppointmentModal', {
        detail: {
          selectedVet: { id: vetId },
          selectedPetId: petId,
          modality: 'presencial',
          appointmentType: 'inmediata',
          step: 6,
        }
      }))
    }
  }

  return (
    <div style={{
      position: 'sticky', top: 0, zIndex: 50,
      background: 'var(--vp-coral)',
      borderRadius: 16,
      padding: '14px 16px',
      margin: '0 0 12px',
      boxShadow: '0 4px 16px rgba(0,0,0,0.15)',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
        <p style={{ fontFamily: 'var(--vp-font-body)', fontSize: 14, fontWeight: 700, color: '#fff', margin: 0, flex: 1, paddingRight: 8, lineHeight: 1.4 }}>
          Este profesional te ha respondido,
          ¿quieres continuar con la cita?
        </p>
        <button
          onClick={onDismiss}
          style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4 }}
          aria-label="Cerrar"
        >
          <X size={18} color="rgba(255,255,255,0.7)" />
        </button>
      </div>

      <div style={{ display: 'flex', gap: 8 }}>
        <button onClick={onDismiss} style={{
          flex: 1, padding: '9px 4px',
          borderRadius: 10,
          border: '1px solid rgba(255,255,255,0.35)',
          background: 'transparent',
          fontFamily: 'var(--vp-font-body)', fontSize: 13, color: '#fff', cursor: 'pointer',
        }}>
          Cancelar
        </button>

        <button onClick={handleSchedule} style={{
          flex: 1, padding: '9px 4px',
          borderRadius: 10,
          border: 'none', background: 'rgba(255,255,255,0.2)',
          fontFamily: 'var(--vp-font-body)', fontSize: 13, color: '#fff', cursor: 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
        }}>
          <Calendar size={14} /> Programar
        </button>

        <button onClick={() => { void handleImmediate() }} style={{
          flex: 1, padding: '9px 4px',
          borderRadius: 10,
          border: 'none', background: '#fff',
          fontFamily: 'var(--vp-font-body)', fontSize: 13, fontWeight: 700,
          color: 'var(--vp-coral)', cursor: 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
        }}>
          {modality === 'videollamada'
            ? <><Video size={14} /> Videollamada</>
            : <><MapPin size={14} /> Presencial</>
          }
        </button>
      </div>
    </div>
  )
}
