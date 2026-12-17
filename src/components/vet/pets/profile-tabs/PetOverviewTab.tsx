'use client'

import React, { useState } from 'react'
import {
  Stethoscope, Activity, FileText, Syringe, CheckCircle, ArrowRight, Video, Images, AlertTriangle, AlertCircle, Sparkles, MessageSquare, Send
} from 'lucide-react'
import type { PetWithOwner } from '@/types'
import { formatDate } from '@/lib/pet-profile/vitals-calculator'
import { formatDate as formatUtilDate, parseSafeDate } from '@/lib/utils/date'
import { addDaysToDateString, getLocalDateString } from '@/lib/utils/time'
import { getPrescriptionExpiryDate } from '@/lib/prescriptions'
import FluidImageViewer, { FluidImageItem } from '@/components/shared/FluidImageViewer'

const visitTypeTheme: Record<string, { label: string; color: string; bg: string; icon: any }> = {
  consultation: { label: 'Consulta', color: '#3ba99c', bg: 'var(--vp-coral-soft)', icon: Stethoscope },
  inmediata:    { label: 'Urgente',   color: '#dc2626', bg: '#fef2f2', icon: Activity },
  surgery:      { label: 'Cirugía',   color: '#7c3aed', bg: '#f5f3ff', icon: Activity },
  followup:     { label: 'Seguimiento', color: '#0891b2', bg: '#ecfeff', icon: FileText },
  vaccination:  { label: 'Vacuna',    color: '#16a34a', bg: '#f0fdf4', icon: Syringe },
  checkup:      { label: 'Control',   color: '#d97706', bg: '#fff7ed', icon: CheckCircle },
}

interface PetOverviewTabProps {
  petId: string
  pet: PetWithOwner
  records: any[]
  photos: any[]
  prescriptions: any[]
  activeMedications: any[]
  dynamicAlerts: any[]
  chatTarget: 'tutor' | 'ai'
  setChatTarget: (target: 'tutor' | 'ai') => void
  chatMessages: any[]
  aiMessages: any[]
  aiLoading: boolean
  chatInput: string
  setChatInput: (val: string) => void
  sendChatMessage: (e: React.FormEvent) => void
  setActiveTab: (tab: any) => void
}

