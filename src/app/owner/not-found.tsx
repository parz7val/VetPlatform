import Link from 'next/link'
import { SearchX } from 'lucide-react'

export default function OwnerNotFound() {
  return (
    <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px 20px' }}>
      <div style={{ textAlign: 'center', maxWidth: 340 }}>
        <div style={{ width: 60, height: 60, borderRadius: 18, background: 'var(--vp-surface)', color: 'var(--vp-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 18px' }}>
          <SearchX size={26} strokeWidth={1.75} />
        </div>
        <h2 style={{ fontFamily: 'var(--vp-font-display)', fontSize: 18, fontWeight: 700, color: 'var(--vp-ink)', margin: '0 0 8px' }}>
          No encontrado
        </h2>
        <p style={{ fontFamily: 'var(--vp-font-body)', fontSize: 14, color: 'var(--vp-muted)', margin: '0 0 22px', lineHeight: 1.6 }}>
          Esta página no existe o ya no está disponible.
        </p>
        <Link href="/owner/dashboard" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '10px 22px', borderRadius: 12, background: 'var(--vp-coral)', color: '#fff', fontSize: 14, fontWeight: 600, textDecoration: 'none', fontFamily: 'var(--vp-font-body)' }}>
          Mis mascotas
        </Link>
      </div>
    </div>
  )
}
