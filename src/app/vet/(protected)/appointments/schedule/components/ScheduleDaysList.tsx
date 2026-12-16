'use client'

import React, { Fragment } from 'react'
import { Calendar, Clock, Plus, Trash2, Pencil } from 'lucide-react'
import {
  formatBlockDurationText,
  calculateDayWorkdayMinutes,
  isEmergencyExempt,
  timeToMinutes,
  type MedicalServiceInfo
} from '../schedule-logic'
import { DAYS, type Schedule, type MedicalServiceSimple } from './ScheduleConstants'

interface ScheduleDaysListProps {
  schedules: Schedule[]
  services: MedicalServiceSimple[]
  domainServices: MedicalServiceInfo[]
  adding: boolean
  editingId: string | null
  onEdit: (s: Schedule) => void
  onToggleActive: (id: string) => void
  onDelete: (id: string) => void
  onStartNewBlock: () => void
}

export function ScheduleDaysList({
  schedules,
  services,
  domainServices,
  adding,
  editingId,
  onEdit,
  onToggleActive,
  onDelete,
  onStartNewBlock,
}: ScheduleDaysListProps) {
  const byDay: Record<number, Schedule[]> = {}
  schedules.forEach(s => {
    if (!byDay[s.day_of_week]) byDay[s.day_of_week] = []
    byDay[s.day_of_week].push(s)
  })

  return (
    <>
      <div className="space-y-4">
        {[1, 2, 3, 4, 5, 6, 0].map(dayId => {
          const daySchedules = byDay[dayId] ?? []
          if (!daySchedules.length) return null
          const dayObj = DAYS.find(d => d.id === dayId)
          const dayTotalMin = calculateDayWorkdayMinutes(dayId, schedules)
          const dayHasEmergency = daySchedules.some(b => isEmergencyExempt(b.allowed_service_ids ?? null, domainServices))
          const hours = (dayTotalMin / 60).toFixed(1)

          return (
            <div
              key={dayId}
              className="bg-white rounded-3xl border border-[var(--vp-border)] overflow-hidden shadow-xs hover:border-[var(--vp-border-md)] transition-all"
            >
              <div className="px-5 sm:px-6 py-3.5 bg-[var(--vp-bg)] border-b border-[var(--vp-border)] flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[var(--vp-coral)]" />
                  <h4 className="font-extrabold text-sm text-[var(--vp-ink)] font-[family-name:var(--vp-font-display)]">
                    {dayObj?.name}
                  </h4>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${
                    dayHasEmergency
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : dayTotalMin > 12 * 60
                      ? 'bg-red-50 text-red-700 border-red-200'
                      : 'bg-slate-100 text-slate-700 border-slate-200'
                  }`}>
                    Jornada: {hours}h {dayHasEmergency ? '(Urgencias 24/7 Exento)' : '/ 12h máx'}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--vp-muted)] bg-white px-2.5 py-1 rounded-full border border-[var(--vp-border)]">
                    {daySchedules.length} bloque{daySchedules.length > 1 ? 's' : ''}
                  </span>
                </div>
              </div>

              <div className="divide-y divide-[var(--vp-border)]">
                {daySchedules.map((s, idx) => {
                  const allowedIds = s.allowed_service_ids ?? []
                  const allowedServiceObjs = allowedIds.length === 0
                    ? []
                    : services.filter(srv => allowedIds.includes(srv.id))
                  const unselectedCount = allowedIds.length === 0 ? 0 : services.length - allowedServiceObjs.length
                  const isCurrentlyEditing = editingId === s.id
                  const prevBlock = idx > 0 ? daySchedules[idx - 1] : null
                  const hasGap = prevBlock && timeToMinutes(s.start_time) > timeToMinutes(prevBlock.end_time)
                  const gapStart = prevBlock ? prevBlock.end_time.slice(0, 5) : ''
                  const gapEnd = s.start_time.slice(0, 5)

                  return (
                    <Fragment key={s.id}>
                      {hasGap && (
                        <div className="px-5 sm:px-6 py-3 bg-amber-50/70 border-y border-amber-200/60 flex items-center justify-between text-xs text-amber-900 font-semibold">
                          <div className="flex items-center gap-2">
                            <Clock size={14} className="text-amber-700" />
                            <span>Pausa / Descanso: <strong>{gapStart}</strong> a <strong>{gapEnd}</strong></span>
                          </div>
                          <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full border border-amber-300">
                            {formatBlockDurationText(gapStart, gapEnd)} libre
                          </span>
                        </div>
                      )}
                      <div
                        className={`px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                          isCurrentlyEditing ? 'bg-[var(--vp-coral-soft)]/40 border-l-4 border-l-[var(--vp-coral)]' : 'hover:bg-[var(--vp-surface)]/50'
                        }`}
                      >
                        <div className="flex items-start sm:items-center gap-3.5 flex-1 min-w-0">
                          <div className="w-10 h-10 rounded-2xl bg-[var(--vp-brand-soft)] text-[var(--vp-coral-dark)] flex items-center justify-center shrink-0 font-bold mt-0.5 sm:mt-0">
                            <Clock size={18} />
                          </div>
                          <div className="space-y-1.5 flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="text-sm sm:text-base font-extrabold text-[var(--vp-ink)] tracking-tight">
                                {s.start_time.slice(0, 5)} <span className="text-[var(--vp-muted)] font-normal">a</span> {s.end_time.slice(0, 5)}
                              </p>
                              {s.buffer_minutes && s.buffer_minutes > 0 ? (
                                <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                                  {s.buffer_minutes} min descanso
                                </span>
                              ) : null}
                            </div>
                            <div className="flex flex-wrap gap-1.5 items-center">
                              {allowedServiceObjs.length === 0 ? (
                                <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-100 px-2.5 py-0.5 rounded-full">
                                  Todos los servicios permitidos
                                </span>
                              ) : (
                                <>
                                  {allowedServiceObjs.map(srv => (
                                    <span
                                      key={srv.id}
                                      className="inline-flex items-center gap-1.5 text-[10px] font-bold text-[var(--vp-coral-dark)] bg-[var(--vp-coral-soft)] px-2.5 py-1 rounded-lg border border-[var(--vp-coral-mid)]"
                                    >
                                      <span>{srv.name}</span>
                                      <span className="opacity-60 font-mono">({srv.duration_minutes ?? 30} min · {srv.is_home_service ? 'Domicilio' : 'Presencial'})</span>
                                    </span>
                                  ))}
                                  {unselectedCount > 0 && (
                                    <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-lg border border-amber-200">
                                      +{unselectedCount} excluidos
                                    </span>
                                  )}
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 self-end sm:self-center shrink-0">
                          <button
                            type="button"
                            onClick={() => onEdit(s)}
                            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 hover:text-[var(--vp-ink)] transition-colors cursor-pointer"
                            title="Editar bloque"
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleActive(s.id)}
                            className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer ${
                              s.is_active ? 'bg-[var(--vp-coral)]' : 'bg-slate-300'
                            }`}
                            title={s.is_active ? 'Desactivar bloque' : 'Activar bloque'}
                          >
                            <span
                              className={`absolute top-1 left-1 bg-white w-4 h-4 rounded-full transition-transform shadow-xs ${
                                s.is_active ? 'translate-x-5' : 'translate-x-0'
                              }`}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(s.id)}
                            className="p-2 rounded-xl text-red-500 hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer"
                            title="Eliminar bloque"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    </Fragment>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>

      {schedules.length === 0 && !adding && (
        <div className="bg-white rounded-3xl border border-[var(--vp-border)] p-8 sm:p-12 text-center shadow-xs space-y-4">
          <div className="w-16 h-16 rounded-3xl bg-[var(--vp-brand-soft)] text-[var(--vp-coral-dark)] flex items-center justify-center mx-auto shadow-inner">
            <Calendar size={32} strokeWidth={1.5} />
          </div>
          <div className="space-y-1 max-w-sm mx-auto">
            <h3 className="text-base font-extrabold text-[var(--vp-ink)] font-[family-name:var(--vp-font-display)]">
              Sin Horario Configurado
            </h3>
            <p className="text-xs text-[var(--vp-muted)] leading-relaxed">
              Añade tus primeros bloques de disponibilidad para organizar qué servicios atenderás en cada jornada.
            </p>
          </div>
          <button
            onClick={onStartNewBlock}
            className="btn-vp px-6 py-3 text-xs sm:text-sm inline-flex items-center gap-2 font-bold shadow-sm hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer"
          >
            <Plus size={16} />
            <span>Configurar Primer Bloque</span>
          </button>
        </div>
      )}
    </>
  )
}
