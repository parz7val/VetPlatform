import { AppointmentFlowState, AppointmentModality, ALLOWED_MODALITIES } from '@/types/appointment-flow'
import { Video, MapPin } from 'lucide-react'

type Props = {
  state: AppointmentFlowState
  onSelect: (m: AppointmentModality) => void
}

const ALL_OPTIONS: { key: AppointmentModality; Icon: typeof Video; label: string; desc: string }[] = [
  { key: 'videollamada', Icon: Video,  label: 'Videollamada', desc: 'Consulta por video en tiempo real' },
  { key: 'presencial',   Icon: MapPin, label: 'Presencial',   desc: 'Visita física a la clínica' },
]

export default function Step2ModalitySelector({ state, onSelect }: Props) {
  const allowed = ALLOWED_MODALITIES[state.appointmentType!]

  return (
    <div>
      <h2 style={{ font: 'var(--vp-text-h2)', color: 'var(--vp-ink)', margin: '0 0 4px' }}>
        ¿Cómo prefieres la atención?
      </h2>
      <p style={{ font: 'var(--vp-text-body)', color: 'var(--vp-muted)', margin: '0 0 20px' }}>
        Cita {state.appointmentType === 'inmediata' ? 'Inmediata' : 'Programada'}
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {ALL_OPTIONS.map(({ key, Icon, label, desc }) => {
          const blocked = !allowed.includes(key as AppointmentModality)
          return (
            <button
              key={key}
              disabled={blocked}
              onClick={() => !blocked && onSelect(key)}
              title={blocked
                ? 'No disponible para citas inmediatas. Cambia a "Programada" para atención presencial.'
                : undefined}
              onMouseEnter={e => {
                if (!blocked) {
                  (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--vp-coral-mid)'
                }
              }}
              onMouseLeave={e => {
                if (!blocked) {
                  (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--vp-border)'
                }
              }}
              style={{
                display: 'flex', alignItems: 'center', gap: 14,
                padding: '16px', borderRadius: 'var(--vp-r-lg)',
                border: '1.5px solid var(--vp-border)',
                background: blocked ? 'var(--vp-surface)' : 'var(--vp-white)',
                cursor: blocked ? 'not-allowed' : 'pointer',
                opacity: blocked ? 0.45 : 1, textAlign: 'left',
              }}
            >
              <div style={{
                width: 44, height: 44, borderRadius: 'var(--vp-r-md)', flexShrink: 0,
                background: blocked ? 'var(--vp-border)' : 'var(--vp-coral-soft)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                <Icon size={22} color={blocked ? 'var(--vp-muted)' : 'var(--vp-coral)'} />
              </div>
              <div style={{ flex: 1 }}>
                <p style={{ fontSize: 15, fontWeight: 700, margin: '0 0 2px',
                  color: blocked ? 'var(--vp-muted)' : 'var(--vp-ink)',
                  fontFamily: 'var(--vp-font-display)' }}>
                  {label}
                </p>
                <p style={{ font: 'var(--vp-text-sm)', color: 'var(--vp-muted)', margin: 0 }}>
                  {blocked ? 'Solo en citas programadas' : desc}
                </p>
              </div>
              {blocked && (
                <span style={{
                  font: 'var(--vp-text-label)', color: 'var(--vp-muted)',
                  background: 'var(--vp-surface)', border: '1px solid var(--vp-border)',
                  padding: '2px 8px', borderRadius: 999,
                  flexShrink: 0, whiteSpace: 'nowrap',
                }}>
                  No disponible
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
