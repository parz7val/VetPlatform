'use client'

import { LogOut } from 'lucide-react'
import { logoutAction } from '@/app/actions/auth'

export default function LogoutButton({ variant = 'default' }: { variant?: 'default' | 'danger' }) {
  const logout = async () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('vet_available')
    }
    await logoutAction()
  }

  if (variant === 'danger') {
    return (
      <button
        onClick={logout}
        style={{
          width: '100%', padding: '12px 16px',
          background: '#fff1f0', color: '#dc2626',
          border: '1px solid #fecaca', borderRadius: 14,
          fontSize: 14, fontWeight: 600, cursor: 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
          fontFamily: 'inherit', transition: 'background 0.15s',
        }}
        onMouseEnter={e => (e.currentTarget.style.background = '#fee2e2')}
        onMouseLeave={e => (e.currentTarget.style.background = '#fff1f0')}
      >
        <LogOut size={16} strokeWidth={2} />
        Cerrar sesión
      </button>
    )
  }

  return (
    <button
      onClick={logout}
      style={{
        border: '1.5px solid rgba(238,114,109,.4)',
        background: 'transparent',
        color: 'var(--vp-coral)',
        borderRadius: 20, padding: '6px 16px',
        fontSize: 13, fontWeight: 600,
        cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
      }}
    >
      Cerrar sesión
    </button>
  )
}
