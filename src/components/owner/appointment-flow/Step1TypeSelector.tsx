import { AppointmentType } from '@/types/appointment-flow'
import { Zap, Calendar } from 'lucide-react'

type Props = { onSelect: (type: AppointmentType) => void }

const OPTIONS: {
  type: AppointmentType
  Icon: typeof Zap
  title: string
  desc: string
  tag: string
}[] = [
  {
    type: 'inmediata', Icon: Zap,
    title: 'Cita Inmediata',
    desc: 'Conexión inmediata por geolocalización',
    tag: 'Solo videollamada',
  },
  {
    type: 'programada', Icon: Calendar,
    title: 'Cita Programada',
    desc: 'Elige día, hora y profesional',
    tag: 'Presencial o videollamada',
  },
]

export default function Step1TypeSelector({ onSelect }: Props) {
  return (
    <div>
      <h2 style={{ font: 'var(--vp-text-h2)', color: 'var(--vp-ink)', margin: '0 0 4px' }}>
        ¿Qué tipo de cita necesitas?
      </h2>
      <p style={{ font: 'var(--vp-text-body)', color: 'var(--vp-muted)', margin: '0 0 20px' }}>
        Elige una opción para continuar
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {OPTIONS.map(({ type, Icon, title, desc, tag }) => (
          <button
            key={type}
            onClick={() => onSelect(type)}
            style={{
              display: 'flex', alignItems: 'center', gap: 14,
              padding: '16px', borderRadius: 'var(--vp-r-lg)',
              border: '1.5px solid var(--vp-border)',
              background: 'var(--vp-white)', cursor: 'pointer', textAlign: 'left',
            }}
            onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--vp-coral-mid)' }}
            onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--vp-border)' }}
          >
            <div style={{
              width: 44, height: 44, borderRadius: 'var(--vp-r-md)',
              background: 'var(--vp-coral-soft)', flexShrink: 0,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <Icon size={22} color="var(--vp-coral)" />
            </div>
            <div>
              <p style={{ fontSize: 15, fontWeight: 700, color: 'var(--vp-ink)', margin: '0 0 2px',
                fontFamily: 'var(--vp-font-display)' }}>
                {title}
              </p>
              <p style={{ font: 'var(--vp-text-sm)', color: 'var(--vp-muted)', margin: '0 0 6px' }}>
                {desc}
              </p>
              <span style={{
                font: 'var(--vp-text-label)', color: 'var(--vp-coral)',
                background: 'var(--vp-coral-soft)',
                padding: '2px 8px', borderRadius: 999,
                textTransform: 'none', letterSpacing: 0,
              }}>
                {tag}
              </span>
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}
