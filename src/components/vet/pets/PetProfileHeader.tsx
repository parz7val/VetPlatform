'use client'

import React from 'react'
import {
  User as UserIcon, MoreHorizontal, ArrowUpRight, Scale, Thermometer, Heart, Activity
} from 'lucide-react'
import PetAvatar from '@/components/shared/PetAvatar'
import BackLink from '@/components/shared/BackLink'
import type { PetWithOwner } from '@/types'
import { formatDate } from '@/lib/pet-profile/vitals-calculator'

interface PetProfileHeaderProps {
  petId: string
  pet: PetWithOwner
  ageLabel: string
  currentVitals: {
    weight?: number | null
    temperature?: number | null
    heart_rate?: number | null
    respiratory_rate?: number | null
  }
  weightTrend: {
    label: string
    isIncrease: boolean
    isDecrease: boolean
  } | null
  vitalsStatus: {
    temp: { label: string; style: string }
    fc: { label: string; style: string }
    fr: { label: string; style: string }
  }
  activePrescriptionsCount: number
  petAllergies: string | null
  nextAppt: any | null
  activeTab: 'resumen' | 'historial' | 'recetas' | 'constantes' | 'fotos' | 'documentos' | 'chat'
  setActiveTab: (tab: 'resumen' | 'historial' | 'recetas' | 'constantes' | 'fotos' | 'documentos' | 'chat') => void
}

