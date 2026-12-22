'use client'

import React from 'react'
import { MoreVertical, Trash2, Loader2, ExternalLink, Stethoscope, Heart, ShieldCheck, FlaskConical, Calendar, Eye } from 'lucide-react'
import { deleteUserAccount } from './actions'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import type { DrawerUser } from './UserProfileDrawer'
import { formatDate } from '@/lib/utils/date'

type UserRowProps = {
  user: DrawerUser
  onOpenProfile: (user: DrawerUser) => void
}

export default function UserRow({ user, onOpenProfile }: UserRowProps) {
  const [isOpen, setIsOpen] = React.useState(false)
  const [isDeleting, setIsDeleting] = React.useState(false)
  const router = useRouter()

  const handleDelete = async () => {
    if (!window.confirm(`¿Estás seguro de que deseas eliminar permanentemente a ${user.full_name}? Esta acción no se puede deshacer.`)) {
      return
    }

    setIsDeleting(true)
    const res = await deleteUserAccount(user.user_id)
    
    if (res.success) {
      setIsOpen(false)
      router.refresh()
    } else {
      alert(res.error || 'Ocurrió un error al eliminar.')
      setIsDeleting(false)
    }
  }

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .filter(Boolean)
      .map(part => part[0])
      .slice(0, 2)
      .join('')
      .toUpperCase() || 'U'
  }

  const formattedDate = user.created_at
    ? formatDate(user.created_at, { customOptions: { day: '2-digit', month: 'short', year: 'numeric' } })
    : null

  return (
    <div className="bg-white hover:bg-slate-50/70 border border-slate-100 rounded-2xl p-4 shadow-sm hover:shadow-md transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      
      {/* Left side: Avatar & Info */}
      <div 
        className="flex items-center gap-3.5 min-w-0 cursor-pointer flex-1"
        onClick={() => onOpenProfile(user)}
      >
        <div className="relative flex-shrink-0">
          <div className="w-11 h-11 rounded-full overflow-hidden flex items-center justify-center font-bold text-xs shadow-inner bg-gradient-to-br from-amber-500 to-rose-500 text-white">
            {user.avatar_url ? (
              <img src={user.avatar_url} alt={user.full_name} className="w-full h-full object-cover" />
            ) : (
              getInitials(user.full_name)
            )}
          </div>
          {user.is_tester && (
            <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-purple-600 border border-white flex items-center justify-center text-white text-[9px]" title="Tester">
              <FlaskConical size={9} />
            </span>
          )}
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="font-bold text-sm text-slate-900 truncate hover:text-rose-600 transition-colors">
              {user.full_name}
            </p>
          </div>
          <p className="text-xs text-slate-500 truncate mt-0.5">{user.email}</p>
          {formattedDate && (
            <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-1">
              <Calendar size={11} />
              {formattedDate}
            </p>
          )}
        </div>
      </div>

      {/* Right side: Badges & Actions */}
      <div className="flex items-center gap-3 self-end sm:self-center flex-wrap sm:flex-nowrap">
        
        {/* Role Badge */}
        {user.role === 'veterinarian' ? (
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200/50 flex items-center gap-1.5 shrink-0">
            <Stethoscope size={13} />
            Veterinario
          </span>
        ) : user.role === 'pet_owner' ? (
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-fuchsia-50 text-fuchsia-700 border border-fuchsia-200/50 flex items-center gap-1.5 shrink-0">
            <Heart size={13} />
            Tutor
          </span>
        ) : (
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200/50 flex items-center gap-1.5 shrink-0">
            <ShieldCheck size={13} />
            Admin
          </span>
        )}

        {/* Tester Badge */}
        {user.is_tester && (
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200/60 flex items-center gap-1 shrink-0">
            <FlaskConical size={12} />
            Tester
          </span>
        )}

        {/* Action button to open profile drawer */}
        <button
          onClick={() => onOpenProfile(user)}
          className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200/70 transition-colors flex items-center gap-1.5 cursor-pointer shrink-0 border-none"
        >
          <Eye size={14} className="text-slate-500" />
          Ver perfil
        </button>

        {/* Context Menu */}
        <div className="relative">
          <button 
            onClick={() => setIsOpen(!isOpen)}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors border-none bg-transparent cursor-pointer"
            aria-label="Más opciones"
          >
            <MoreVertical size={16} />
          </button>

          {isOpen && (
            <div className="absolute right-0 top-full mt-1 w-48 bg-white rounded-xl shadow-xl border border-slate-100 z-50 p-1 animate-in fade-in zoom-in-95 duration-100">
              <button
                onClick={() => {
                  setIsOpen(false)
                  onOpenProfile(user)
                }}
                className="w-full text-left px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 rounded-lg flex items-center gap-2 border-none bg-transparent cursor-pointer"
              >
                <Eye size={14} className="text-slate-400" />
                Ver detalles completos
              </button>

              {user.role === 'veterinarian' && (
                <Link 
                  href={`/directorio/vets/${user.id}`}
                  target="_blank"
                  className="w-full text-left px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 rounded-lg flex items-center gap-2 text-decoration-none"
                >
                  <ExternalLink size={14} className="text-slate-400" />
                  Ver perfil público
                </Link>
              )}
              
              <button 
                onClick={handleDelete}
                disabled={isDeleting}
                className="w-full text-left px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 rounded-lg flex items-center gap-2 disabled:opacity-50 border-none bg-transparent cursor-pointer"
              >
                {isDeleting ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                Eliminar cuenta
              </button>
            </div>
          )}
          
          {isOpen && (
            <div 
              onClick={() => setIsOpen(false)}
              className="fixed inset-0 z-40"
            />
          )}
        </div>

      </div>

    </div>
  )
}
