'use client'
import { useEffect, useState, useRef } from 'react'
import { AppointmentFlowState, VetOption } from '@/types/appointment-flow'
import { addDaysToDateString, getLocalDateString } from '@/lib/utils/time'

type Props = {
  state: AppointmentFlowState
  update: (p: Partial<AppointmentFlowState>) => void
}

export default function Step4Schedule({ state, update }: Props) {
  const [minDate, setMinDate] = useState('')
  const [schedules, setSchedules] = useState<any[]>([])
  const vetScheduleAbortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    setMinDate(addDaysToDateString(getLocalDateString(new Date(), 'Europe/Madrid'), 1))
  }, [])

  // Fetch either network or selected vet details
  useEffect(() => {
    update({ loading: true, error: null })

    const selectedPet = state.ownerPets.find(p => p.id === state.selectedPetId)
    const assignedVetId = selectedPet?.assigned_vet_id ?? state.selectedVet?.id

    if (assignedVetId) {
      // Fetch details and schedules for the specific vet
      fetch(`/api/owner/vet-schedule?vetId=${assignedVetId}`)
        .then(r => r.json())
        .then((data: { vet?: any; schedules?: any[] }) => {
          if (data.vet) {
            update({
              selectedVet: {
                id: data.vet.id,
                full_name: data.vet.full_name,
                avatar_url: data.vet.avatar_url,
                role: data.vet.role,
                has_availability: data.vet.has_availability,
              },
              availableVets: [data.vet],
              loading: false,
            })
            setSchedules(data.schedules ?? [])
          } else {
            update({ error: 'No se pudo cargar el veterinario', loading: false })
          }
        })
        .catch(() => update({ error: 'No se pudo cargar la información del veterinario', loading: false }))
    } else {
      // Fetch vet network to let owner select a vet
      fetch('/api/owner/vet-network')
        .then(r => r.json())
        .then((data: { network?: any[] }) => {
          const vets: VetOption[] = (data.network ?? []).map((n: any) => ({
            id: n.vet_profile_id ?? n.id ?? n.vet_id,
            full_name: n.vet_name ?? n.full_name,
            avatar_url: n.vet_avatar_url ?? n.avatar_url,
            role: 'veterinarian',
            has_availability: true
          }))
          update({ availableVets: vets, loading: false })
        })
        .catch(() => update({ error: 'No se pudo cargar tu red de veterinarios', loading: false }))
    }
  }, [state.selectedPetId, state.ownerPets, state.selectedVet?.id, update])

  // When a vet is manually selected from the list, load their schedules
  const handleVetSelect = (vet: VetOption) => {
    vetScheduleAbortRef.current?.abort()
    const controller = new AbortController()
    vetScheduleAbortRef.current = controller

    update({
      selectedVet: vet,
      selectedDate: null,
      selectedTime: null,
      availableSlots: [],
      loading: true,
    })

    fetch(`/api/owner/vet-schedule?vetId=${vet.id}`, { signal: controller.signal })
      .then(r => r.json())
      .then((data: { schedules?: any[] }) => {
        setSchedules(data.schedules ?? [])
        update({ loading: false })
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          update({ error: 'No se pudieron cargar los horarios del veterinario', loading: false })
        }
      })
  }

  async function loadSlots(vetId: string, date: string) {
    const params = new URLSearchParams({ vetId, date })
    const res  = await fetch(`/api/appointments/slots?${params}`)
    const data = await res.json() as { slots?: { time: string; available: boolean }[] }
    update({ availableSlots: data.slots ?? [] })
  }

  if (state.loading) {
    return (
      <p style={{ color: 'var(--vp-muted)', padding: '24px 0', textAlign: 'center' }}>
        Cargando información y horarios...
      </p>
    )
  }

  const activeVetSchedules = schedules.filter(s =>
    !state.selectedVet || s.vet_profile_id === state.selectedVet.id
  )

  const groupedSchedules = new Map<number, any>()
  for (const s of activeVetSchedules) {
    groupedSchedules.set(s.day_of_week, s)
  }

  const DAYS_ORDER = [1, 2, 3, 4, 5, 6, 0] // Mon, Tue, Wed, Thu, Fri, Sat, Sun
  const DAYS_ES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']

  const scheduleList = DAYS_ORDER
    .filter(d => groupedSchedules.has(d))
    .map(d => {
      const s = groupedSchedules.get(d)
      if (!s) return null
      const start = ((s.start_time as string) || '').slice(0, 5)
      const end = ((s.end_time as string) || '').slice(0, 5)
      return `${DAYS_ES[d]}: ${start} a ${end}`
    })
    .filter(Boolean) as string[]

  return (
    <div>
      <h2 style={{ font: 'var(--vp-text-h2)', color: 'var(--vp-ink)', margin: '0 0 4px' }}>
        Elige profesional y horario
      </h2>
      <p style={{ font: 'var(--vp-text-body)', color: 'var(--vp-muted)', margin: '0 0 20px' }}>
        Agenda tu cita programada.
      </p>

      {/* Vet list */}
      <p style={{ font: 'var(--vp-text-label)', color: 'var(--vp-muted)',
        textTransform: 'uppercase', letterSpacing: '0.07em', margin: '0 0 8px' }}>
        Profesional
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 20 }}>
        {state.availableVets.length === 0 ? (
          <p style={{ font: 'var(--vp-text-sm)', color: 'var(--vp-muted)' }}>
            No tienes veterinarios asociados.
          </p>
        ) : state.availableVets.map(vet => (
          <VetRow
            key={vet.id}
            vet={vet}
            selected={state.selectedVet?.id === vet.id}
            onSelect={() => handleVetSelect(vet)}
          />
        ))}
      </div>

      {/* Date picker */}
      {state.selectedVet && (
        <div style={{ marginBottom: 16 }}>
          <p style={{ font: 'var(--vp-text-label)', color: 'var(--vp-muted)',
            textTransform: 'uppercase', letterSpacing: '0.07em', margin: '0 0 8px' }}>
            Fecha
          </p>
          <input
            type="date"
            min={minDate}
            value={state.selectedDate ?? ''}
            onChange={e => {
              update({ selectedDate: e.target.value, selectedTime: null, availableSlots: [] })
              loadSlots(state.selectedVet!.id, e.target.value)
            }}
            style={{
              width: '100%', padding: '10px 12px', boxSizing: 'border-box',
              borderRadius: 'var(--vp-r-md)', border: '1px solid var(--vp-border)',
              font: 'var(--vp-text-body)', color: 'var(--vp-ink)',
              background: 'var(--vp-white)',
            }}
          />
        </div>
      )}

      {/* Time slots */}
      {state.selectedDate && (
        <div>
          <p style={{ font: 'var(--vp-text-label)', color: 'var(--vp-muted)',
            textTransform: 'uppercase', letterSpacing: '0.07em', margin: '0 0 8px' }}>
            Horario disponible
          </p>
          {state.availableSlots.length === 0 ? (
            <div style={{ marginTop: 4 }}>
              <p style={{ font: 'var(--vp-text-sm)', color: 'var(--vp-muted)', margin: '0 0 8px' }}>
                Sin disponibilidad en esa fecha.
              </p>
              {scheduleList.length > 0 && (
                <div style={{ background: 'var(--vp-surface)', borderRadius: 10, padding: '12px 14px', border: '1px solid var(--vp-border)' }}>
                  <p style={{ font: 'var(--vp-text-sm)', fontWeight: 600, color: 'var(--vp-ink)', margin: '0 0 6px' }}>
                    Horarios configurados:
                  </p>
                  <ul style={{ margin: 0, paddingLeft: 16, fontSize: 13, color: 'var(--vp-muted)', listStyleType: 'disc' }}>
                    {scheduleList.map((str, idx) => (
                      <li key={idx} style={{ marginBottom: 4 }}>{str}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {state.availableSlots.map(slot => (
                <button
                  key={slot.time}
                  disabled={!slot.available}
                  onClick={() => slot.available && update({ selectedTime: slot.time, step: 5 })}
                  style={{
                    padding: '8px 14px', borderRadius: 'var(--vp-r-sm)',
                    border: state.selectedTime === slot.time
                      ? '2px solid var(--vp-coral)'
                      : '1px solid var(--vp-border)',
                    background: !slot.available ? 'var(--vp-surface)'
                      : state.selectedTime === slot.time ? 'var(--vp-coral-soft)'
                      : 'var(--vp-white)',
                    color: !slot.available ? 'var(--vp-muted)' : 'var(--vp-ink)',
                    font: 'var(--vp-text-sm)',
                    cursor: slot.available ? 'pointer' : 'not-allowed',
                    opacity: slot.available ? 1 : 0.4,
                  }}
                >
                  {slot.time}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function VetRow({ vet, selected, onSelect }: {
  vet: VetOption; selected: boolean; onSelect: () => void
}) {
  return (
    <button
      onClick={onSelect}
      style={{
        display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left',
        padding: '12px 14px', borderRadius: 'var(--vp-r-md)', cursor: 'pointer',
        border: selected ? '1.5px solid var(--vp-coral)' : '1.5px solid var(--vp-border)',
        background: selected ? 'var(--vp-coral-soft)' : 'var(--vp-white)',
        width: '100%',
      }}
    >
      <div style={{
        width: 36, height: 36, borderRadius: '50%', flexShrink: 0,
        overflow: 'hidden', background: 'var(--vp-coral-soft)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        {vet.avatar_url
          ? <img src={vet.avatar_url} alt={vet.full_name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          : <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--vp-coral)' }}>{vet.full_name?.[0] ?? 'V'}</span>
        }
      </div>
      <div>
        <p style={{ fontSize: 14, fontWeight: 700, color: 'var(--vp-ink)', margin: '0 0 2px',
          fontFamily: 'var(--vp-font-display)' }}>
          {vet.full_name}
        </p>
        <p style={{ font: 'var(--vp-text-sm)', margin: 0,
          color: vet.has_availability ? '#16a34a' : 'var(--vp-muted)' }}>
          {vet.has_availability ? 'Con horarios configurados' : 'Consultar horarios'}
        </p>
      </div>
    </button>
  )
}