export default function PetProfileHeader({
  petId,
  pet,
  ageLabel,
  currentVitals,
  weightTrend,
  vitalsStatus,
  activePrescriptionsCount,
  petAllergies,
  nextAppt,
  activeTab,
  setActiveTab,
}: PetProfileHeaderProps) {
  return (
    <>
      {/* ── 1. Top Link / Volver & Más acciones ── */}
      <div className="flex items-center justify-between pb-1">
        <BackLink 
          fallbackHref="/vet/patients" 
          fallbackLabel="Volver a pacientes" 
          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-450 hover:text-slate-600 no-underline transition-colors"
        />
        
        <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-600 shadow-sm transition-all active:scale-[0.98] cursor-pointer">
          <span>Más acciones</span>
          <MoreHorizontal size={14} />
        </button>
      </div>

      {/* ── 2. Upper Card Header (Brownie Info) ── */}
      <div className="bg-white rounded-3xl border border-slate-200/70 p-5 md:p-6 shadow-sm flex flex-col gap-5">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5 pb-1">
          
          {/* Left info box */}
          <div className="flex items-center gap-4">
            <PetAvatar petId={petId} species={pet.species} photoUrl={pet.photo_url} size={92} editable={true} />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight text-slate-800 display-font">{pet.name}</h1>
                <span className="flex items-center justify-center w-4 h-4 rounded-full bg-blue-500 text-white text-[8px]" title="Verificado">
                  ✓
                </span>
              </div>
              <p className="text-xs text-slate-400 font-bold mt-0.5 capitalize">
                {pet.breed || 'Sin raza registrada'} · {pet.gender === 'male' ? 'Macho' : 'Hembra'} · {ageLabel}
              </p>
              <div className="flex flex-wrap items-center gap-y-1.5 gap-x-3 mt-3 text-[11px] text-slate-500 font-medium">
                <span className="text-slate-400">ID: P-{petId.slice(0, 5).toUpperCase()}</span>
                <span className="text-slate-300">•</span>
                <span className="text-slate-600 font-bold flex items-center gap-1">
                  <UserIcon size={12} className="text-slate-400" />
                  Tutor: {pet.profiles?.full_name || 'Tutor no registrado'}
                </span>
                {pet.profiles?.phone && (
                  <>
                    <span className="text-slate-300">•</span>
                    <span className="text-slate-500">📞 {pet.profiles.phone}</span>
                  </>
                )}
                {pet.profiles?.email && (
                  <>
                    <span className="text-slate-300">•</span>
                    <span className="text-slate-500">✉ {pet.profiles.email}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right constantes box */}
          <div className="w-full lg:w-auto shrink-0 bg-slate-50/20 border border-slate-100 rounded-2xl p-4 flex flex-col gap-3 min-w-0 lg:min-w-[400px]">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Constantes (último registro)</span>
              <button 
                onClick={() => setActiveTab('constantes')}
                className="text-[10px] font-bold text-vp-coral hover:text-vp-coral-dark transition-colors flex items-center gap-0.5"
              >
                <span>Ver evolución</span>
                <ArrowUpRight size={10} />
              </button>
            </div>
            
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {/* Peso */}
              <div className="bg-white border border-slate-100 p-2 rounded-xl flex flex-col justify-between items-center text-center shadow-sm">
                <Scale size={13} className="text-emerald-500" />
                <span className="text-xs font-bold text-slate-800 display-font mt-1.5">
                  {currentVitals.weight ? `${currentVitals.weight} kg` : '—'}
                </span>
                {weightTrend ? (
                  <span className={`text-[8px] px-1 py-0.5 rounded mt-1 font-bold ${
                    weightTrend.isIncrease 
                      ? 'text-emerald-600 bg-emerald-50' 
                      : weightTrend.isDecrease 
                      ? 'text-rose-600 bg-rose-50' 
                      : 'text-slate-400 bg-slate-50'
                  }`}>
                    {weightTrend.label}
                  </span>
                ) : (
                  <span className="text-[8px] text-slate-400 mt-1">—</span>
                )}
              </div>
              {/* Temp */}
              <div className="bg-white border border-slate-100 p-2 rounded-xl flex flex-col justify-between items-center text-center shadow-sm">
                <Thermometer size={13} className="text-vp-coral" />
                <span className="text-xs font-bold text-slate-800 display-font mt-1.5">
                  {currentVitals.temperature ? `${currentVitals.temperature} °C` : '—'}
                </span>
                <span className={`text-[8px] mt-1 ${vitalsStatus.temp.style}`}>{vitalsStatus.temp.label}</span>
              </div>
              {/* FC */}
              <div className="bg-white border border-slate-100 p-2 rounded-xl flex flex-col justify-between items-center text-center shadow-sm">
                <Heart size={13} className="text-indigo-500" />
                <span className="text-xs font-bold text-slate-800 display-font mt-1.5">
                  {currentVitals.heart_rate ? `${currentVitals.heart_rate} lpm` : '—'}
                </span>
                <span className={`text-[8px] mt-1 ${vitalsStatus.fc.style}`}>{vitalsStatus.fc.label}</span>
              </div>
              {/* FR */}
              <div className="bg-white border border-slate-100 p-2 rounded-xl flex flex-col justify-between items-center text-center shadow-sm">
                <Activity size={13} className="text-cyan-500" />
                <span className="text-xs font-bold text-slate-800 display-font mt-1.5">
                  {currentVitals.respiratory_rate ? `${currentVitals.respiratory_rate} rpm` : '—'}
                </span>
                <span className={`text-[8px] mt-1 ${vitalsStatus.fr.style}`}>{vitalsStatus.fr.label}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Status Badges Row */}
        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
          {activePrescriptionsCount > 0 && (
            <>
              <span className="px-2.5 py-1 rounded-xl text-[10px] font-bold bg-indigo-50 text-indigo-650 border border-indigo-100">
                En tratamiento
              </span>
              <span className="px-2.5 py-1 rounded-xl text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-100">
                {activePrescriptionsCount} {activePrescriptionsCount === 1 ? 'medicamento activo' : 'medicamentos activos'}
              </span>
            </>
          )}
          {petAllergies && (
            <span className="px-2.5 py-1 rounded-xl text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-100">
              Alergia: {petAllergies}
            </span>
          )}
          <span className="px-2.5 py-1 rounded-xl text-[10px] font-bold bg-violet-50 text-violet-650 border border-violet-100 ml-auto">
            Próxima cita: {nextAppt ? formatDate(nextAppt.appointment_date) : 'Sin agendar'}
          </span>
        </div>

        {/* Tabs Menu Navigation */}
        <div className="flex bg-slate-100 p-1 rounded-2xl gap-0.5 border border-slate-200/20 overflow-x-auto select-none mt-1 scrollbar-none">
          {[
            { key: 'resumen', label: 'Resumen' },
            { key: 'historial', label: 'Historia clínica' },
            { key: 'recetas', label: 'Recetas' },
            { key: 'constantes', label: 'Constantes vitales' },
            { key: 'fotos', label: 'Fotos y vídeos' },
            { key: 'documentos', label: 'Documentos' },
            { key: 'chat', label: 'Chat con tutor' }
          ].map(t => (
            <button
              key={t.key}
              onClick={() => setActiveTab(t.key as any)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                activeTab === t.key
                  ? 'bg-white text-slate-800 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
    </>
  )
}
