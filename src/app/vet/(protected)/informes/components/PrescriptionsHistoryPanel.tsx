'use client'

import React from 'react'
import Link from 'next/link'
import { Plus, Search, Pill, ChevronLeft, ChevronRight, ArrowUpRight } from 'lucide-react'
import FilterDropdown from '@/components/shared/FilterDropdown'
import PetAvatar from '@/components/shared/PetAvatar'
import type { PrescriptionItem } from './informesConfig'

interface PrescriptionsHistoryPanelProps {
  totalFilteredCount: number
  paginatedPrescriptions: PrescriptionItem[]
  searchPrescription: string
  activeTab: 'all' | 'active' | 'completed'
  currentPage: number
  totalPages: number
  formatDate: (dateStr: string) => string
  onSearchChange: (val: string) => void
  onTabChange: (val: 'all' | 'active' | 'completed') => void
  onPageChange: (updater: (page: number) => number) => void
}

export function PrescriptionsHistoryPanel({
  totalFilteredCount,
  paginatedPrescriptions,
  searchPrescription,
  activeTab,
  currentPage,
  totalPages,
  formatDate,
  onSearchChange,
  onTabChange,
  onPageChange,
}: PrescriptionsHistoryPanelProps) {
  return (
    <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 space-y-4 flex flex-col justify-between min-h-[420px]">
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Pill size={16} className="text-rose-500" />
            <h3 className="text-sm font-bold text-slate-800 display-font">Recetas Emitidas</h3>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
              {totalFilteredCount}
            </span>
          </div>

          <Link
            href="/vet/pets/new/prescriptions/new"
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white transition-all hover:opacity-90 active:scale-95 shadow-sm cursor-pointer no-underline border-none"
            style={{ background: 'var(--vp-coral)' }}
          >
            <Plus size={14} />
            <span>Nueva Receta</span>
          </Link>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative flex-1 min-w-[140px]">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Buscar fármaco o paciente..."
              value={searchPrescription}
              onChange={e => onSearchChange(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs outline-none focus:border-rose-400 transition-all bg-slate-50 focus:bg-white font-medium text-slate-700"
            />
          </div>

          <FilterDropdown
            value={activeTab}
            onChange={val => onTabChange(val as 'all' | 'active' | 'completed')}
            options={[
              { value: 'all', label: 'Todas' },
              { value: 'active', label: 'Vigentes' },
              { value: 'completed', label: 'Finalizadas' },
            ]}
          />
        </div>

        <div className="space-y-2.5">
          {paginatedPrescriptions.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-xs">
              <Pill size={28} className="mx-auto mb-2 opacity-40" />
              <p className="font-medium">No se encontraron recetas con los filtros seleccionados.</p>
            </div>
          ) : (
            paginatedPrescriptions.map(p => {
              const isActive = p.is_active ?? true
              const medsCount = p.medications?.length ?? 0
              const medsText = p.medications?.map(m => m.name).join(', ') ?? 'Fármacos recetados'

              return (
                <Link
                  key={p.id}
                  href={`/vet/prescriptions/${p.id}`}
                  className="p-3.5 rounded-2xl border border-slate-100 hover:border-slate-200 bg-white hover:bg-slate-50/60 transition-all flex items-center justify-between gap-3 group shadow-2xs cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <PetAvatar photoUrl={p.pets?.photo_url} species={p.pets?.species ?? 'dog'} size={36} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-800 truncate group-hover:text-rose-600 transition-colors">
                          {p.pets?.name ?? 'Mascota'}
                        </span>
                        {isActive ? (
                          <span className="px-1.5 py-0.5 rounded-md text-[9px] font-bold bg-emerald-50 text-emerald-600 shrink-0">
                            Vigente
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded-md text-[9px] font-bold bg-slate-100 text-slate-500 shrink-0">
                            Concluida
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 truncate mt-0.5 font-medium">
                        {medsCount} fármaco{medsCount !== 1 ? 's' : ''}: {medsText}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <span className="text-[10px] font-bold text-slate-400 block">{formatDate(p.created_at)}</span>
                      <span className="text-[9px] font-medium text-slate-400 block mt-0.5">
                        Tutor: {p.pets?.profiles?.full_name ?? '—'}
                      </span>
                    </div>
                    <ArrowUpRight size={14} className="text-slate-300 group-hover:text-slate-600 transition-colors" />
                  </div>
                </Link>
              )
            })
          )}
        </div>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs text-slate-500 font-medium">
          <span>Página {currentPage} de {totalPages}</span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => onPageChange(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="p-1 rounded-lg border border-slate-200 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors border-none bg-transparent cursor-pointer"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              onClick={() => onPageChange(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="p-1 rounded-lg border border-slate-200 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors border-none bg-transparent cursor-pointer"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
