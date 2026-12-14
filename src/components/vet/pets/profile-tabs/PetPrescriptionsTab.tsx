'use client'

import React from 'react'
import Link from 'next/link'
import { Plus, Eye } from 'lucide-react'
import { formatDate } from '@/lib/pet-profile/vitals-calculator'
import { getPrescriptionExpiryDate } from '@/lib/prescriptions'
import ViewPrescriptionModal from '@/components/prescriptions/ViewPrescriptionModal'

interface PetPrescriptionsTabProps {
  petId: string
  filteredPrescriptions: any[]
  prescriptionTab: 'activas' | 'historial' | 'todas'
  setPrescriptionTab: (tab: 'activas' | 'historial' | 'todas') => void
  selectedPrescription: any
  setSelectedPrescription: (p: any) => void
}

export default function PetPrescriptionsTab({
  petId,
  filteredPrescriptions,
  prescriptionTab,
  setPrescriptionTab,
  selectedPrescription,
  setSelectedPrescription,
}: PetPrescriptionsTabProps) {
  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl border border-slate-200/70 overflow-hidden shadow-sm">
        <div className="p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-6 rounded-full bg-vp-coral" />
            <h2 className="text-base font-bold text-slate-800 display-font">Recetas</h2>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex bg-slate-100 p-1 rounded-xl gap-0.5 border border-slate-200/40">
              <button 
                onClick={() => setPrescriptionTab('activas')}
                className={`px-3 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                  prescriptionTab === 'activas' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-500'
                }`}
              >
                Activas
              </button>
              <button 
                onClick={() => setPrescriptionTab('historial')}
                className={`px-3 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                  prescriptionTab === 'historial' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500'
                }`}
              >
                Historial
              </button>
              <button 
                onClick={() => setPrescriptionTab('todas')}
                className={`px-3 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                  prescriptionTab === 'todas' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500'
                }`}
              >
                Todas
              </button>
            </div>
            <Link
              href={`/vet/pets/${petId}/prescriptions/new?returnTo=/vet/pets/${petId}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white transition-all hover:opacity-90 active:scale-[0.98] shrink-0 no-underline"
              style={{ background: 'var(--vp-coral)' }}
            >
              <Plus size={13} strokeWidth={2.5} />
              <span>Nueva receta</span>
            </Link>
          </div>
        </div>

        <div className="overflow-x-auto">
          {filteredPrescriptions.length > 0 ? (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/70 border-b border-slate-100">
                  <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Medicamento</th>
                  <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Dosis</th>
                  <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Frecuencia</th>
                  <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Inicio</th>
                  <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Fin</th>
                  <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Estado</th>
                  <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs font-medium text-slate-700">
                {filteredPrescriptions.map((p) => {
                  const expiryDate = getPrescriptionExpiryDate(p.created_at, p.medications)
                  const isActive = expiryDate >= new Date()
                  const firstMed = p.medications?.[0] || {}

                  return (
                    <tr 
                      key={p.id}
                      onClick={() => setSelectedPrescription(p)}
                      className={`hover:bg-slate-50/80 cursor-pointer transition-colors ${
                        selectedPrescription?.id === p.id ? 'bg-slate-50/90' : ''
                      }`}
                    >
                      <td className="px-5 py-4 font-bold text-slate-800">{firstMed.name || 'Sin especificar'}</td>
                      <td className="px-5 py-4">{firstMed.dose || '—'}</td>
                      <td className="px-5 py-4">{firstMed.frequency || '—'}</td>
                      <td className="px-5 py-4">{formatDate(p.created_at)}</td>
                      <td className="px-5 py-4">{firstMed.duration ? firstMed.duration : 'Indefinido'}</td>
                      <td className="px-5 py-4">
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          isActive ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' : 'bg-slate-100 text-slate-500'
                        }`}>
                          {isActive ? 'Activa' : 'Finalizada'}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            setSelectedPrescription(p)
                          }}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 transition-colors inline-flex items-center gap-1 text-xs font-semibold cursor-pointer"
                          title="Ver detalle"
                        >
                          <Eye size={13} />
                          <span>Ver</span>
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          ) : (
            <p className="text-xs text-slate-400 py-12 text-center">No se encontraron recetas médicas con el filtro seleccionado.</p>
          )}
        </div>
      </div>

      <ViewPrescriptionModal
        isOpen={!!selectedPrescription}
        onClose={() => setSelectedPrescription(null)}
        prescription={selectedPrescription}
      />
    </div>
  )
}
