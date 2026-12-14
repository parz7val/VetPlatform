'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ShieldAlert, LogOut, ArrowRight, UserCheck } from 'lucide-react'
import { getCurrentUserSessionAction, logoutAction } from '@/app/actions/auth'

const ROLE_DASHBOARDS: Record<string, string> = {
  superadmin: '/admin',
  admin: '/admin',
  veterinarian: '/vet/dashboard',
  vet_admin: '/vet/dashboard',
  vet: '/vet/dashboard',
  pet_owner: '/owner/dashboard',
  owner: '/owner/dashboard',
  tutor: '/owner/dashboard',
}

const ROLE_NAMES: Record<string, string> = {
  superadmin: 'Superadministrador',
  admin: 'Administrador',
  veterinarian: 'Veterinario',
  vet_admin: 'Veterinario',
  vet: 'Veterinario',
  pet_owner: 'Tutor de Mascota',
  owner: 'Tutor de Mascota',
  tutor: 'Tutor de Mascota',
}

export default function UnauthorizedPage() {
  const [loading, setLoading] = useState(true)
  const [currentUser, setCurrentUser] = useState<{ email: string; role: string; name?: string } | null>(null)

  useEffect(() => {
    const checkSession = async () => {
      try {
        const session = await getCurrentUserSessionAction()
        if (session.authenticated && session.user) {
          setCurrentUser({
            email: session.user.email,
            role: session.user.role,
            name: session.user.name,
          })
        }
      } catch (e) {
        console.error('[unauthorized] Error checking session:', e)
      } finally {
        setLoading(false)
      }
    }
    checkSession()
  }, [])

  const handleLogout = async () => {
    setLoading(true)
    await logoutAction()
  }

  const targetDashboard = currentUser ? (ROLE_DASHBOARDS[currentUser.role] || '/owner/dashboard') : null
  const roleName = currentUser ? (ROLE_NAMES[currentUser.role] || currentUser.role) : ''

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: 'var(--vp-bg)' }}>
      <div className="bg-white rounded-3xl border p-8 max-w-md w-full text-center shadow-lg" style={{ borderColor: 'var(--vp-border)' }}>
        
        <div className="w-16 h-16 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center mx-auto mb-6">
          <ShieldAlert size={36} strokeWidth={1.75} />
        </div>

        <h1 className="text-2xl font-extrabold mb-2 text-vp-ink" style={{ fontFamily: 'var(--vp-font-display)' }}>
          Acceso Restringido
        </h1>

        <p className="text-xs text-vp-muted leading-relaxed mb-6">
          No tienes permisos para acceder a esta sección o cambiaste de cuenta en otra pestaña de tu navegador.
        </p>

        {!loading && currentUser && (
          <div className="bg-gray-50 border rounded-2xl p-4 mb-6 text-left" style={{ borderColor: 'var(--vp-border)' }}>
            <div className="flex items-center gap-2 text-xs font-bold text-vp-ink mb-1">
              <UserCheck size={14} className="text-emerald-600" />
              <span>Sesión activa actualmente:</span>
            </div>
            <div className="text-sm font-semibold text-vp-ink truncate">{currentUser.name}</div>
            <div className="text-xs text-vp-muted truncate">{currentUser.email}</div>
            <div className="mt-2 inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-vp-coral-soft text-vp-coral-dark">
              Rol: {roleName}
            </div>
          </div>
        )}

        <div className="flex flex-col gap-3">
          {currentUser && targetDashboard && (
            <Link
              href={targetDashboard}
              className="w-full py-3.5 px-4 rounded-xl bg-vp-coral text-white font-bold text-xs shadow-md hover:bg-vp-coral-dark transition flex items-center justify-center gap-2"
            >
              Ir a mi panel ({roleName})
              <ArrowRight size={14} />
            </Link>
          )}

          <button
            type="button"
            onClick={handleLogout}
            className="w-full py-3 px-4 rounded-xl border border-gray-200 text-vp-ink font-bold text-xs hover:bg-gray-50 transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut size={14} />
            Cerrar sesión e iniciar con otra cuenta
          </button>
        </div>

      </div>
    </div>
  )
}
