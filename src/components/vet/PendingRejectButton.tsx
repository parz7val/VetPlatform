'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Trash2, Loader2 } from 'lucide-react'

/** Quick-reject control for the /vet/appointments/pending list rows.
 *  Confirms with a native dialog before posting to the existing reject
 *  endpoint, then refreshes the server component to drop the row. */
export default function PendingRejectButton({
  appointmentId,
  petName,
}: {
  appointmentId: string
  petName:       string
}) {
  const router = useRouter()
  const [busy, setBusy]   = useState(false)
  const [error, setError] = useState('')

  async function reject() {
    if (busy) return
    const confirmed = typeof window !== 'undefined'
      ? window.confirm(`¿Rechazar la solicitud de ${petName}?\nEl tutor no podrá restaurarla — tendrá que volver a solicitarla.`)
      : true
    if (!confirmed) return

    setBusy(true); setError('')
    try {
      const res = await fetch(`/api/vet/appointments/${appointmentId}/reject`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ cancellation_reason: 'Rechazada manualmente desde la bandeja' }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({})) as { error?: string }
        throw new Error(data.error ?? 'Error al rechazar')
      }
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al rechazar')
      setBusy(false)
    }
  }

  return (
    <div style={{ position: 'relative', display: 'flex', alignItems: 'center', flexShrink: 0, paddingRight: 12 }}>
      <button
        type="button"
        onClick={reject}
        disabled={busy}
        title="Rechazar solicitud"
        aria-label={`Rechazar la solicitud de ${petName}`}
        style={{
          width: 34, height: 34, borderRadius: 10, flexShrink: 0,
          border: '1px solid var(--vp-border)',
          background: 'var(--vp-white)',
          color: busy ? 'var(--vp-muted)' : 'var(--vp-danger-fg, #b91c1c)',
          cursor: busy ? 'not-allowed' : 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          transition: 'background .12s, border-color .12s',
        }}
      >
        {busy
          ? <Loader2 size={14} strokeWidth={2.25} className="animate-spin" />
          : <Trash2 size={14} strokeWidth={2} />}
      </button>
      {error && (
        <span role="alert" style={{ position: 'absolute', fontSize: 11, color: 'var(--vp-danger-fg, #b91c1c)', marginTop: 40 }}>
          {error}
        </span>
      )}
    </div>
  )
}