export default function PetOverviewTab({
  pet,
  records,
  photos,
  prescriptions,
  activeMedications,
  dynamicAlerts,
  chatTarget,
  setChatTarget,
  chatMessages,
  aiMessages,
  aiLoading,
  chatInput,
  setChatInput,
  sendChatMessage,
  setActiveTab,
}: PetOverviewTabProps) {
  const [activePhotoIndex, setActivePhotoIndex] = useState<number | null>(null)

  const fluidImages: FluidImageItem[] = photos.map((img, idx) => ({
    id: img.id || `overview-photo-${idx}`,
    url: img.publicUrl || '',
    title: img.notes || `Foto #${idx + 1}`,
    description: img.notes,
    createdAt: img.created_at,
    fileType: img.isVideo ? 'video' : 'photo',
  }))

  return (
    <div className="grid grid-cols-1 lg:grid-cols-10 gap-6 animate-in fade-in duration-200">
      {/* Left Column (70%) */}
      <div className="lg:col-span-7 min-w-0 space-y-6">
        {/* Clinical timeline */}
        <div className="bg-white rounded-3xl border border-slate-200/70 p-5 shadow-sm">
          <div className="flex items-center justify-between pb-4 border-b border-slate-50 mb-4">
            <h3 className="text-sm font-bold text-slate-850 display-font">Línea de tiempo clínica</h3>
            <button 
              onClick={() => setActiveTab('historial')} 
              className="text-xs font-bold text-vp-coral hover:text-vp-coral-dark transition-colors cursor-pointer"
            >
              Ver todos
            </button>
          </div>

          <div className="relative pt-2 pl-4">
            <div className="absolute left-[29px] top-6 bottom-6 w-[2px] bg-slate-100" />
            {records.slice(0, 4).map((r) => {
              const vt = (r.visit_type && visitTypeTheme[r.visit_type]) || { label: 'Consulta', color: '#64748b', bg: '#f8fafc', icon: Stethoscope }
              const date = parseSafeDate(r.visit_date)
              const day = date ? String(date.getDate()).padStart(2, '0') : '--'
              const month = date ? formatUtilDate(date, { customOptions: { month: 'short' } }).toUpperCase().slice(0, 3) : '---'

              return (
                <div key={r.id} className="relative mb-6 last:mb-0 pl-16 group flex items-start justify-between gap-4">
                  <div className="absolute left-[-20px] top-[4px] flex flex-col items-center justify-center w-10 text-center select-none">
                    <span className="text-sm font-bold text-slate-800 tracking-tighter">{day}</span>
                    <span className="text-[9px] font-bold text-slate-400 tracking-wider mt-0.5">{month}</span>
                  </div>

                  <div 
                    className="absolute left-[15px] top-[4px] w-[30px] h-[30px] rounded-full flex items-center justify-center border-2 border-white bg-slate-100 shadow-sm"
                    style={{ color: vt.color, backgroundColor: vt.bg }}
                  >
                    <vt.icon size={13} strokeWidth={2.5} />
                  </div>

                  <div className="flex-1 bg-slate-50/40 border border-slate-100/60 rounded-2xl p-4">
                    <h4 className="text-xs font-bold text-slate-800 leading-snug">{r.reason}</h4>
                    {r.diagnosis && (
                      <p className="text-[11px] text-slate-550 mt-2 font-medium">
                        <span className="font-bold text-slate-700">Diagnóstico:</span> {r.diagnosis}
                      </p>
                    )}
                    {r.treatment && (
                      <p className="text-[11px] text-slate-550 mt-1 font-medium">
                        <span className="font-bold text-slate-700">Tratamiento:</span> {r.treatment}
                      </p>
                    )}
                    <p className="text-[10px] text-slate-400 mt-2 font-semibold">
                      Veterinario: {r.profiles?.full_name || 'Profesional asignado'}
                    </p>
                  </div>

                  <span 
                    className="px-2 py-0.5 rounded-lg text-[9px] font-bold self-start mt-2 shrink-0"
                    style={{ backgroundColor: vt.bg, color: vt.color }}
                  >
                    {vt.label}
                  </span>
                </div>
              )
            })}
          </div>

          <div className="pt-4 border-t border-slate-50 mt-4 text-center">
            <button 
              onClick={() => setActiveTab('historial')}
              className="text-xs font-bold text-vp-coral hover:text-vp-coral-dark inline-flex items-center gap-1 group transition-colors cursor-pointer"
            >
              Ver todo el historial clínico
              <ArrowRight size={12} className="group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>
        </div>

        {/* Photos & Videos recent grid */}
        <div className="bg-white rounded-3xl border border-slate-200/70 p-5 shadow-sm">
          <div className="flex items-center justify-between pb-4 border-b border-slate-50 mb-4">
            <h3 className="text-sm font-bold text-slate-800 display-font">Fotos y vídeos recientes</h3>
            <button 
              onClick={() => setActiveTab('fotos')} 
              className="text-xs font-bold text-vp-coral hover:text-vp-coral-dark transition-colors cursor-pointer"
            >
              Ver todos
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {photos.slice(0, 4).map((img, idx) => (
              <div
                key={img.id}
                className="flex flex-col gap-2 group cursor-pointer"
                onClick={() => {
                  if (img.publicUrl) {
                    setActivePhotoIndex(idx)
                  } else {
                    setActiveTab('fotos')
                  }
                }}
              >
                <div className="relative aspect-square rounded-2xl overflow-hidden bg-slate-150 border border-slate-100 flex items-center justify-center">
                  {img.publicUrl ? (
                    <img src={img.publicUrl} alt={img.notes} className="w-full h-full object-cover group-hover:scale-105 transition-all" />
                  ) : (
                    <div 
                      className="w-full h-full flex items-center justify-center text-white"
                      style={{ background: img.bgGradient }}
                    >
                      {img.isVideo ? (
                        <span className="w-8 h-8 rounded-full bg-black/45 flex items-center justify-center">
                          <Video size={14} />
                        </span>
                      ) : (
                        <Images size={20} />
                      )}
                    </div>
                  )}
                </div>
                <div>
                  <p className="text-[11px] font-bold text-slate-700 truncate">{img.notes || 'Foto'}</p>
                  <p className="text-[9px] text-slate-400 mt-0.5">{formatDate(img.created_at || '2026-04-15')}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right Column (30%) */}
      <div className="lg:col-span-3 min-w-0 space-y-6">
        {/* Tratamientos activos */}
        <div className="bg-white rounded-3xl border border-slate-200/70 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Tratamientos activos</h3>
            <button onClick={() => setActiveTab('recetas')} className="text-[10px] font-bold text-vp-coral hover:text-vp-coral-dark cursor-pointer">Ver todos</button>
          </div>
          <div className="space-y-2.5">
            {activeMedications.length > 0 ? (
              activeMedications.map((m, idx) => {
                const durationMatch = m.duration?.match(/(\d+)\s*d/i)
                let endText = m.duration ? `Hasta ${m.duration}` : ''
                const isIndefinite = m.duration?.toLowerCase().includes('indefinido')
                const rawCreated = typeof m.createdAt === 'string' ? m.createdAt.trim() : ''
                const startDateStr = /^\d{4}-\d{2}-\d{2}$/.test(rawCreated)
                  ? rawCreated
                  : (rawCreated ? (getLocalDateString(new Date(rawCreated), 'Europe/Madrid') || rawCreated.split('T')[0]) : '')

                if (durationMatch && startDateStr) {
                  const days = parseInt(durationMatch[1])
                  endText = `Hasta ${formatDate(addDaysToDateString(startDateStr, days))}`
                }

                return (
                  <div key={`${m.prescriptionId}-${m.name}-${idx}`} className="flex justify-between items-start gap-2 p-3 rounded-2xl border border-slate-100 bg-slate-50/40">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-slate-700 truncate">{m.name}</p>
                      <p className="text-[9px] text-slate-400 mt-0.5">{m.dose} {m.frequency}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[8px] font-bold text-slate-550">Desde {formatDate(startDateStr)}</p>
                      {isIndefinite ? (
                        <p className="text-[8px] text-emerald-600 font-bold mt-0.5 bg-emerald-50 px-1 rounded inline-block">Indefinido</p>
                      ) : (
                        <p className="text-[8px] text-slate-400 mt-0.5">{endText}</p>
                      )}
                    </div>
                  </div>
                )
              })
            ) : (
              <p className="text-[11px] text-slate-400 text-center py-4">Sin tratamientos activos.</p>
            )}
          </div>
        </div>

        {/* Alertas */}
        <div className="bg-white rounded-3xl border border-slate-200/70 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Alertas</h3>
            {dynamicAlerts.length > 0 ? (
              <span className="text-[9px] font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded-lg">
                {dynamicAlerts.length} {dynamicAlerts.length === 1 ? 'Activa' : 'Activas'}
              </span>
            ) : (
              <span className="text-[9px] font-bold text-slate-550 bg-slate-50 px-2 py-0.5 rounded-lg">
                0 Activas
              </span>
            )}
          </div>
          
          <div className="space-y-2">
            {dynamicAlerts.length > 0 ? (
              dynamicAlerts.map(alert => {
                const isDanger = alert.severity === 'danger'
                const isWarning = alert.severity === 'warning'
                const bgClass = isDanger 
                  ? 'bg-red-50/30 border-red-100 text-red-800' 
                  : isWarning 
                  ? 'bg-amber-50/30 border border-amber-100 text-amber-700' 
                  : 'bg-sky-50/30 border border-sky-100 text-sky-700'
                const iconColor = isDanger ? 'text-red-500' : isWarning ? 'text-amber-500' : 'text-sky-500'

                return (
                  <div key={alert.id} className={`flex flex-col gap-1 p-2.5 rounded-2xl ${bgClass} border text-[11px] font-medium`}>
                    <div className="flex justify-between items-center w-full">
                      <span className="flex items-center gap-1.5 font-bold">
                        {alert.icon === 'alert-triangle' ? (
                          <AlertTriangle size={12} className={iconColor} />
                        ) : alert.icon === 'alert-circle' ? (
                          <AlertCircle size={12} className={iconColor} />
                        ) : (
                          <Activity size={12} className={iconColor} />
                        )}
                        {alert.title}
                      </span>
                      {alert.date && !alert.detail && (
                        <span className="text-[9px] font-bold font-mono">{alert.date}</span>
                      )}
                    </div>
                    {alert.detail && (
                      <p className="text-[9px] text-slate-455 pl-4 mt-0.5">{alert.detail}</p>
                    )}
                  </div>
                )
              })
            ) : (
              <p className="text-[11px] text-slate-400 text-center py-4">No hay alertas activas.</p>
            )}
          </div>
        </div>

        {/* Información del Hogar */}
        <div className="bg-white rounded-3xl border border-slate-200/70 p-5 shadow-sm">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Información del hogar</h3>
          <div className="space-y-2 text-[11px] text-slate-600 font-medium">
            <div className="flex justify-between items-center py-1 border-b border-slate-50">
              <span className="text-slate-400">Perro único</span>
              <span className="font-bold text-slate-700">No</span>
            </div>
            <div className="flex justify-between items-center py-1 border-b border-slate-50">
              <span className="text-slate-400">Otros animales</span>
              <span className="font-bold text-slate-700">2 perros y 1 gato</span>
            </div>
            <div className="flex justify-between items-center py-1 border-b border-slate-50">
              <span className="text-slate-400">Alimentación</span>
              <span className="font-bold text-slate-700">Barf</span>
            </div>
            <div className="flex justify-between items-center py-1 border-b border-slate-50">
              <span className="text-slate-400">Dieta especial</span>
              <span className="font-bold text-slate-700">Barf</span>
            </div>
            <div className="flex justify-between items-center py-1">
              <span className="text-slate-400">Actividad física</span>
              <span className="font-bold text-slate-700">Media - Alta</span>
            </div>
          </div>
        </div>

        {/* Compact Chat Widget */}
        <div className="bg-white rounded-3xl border border-slate-200/70 p-5 shadow-sm flex flex-col h-[280px]">
          <div className="flex items-center justify-between pb-3 border-b border-slate-50 mb-3">
            <div className="flex items-center gap-2">
              {chatTarget === 'tutor' ? (
                <>
                  <MessageSquare size={15} className="text-vp-coral" />
                  <h3 className="text-sm font-bold text-slate-800 display-font">Chat con el tutor</h3>
                </>
              ) : (
                <>
                  <Sparkles size={15} className="text-indigo-500 animate-pulse" />
                  <h3 className="text-sm font-bold text-slate-800 display-font">Asistente IA Clínica</h3>
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setChatTarget(chatTarget === 'tutor' ? 'ai' : 'tutor')}
                className="text-[9px] font-extrabold text-indigo-650 hover:text-indigo-800 bg-indigo-50/50 px-2 py-0.5 rounded-lg border border-indigo-100 flex items-center gap-0.5 cursor-pointer"
              >
                {chatTarget === 'tutor' ? 'IA ✨' : 'Tutor 👤'}
              </button>
              <button 
                onClick={() => setActiveTab('chat')}
                className="text-[10px] font-bold text-vp-coral hover:text-vp-coral-dark cursor-pointer"
              >
                Ver full
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto space-y-3 pr-1 text-[11px] mb-3">
            {chatTarget === 'tutor' ? (
              chatMessages.map(m => (
                <div key={m.id} className={`flex flex-col ${m.role === 'vet' ? 'items-end' : 'items-start'}`}>
                  <span className="text-[9px] text-slate-400 font-bold mb-0.5">
                    {m.role === 'vet' ? 'Tú (Veterinario)' : pet.profiles?.full_name || 'Mía Nicols'}
                  </span>
                  <div 
                    className="px-3 py-2 rounded-2xl max-w-[85%] leading-relaxed font-medium"
                    style={{
                      backgroundColor: m.role === 'vet' ? 'var(--vp-coral)' : '#f1f5f9',
                      color: m.role === 'vet' ? '#fff' : '#334155',
                      borderBottomRightRadius: m.role === 'vet' ? 4 : 16,
                      borderBottomLeftRadius: m.role === 'vet' ? 16 : 4
                    }}
                  >
                    {m.text}
                  </div>
                </div>
              ))
            ) : (
              <>
                {aiMessages.map((m, idx) => (
                  <div key={idx} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                    <span className="text-[9px] text-slate-400 font-bold mb-0.5">
                      {m.role === 'user' ? 'Tú (Veterinario)' : 'Asistente IA Clínica'}
                    </span>
                    <div 
                      className="px-3 py-2 rounded-2xl max-w-[85%] leading-relaxed font-medium"
                      style={{
                        backgroundColor: m.role === 'user' ? 'var(--vp-coral)' : '#f1f5f9',
                        color: m.role === 'user' ? '#fff' : '#334155',
                        borderBottomRightRadius: m.role === 'user' ? 4 : 16,
                        borderBottomLeftRadius: m.role === 'user' ? 16 : 4
                      }}
                    >
                      {m.content}
                    </div>
                  </div>
                ))}
                {aiLoading && (
                  <div className="flex flex-col items-start">
                    <span className="text-[9px] text-slate-400 font-bold mb-0.5">Asistente IA Clínica</span>
                    <div className="px-3 py-2 rounded-2xl bg-slate-100 text-slate-400 leading-relaxed font-medium animate-pulse">
                      Escribiendo...
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          <form onSubmit={sendChatMessage} className="flex items-center gap-1.5 pt-2 border-t border-slate-50">
            <input 
              type="text" 
              placeholder={chatTarget === 'tutor' ? "Escribe un mensaje..." : "Pregunta a la IA..."} 
              value={chatInput}
              onChange={e => setChatInput(e.target.value)}
              className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs outline-none bg-slate-50 focus:bg-white focus:border-vp-coral transition-all font-medium"
            />
            <button 
              type="submit"
              className="p-2 rounded-xl text-white hover:opacity-90 active:scale-95 transition-all shrink-0 cursor-pointer"
              style={{ backgroundColor: 'var(--vp-coral)' }}
            >
              <Send size={12} />
            </button>
          </form>
        </div>

        {/* Ultimas recetas */}
        <div className="bg-white rounded-3xl border border-slate-200/70 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Últimas recetas</h3>
            <button onClick={() => setActiveTab('recetas')} className="text-[10px] font-bold text-vp-coral hover:text-vp-coral-dark cursor-pointer">Ver todas</button>
          </div>
          
          <div className="space-y-2">
            {prescriptions.slice(0, 3).map((p) => {
              const meds = p.medications.map((m: any) => m.name).join(', ')
              const expiryDate = getPrescriptionExpiryDate(p.created_at, p.medications)
              const isActive = expiryDate >= new Date()
              
              return (
                <div key={p.id} className="flex items-center justify-between p-2.5 rounded-2xl border border-slate-100 bg-slate-50/40 text-[11px] font-medium">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-slate-700 truncate">{meds}</p>
                    <p className="text-[9px] text-slate-400 mt-0.5">{formatDate(p.created_at)}</p>
                  </div>
                  <span 
                    className={`px-2 py-0.5 rounded-lg text-[9px] font-bold shrink-0 ${
                      isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {isActive ? 'Activa' : 'Finalizada'}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* ── Ultra-fluid Image Viewer Modal ── */}
      <FluidImageViewer
        images={fluidImages}
        initialIndex={activePhotoIndex ?? 0}
        isOpen={activePhotoIndex !== null}
        onClose={() => setActivePhotoIndex(null)}
        onIndexChange={setActivePhotoIndex}
      />
    </div>
  )
}
