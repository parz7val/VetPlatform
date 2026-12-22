'use client'

import React from 'react'
import Link from 'next/link'
import { Loader2, Search, Stethoscope, Check } from 'lucide-react'
import type { AdminSearchedUser, AdminVet } from './types'

interface AdminUsersTabProps {
  searchQuery: string
  searchedUsers: AdminSearchedUser[]
  searchLoading: boolean
  togglingId: string | null
  totalVets: number
  recentVets: AdminVet[]
  onSearch: (query: string) => void
  onToggleTester: (userId: string, currentStatus: boolean) => void
}

export function AdminUsersTab({
  searchQuery,
  searchedUsers,
  searchLoading,
  togglingId,
  totalVets,
  recentVets,
  onSearch,
  onToggleTester,
}: AdminUsersTabProps) {
  return (
    <div className="space-y-6 animate-in fade-in">
      <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs space-y-4">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <Search size={16} className="text-vp-coral" />
            <span>Buscador Rápido y Control de Modo Tester</span>
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Busca tutores o veterinarios para activar el simulador de pago síncrono (bypass de pasarela para testing de QA).
          </p>
        </div>

        <div className="relative">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearch(e.target.value)}
            placeholder="Buscar por nombre completo o correo electrónico..."
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-medium focus:bg-white focus:outline-none focus:border-vp-coral"
          />
          {searchLoading && (
            <Loader2 size={15} className="animate-spin absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          )}
        </div>

        {searchedUsers.length > 0 && (
          <div className="divide-y divide-slate-100 border border-slate-100 rounded-2xl overflow-hidden">
            {searchedUsers.map(u => (
              <div key={u.user_id} className="p-3.5 flex items-center justify-between hover:bg-slate-50 transition-colors">
                <div>
                  <p className="text-xs font-bold text-slate-900">{u.full_name}</p>
                  <p className="text-[11px] text-slate-500">{u.email}</p>
                  <span className="inline-block px-2 py-0.5 text-[9px] font-extrabold rounded-md bg-slate-100 text-slate-700 capitalize mt-1">
                    {u.role}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {togglingId === u.user_id ? (
                    <Loader2 size={14} className="animate-spin text-vp-coral" />
                  ) : (
                    <button
                      type="button"
                      onClick={() => onToggleTester(u.user_id, u.is_tester)}
                      className={`py-1.5 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        u.is_tester
                          ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {u.is_tester ? 'Modo Tester Activo' : 'Activar Tester'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Stethoscope size={16} className="text-vp-coral" />
              <span>Veterinarios Registrados</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {totalVets} profesionales clínicos en el ecosistema VetPlatform.
            </p>
          </div>
          <Link href="/admin/users?filter=veterinarian" className="text-xs font-bold text-vp-coral hover:underline text-decoration-none">
            Gestionar todos los usuarios →
          </Link>
        </div>

        <div className="divide-y divide-slate-100">
          {recentVets.map(vet => (
            <div key={vet.id} className="py-3 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-50 text-vp-coral flex items-center justify-center font-bold text-sm shrink-0">
                  {vet.full_name.charAt(0)}
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900">{vet.full_name}</p>
                  <p className="text-[11px] text-slate-500">{vet.email}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md flex items-center gap-1">
                  <Check size={10} />
                  Colegiado Activo
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
