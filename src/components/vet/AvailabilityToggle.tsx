'use client'

export default function AvailabilityToggle({
  available,
  toggle,
}: {
  available: boolean
  toggle: () => void
}) {
  return (
    <button
      type="button"
      onClick={toggle}
      style={{
        display: 'flex', alignItems: 'center', gap: 8,
        width: '100%', border: 'none', borderRadius: 10,
        padding: '9px 10px', cursor: 'pointer', fontFamily: 'inherit',
        fontSize: 12, fontWeight: 600, transition: 'background .15s',
        background: available ? '#edfaf1' : 'transparent',
        color:      available ? '#1a7a3c' : 'var(--vp-muted)',
      }}
      title={available ? 'Desactivar disponibilidad para llamadas' : 'Activar disponibilidad para llamadas de emergencia'}
    >
      <span style={{
        width: 8, height: 8, borderRadius: '50%', flexShrink: 0,
        background: available ? '#22c55e' : '#d1d5db',
        boxShadow: available ? '0 0 0 3px rgba(34,197,94,.25)' : 'none',
        animation: available ? 'pulse-green 2s infinite' : 'none',
      }} />
      {available ? 'Disponible para llamadas' : 'No disponible'}
    </button>
  )
}
