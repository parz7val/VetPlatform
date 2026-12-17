'use client'
import { AppointmentFlowState } from '@/types/appointment-flow'
import { validateReadyToSubmit } from '@/lib/appointments/flow-validator'
import { VpSelect, type VpSelectOption } from '@/components/shared/VpSelect'
import { getLocalDateString, getLocalTimeString } from '@/lib/utils/time'

const REASON_OPTIONS: VpSelectOption[] = [
  { value: 'Consulta general / Chequeo de rutina', label: 'Consulta general / Chequeo de rutina' },
  { value: 'Vacunación / Desparasitación', label: 'Vacunación / Desparasitación' },
  { value: 'Consulta por enfermedad / Síntomas', label: 'Consulta por enfermedad / Síntomas' },
  { value: 'Revisión / Seguimiento médico', label: 'Revisión / Seguimiento médico' },
  { value: 'Urgencia / Emergencia médica', label: 'Urgencia / Emergencia médica' },
  { value: 'Peluquería / Estética / Higiene', label: 'Peluquería / Estética / Higiene' },
  { value: 'Otro motivo', label: 'Otro motivo' },
]

export type Step5SuccessData = {
  appointmentId: string
  petName:       string
  vetName:       string
  date:          string
  time:          string
  modality:      string
}

type Props = {
  state:     AppointmentFlowState
  update:    (p: Partial<AppointmentFlowState>) => void
  onSuccess: (data: Step5SuccessData) => void
}
export default function Step5Confirm({ state, update, onSuccess }: Props) {
  const selectedPetName = state.ownerPets.find(p => p.id === state.selectedPetId)?.name ?? 'tu mascota'

  async function handleSubmit() {
    const check = validateReadyToSubmit(state)
    if (!check.valid) { update({ error: check.reason }); return }
    update({ sending: true, error: null })

    const now = new Date()
    const res = await fetch('/api/appointments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pet_id:           state.selectedPetId!,
        vet_id:           state.selectedVet?.id ?? null,
        appointment_date: state.selectedDate ?? getLocalDateString(now, 'Europe/Madrid'),
        appointment_time: state.selectedTime ?? getLocalTimeString(now, 'Europe/Madrid'),
        appointment_type: state.appointmentType!,
        modality:         state.modality!,
        reason:           state.reason,
        status:           'pending',
      }),
    })

    update({ sending: false })
    if (res.ok) {
      let appointmentId = ''
      try {
        const data = await res.json() as { appointment?: { id: string } }
        appointmentId = data.appointment?.id ?? ''
      } catch (err) {
        console.error('[Step5Confirm] Failed to parse success response:', err)
      }
      onSuccess({
        appointmentId,
        petName: selectedPetName,
        vetName: state.selectedVet?.full_name ?? '—',
        date:       state.selectedDate ?? 'Hoy',
        time:       state.selectedTime ?? '—',
        modality:   state.modality ?? 'presencial',
      })
    } else {
      let errorMessage = 'Error al agendar la cita'
      try {
        const text = await res.text()
        if (text) {
          try {
            const data = JSON.parse(text) as { error?: string }
            if (data && typeof data === 'object' && typeof data.error === 'string') {
              errorMessage = data.error
            } else if (data && typeof data === 'object') {
              errorMessage = (data as any).message ?? (data as any).error ?? errorMessage
            }
          } catch {
            if (text.length < 200) {
              errorMessage = text
            }
          }
        }
      } catch (err) {
        console.error('[Step5Confirm] Failed to read error response:', err)
      }
      update({ error: errorMessage })
    }
  }

  const summary: [string, string][] = [
    ['Mascota',     selectedPetName],
    ['Tipo',        state.appointmentType === 'inmediata' ? 'Inmediata' : 'Programada'],
    ['Modalidad',   state.modality === 'videollamada' ? 'Videollamada' : 'Presencial'],
    ['Veterinario', state.selectedVet?.full_name ?? 'Cualquier veterinario disponible'],
    ['Fecha',       state.selectedDate ?? 'Hoy'],
    ['Hora',        state.selectedTime ?? 'Inmediata'],
  ]

  return (
    <div>
      <h2 style={{ font: 'var(--vp-text-h2)', color: 'var(--vp-ink)', margin: '0 0 16px' }}>
        Confirmar cita
      </h2>

      {/* Summary */}
      <div style={{ background: 'var(--vp-surface)', borderRadius: 'var(--vp-r-md)',
        padding: '4px 16px', marginBottom: 20 }}>
        {summary.map(([label, value]) => (
          <div
            key={label}
            style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline',
              padding: '8px 0', borderBottom: '1px solid var(--vp-border)' }}
          >
            <span style={{ font: 'var(--vp-text-sm)', color: 'var(--vp-muted)' }}>{label}</span>
            <span style={{ font: 'var(--vp-text-sm)', fontWeight: 600, color: 'var(--vp-ink)',
              textAlign: 'right', maxWidth: '60%' }}>
              {value}
            </span>
          </div>
        ))}
      </div>

      {/* Reason */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 20 }}>
        <span style={{ font: 'var(--vp-text-label)', color: 'var(--vp-muted)',
          textTransform: 'uppercase', letterSpacing: '0.07em' }}>
          Motivo de la consulta *
        </span>
        <VpSelect
          value={state.reason}
          onChange={val => update({ reason: val })}
          options={REASON_OPTIONS}
          placeholder="Selecciona un motivo..."
          variant="outline"
          size="md"
        />
      </div>

      {state.error && (
        <p style={{ color: '#dc2626', font: 'var(--vp-text-sm)', fontWeight: 600, marginBottom: 12 }}>
          {state.error}
        </p>
      )}

      <button
        onClick={handleSubmit}
        disabled={state.sending}
        style={{
          width: '100%', padding: '14px', borderRadius: 'var(--vp-r-md)', border: 'none',
          background: state.sending ? 'var(--vp-muted)' : 'var(--vp-coral)',
          color: '#fff', fontSize: 15, fontWeight: 700, fontFamily: 'var(--vp-font-display)',
          cursor: state.sending ? 'not-allowed' : 'pointer',
        }}
      >
        {state.sending ? 'Agendando...' : 'Confirmar cita'}
      </button>
    </div>
  )
}
