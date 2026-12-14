'use client'

import { LogOut } from 'lucide-react'
import { logoutAction } from '@/app/actions/auth'

export default function LogoutSidebarButton({ onClick }: { onClick?: () => void }) {
  const logout = async () => {
    onClick?.()
    if (typeof window !== 'undefined') {
      localStorage.removeItem('vet_available')
    }
    await logoutAction()
  }

  return (
    <button 
      type="button"
      onClick={logout} 
      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-xs text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition-colors border-none bg-transparent cursor-pointer"
    >
      <LogOut size={16} strokeWidth={2} />
      <span>Cerrar sesión</span>
    </button>
  )
}
