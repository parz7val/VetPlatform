'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { AlertTriangle } from 'lucide-react'

export default function DirectorioError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error('[DirectorioError]', error) }, [error])

  return (
    <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px 20px' }}>
      <div style={{ textAlign: 'center', maxWidth: 380 }}>
        <div style={{ width: 60, height: 60, borderRadius: 18, background: 'var(--vp-coral-soft)', color: 'var(--vp-coral)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 18px' }}>
          <AlertTriangle size={26} strokeWidth={1.75} />
        </div>
        <h2 style={{ fontFamily: 'var(--vp-font-display)', fontSize: 20, fontWeight: 700, color: 'var(--vp-ink)', margin: '0 0 8px' }}>
          No pudimos cargar
        </h2>
        <p style={{ fontFamily: 'var(--vp-font-body)', fontSize: 14, color: 'var(--vp-muted)', margin: '0 0 24px', lineHeight: 1.6 }}>
          Ocurrió un error al cargar el Directorio. Intenta de nuevo.
        </p>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
          <button onClick={reset} style={{ background: 'var(--vp-coral)', color: '#fff', border: 'none', borderRadius: 10, padding: '10px 20px', fontSize: 14, fontWeight: 600, cursor: 'pointer', fontFamily: 'var(--vp-font-body)' }}>
            Reintentar
          </button>
          <Link href="/owner/dashboard" style={{ display: 'inline-flex', alignItems: 'center', padding: '10px 20px', borderRadius: 10, border: '0.5px solid var(--vp-border)', background: '#fff', color: 'var(--vp-ink)', fontSize: 14, textDecoration: 'none', fontFamily: 'var(--vp-font-body)' }}>
            Inicio
          </Link>
        </div>
      </div>
    </div>
  )
}
