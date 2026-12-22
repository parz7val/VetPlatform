'use client'

import React from 'react'
import Link from 'next/link'
import { Plus, Search, FileText, ChevronLeft, ChevronRight } from 'lucide-react'
import FilterDropdown from '@/components/shared/FilterDropdown'
import PetAvatar from '@/components/shared/PetAvatar'
import type { MedicalRecordItem, VisitType } from './ReportPreviewModal'
import { VISIT_TYPES } from './informesConfig'

interface ReportsHistoryPanelProps {
  totalFilteredCount: number
  paginatedReports: MedicalRecordItem[]
  searchReport: string
  speciesFilter: 'all' | 'dog' | 'cat' | 'other'
  typeFilter: 'all' | VisitType
  currentPage: number
  totalPages: number
  formatDate: (dateStr: string) => string
  onSearchChange: (val: string) => void
  onSpeciesChange: (val: 'all' | 'dog' | 'cat' | 'other') => void
  onTypeChange: (val: 'all' | VisitType) => void
  onSelectReport: (report: MedicalRecordItem) => void
  onPageChange: (updater: (page: number) => number) => void
}

export function ReportsHistoryPanel({
  totalFilteredCount,
  paginatedReports,
  searchReport,
  speciesFilter,
  typeFilter,
  currentPage,
  totalPages,
  formatDate,
  onSearchChange,
  onSpeciesChange,
  onTypeChange,
  onSelectReport,
  onPageChange,
}: ReportsHistoryPanelProps) {
  return (
    <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 space-y-4 flex flex-col justify-between min-h-[420px]">
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <FileText size={16} className="text-[var(--vp-coral)]" />
            <h3 className="text-sm font-bold text-slate-800 display-font">Historial de Informes Clínicos</h3>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
              {totalFilteredCount}
            </span>
          </div>

          <Link
            href="/vet/informes/new"
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white transition-all hover:opacity-90 active:scale-95 shadow-sm cursor-pointer no-underline border-none"
            style={{ background: 'var(--vp-coral)' }}
          >
            <Plus size={14} />
            <span>Nuevo Informe</span>
          </Link>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative flex-1 min-w-[140px]">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Buscar informe..."
              value={searchReport}
              onChange={e => onSearchChange(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs outline-none focus:border-indigo-400 transition-all bg-slate-50 focus:bg-white font-medium text-slate-700"
            />
          </div>

          <FilterDropdown
            value={speciesFilter}
            onChange={val => onSpeciesChange(val as 'all' | 'dog' | 'cat' | 'other')}
            options={[
              { value: 'all', label: 'Especie: Todas' },
              { value: 'dog', label: 'Perros' },
              { value: 'cat', label: 'Gatos' },
              { value: 'other', label: 'Otros' },
            ]}
          />

          <FilterDropdown
            value={typeFilter}
            onChange={val => onTypeChange(val as 'all' | VisitType)}
            options={[
              { value: 'all', label: 'Tipo: Todos' },
              { value: 'consultation', label: 'General' },
              { value: 'inmediata', label: 'Urgente' },
              { value: 'surgery', label: 'Cirugía' },
              { value: 'followup', label: 'Control' },
              { value: 'vaccination', label: 'Vacunas' },
            ]}
          />
        </div>

        <div className="space-y-2.5">
          {paginatedReports.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-xs">
              <FileText size={28} className="mx-auto mb-2 opacity-40" />
              <p className="font-medium">No se encontraron informes clínicos con los filtros seleccionados.</p>
            </div>
          ) : (
            paginatedReports.map(r => {
              const badge = VISIT_TYPES[r.visit_type] ?? VISIT_TYPES.consultation
              return (
                <div
                  key={r.id}
                  onClick={() => onSelectReport(r)}
                  className="p-3.5 rounded-2xl border border-slate-100 hover:border-slate-200 bg-white hover:bg-slate-50/60 transition-all flex items-center justify-between gap-3 cursor-pointer group shadow-2xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <PetAvatar photoUrl={r.pets?.photo_url} species={r.pets?.species ?? 'dog'} size={36} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-800 truncate group-hover:text-[var(--vp-coral)] transition-colors">
                          {r.pets?.name ?? 'Mascota'}
                        </span>
                        <span
                          className="px-1.5 py-0.5 rounded-md text-[9px] font-bold shrink-0"
                          style={{ background: badge.bg, color: badge.color }}
                        >
                          {badge.label}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 truncate mt-0.5 font-medium">{r.reason}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <span className="text-[10px] font-bold text-slate-400 block">{formatDate(r.visit_date)}</span>
                      {r.is_published ? (
                        <span className="text-[9px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-md inline-block mt-0.5">
                          Publicado
                        </span>
                      ) : (
                        <span className="text-[9px] font-bold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded-md inline-block mt-0.5">
                          Borrador
                        </span>
                      )}
                    </div>
                    <ChevronRight size={14} className="text-slate-300 group-hover:text-slate-600 transition-colors" />
                  </div>
                </div>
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
