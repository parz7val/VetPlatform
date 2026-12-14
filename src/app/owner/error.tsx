'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { AlertTriangle } from 'lucide-react'

export default function OwnerError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error('[OwnerError]', error) }, [error])

  return (
    <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px 20px' }}>
      <div style={{ textAlign: 'center', maxWidth: 360 }}>
        <div style={{ width: 64, height: 64, borderRadius: 20, background: 'var(--vp-coral-soft)', color: 'var(--vp-coral)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 18px' }}>
          <AlertTriangle size={28} strokeWidth={1.75} />
        </div>
        <h2 style={{ fontFamily: 'var(--vp-font-display)', fontSize: 20, fontWeight: 700, color: 'var(--vp-ink)', margin: '0 0 8px' }}>
          Algo salió mal
        </h2>
        <p style={{ fontFamily: 'var(--vp-font-body)', fontSize: 14, color: 'var(--vp-muted)', margin: '0 0 24px', lineHeight: 1.6 }}>
          No pudimos cargar esta página. Intenta de nuevo.
        </p>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
          <button onClick={reset} style={{ background: 'var(--vp-coral)', color: '#fff', border: 'none', borderRadius: 12, padding: '11px 22px', fontSize: 14, fontWeight: 600, cursor: 'pointer', fontFamily: 'var(--vp-font-body)' }}>
            Reintentar
          </button>
          <Link href="/owner/dashboard" style={{ display: 'inline-flex', alignItems: 'center', padding: '11px 22px', borderRadius: 12, border: '0.5px solid var(--vp-border)', background: '#fff', color: 'var(--vp-ink)', fontSize: 14, fontWeight: 500, textDecoration: 'none', fontFamily: 'var(--vp-font-body)' }}>
            Inicio
          </Link>
        </div>
      </div>
    </div>
  )
}
