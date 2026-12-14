'use client'

import React from 'react'
import Link from 'next/link'
import { Search, Plus, Stethoscope, Activity, FileText, Syringe, CheckCircle, ArrowRight } from 'lucide-react'

const visitTypeTheme: Record<string, { label: string; color: string; bg: string; icon: any }> = {
  consultation: { label: 'Consulta', color: '#3ba99c', bg: 'var(--vp-coral-soft)', icon: Stethoscope },
  inmediata:    { label: 'Urgente',   color: '#dc2626', bg: '#fef2f2', icon: Activity },
  surgery:      { label: 'Cirugía',   color: '#7c3aed', bg: '#f5f3ff', icon: Activity },
  followup:     { label: 'Seguimiento', color: '#0891b2', bg: '#ecfeff', icon: FileText },
  vaccination:  { label: 'Vacuna',    color: '#16a34a', bg: '#f0fdf4', icon: Syringe },
  checkup:      { label: 'Control',   color: '#d97706', bg: '#fff7ed', icon: CheckCircle },
}

interface PetMedicalHistoryTabProps {
  petId: string
  filteredHistory: any[]
  searchHistory: string
  setSearchHistory: (val: string) => void
}

export default function PetMedicalHistoryTab({
  petId,
  filteredHistory,
  searchHistory,
  setSearchHistory,
}: PetMedicalHistoryTabProps) {
  return (
    <div className="bg-white rounded-3xl border border-slate-200/70 overflow-hidden shadow-sm animate-in fade-in duration-200">
      <div className="p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-6 rounded-full bg-vp-coral" />
          <h2 className="text-base font-bold text-slate-800 display-font">Historia clínica</h2>
        </div>
        
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="relative flex-1 sm:flex-initial">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar informes, diagnósticos..."
              value={searchHistory}
              onChange={e => setSearchHistory(e.target.value)}
              className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs w-full sm:w-56 outline-none focus:border-vp-coral focus:ring-2 focus:ring-vp-coral-soft font-medium bg-slate-50 focus:bg-white transition-all"
            />
          </div>
          <Link
            href={`/vet/records/new?pet=${petId}&returnTo=/vet/pets/${petId}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white transition-all hover:opacity-90 active:scale-[0.98] shrink-0 no-underline"
            style={{ background: 'var(--vp-coral)' }}
          >
            <Plus size={13} strokeWidth={2.5} />
            <span>Nueva consulta</span>
          </Link>
        </div>
      </div>

      <div className="p-5 relative">
        {filteredHistory.length > 0 && (
          <div className="absolute left-[33px] top-8 bottom-8 w-[2px] bg-slate-100" />
        )}
        
        {filteredHistory.length > 0 ? (
          <div className="space-y-6">
            {filteredHistory.map(r => {
              const vt = (r.visit_type && visitTypeTheme[r.visit_type]) || { label: 'Consulta', color: '#64748b', bg: '#f8fafc', icon: Stethoscope }
              return (
                <div key={r.id} className="relative pl-12 group">
                  <div 
                    className="absolute left-[10px] top-[4px] w-9 h-9 rounded-full flex items-center justify-center border-2 border-white shadow-sm transition-transform duration-200 group-hover:scale-105"
                    style={{ background: vt.bg, color: vt.color }}
                  >
                    <vt.icon size={14} strokeWidth={2.5} />
                  </div>

                  <div className="bg-slate-50/45 hover:bg-slate-50/80 border border-slate-100/80 hover:border-vp-coral-soft/50 rounded-2xl p-5 transition-all duration-200 flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-3">
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full"
                          style={{ background: vt.bg, color: vt.color }}>
                          {vt.label}
                        </span>
                        <span className="text-[10px] font-bold text-slate-400">
                          {new Date(r.visit_date + 'T12:00:00').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-slate-800 leading-snug">{r.reason}</h4>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3 pt-3 border-t border-slate-100 text-xs">
                        {r.notes && (
                          <div>
                            <span className="font-bold text-slate-400 block mb-0.5 uppercase text-[9px]">Motivo</span>
                            <p className="text-slate-700 leading-relaxed font-semibold">{r.notes}</p>
                          </div>
                        )}
                        {r.diagnosis && (
                          <div>
                            <span className="font-bold text-slate-400 block mb-0.5 uppercase text-[9px]">Diagnóstico</span>
                            <p className="text-slate-700 font-semibold">{r.diagnosis}</p>
                          </div>
                        )}
                        {r.treatment && (
                          <div className="md:col-span-2 mt-1">
                            <span className="font-bold text-slate-400 block mb-0.5 uppercase text-[9px]">Tratamiento</span>
                            <p className="text-slate-750 font-semibold">{r.treatment}</p>
                          </div>
                        )}
                      </div>
                      
                      <p className="text-[10px] text-slate-400 mt-4 font-bold">
                        Veterinario: {r.profiles?.full_name || 'Dra. Laura Pérez'}
                      </p>
                    </div>
                    
                    <Link 
                      href={`/vet/informes/${r.id}?returnTo=/vet/pets/${petId}`}
                      className="text-xs font-bold text-vp-coral hover:text-vp-coral-dark transition-colors shrink-0 mt-1 inline-flex items-center gap-0.5 no-underline"
                    >
                      <span>Ver detalle</span>
                      <ArrowRight size={12} />
                    </Link>
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <p className="text-xs text-slate-400 py-12 text-center">No se encontraron eventos clínicos con los filtros aplicados.</p>
        )}
      </div>
    </div>
  )
}
